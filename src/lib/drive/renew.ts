import type { HydratedDocument } from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel, type Organization } from "@/models/Organization";
import { getDriveClientForOrg, registerDriveWatch, stopDriveWatch } from "./client";

// Drive watch channels expire after at most 7 days — renew once we're
// within a day of expiration so a slow cron run never leaves a gap.
const RENEW_WITHIN_MS = 24 * 60 * 60 * 1000;

async function renewOrgWatch(org: HydratedDocument<Organization>): Promise<boolean> {
  if (!org.driveWatchExpiration) return false;
  if (org.driveWatchExpiration.getTime() - Date.now() > RENEW_WITHIN_MS) return false;

  const drive = getDriveClientForOrg(org);
  const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/drive/webhook`;
  const oldChannelId = org.driveWatchChannelId;
  const oldResourceId = org.driveWatchResourceId;

  const watch = await registerDriveWatch(drive, webhookUrl);
  org.driveWatchChannelId = watch.channelId;
  org.driveWatchResourceId = watch.resourceId;
  org.driveWatchChannelToken = watch.channelToken;
  org.driveWatchExpiration = watch.expiration;
  org.driveChangesPageToken = watch.pageToken;
  await org.save();

  if (oldChannelId && oldResourceId) {
    await stopDriveWatch(drive, oldChannelId, oldResourceId);
  }
  return true;
}

// Called opportunistically (e.g. when a manager loads settings) so a
// connected org's channel doesn't silently expire between cron runs.
export async function renewDriveWatchIfNeeded(orgId: string) {
  await connectMongoose();
  const org = await OrganizationModel.findById(orgId);
  if (!org?.driveRefreshTokenEncrypted) return;
  await renewOrgWatch(org);
}

// Called daily by the Vercel Cron route — the real safety net in case no
// one visits settings for a while.
export async function renewAllExpiringDriveWatches() {
  await connectMongoose();
  const orgs = await OrganizationModel.find({
    driveRefreshTokenEncrypted: { $ne: null },
    driveWatchExpiration: { $lt: new Date(Date.now() + RENEW_WITHIN_MS) },
  });

  let renewed = 0;
  for (const org of orgs) {
    try {
      if (await renewOrgWatch(org)) renewed++;
    } catch (error) {
      console.error(`Failed to renew Drive watch for org ${org._id}:`, error);
    }
  }
  return renewed;
}
