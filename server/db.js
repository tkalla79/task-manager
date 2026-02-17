import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "..", "scraper.db");

const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent access
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ──────────────────────────────────────────────
// Schema
// ──────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active'  CHECK(status IN ('active','frozen','deleted')),
    -- schedule fields
    cron_expression TEXT DEFAULT NULL,
    schedule_type TEXT DEFAULT 'manual' CHECK(schedule_type IN ('manual','once','recurring')),
    schedule_date TEXT DEFAULT NULL,
    schedule_time TEXT DEFAULT '08:00',
    schedule_days TEXT DEFAULT NULL,
    interval_hours INTEGER DEFAULT NULL,
    last_scraped_at TEXT DEFAULT NULL,
    next_run_at TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scraped_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER NOT NULL,
    title TEXT,
    link TEXT,
    content TEXT,
    scraped_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS summaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scraped_item_id INTEGER NOT NULL UNIQUE,
    summary TEXT NOT NULL,
    model TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (scraped_item_id) REFERENCES scraped_items(id) ON DELETE CASCADE
  );
`);

// ──────────────────────────────────────────────
// Source CRUD
// ──────────────────────────────────────────────
export const getAllSources = () =>
  db.prepare("SELECT * FROM sources WHERE status != 'deleted' ORDER BY created_at DESC").all();

export const getSourceById = (id) =>
  db.prepare("SELECT * FROM sources WHERE id = ?").get(id);

export const createSource = ({ url, name, schedule_type, schedule_date, schedule_time, schedule_days, interval_hours, cron_expression }) => {
  const stmt = db.prepare(`
    INSERT INTO sources (url, name, schedule_type, schedule_date, schedule_time, schedule_days, interval_hours, cron_expression)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(url, name || url, schedule_type || "manual", schedule_date || null, schedule_time || "08:00", schedule_days || null, interval_hours || null, cron_expression || null);
  return getSourceById(info.lastInsertRowid);
};

export const updateSource = (id, fields) => {
  const allowed = ["url", "name", "status", "schedule_type", "schedule_date", "schedule_time", "schedule_days", "interval_hours", "cron_expression", "next_run_at"];
  const updates = [];
  const values = [];
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      updates.push(`${key} = ?`);
      values.push(fields[key]);
    }
  }
  if (updates.length === 0) return getSourceById(id);
  updates.push("updated_at = datetime('now')");
  values.push(id);
  db.prepare(`UPDATE sources SET ${updates.join(", ")} WHERE id = ?`).run(...values);
  return getSourceById(id);
};

export const deleteSource = (id) => {
  db.prepare("UPDATE sources SET status = 'deleted', updated_at = datetime('now') WHERE id = ?").run(id);
};

export const freezeSource = (id) => {
  db.prepare("UPDATE sources SET status = 'frozen', updated_at = datetime('now') WHERE id = ?").run(id);
};

export const unfreezeSource = (id) => {
  db.prepare("UPDATE sources SET status = 'active', updated_at = datetime('now') WHERE id = ?").run(id);
};

export const markScraped = (id) => {
  db.prepare("UPDATE sources SET last_scraped_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(id);
};

// ──────────────────────────────────────────────
// Scraped items
// ──────────────────────────────────────────────
export const insertScrapedItems = (sourceId, items) => {
  const stmt = db.prepare("INSERT INTO scraped_items (source_id, title, link, content) VALUES (?, ?, ?, ?)");
  const insertMany = db.transaction((rows) => {
    const ids = [];
    for (const row of rows) {
      const info = stmt.run(sourceId, row.title || null, row.link || null, row.content || null);
      ids.push(info.lastInsertRowid);
    }
    return ids;
  });
  return insertMany(items);
};

export const getScrapedItemsBySource = (sourceId, limit = 100, offset = 0) =>
  db.prepare(`
    SELECT si.*, s.summary, s.model as summary_model, s.created_at as summary_date
    FROM scraped_items si
    LEFT JOIN summaries s ON s.scraped_item_id = si.id
    WHERE si.source_id = ?
    ORDER BY si.scraped_at DESC
    LIMIT ? OFFSET ?
  `).all(sourceId, limit, offset);

export const getAllScrapedItems = (limit = 200, offset = 0) =>
  db.prepare(`
    SELECT si.*, src.url as source_url, src.name as source_name,
           s.summary, s.model as summary_model, s.created_at as summary_date
    FROM scraped_items si
    JOIN sources src ON src.id = si.source_id
    LEFT JOIN summaries s ON s.scraped_item_id = si.id
    ORDER BY si.scraped_at DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset);

export const getScrapedItemById = (id) =>
  db.prepare(`
    SELECT si.*, src.url as source_url, src.name as source_name,
           s.summary, s.model as summary_model, s.created_at as summary_date
    FROM scraped_items si
    JOIN sources src ON src.id = si.source_id
    LEFT JOIN summaries s ON s.scraped_item_id = si.id
    WHERE si.id = ?
  `).get(id);

export const getItemsWithoutSummary = (limit = 50) =>
  db.prepare(`
    SELECT si.*, src.url as source_url, src.name as source_name
    FROM scraped_items si
    JOIN sources src ON src.id = si.source_id
    LEFT JOIN summaries s ON s.scraped_item_id = si.id
    WHERE s.id IS NULL AND si.content IS NOT NULL AND si.content != ''
    ORDER BY si.scraped_at DESC
    LIMIT ?
  `).all(limit);

// ──────────────────────────────────────────────
// Summaries
// ──────────────────────────────────────────────
export const insertSummary = (scrapedItemId, summary, model = "") => {
  db.prepare("INSERT OR REPLACE INTO summaries (scraped_item_id, summary, model) VALUES (?, ?, ?)").run(scrapedItemId, summary, model);
};

export const getStats = () => {
  const sources = db.prepare("SELECT COUNT(*) as count FROM sources WHERE status != 'deleted'").get();
  const active = db.prepare("SELECT COUNT(*) as count FROM sources WHERE status = 'active'").get();
  const frozen = db.prepare("SELECT COUNT(*) as count FROM sources WHERE status = 'frozen'").get();
  const items = db.prepare("SELECT COUNT(*) as count FROM scraped_items").get();
  const summaries = db.prepare("SELECT COUNT(*) as count FROM summaries").get();
  const pending = db.prepare(`
    SELECT COUNT(*) as count FROM scraped_items si
    LEFT JOIN summaries s ON s.scraped_item_id = si.id
    WHERE s.id IS NULL AND si.content IS NOT NULL AND si.content != ''
  `).get();
  return {
    totalSources: sources.count,
    activeSources: active.count,
    frozenSources: frozen.count,
    totalItems: items.count,
    totalSummaries: summaries.count,
    pendingSummaries: pending.count,
  };
};

export default db;
