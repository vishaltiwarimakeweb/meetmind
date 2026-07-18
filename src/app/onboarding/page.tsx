import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { InvitationModel } from "@/models/Invitation";
import { OrganizationModel } from "@/models/Organization";
import { createOrganization, acceptInvitation } from "./actions";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  if (session.user.organizationId) redirect("/dashboard");

  await connectMongoose();
  const pendingInvitation = await InvitationModel.findOne({
    email: session.user.email,
    status: "pending",
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();

  const invitedOrg = pendingInvitation
    ? await OrganizationModel.findById(pendingInvitation.organizationId).lean()
    : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {pendingInvitation && invitedOrg ? (
          <>
            <h1 className="text-center text-2xl font-semibold text-zinc-900 dark:text-white">
              Join {invitedOrg.name}
            </h1>
            <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
              You were invited to this organization as {session.user.email}.
            </p>
            <form action={acceptInvitation} className="mt-6">
              <input
                type="hidden"
                name="invitationId"
                value={pendingInvitation._id.toString()}
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Join {invitedOrg.name}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-center text-2xl font-semibold text-zinc-900 dark:text-white">
              Create your organization
            </h1>
            <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
              You&apos;ll be the manager and can invite your team next.
            </p>
            <form action={createOrganization} className="mt-6 flex flex-col gap-3">
              <input
                name="name"
                placeholder="Organization name"
                minLength={5}
                required
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Create organization
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
