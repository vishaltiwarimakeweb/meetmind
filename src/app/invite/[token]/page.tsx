import { connectMongoose } from "@/lib/db/mongoose";
import { InvitationModel } from "@/models/Invitation";
import { OrganizationModel } from "@/models/Organization";
import SignInButtons from "@/components/SignInButtons";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  await connectMongoose();
  const invitation = await InvitationModel.findOne({
    token,
    status: "pending",
    expiresAt: { $gt: new Date() },
  }).lean();

  const org = invitation
    ? await OrganizationModel.findById(invitation.organizationId).lean()
    : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {invitation && org ? (
          <>
            <h1 className="text-center text-2xl font-semibold text-zinc-900 dark:text-white">
              Join {org.name}
            </h1>
            <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Sign in with <strong>{invitation.email}</strong> to accept this invitation.
            </p>
            <div className="mt-6">
              <SignInButtons callbackUrl="/onboarding" />
            </div>
          </>
        ) : (
          <>
            <h1 className="text-center text-2xl font-semibold text-zinc-900 dark:text-white">
              Invitation not found
            </h1>
            <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
              This invitation link is invalid or has expired. Ask your organization&apos;s
              manager to send a new one.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
