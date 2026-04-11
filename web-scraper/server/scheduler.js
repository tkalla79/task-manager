import cron from "node-cron";
import { getAllSources, updateSource } from "./db.js";
import { scrapeSource } from "./scraper.js";
import { summarizePending, isConfigured } from "./summarizer.js";

const activeJobs = new Map(); // sourceId -> cron task

/**
 * Build a cron expression from the source's schedule config.
 *
 * schedule_type: 'manual' | 'once' | 'recurring'
 * schedule_time: "HH:MM"
 * schedule_days: "1,3,5" (0=Sun, 1=Mon, ..., 6=Sat) or null for every day
 * interval_hours: number (for recurring every N hours)
 * cron_expression: custom override
 */
function buildCronExpression(source) {
  if (source.cron_expression) return source.cron_expression;

  const [hours, minutes] = (source.schedule_time || "08:00").split(":").map(Number);

  if (source.interval_hours && source.interval_hours > 0) {
    // Every N hours
    return `${minutes} */${source.interval_hours} * * *`;
  }

  if (source.schedule_days) {
    // Specific days of week
    return `${minutes} ${hours} * * ${source.schedule_days}`;
  }

  // Default: daily at specified time
  return `${minutes} ${hours} * * *`;
}

async function runScrapeJob(sourceId) {
  try {
    console.log(`[Scheduler] Scraping source #${sourceId}...`);
    const result = await scrapeSource(sourceId);
    console.log(`[Scheduler] Scraped ${result.itemsCount} items from ${result.url}`);

    // Auto-summarize if OpenAI is configured
    if (isConfigured() && result.insertedIds.length > 0) {
      console.log(`[Scheduler] Running summarization for ${result.insertedIds.length} new items...`);
      const summaries = await summarizePending(result.insertedIds.length);
      console.log(`[Scheduler] Summarized ${summaries.filter(s => !s.error).length} items`);
    }
  } catch (err) {
    console.error(`[Scheduler] Error scraping source #${sourceId}:`, err.message);
  }
}

/**
 * Schedule a source for recurring scraping
 */
export function scheduleSource(source) {
  // Remove existing job if any
  unscheduleSource(source.id);

  if (source.status !== "active") return;
  if (source.schedule_type === "manual") return;

  const cronExpr = buildCronExpression(source);

  if (!cron.validate(cronExpr)) {
    console.error(`[Scheduler] Invalid cron expression for source #${source.id}: ${cronExpr}`);
    return;
  }

  if (source.schedule_type === "once") {
    // For "once" type, schedule then auto-remove
    const task = cron.schedule(cronExpr, async () => {
      await runScrapeJob(source.id);
      task.stop();
      activeJobs.delete(source.id);
      updateSource(source.id, { schedule_type: "manual" });
    });
    activeJobs.set(source.id, task);
    console.log(`[Scheduler] Scheduled one-time job for source #${source.id} (${cronExpr})`);
  } else {
    // Recurring
    const task = cron.schedule(cronExpr, () => runScrapeJob(source.id));
    activeJobs.set(source.id, task);
    console.log(`[Scheduler] Scheduled recurring job for source #${source.id} (${cronExpr})`);
  }
}

/**
 * Unschedule a source
 */
export function unscheduleSource(sourceId) {
  const existing = activeJobs.get(sourceId);
  if (existing) {
    existing.stop();
    activeJobs.delete(sourceId);
    console.log(`[Scheduler] Unscheduled source #${sourceId}`);
  }
}

/**
 * Load all active sources from DB and schedule them
 */
export function initScheduler() {
  const sources = getAllSources();
  let scheduled = 0;
  for (const source of sources) {
    if (source.status === "active" && source.schedule_type !== "manual") {
      scheduleSource(source);
      scheduled++;
    }
  }
  console.log(`[Scheduler] Initialized ${scheduled} scheduled jobs from ${sources.length} sources`);
}

/**
 * Get a list of all active job states
 */
export function getSchedulerStatus() {
  const entries = [];
  for (const [sourceId, task] of activeJobs) {
    entries.push({ sourceId, running: true });
  }
  return entries;
}

/**
 * Stop all scheduled jobs
 */
export function stopAll() {
  for (const [sourceId, task] of activeJobs) {
    task.stop();
  }
  activeJobs.clear();
  console.log("[Scheduler] All jobs stopped");
}
