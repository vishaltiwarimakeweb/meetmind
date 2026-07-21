import { embed, embedMany } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { Types } from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import { EmbeddingModel } from "@/models/Embedding";

const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
// 1536-dimension embeddings — must match numDimensions on the Atlas Vector
// Search index (see docs/HOW_IT_WORKS.md for the index definition).
const embeddingModel = openai.embedding("text-embedding-3-small");

const CHUNK_SIZE = 1500;
const CHUNK_OVERLAP = 200;

function chunkText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const chunks: string[] = [];
  let start = 0;
  while (start < trimmed.length) {
    const end = Math.min(start + CHUNK_SIZE, trimmed.length);
    chunks.push(trimmed.slice(start, end));
    if (end === trimmed.length) break;
    start = end - CHUNK_OVERLAP;
  }
  return chunks;
}

export type EmbeddingSourceType = "transcript" | "report" | "knowledgeBaseDoc";

// Chunks the given text, embeds every chunk, and stores them in the shared
// Embedding collection so it can be found by org-scoped vector search.
export async function embedAndStore(params: {
  organizationId: string;
  sourceType: EmbeddingSourceType;
  sourceId: string;
  text: string;
}) {
  const chunks = chunkText(params.text);
  if (chunks.length === 0) return;

  const { embeddings } = await embedMany({ model: embeddingModel, values: chunks });

  await connectMongoose();
  await EmbeddingModel.insertMany(
    chunks.map((chunkText, i) => ({
      organizationId: params.organizationId,
      sourceType: params.sourceType,
      sourceId: params.sourceId,
      chunkText,
      vector: embeddings[i],
    }))
  );
}

// Used before re-embedding an edited/deleted source (e.g. a KnowledgeBaseDoc
// update) so stale chunks don't linger in vector search results.
export async function deleteEmbeddingsForSource(sourceId: string) {
  await connectMongoose();
  await EmbeddingModel.deleteMany({ sourceId });
}

export type SimilarChunk = {
  chunkText: string;
  sourceType: EmbeddingSourceType;
  sourceId: string;
  score: number;
};

// Org-scoped (and optionally sourceType-scoped) semantic search over the
// Embedding collection via Atlas Vector Search.
export async function searchSimilarChunks(params: {
  organizationId: string;
  query: string;
  sourceTypes?: EmbeddingSourceType[];
  limit?: number;
}): Promise<SimilarChunk[]> {
  const { embedding: queryVector } = await embed({ model: embeddingModel, value: params.query });

  await connectMongoose();
  const filter: Record<string, unknown> = {
    organizationId: new Types.ObjectId(params.organizationId),
  };
  if (params.sourceTypes?.length) {
    filter.sourceType = { $in: params.sourceTypes };
  }

  const limit = params.limit ?? 6;
  return EmbeddingModel.aggregate([
    {
      $vectorSearch: {
        index: "embedding_vector_index",
        path: "vector",
        queryVector,
        numCandidates: limit * 15,
        limit,
        filter,
      },
    },
    {
      $project: {
        _id: 0,
        chunkText: 1,
        sourceType: 1,
        sourceId: 1,
        score: { $meta: "vectorSearchScore" },
      },
    },
  ]);
}
