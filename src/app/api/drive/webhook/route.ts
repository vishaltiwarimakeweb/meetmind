import { type NextRequest, NextResponse } from "next/server";
import type { drive_v3 } from "googleapis";
import type { HydratedDocument } from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel, type Organization } from "@/models/Organization";
import { TranscriptModel } from "@/models/Transcript";
import { getDriveClientForOrg } from "@/lib/drive/client";
import { generateReportForTranscript } from "@/lib/ai/generateReport";
import { embedAndStore } from "@/lib/ai/embeddings";

const TRANSCRIPT_DOC_MIME_TYPE = "application/vnd.google-apps.document";

// Public endpoint — Google calls this with no user session. Authenticity is
// verified via the channel ID + a per-organization channel token we chose
// when registering the watch (see src/lib/drive/client.ts), not by auth().
export async function POST(request: NextRequest) {
  const channelId = request.headers.get("x-goog-channel-id");
  const resourceState = request.headers.get("x-goog-resource-state");
  const channelToken = request.headers.get("x-goog-channel-token");

  if (!channelId) {
    return NextResponse.json({ ok: true });
  }

  await connectMongoose();
  const org = await OrganizationModel.findOne({ driveWatchChannelId: channelId });
  if (!org || !org.driveWatchChannelToken || org.driveWatchChannelToken !== channelToken) {
    // Unknown/stale channel — acknowledge so Google stops retrying, do nothing.
    return NextResponse.json({ ok: true });
  }

  // "sync" is just the initial channel-created confirmation, not a real change.
  if (resourceState !== "change") {
    return NextResponse.json({ ok: true });
  }

  try {
    await processDriveChanges(org);
  } catch (error) {
    console.error("Failed to process Drive changes:", error);
    // Still respond 200 — a transient failure here shouldn't make Google
    // back off or disable the channel; the next change event will retry.
  }

  return NextResponse.json({ ok: true });
}

async function processDriveChanges(org: HydratedDocument<Organization>) {
  const drive = getDriveClientForOrg(org);

  let pageToken: string | undefined = org.driveChangesPageToken ?? undefined;
  let newStartPageToken: string | undefined;

  while (pageToken) {
    const { data } = await drive.changes.list({
      pageToken,
      fields:
        "nextPageToken,newStartPageToken,changes(file(id,name,parents,mimeType,createdTime,modifiedTime))",
    });

    for (const change of data.changes ?? []) {
      await ingestChangeIfTranscript(org, drive, change.file);
    }

    if (data.newStartPageToken) {
      newStartPageToken = data.newStartPageToken;
      pageToken = undefined;
    } else {
      pageToken = data.nextPageToken ?? undefined;
    }
  }

  if (newStartPageToken) {
    org.driveChangesPageToken = newStartPageToken;
    await org.save();
  }
}

async function ingestChangeIfTranscript(
  org: HydratedDocument<Organization>,
  drive: drive_v3.Drive,
  file?: drive_v3.Schema$File | null
) {
  if (!file?.id || !file.name || !file.mimeType) return;
  if (file.mimeType !== TRANSCRIPT_DOC_MIME_TYPE) return;
  if (!file.name.toLowerCase().includes("transcript")) return;
  if (org.driveWatchFolderId && !file.parents?.includes(org.driveWatchFolderId)) return;

  const alreadyIngested = await TranscriptModel.exists({ driveFileId: file.id });
  if (alreadyIngested) return;

  const exported = await drive.files.export(
    { fileId: file.id, mimeType: "text/plain" },
    { responseType: "text" }
  );
  const text = String(exported.data ?? "").trim();
  if (!text) return;

  const transcript = await TranscriptModel.create({
    organizationId: org._id,
    transcript: text,
    meetingDate: new Date(file.createdTime ?? file.modifiedTime ?? Date.now()),
    driveFileId: file.id,
  });

  try {
    await embedAndStore({
      organizationId: org._id.toString(),
      sourceType: "transcript",
      sourceId: transcript._id.toString(),
      text,
    });
  } catch (error) {
    console.error(`Embedding failed for transcript ${transcript._id}:`, error);
  }

  try {
    await generateReportForTranscript(transcript._id.toString());
  } catch (error) {
    console.error(`Report generation failed for transcript ${transcript._id}:`, error);
  }
}
