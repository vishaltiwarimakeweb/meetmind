import { type NextRequest, NextResponse } from "next/server";
import { renewAllExpiringDriveWatches } from "@/lib/drive/renew";

// Vercel Cron automatically sends `Authorization: Bearer $CRON_SECRET` —
// this route rejects anything else.
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const renewed = await renewAllExpiringDriveWatches();
  return NextResponse.json({ renewed });
}
