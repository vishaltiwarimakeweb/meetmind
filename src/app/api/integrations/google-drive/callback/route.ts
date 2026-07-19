import { type NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel } from "@/models/Organization";
import { encryptSecret } from "@/lib/crypto/tokenCipher";
import { getDriveOAuthClient, findMeetRecordingsFolderId, registerDriveWatch } from "@/lib/drive/client";

export async function GET(request: NextRequest) {
  const redirectTo = new URL("/dashboard/settings", request.url);
  const session = await auth();

  if (!session?.user?.isManager || !session.user.organizationId) {
    redirectTo.searchParams.set("driveError", "unauthorized");
    return NextResponse.redirect(redirectTo);
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get("drive_oauth_state")?.value;

  if (!code || !state || !storedState || state !== storedState) {
    redirectTo.searchParams.set("driveError", "invalid_state");
    return NextResponse.redirect(redirectTo);
  }

  try {
    const oauth2Client = getDriveOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.refresh_token) {
      redirectTo.searchParams.set("driveError", "no_refresh_token");
      return NextResponse.redirect(redirectTo);
    }
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
    const { data: userInfo } = await oauth2.userinfo.get();

    const drive = google.drive({ version: "v3", auth: oauth2Client });
    const folderId = await findMeetRecordingsFolderId(drive);
    const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/drive/webhook`;
    const watch = await registerDriveWatch(drive, webhookUrl);

    await connectMongoose();
    await OrganizationModel.findByIdAndUpdate(session.user.organizationId, {
      driveConnectedEmail: userInfo.email ?? null,
      driveRefreshTokenEncrypted: encryptSecret(tokens.refresh_token),
      driveWatchFolderId: folderId,
      driveChangesPageToken: watch.pageToken,
      driveWatchChannelId: watch.channelId,
      driveWatchResourceId: watch.resourceId,
      driveWatchChannelToken: watch.channelToken,
      driveWatchExpiration: watch.expiration,
    });

    redirectTo.searchParams.set("driveConnected", "1");
    const response = NextResponse.redirect(redirectTo);
    response.cookies.delete("drive_oauth_state");
    return response;
  } catch (error) {
    console.error("Google Drive connect failed:", error);
    redirectTo.searchParams.set("driveError", "connect_failed");
    return NextResponse.redirect(redirectTo);
  }
}
