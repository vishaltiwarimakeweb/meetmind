import { redirect } from "next/navigation";
import { auth } from "@/auth";
import Navbar from "@/components/Navbar";
import ChatWidget from "@/components/ChatWidget";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Defense in depth: proxy.ts already redirects unauthenticated/org-less
  // visitors away from /dashboard, but every protected surface re-checks
  // server-side per the project's authorization testing rule.
  const session = await auth();
  if (!session?.user) redirect("/signin");
  if (!session.user.organizationId) redirect("/onboarding");

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      <Navbar userName={session.user.name} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
      <ChatWidget />
    </div>
  );
}
