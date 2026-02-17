import axios from "axios";
import * as cheerio from "cheerio";
import { insertScrapedItems, markScraped, getSourceById } from "./db.js";

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/**
 * Scrape a URL for headlines (h1-h3) and links.
 * Returns an array of { title, link, content }.
 */
export async function scrapeUrl(url) {
  const response = await axios.get(url, {
    headers: { "User-Agent": USER_AGENT },
    timeout: 30000,
    maxRedirects: 5,
  });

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
  if (!source) throw new Error(`Source ${sourceId} not found`);
  if (source.status !== "active") throw new Error(`Source ${sourceId} is ${source.status}`);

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
