"use server";

import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { MessageModel } from "@/models/Message";
import { searchSimilarChunks } from "@/lib/ai/embeddings";
import { generateTextWithFallback } from "@/lib/ai/providers";

const SYSTEM_PROMPT = `You are MeetMind's assistant for a work team. Answer the user's question using ONLY
the meeting excerpts provided as context below. If the context doesn't contain the answer, say you don't
have that information from past meetings — never make anything up.`;

function dashboardSessionId(userId: string) {
  return `dashboard:${userId}`;
}

export type AssistantMessage = {
  id: string;
  content: string;
  sentBy: "user" | "assistant";
};

export async function getAssistantHistory(): Promise<AssistantMessage[]> {
  const session = await auth();
  if (!session?.user?.organizationId) return [];

  await connectMongoose();
  const messages = await MessageModel.find({
    sessionId: dashboardSessionId(session.user.id),
  })
    .sort({ createdAt: 1 })
    .limit(50)
    .lean();

  return messages.map((message) => ({
    id: message._id.toString(),
    content: message.content,
    sentBy: message.sentBy as "user" | "assistant",
  }));
}

export async function askAssistant(question: string): Promise<string> {
  const session = await auth();
  if (!session?.user?.organizationId) {
    throw new Error("You must be signed in to an organization to use the assistant.");
  }

  const trimmed = question.trim();
  if (!trimmed) {
    throw new Error("Ask a question first.");
  }

  const organizationId = session.user.organizationId;
  const sessionId = dashboardSessionId(session.user.id);

  await connectMongoose();
  await MessageModel.create({
    organizationId,
    forUser: session.user.id,
    sessionId,
    content: trimmed,
    sentBy: "user",
  });

  const chunks = await searchSimilarChunks({
    organizationId,
    query: trimmed,
    sourceTypes: ["transcript", "report"],
  });

  const context = chunks.length
    ? chunks.map((chunk, i) => `[Excerpt ${i + 1}]\n${chunk.chunkText}`).join("\n\n")
    : "No relevant meeting excerpts were found.";

  const answer = await generateTextWithFallback({
    system: SYSTEM_PROMPT,
    prompt: `Context from past meetings:\n${context}\n\nQuestion: ${trimmed}`,
  });

  await MessageModel.create({
    organizationId,
    forUser: session.user.id,
    sessionId,
    content: answer,
    sentBy: "assistant",
  });

  return answer;
}
