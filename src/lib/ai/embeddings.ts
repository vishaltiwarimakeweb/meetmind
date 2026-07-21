import { embed, embedMany } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { Types } from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import { EmbeddingModel } from "@/models/Embedding";

const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
const gemini = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });

// Every provider is forced to this dimension so vectors stay compatible
// with the single shared Atlas Vector Search index (numDimensions: 1536 —
// see docs/HOW_IT_WORKS.md for the index definition). Groq has no
// embedding models, so unlike the text-generation fallback chain in
// providers.ts, this one only has two providers.
const EMBEDDING_DIMENSIONS = 1536;

const EMBEDDING_MODELS = [
  {
    name: "openai",
    model: openai.embedding("text-embedding-3-small"),
    providerOptions: undefined as Parameters<typeof embed>[0]["providerOptions"],
  },
  {
    name: "gemini",
    model: gemini.embedding("gemini-embedding-001"),
    providerOptions: { google: { outputDimensionality: EMBEDDING_DIMENSIONS } },
  },
];

// Gemini's default embedding is 3072-dim; a provider returning the wrong
// size would silently corrupt the shared index rather than erroring at
// query time, so this fails loudly instead.
function assertDimensions(vector: number[], providerName: string) {
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Embedding provider "${providerName}" returned a ${vector.length}-dimension vector, ` +
        `expected ${EMBEDDING_DIMENSIONS}. Refusing to use it against the shared vector index.`
    );
  }
}

async function embedOneWithFallback(value: string): Promise<number[]> {
  let lastError: unknown;
  for (const { name, model, providerOptions } of EMBEDDING_MODELS) {
    try {
      const { embedding } = await embed({ model, value, providerOptions });
      assertDimensions(embedding, name);
      return embedding;
    } catch (error) {
      console.error(`Embedding provider "${name}" failed, trying next:`, error);
      lastError = error;
    }
  }
  throw new Error(`All embedding providers failed. Last error: ${String(lastError)}`);
}

async function embedManyWithFallback(values: string[]): Promise<number[][]> {
  let lastError: unknown;
  for (const { name, model, providerOptions } of EMBEDDING_MODELS) {
    try {
      const { embeddings } = await embedMany({ model, values, providerOptions });
      embeddings.forEach((vector) => assertDimensions(vector, name));
      return embeddings;
    } catch (error) {
      console.error(`Embedding provider "${name}" failed, trying next:`, error);
      lastError = error;
    }
  }
  throw new Error(`All embedding providers failed. Last error: ${String(lastError)}`);
}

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

  const embeddings = await embedManyWithFallback(chunks);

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
  const queryVector = await embedOneWithFallback(params.query);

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
