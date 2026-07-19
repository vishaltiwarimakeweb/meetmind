import Link from "next/link";
import { FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { ReportModel } from "@/models/Report";

const PAGE_SIZE = 5;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam ?? 1) || 1);

  const session = await auth();
  await connectMongoose();

  const filter = { organizationId: session!.user.organizationId };
  const [reports, total] = await Promise.all([
    ReportModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    ReportModel.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Reports</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Meeting reports for your organization, newest first.
      </p>

      {reports.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 py-20 text-center dark:border-zinc-700">
          <FileText className="h-10 w-10 text-zinc-400" />
          <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">No reports yet</p>
        </div>
      ) : (
        <>
          <ul className="mt-6 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {reports.map((report) => (
              <li key={report._id.toString()}>
                <Link
                  href={`/dashboard/reports/${report._id.toString()}`}
                  className="flex items-center justify-between gap-4 bg-white px-4 py-4 transition-colors hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  <div>
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {new Date(report.createdAt as Date).toLocaleDateString(undefined, {
                        dateStyle: "medium",
                      })}
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-zinc-500 dark:text-zinc-400">
                      {report.summary}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-zinc-400">
                    {report.tasks?.length ?? 0} tasks
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <Link
                href={`/dashboard?page=${page - 1}`}
                aria-disabled={page <= 1}
                className={`flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                  page <= 1
                    ? "pointer-events-none text-zinc-300 dark:text-zinc-700"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </Link>
              <span className="text-zinc-500 dark:text-zinc-400">
                Page {page} of {totalPages}
              </span>
              <Link
                href={`/dashboard?page=${page + 1}`}
                aria-disabled={page >= totalPages}
                className={`flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                  page >= totalPages
                    ? "pointer-events-none text-zinc-300 dark:text-zinc-700"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
