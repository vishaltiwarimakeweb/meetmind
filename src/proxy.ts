import { NextResponse } from "next/server";
import { auth } from "@/auth";

// Route protection: unauthenticated visitors are sent to sign in, and
// authenticated users without an organization yet are funneled through
// onboarding before they can reach the dashboard.
export default auth((req) => {
  const isLoggedIn = Boolean(req.auth);
  const organizationId = req.auth?.user?.organizationId ?? null;
  const { pathname } = req.nextUrl;

  const isOnboarding = pathname.startsWith("/onboarding");
  const isDashboard = pathname.startsWith("/dashboard");

  if (!isLoggedIn && (isDashboard || isOnboarding)) {
    return NextResponse.redirect(new URL("/signin", req.nextUrl));
  }

  if (isLoggedIn && isDashboard && !organizationId) {
    return NextResponse.redirect(new URL("/onboarding", req.nextUrl));
  }

  if (isLoggedIn && isOnboarding && organizationId) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }
});

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding/:path*"],
};
