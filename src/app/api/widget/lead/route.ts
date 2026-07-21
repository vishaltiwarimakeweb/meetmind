import { type NextRequest, NextResponse } from "next/server";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel } from "@/models/Organization";
import { LeadModel } from "@/models/Lead";

// Same public/CORS/widgetKey-auth shape as /api/widget/chat — see that
// route for why (embedded on arbitrary third-party origins, no session).
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const widgetKey = String(body.widgetKey ?? "");
    const sessionId = String(body.sessionId ?? "");
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();

    if (!widgetKey || !name || !email) {
      return NextResponse.json(
        { error: "name and email are required." },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "That doesn't look like a valid email." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    await connectMongoose();
    const org = await OrganizationModel.findOne({ widgetKey });
    if (!org) {
      return NextResponse.json(
        { error: "Invalid widget key." },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    await LeadModel.create({
      organizationId: org._id,
      name,
      email,
      sourceSessionId: sessionId || null,
    });

    return NextResponse.json({ ok: true }, { headers: CORS_HEADERS });
  } catch (error) {
    console.error("Widget lead capture failed:", error);
    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
