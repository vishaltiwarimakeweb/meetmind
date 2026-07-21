"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel } from "@/models/Organization";
import { getDriveClientForOrg, stopDriveWatch } from "@/lib/drive/client";

export async function disconnectGoogleDrive() {
  const session = await auth();
  if (!session?.user?.isManager || !session.user.organizationId) {
    throw new Error("Only managers can manage the Google Drive connection.");
  }

  await connectMongoose();
  const org = await OrganizationModel.findById(session.user.organizationId);
  if (!org?.driveRefreshTokenEncrypted) return;

  if (org.driveWatchChannelId && org.driveWatchResourceId) {
    try {
      const drive = getDriveClientForOrg(org);
      await stopDriveWatch(drive, org.driveWatchChannelId, org.driveWatchResourceId);
    } catch (error) {
      console.error("Failed to stop Drive watch channel on disconnect:", error);
    }
  }

  org.driveConnectedEmail = null;
  org.driveRefreshTokenEncrypted = null;
  org.driveWatchFolderId = null;
  org.driveChangesPageToken = null;
  org.driveWatchChannelId = null;
  org.driveWatchResourceId = null;
  org.driveWatchChannelToken = null;
  org.driveWatchExpiration = null;
  await org.save();

  revalidatePath("/dashboard/settings");
}

// Lets a manager override folder auto-detection (e.g. if "Meet Recordings"
// wasn't found, or transcripts land somewhere else) by pasting a folder ID.
export async function setDriveWatchFolderOverride(formData: FormData) {
  const session = await auth();
  if (!session?.user?.isManager || !session.user.organizationId) {
    throw new Error("Only managers can manage the Google Drive connection.");
  }

  const folderId = String(formData.get("folderId") ?? "").trim();

  await connectMongoose();
  await OrganizationModel.findByIdAndUpdate(session.user.organizationId, {
    driveWatchFolderId: folderId || null,
  });

  revalidatePath("/dashboard/settings");
}

// Slack Incoming Webhook URL for report delivery (Phase 8) — manager-only,
// re-checked server-side.
export async function updateSlackWebhook(formData: FormData) {
  const session = await auth();
  if (!session?.user?.isManager || !session.user.organizationId) {
    throw new Error("Only managers can manage messaging integrations.");
  }

  const webhookUrl = String(formData.get("slackWebhookUrl") ?? "").trim();
  if (webhookUrl && !webhookUrl.startsWith("https://hooks.slack.com/")) {
    throw new Error("That doesn't look like a Slack Incoming Webhook URL.");
  }

  await connectMongoose();
  await OrganizationModel.findByIdAndUpdate(session.user.organizationId, {
    slackWebhookUrl: webhookUrl || null,
  });

  revalidatePath("/dashboard/settings");
}
