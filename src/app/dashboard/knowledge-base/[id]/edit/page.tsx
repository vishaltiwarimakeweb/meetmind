import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { KnowledgeBaseDocModel } from "@/models/KnowledgeBaseDoc";
import { updateKnowledgeBaseDoc } from "../../actions";

export default async function EditKnowledgeBaseDocPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user.isManager) redirect("/dashboard/knowledge-base");

  await connectMongoose();
  const doc = await KnowledgeBaseDocModel.findOne({
    _id: id,
    organizationId: session.user.organizationId,
  }).lean();
  if (!doc) notFound();

  const updateWithId = updateKnowledgeBaseDoc.bind(null, id);

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Edit document</h1>
      <form action={updateWithId} className="mt-6 space-y-3">
        <input
          name="title"
          defaultValue={doc.title}
          required
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        />
        <textarea
          name="content"
          defaultValue={doc.content}
          required
          rows={8}
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        />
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
