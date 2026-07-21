import { auth } from "@/auth";
import { updateProfile } from "../actions";

export default async function EditProfilePage() {
  const session = await auth();

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Edit profile</h1>
      <form
        action={updateProfile}
        className="mt-6 space-y-4 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div>
          <label className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            Name
          </label>
          <input
            name="name"
            defaultValue={session?.user.name ?? ""}
            minLength={2}
            required
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
        <div>
          <label className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            Email
          </label>
          <div className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {session?.user.email} — managed by your sign-in provider
          </div>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Save changes
        </button>
      </form>
    </div>
  );
}
