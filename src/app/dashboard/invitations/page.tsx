import { Mail } from "lucide-react";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { InvitationModel } from "@/models/Invitation";
import { createInvitation } from "./actions";

const statusStyles: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400",
  accepted: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400",
  expired: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
};

export default async function InvitationsPage() {
  const session = await auth();
  await connectMongoose();
  const invitations = await InvitationModel.find({
    organizationId: session!.user.organizationId,
  })
    .sort({ createdAt: -1 })
    .lean();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Invitations</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Invite teammates to join your organization.
      </p>

      {session!.user.isManager && (
        <form
          action={createInvitation}
          className="mt-6 flex max-w-md gap-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <input
            type="email"
            name="email"
            placeholder="teammate@company.com"
            required
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Send invite
          </button>
        </form>
      )}

      <div className="mt-8 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        {invitations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Mail className="h-8 w-8 text-zinc-400" />
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
              No invitations sent yet
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {invitations.map((invitation) => (
              <li
                key={invitation._id.toString()}
                className="flex items-center justify-between bg-white px-4 py-3 dark:bg-zinc-900"
              >
                <span className="text-sm text-zinc-900 dark:text-zinc-100">
                  {invitation.email}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusStyles[invitation.status ?? "pending"]}`}
                >
                  {invitation.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
