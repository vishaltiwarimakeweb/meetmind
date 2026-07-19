import { randomUUID, randomBytes } from "crypto";
import { google, drive_v3 } from "googleapis";
import { decryptSecret } from "@/lib/crypto/tokenCipher";

const DRIVE_SCOPES = [
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

export function getDriveOAuthClient() {
  return new google.auth.OAuth2(
    process.env.AUTH_GOOGLE_ID,
    process.env.AUTH_GOOGLE_SECRET,
    `${process.env.NEXT_PUBLIC_APP_URL}/api/integrations/google-drive/callback`
  );
}

export function getDriveAuthUrl(state: string) {
  return getDriveOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: DRIVE_SCOPES,
    state,
  });
}

export function getDriveClientForOrg(org: { driveRefreshTokenEncrypted?: string | null }) {
  if (!org.driveRefreshTokenEncrypted) {
    throw new Error("Organization has no connected Google Drive account.");
  }
  const oauth2Client = getDriveOAuthClient();
  oauth2Client.setCredentials({ refresh_token: decryptSecret(org.driveRefreshTokenEncrypted) });
  return google.drive({ version: "v3", auth: oauth2Client });
}

// Google Meet's default transcript destination folder — used as the
// watched folder when a manager doesn't override it.
export async function findMeetRecordingsFolderId(drive: drive_v3.Drive): Promise<string | null> {
  const { data } = await drive.files.list({
    q: "name = 'Meet Recordings' and mimeType = 'application/vnd.google-apps.folder' and trashed = false",
    fields: "files(id, name)",
    pageSize: 1,
  });
  return data.files?.[0]?.id ?? null;
}

export type DriveWatchRegistration = {
  channelId: string;
  channelToken: string;
  resourceId: string;
  pageToken: string;
  expiration: Date;
};

// Registers a Drive "changes" webhook channel. Max lifetime is 7 days —
// callers are responsible for renewing before driveWatchExpiration.
export async function registerDriveWatch(
  drive: drive_v3.Drive,
  webhookUrl: string
): Promise<DriveWatchRegistration> {
  const { data: startTokenData } = await drive.changes.getStartPageToken();
  const startPageToken = startTokenData.startPageToken;
  if (!startPageToken) {
    throw new Error("Could not get a Drive start page token.");
  }

  const channelId = randomUUID();
  const channelToken = randomBytes(16).toString("hex");
  const expirationMs = Date.now() + 7 * 24 * 60 * 60 * 1000;

  const { data: watchData } = await drive.changes.watch({
    pageToken: startPageToken,
    requestBody: {
      id: channelId,
      type: "web_hook",
      address: webhookUrl,
      token: channelToken,
      expiration: String(expirationMs),
    },
  });

  if (!watchData.resourceId) {
    throw new Error("Drive did not return a resourceId for the watch channel.");
  }

  return {
    channelId,
    channelToken,
    resourceId: watchData.resourceId,
    pageToken: startPageToken,
    expiration: new Date(expirationMs),
  };
}

export async function stopDriveWatch(
  drive: drive_v3.Drive,
  channelId: string,
  resourceId: string
) {
  try {
    await drive.channels.stop({ requestBody: { id: channelId, resourceId } });
  } catch {
    // Best-effort: the channel may already be expired or stopped.
  }
}
