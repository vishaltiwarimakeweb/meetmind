import Link from "next/link";
import SignOutButton from "./SignOutButton";

const navLinkClass =
  "rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white";

export default function Navbar({ userName }: { userName?: string | null }) {
  return (
    <nav className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <Link
          href="/dashboard"
          className="text-lg font-semibold text-zinc-900 dark:text-white"
        >
          MeetMind
        </Link>
        <div className="flex items-center gap-1">
          <Link href="/dashboard" className={navLinkClass}>
            Dashboard
          </Link>
          <Link href="/dashboard/invitations" className={navLinkClass}>
            Invitations
          </Link>
          <Link href="/dashboard/profile" className={navLinkClass}>
            Profile
          </Link>
          <Link href="/dashboard/knowledge-base" className={navLinkClass}>
            Knowledge base
          </Link>
          <Link href="/dashboard/leads" className={navLinkClass}>
            Leads
          </Link>
          <Link href="/dashboard/settings" className={navLinkClass}>
            Settings
          </Link>
          {userName ? (
            <span className="hidden px-2 text-sm text-zinc-400 sm:inline">{userName}</span>
          ) : null}
          <SignOutButton />
        </div>
      </div>
    </nav>
  );
}
