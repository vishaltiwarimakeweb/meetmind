import Link from "next/link";
import { Pencil } from "lucide-react";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel } from "@/models/Organization";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-zinc-400">
        {label}
      </div>
      <div className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">{value}</div>
    </div>
  );
}

export default async function ProfilePage() {
  const session = await auth();
  await connectMongoose();
  const org = session?.user.organizationId
    ? await OrganizationModel.findById(session.user.organizationId).lean()
    : null;

  return (
    <div className="max-w-lg">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Profile</h1>
        <Link
          href="/dashboard/profile/edit"
          className="flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Link>
      </div>
      <div className="mt-6 space-y-4 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <Field label="Name" value={session?.user.name ?? "—"} />
        <Field label="Email" value={session?.user.email ?? "—"} />
        <Field label="Organization" value={org?.name ?? "—"} />
        <Field label="Role" value={session?.user.isManager ? "Manager" : "Member"} />
      </div>
    </div>
  );
}
