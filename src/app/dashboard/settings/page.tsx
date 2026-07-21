import { HardDrive, CheckCircle2, AlertTriangle, MessageSquare } from "lucide-react";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel } from "@/models/Organization";
import { renewDriveWatchIfNeeded } from "@/lib/drive/renew";
import {
  disconnectGoogleDrive,
  setDriveWatchFolderOverride,
  updateSlackWebhook,
} from "./actions";

const DRIVE_ERROR_MESSAGES: Record<string, string> = {
  unauthorized: "Only a manager can connect Google Drive.",
  invalid_state: "The connection attempt expired or was tampered with. Please try again.",
  no_refresh_token: "Google didn't grant offline access. Please try connecting again.",
  connect_failed: "Something went wrong connecting to Google Drive. Please try again.",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ driveConnected?: string; driveError?: string }>;
}) {
  const { driveConnected, driveError } = await searchParams;
  const session = await auth();

  await connectMongoose();
  if (session?.user.organizationId) {
    await renewDriveWatchIfNeeded(session.user.organizationId).catch((error) =>
      console.error("Drive watch renewal check failed:", error)
    );
  }
  const org = session?.user.organizationId
    ? await OrganizationModel.findById(session.user.organizationId).lean()
    : null;

  const isConnected = Boolean(org?.driveRefreshTokenEncrypted);

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Settings</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Connect Google Drive so MeetMind can detect new Meet transcripts automatically, and
        choose where finished reports get delivered.
      </p>

      {driveConnected && (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Google Drive connected successfully.
        </div>
      )}
      {driveError && (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {DRIVE_ERROR_MESSAGES[driveError] ?? "Something went wrong."}
        </div>
      )}

      <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <HardDrive className="h-5 w-5 text-zinc-500" />
          <div>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Google Drive
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {isConnected ? `Connected as ${org?.driveConnectedEmail}` : "Not connected"}
            </div>
          </div>
        </div>

        {!session?.user.isManager ? (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            Only your organization&apos;s manager can manage this connection.
          </p>
        ) : isConnected ? (
          <div className="mt-4 space-y-4">
            <div className="text-sm text-zinc-600 dark:text-zinc-300">
              Watched folder:{" "}
              <span className="font-mono text-xs">
                {org?.driveWatchFolderId ?? "not found — set one below"}
              </span>
            </div>
            <form action={setDriveWatchFolderOverride} className="flex gap-2">
              <input
                name="folderId"
                placeholder="Google Drive folder ID"
                defaultValue={org?.driveWatchFolderId ?? ""}
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <button
                type="submit"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Save
              </button>
            </form>
            <form action={disconnectGoogleDrive}>
              <button
                type="submit"
                className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50"
              >
                Disconnect
              </button>
            </form>
          </div>
        ) : (
          <a
            href="/api/integrations/google-drive/connect"
            className="mt-4 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Connect Google Drive
          </a>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <MessageSquare className="h-5 w-5 text-zinc-500" />
          <div>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Slack notifications
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {org?.slackWebhookUrl ? "Connected" : "Not connected"}
            </div>
          </div>
        </div>

        {!session?.user.isManager ? (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            Only your organization&apos;s manager can manage this integration.
          </p>
        ) : (
          <form action={updateSlackWebhook} className="mt-4 space-y-2">
            <label className="block text-xs text-zinc-500 dark:text-zinc-400">
              Paste a Slack{" "}
              <a
                href="https://api.slack.com/messaging/webhooks"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Incoming Webhook URL
              </a>{" "}
              — new reports will be posted there automatically.
            </label>
            <div className="flex gap-2">
              <input
                name="slackWebhookUrl"
                placeholder="https://hooks.slack.com/services/..."
                defaultValue={org?.slackWebhookUrl ?? ""}
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <button
                type="submit"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Save
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
