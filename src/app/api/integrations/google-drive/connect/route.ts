import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { auth } from "@/auth";
import { getDriveAuthUrl } from "@/lib/drive/client";

// Only managers may connect a Drive account — verified server-side here,
// not just hidden in the UI.
export async function GET() {
  const session = await auth();
  if (!session?.user?.isManager || !session.user.organizationId) {
    return NextResponse.json(
      { error: "Only an organization manager can connect Google Drive." },
      { status: 403 }
    );
  }

  const state = randomBytes(16).toString("hex");
  const response = NextResponse.redirect(getDriveAuthUrl(state));
  response.cookies.set("drive_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return response;
}
