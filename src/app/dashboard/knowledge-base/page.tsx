import Link from "next/link";
import { BookOpen, Pencil, Trash2 } from "lucide-react";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { KnowledgeBaseDocModel } from "@/models/KnowledgeBaseDoc";
import { OrganizationModel } from "@/models/Organization";
import { createKnowledgeBaseDoc, deleteKnowledgeBaseDoc } from "./actions";

export default async function KnowledgeBasePage() {
  const session = await auth();
  await connectMongoose();

  const [docs, org] = await Promise.all([
    KnowledgeBaseDocModel.find({ organizationId: session!.user.organizationId })
      .sort({ createdAt: -1 })
      .lean(),
    OrganizationModel.findById(session!.user.organizationId).lean(),
  ]);

  const embedSnippet = org
    ? `<script src="${process.env.NEXT_PUBLIC_APP_URL}/widget.js" data-widget-key="${org.widgetKey}"></script>`
    : "";

  return (
    <div>
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Knowledge base</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Public content your website chat widget answers from — never your internal meeting
        transcripts or reports.
      </p>

      {session!.user.isManager && (
        <div className="mt-4 rounded-lg bg-zinc-100 px-4 py-3 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          Embed on your website:
          <pre className="mt-1 overflow-x-auto rounded bg-zinc-900 px-3 py-2 text-zinc-100 dark:bg-black">
            {embedSnippet}
          </pre>
        </div>
      )}

      {session!.user.isManager && (
        <form
          action={createKnowledgeBaseDoc}
          className="mt-6 space-y-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <input
            name="title"
            placeholder="Title (e.g. Pricing, Refund policy)"
            required
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <textarea
            name="content"
            placeholder="Content the widget can answer from…"
            required
            rows={4}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Add document
          </button>
        </form>
      )}

      <div className="mt-8 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        {docs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <BookOpen className="h-8 w-8 text-zinc-400" />
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
              No knowledge base documents yet
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {docs.map((doc) => (
              <li
                key={doc._id.toString()}
                className="flex items-start justify-between gap-4 bg-white px-4 py-4 dark:bg-zinc-900"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {doc.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">
                    {doc.content}
                  </p>
                </div>
                {session!.user.isManager && (
                  <div className="flex shrink-0 items-center gap-1">
                    <Link
                      href={`/dashboard/knowledge-base/${doc._id.toString()}/edit`}
                      aria-label="Edit"
                      className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <form action={deleteKnowledgeBaseDoc}>
                      <input type="hidden" name="id" value={doc._id.toString()} />
                      <button
                        type="submit"
                        aria-label="Delete"
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
