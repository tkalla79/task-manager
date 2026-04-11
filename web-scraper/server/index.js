import express from "express";
import cors from "cors";
import {
  getAllSources, getSourceById, createSource, updateSource,
  deleteSource, freezeSource, unfreezeSource,
  getScrapedItemsBySource, getAllScrapedItems, getScrapedItemById,
  getStats, getItemsWithoutSummary,
} from "./db.js";
import { scrapeSource, scrapeUrl } from "./scraper.js";
import { summarizeItem, summarizePending, isConfigured } from "./summarizer.js";
import { scheduleSource, unscheduleSource, initScheduler, getSchedulerStatus } from "./scheduler.js";

const app = express();
const PORT = process.env.SCRAPER_PORT || 3001;

app.use(cors());
app.use(express.json());

// ──────────────────────────────────────────────
// Health & Stats
// ──────────────────────────────────────────────
app.get("/api/scraper/health", (req, res) => {
  res.json({ ok: true, openai: isConfigured(), scheduler: getSchedulerStatus() });
});

app.get("/api/scraper/stats", (req, res) => {
  try {
    res.json(getStats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────
// Sources CRUD
// ──────────────────────────────────────────────
app.get("/api/scraper/sources", (req, res) => {
  try {
    const sources = getAllSources();
    res.json(sources);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/scraper/sources/:id", (req, res) => {
  try {
    const source = getSourceById(Number(req.params.id));
    if (!source) return res.status(404).json({ error: "Source not found" });
    res.json(source);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/scraper/sources", (req, res) => {
  try {
    const { url, name, schedule_type, schedule_date, schedule_time, schedule_days, interval_hours, cron_expression } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });
    const source = createSource({ url, name, schedule_type, schedule_date, schedule_time, schedule_days, interval_hours, cron_expression });
    // Schedule if needed
    if (source.schedule_type !== "manual") {
      scheduleSource(source);
    }
    res.status(201).json(source);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/scraper/sources/:id", (req, res) => {
  try {
    const id = Number(req.params.id);
    const source = updateSource(id, req.body);
    if (!source) return res.status(404).json({ error: "Source not found" });
    // Re-schedule
    if (source.schedule_type !== "manual" && source.status === "active") {
      scheduleSource(source);
    } else {
      unscheduleSource(id);
    }
    res.json(source);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/scraper/sources/:id", (req, res) => {
  try {
    const id = Number(req.params.id);
    unscheduleSource(id);
    deleteSource(id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Freeze / Unfreeze
app.post("/api/scraper/sources/:id/freeze", (req, res) => {
  try {
    const id = Number(req.params.id);
    freezeSource(id);
    unscheduleSource(id);
    const source = getSourceById(id);
    res.json(source);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/scraper/sources/:id/unfreeze", (req, res) => {
  try {
    const id = Number(req.params.id);
    unfreezeSource(id);
    const source = getSourceById(id);
    if (source.schedule_type !== "manual") {
      scheduleSource(source);
    }
    res.json(source);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────
// Scraping
// ──────────────────────────────────────────────
app.post("/api/scraper/sources/:id/scrape", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await scrapeSource(id);

    // Auto-summarize if OpenAI is configured
    if (isConfigured() && result.insertedIds.length > 0) {
      const summaries = await summarizePending(result.insertedIds.length);
      result.summaries = summaries;
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Preview scrape (don't save to DB)
app.post("/api/scraper/preview", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });
    const items = await scrapeUrl(url);
    res.json({ url, items, count: items.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────
// Scraped items
// ──────────────────────────────────────────────
app.get("/api/scraper/items", (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 200, 1000);
    const offset = Number(req.query.offset) || 0;
    const items = getAllScrapedItems(limit, offset);
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/scraper/sources/:id/items", (req, res) => {
  try {
    const sourceId = Number(req.params.id);
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;
    const items = getScrapedItemsBySource(sourceId, limit, offset);
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/scraper/items/:id", (req, res) => {
  try {
    const item = getScrapedItemById(Number(req.params.id));
    if (!item) return res.status(404).json({ error: "Item not found" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────
// Summarization
// ──────────────────────────────────────────────
app.post("/api/scraper/items/:id/summarize", async (req, res) => {
  try {
    const result = await summarizeItem(Number(req.params.id));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/scraper/summarize-pending", async (req, res) => {
  try {
    const limit = Number(req.body.limit) || 20;
    const results = await summarizePending(limit);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/scraper/openai-status", (req, res) => {
  res.json({ configured: isConfigured() });
});

// ──────────────────────────────────────────────
// Start server
// ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`[Scraper Server] Running on http://localhost:${PORT}`);
  initScheduler();
});
