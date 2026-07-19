import { generateObject } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { z } from "zod";

const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
const gemini = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

// Fallback order per PRE_BUILD_PLAN.md: OpenAI -> Gemini -> Groq.
const FALLBACK_MODELS = [
  { name: "openai", model: openai("gpt-5") },
  { name: "gemini", model: gemini("gemini-2.5-flash") },
  { name: "groq", model: groq("moonshotai/kimi-k2-instruct-0905") },
];

// Generates schema-validated JSON, trying each provider in order and
// falling through to the next on failure. No tool-calling — the model only
// answers/extracts from the prompt it's given.
export async function generateWithFallback<T>({
  schema,
  system,
  prompt,
}: {
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
}): Promise<T> {
  let lastError: unknown;

  for (const { name, model } of FALLBACK_MODELS) {
    try {
      const { object } = await generateObject({ model, schema, system, prompt });
      return object;
    } catch (error) {
      console.error(`LLM provider "${name}" failed, trying next:`, error);
      lastError = error;
    }
  }

  throw new Error(`All LLM providers failed. Last error: ${String(lastError)}`);
}
