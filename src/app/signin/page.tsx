import SignInButtons from "@/components/SignInButtons";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-center text-2xl font-semibold text-zinc-900 dark:text-white">
          Sign in to MeetMind
        </h1>
        <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
          New here? Signing in creates your account — you&apos;ll set up your organization
          next.
        </p>
        <div className="mt-6">
          <SignInButtons callbackUrl={callbackUrl ?? "/dashboard"} />
        </div>
      </div>
    </div>
  );
}
