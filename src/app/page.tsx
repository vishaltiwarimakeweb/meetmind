import Link from "next/link";
import { Bot, FileText, Users, Zap } from "lucide-react";

const features = [
  {
    icon: FileText,
    title: "Automatic meeting reports",
    description:
      "Google Meet transcripts are summarized into clear reports with extracted tasks — no manual note-taking.",
  },
  {
    icon: Zap,
    title: "Tracks what's still pending",
    description:
      "Each new report is compared against the last one, so unfinished tasks never get lost between meetings.",
  },
  {
    icon: Bot,
    title: "Ask your meetings questions",
    description:
      "A built-in AI assistant answers questions about past meetings using your organization's own transcripts.",
  },
  {
    icon: Users,
    title: "Built for teams",
    description:
      "Invite your team via email, everyone signs in with Google or GitHub, and reports land in Slack and email automatically.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-white dark:bg-zinc-950">
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          AI meeting reports for teams
        </span>
        <h1 className="mt-6 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl dark:text-white">
          Never lose track of what your meetings decided
        </h1>
        <p className="mt-4 max-w-xl text-lg text-zinc-500 dark:text-zinc-400">
          MeetMind turns your Google Meet transcripts into structured reports, tracks
          pending tasks across meetings, and lets your team ask questions about past
          conversations.
        </p>
        <div className="mt-8 flex gap-3">
          <Link
            href="/signin"
            className="rounded-lg bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Get started
          </Link>
        </div>
      </section>

      <section className="border-t border-zinc-200 bg-zinc-50 px-6 py-20 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-2">
          {features.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <Icon className="h-6 w-6 text-zinc-900 dark:text-white" />
              <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
                {title}
              </h3>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
