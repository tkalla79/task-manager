import OpenAI from "openai";
import { getItemsWithoutSummary, insertSummary, getScrapedItemById } from "./db.js";

let openaiClient = null;

function getClient() {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return null;
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}

/**
 * Summarize a single scraped item using OpenAI GPT
 */
export async function summarizeItem(itemId) {
  const client = getClient();
  if (!client) throw new Error("OPENAI_API_KEY not configured");

  const item = getScrapedItemById(itemId);
  if (!item) throw new Error(`Item ${itemId} not found`);
  if (item.summary) return { itemId, summary: item.summary, cached: true };

  const textToSummarize = item.content || item.title || "";
  if (!textToSummarize.trim()) {
    throw new Error(`Item ${itemId} has no content to summarize`);
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const response = await client.chat.completions.create({
    model,
    messages: [
      {
        role: "system",
        content: "Jesteś asystentem, który tworzy zwięzłe streszczenia artykułów w języku polskim. Streszczenie powinno zawierać kluczowe informacje, być zrozumiałe i mieć 2-4 zdania."
      },
      {
        role: "user",
        content: `Tytuł: ${item.title || "brak"}\n\nTreść:\n${textToSummarize.substring(0, 4000)}\n\nStwórz zwięzłe streszczenie tego artykułu w języku polskim.`
      }
    ],
    max_tokens: 500,
    temperature: 0.3,
  });

  const summary = response.choices[0]?.message?.content?.trim() || "";
  insertSummary(itemId, summary, model);

  return { itemId, summary, model, cached: false };
}

/**
 * Summarize all items that don't have a summary yet
 */
export async function summarizePending(limit = 20) {
  const client = getClient();
  if (!client) throw new Error("OPENAI_API_KEY not configured");

  const items = getItemsWithoutSummary(limit);
  const results = [];

  for (const item of items) {
    try {
      const result = await summarizeItem(item.id);
      results.push(result);
    } catch (err) {
      results.push({ itemId: item.id, error: err.message });
    }
  }

  return results;
}

export function isConfigured() {
  return !!process.env.OPENAI_API_KEY;
}
