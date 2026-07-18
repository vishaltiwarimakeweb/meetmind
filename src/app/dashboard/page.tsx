import { FileText } from "lucide-react";

export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Reports</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Meeting reports for your organization will appear here once transcripts start
        coming in.
      </p>
      <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 py-20 text-center dark:border-zinc-700">
        <FileText className="h-10 w-10 text-zinc-400" />
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">No reports yet</p>
      </div>
    </div>
  );
}
