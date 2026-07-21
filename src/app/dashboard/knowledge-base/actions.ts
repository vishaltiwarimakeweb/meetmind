"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { KnowledgeBaseDocModel } from "@/models/KnowledgeBaseDoc";
import { embedAndStore, deleteEmbeddingsForSource } from "@/lib/ai/embeddings";

async function requireManager() {
  const session = await auth();
  if (!session?.user?.isManager || !session.user.organizationId) {
    throw new Error("Only managers can manage the knowledge base.");
  }
  // Narrow organizationId from `string | null` to `string` for callers.
  return { ...session, user: { ...session.user, organizationId: session.user.organizationId } };
}

export async function createKnowledgeBaseDoc(formData: FormData) {
  const session = await requireManager();

  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  if (!title || !content) {
    throw new Error("Title and content are required.");
  }

  await connectMongoose();
  const doc = await KnowledgeBaseDocModel.create({
    organizationId: session.user.organizationId,
    title,
    content,
  });

  try {
    await embedAndStore({
      organizationId: session.user.organizationId,
      sourceType: "knowledgeBaseDoc",
      sourceId: doc._id.toString(),
      text: `${title}\n\n${content}`,
    });
  } catch (error) {
    console.error(`Embedding failed for knowledge base doc ${doc._id}:`, error);
  }

  revalidatePath("/dashboard/knowledge-base");
  redirect("/dashboard/knowledge-base");
}

export async function updateKnowledgeBaseDoc(id: string, formData: FormData) {
  const session = await requireManager();

  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  if (!title || !content) {
    throw new Error("Title and content are required.");
  }

  await connectMongoose();
  const doc = await KnowledgeBaseDocModel.findOneAndUpdate(
    { _id: id, organizationId: session.user.organizationId },
    { title, content }
  );
  if (!doc) {
    throw new Error("Knowledge base document not found.");
  }

  try {
    await deleteEmbeddingsForSource(id);
    await embedAndStore({
      organizationId: session.user.organizationId,
      sourceType: "knowledgeBaseDoc",
      sourceId: id,
      text: `${title}\n\n${content}`,
    });
  } catch (error) {
    console.error(`Re-embedding failed for knowledge base doc ${id}:`, error);
  }

  revalidatePath("/dashboard/knowledge-base");
  redirect("/dashboard/knowledge-base");
}

export async function deleteKnowledgeBaseDoc(formData: FormData) {
  const session = await requireManager();
  const id = String(formData.get("id") ?? "");

  await connectMongoose();
  await KnowledgeBaseDocModel.deleteOne({ _id: id, organizationId: session.user.organizationId });

  try {
    await deleteEmbeddingsForSource(id);
  } catch (error) {
    console.error(`Failed to delete embeddings for knowledge base doc ${id}:`, error);
  }

  revalidatePath("/dashboard/knowledge-base");
}
