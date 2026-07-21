import { type NextRequest, NextResponse } from "next/server";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel } from "@/models/Organization";
import { MessageModel } from "@/models/Message";
import { searchSimilarChunks } from "@/lib/ai/embeddings";
import { generateTextWithFallback } from "@/lib/ai/providers";

// Embedded on arbitrary organization websites, so this route is public (no
// session) and needs CORS open to any origin. Authorization instead comes
// from the organization's widgetKey — never trust the caller's origin.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const SYSTEM_PROMPT = `You are a helpful assistant embedded on a company's public website. Answer the
visitor's question using ONLY the knowledge base excerpts provided as context below. If the context doesn't
contain the answer, say you don't have that information and suggest contacting the company directly. Never
reference internal meetings, transcripts, or reports — you only ever have access to public knowledge base
content, nothing else exists for you to leak.`;

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const widgetKey = String(body.widgetKey ?? "");
    const sessionId = String(body.sessionId ?? "");
    const message = String(body.message ?? "").trim();

    if (!widgetKey || !sessionId || !message) {
      return NextResponse.json(
        { error: "widgetKey, sessionId, and message are required." },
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

    await MessageModel.create({
      organizationId: org._id,
      forUser: null,
      sessionId,
      content: message,
      sentBy: "user",
    });

    // Scoped to knowledgeBaseDoc only — this is the isolation boundary that
    // keeps internal transcripts/reports unreachable from the public widget.
    const chunks = await searchSimilarChunks({
      organizationId: org._id.toString(),
      query: message,
      sourceTypes: ["knowledgeBaseDoc"],
    });

    const context = chunks.length
      ? chunks.map((chunk, i) => `[Excerpt ${i + 1}]\n${chunk.chunkText}`).join("\n\n")
      : "No relevant knowledge base content was found.";

    const answer = await generateTextWithFallback({
      system: SYSTEM_PROMPT,
      prompt: `Knowledge base context:\n${context}\n\nVisitor question: ${message}`,
    });

    await MessageModel.create({
      organizationId: org._id,
      forUser: null,
      sessionId,
      content: answer,
      sentBy: "assistant",
    });

    return NextResponse.json({ reply: answer }, { headers: CORS_HEADERS });
  } catch (error) {
    console.error("Widget chat failed:", error);
    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
