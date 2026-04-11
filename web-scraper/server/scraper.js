import axios from "axios";
import * as cheerio from "cheerio";
import { insertScrapedItems, markScraped, getSourceById } from "./db.js";

// Rotating User-Agent pool
const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
];

function randomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch URL with retry + exponential backoff.
 * Returns axios response or throws with a user-friendly message.
 */
async function fetchWithRetry(url, retries = 3) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await axios.get(url, {
        headers: {
          "User-Agent": randomUA(),
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "pl-PL,pl;q=0.9,en-US;q=0.8,en;q=0.7",
        },
        timeout: 30000,
        maxRedirects: 5,
      });
      return response;
    } catch (err) {
      lastError = err;
      const status = err.response?.status;

      // Don't retry on client errors (4xx) except 429
      if (status && status >= 400 && status < 500 && status !== 429) {
        break;
      }

      if (attempt < retries) {
        const delay = Math.pow(2, attempt) * 1000; // 2s, 4s
        console.log(`[Scraper] Attempt ${attempt}/${retries} failed for ${url}, retrying in ${delay}ms...`);
        await sleep(delay);
      }
    }
  }

  // Build user-friendly error message
  const status = lastError.response?.status;
  if (status === 403) {
    throw new Error(`Strona ${url} blokuje dostep (HTTP 403 Forbidden). Sprobuj inny URL lub sprawdz czy strona nie wymaga autoryzacji.`);
  } else if (status === 404) {
    throw new Error(`Strona ${url} nie istnieje (HTTP 404 Not Found). Sprawdz poprawnosc adresu URL.`);
  } else if (status === 429) {
    throw new Error(`Zbyt wiele zapytan do ${url} (HTTP 429). Sprobuj ponownie za chwile.`);
  } else if (status && status >= 500) {
    throw new Error(`Serwer ${url} zwrocil blad (HTTP ${status}). Sprobuj ponownie pozniej.`);
  } else if (lastError.code === "ECONNREFUSED") {
    throw new Error(`Nie mozna polaczyc z ${url} — serwer odmowil polaczenia.`);
  } else if (lastError.code === "ENOTFOUND") {
    throw new Error(`Nie znaleziono domeny ${url}. Sprawdz poprawnosc adresu URL.`);
  } else if (lastError.code === "ECONNABORTED" || lastError.message?.includes("timeout")) {
    throw new Error(`Przekroczono czas oczekiwania na odpowiedz z ${url} (timeout 30s).`);
  }
  throw new Error(`Blad pobierania ${url}: ${lastError.message}`);
}

/**
 * Scrape a URL for headlines (h1-h3) and links.
 * Returns an array of { title, link, content }.
 */
export async function scrapeUrl(url) {
  const response = await fetchWithRetry(url);

  const $ = cheerio.load(response.data);

  // Remove script, style, nav, footer, header tags to get cleaner content
  $("script, style, noscript, iframe").remove();

  const items = [];
  const seen = new Set();

  // Extract articles if present
  $("article").each((_, el) => {
    const $el = $(el);
    const title = $el.find("h1, h2, h3").first().text().trim();
    const link = $el.find("a").first().attr("href") || "";
    const content = $el.text().trim().substring(0, 5000);
    if (title && !seen.has(title)) {
      seen.add(title);
      items.push({ title, link: resolveUrl(url, link), content });
    }
  });

  // Extract headlines with associated links
  $("h1, h2, h3").each((_, el) => {
    const $el = $(el);
    const title = $el.text().trim();
    if (!title || seen.has(title)) return;

    // Find closest link
    let link = $el.find("a").attr("href") || $el.closest("a").attr("href") || "";
    if (!link) {
      const $next = $el.next("a, p a, div a");
      link = $next.attr("href") || "";
    }

    // Get surrounding content (next few paragraphs)
    let content = "";
    let $sibling = $el.next();
    let paraCount = 0;
    while ($sibling.length && paraCount < 5) {
      const tag = $sibling.prop("tagName");
      if (tag && /^H[1-3]$/.test(tag)) break;
      const text = $sibling.text().trim();
      if (text) {
        content += text + "\n";
        paraCount++;
      }
      $sibling = $sibling.next();
    }

    seen.add(title);
    items.push({
      title,
      link: resolveUrl(url, link),
      content: content.trim().substring(0, 5000),
    });
  });

  // If no headlines found, extract all significant links
  if (items.length === 0) {
    $("a[href]").each((_, el) => {
      const $el = $(el);
      const text = $el.text().trim();
      const href = $el.attr("href") || "";
      if (!text || text.length < 5 || seen.has(text)) return;
      if (href.startsWith("javascript:") || href === "#") return;
      seen.add(text);
      items.push({
        title: text,
        link: resolveUrl(url, href),
        content: $el.closest("p, div, li").text().trim().substring(0, 2000),
      });
    });
  }

  return items;
}

function resolveUrl(base, relative) {
  if (!relative) return "";
  try {
    return new URL(relative, base).href;
  } catch {
    return relative;
  }
}

/**
 * Scrape a source by ID — fetches URL, parses content, saves to DB
 */
export async function scrapeSource(sourceId) {
  const source = getSourceById(sourceId);
  if (!source) throw new Error(`Zrodlo #${sourceId} nie istnieje.`);
  if (source.status === "frozen") throw new Error(`Zrodlo "${source.name}" jest zamrozone. Odblokuj je przed scrapowaniem.`);
  if (source.status === "deleted") throw new Error(`Zrodlo "${source.name}" zostalo usuniete.`);

  const items = await scrapeUrl(source.url);

  let insertedIds = [];
  if (items.length > 0) {
    insertedIds = insertScrapedItems(sourceId, items);
  }
  markScraped(sourceId);

  return {
    sourceId,
    url: source.url,
    itemsCount: items.length,
    insertedIds,
    items,
  };
}
