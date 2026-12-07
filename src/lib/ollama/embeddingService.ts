import { getOllamaProvider } from "./provider";
import { EMBEDDING_MODEL } from "./modelRegistry";

// In-memory only — no DB writes, no file I/O.
// scope param enforces namespace isolation between clients/projects.

export interface EmbedResult {
  model: string;
  scope: string;
  vectors: Float32Array[];
  inputCount: number;
  dimensions: number;
}

/**
 * Embed one or more texts within a named scope.
 * Knowledge base isolation: results are tagged with scope and never mixed.
 */
export async function embedTexts(
  inputs: string | string[],
  scope: string,
  signal?: AbortSignal
): Promise<EmbedResult> {
  const inputArray = Array.isArray(inputs) ? inputs : [inputs];
  const provider = getOllamaProvider();
  const vectors = await provider.embed(inputArray, signal);

  return {
    model: EMBEDDING_MODEL,
    scope,
    vectors,
    inputCount: inputArray.length,
    dimensions: vectors[0]?.length ?? 0,
  };
}

/**
 * Cosine similarity between two equal-length vectors.
 * Returns a value in [-1, 1]; higher = more similar.
 */
export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) throw new Error("向量長度不符");

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Find top-k most similar vectors to a query vector.
 * candidates: array of { text, vector } pairs
 */
export function topKSimilar(
  query: Float32Array,
  candidates: Array<{ text: string; vector: Float32Array }>,
  k = 5
): Array<{ text: string; similarity: number }> {
  return candidates
    .map(({ text, vector }) => ({ text, similarity: cosineSimilarity(query, vector) }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, k);
}
