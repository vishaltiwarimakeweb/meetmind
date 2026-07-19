import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle } from "lucide-react";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { ReportModel } from "@/models/Report";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();

  await connectMongoose();
  // Scoped to the caller's organization — prevents viewing another org's
  // report by guessing/enumerating IDs.
  const report = await ReportModel.findOne({
    _id: id,
    organizationId: session!.user.organizationId,
  }).lean();

  if (!report) notFound();

  return (
    <div className="max-w-2xl">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back to reports
      </Link>

      <h1 className="mt-4 text-2xl font-semibold text-zinc-900 dark:text-white">
        {new Date(report.createdAt as Date).toLocaleDateString(undefined, { dateStyle: "full" })}
      </h1>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Summary</h2>
        <p className="mt-2 whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">
          {report.summary}
        </p>
      </section>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">Tasks</h2>
        <ul className="mt-3 space-y-2">
          {report.tasks?.length ? (
            report.tasks.map((task, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                {task.status === "completed" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                )}
                <span
                  className={
                    task.status === "completed"
                      ? "text-zinc-400 line-through"
                      : "text-zinc-700 dark:text-zinc-300"
                  }
                >
                  {task.description}
                </span>
              </li>
            ))
          ) : (
            <li className="text-sm text-zinc-400">No tasks extracted from this meeting.</li>
          )}
        </ul>
      </section>

      {report.pendingTasksFromPrevious?.length ? (
        <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900/50 dark:bg-amber-900/20">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
            Still pending from earlier meetings
          </h2>
          <ul className="mt-3 space-y-2">
            {report.pendingTasksFromPrevious.map((task, i) => (
              <li key={i} className="text-sm text-amber-800 dark:text-amber-300">
                {task.description}{" "}
                <span className="text-xs text-amber-600 dark:text-amber-500">
                  (since {new Date(task.sinceDate as Date).toLocaleDateString()})
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
