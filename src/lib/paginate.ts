import { fetchRenderedHtml } from "./browserRenderingClient.js";
import { extractPropertyCards, type PropertyCard } from "./habiExtractor.js";
import { MAX_CARDS_PER_LANDING, MAX_PAGES_PER_LANDING } from "../config.js";

export interface ScrapeLandingResult {
  cards: PropertyCard[];
  pagesFetched: number;
  warnings: string[];
}

function pageUrl(landingRaw: string, page: number): string {
  if (page === 1) return landingRaw;
  const separator = landingRaw.includes("?") ? "&" : "?";
  return `${landingRaw}${separator}page=${page}`;
}

/**
 * Scrapes a habi.co landing (listing) URL, paginating with ?page=N until
 * maxCards cards are collected, a page yields no new cards, or the page
 * safety cap is hit.
 */
export async function scrapeLanding(
  landingRaw: string,
  maxCards: number = MAX_CARDS_PER_LANDING,
): Promise<ScrapeLandingResult> {
  const seenLinks = new Set<string>();
  const cards: PropertyCard[] = [];
  const warnings: string[] = [];
  let pagesFetched = 0;

  for (let page = 1; page <= MAX_PAGES_PER_LANDING; page++) {
    const html = await fetchRenderedHtml(pageUrl(landingRaw, page));
    pagesFetched++;

    const pageCards = extractPropertyCards(html);
    const newCards = pageCards.filter((c) => c.link && !seenLinks.has(c.link));

    if (page > 1 && newCards.length === 0) {
      break;
    }

    for (const card of newCards) {
      seenLinks.add(card.link);
      cards.push(card);
      if (cards.length >= maxCards) break;
    }

    if (cards.length >= maxCards) break;
  }

  if (pagesFetched >= MAX_PAGES_PER_LANDING && cards.length < maxCards) {
    warnings.push(
      `Reached the ${MAX_PAGES_PER_LANDING}-page safety cap with only ${cards.length}/${maxCards} cards for ${landingRaw}`,
    );
  }

  const missingImages = cards.filter((c) => !c.img).length;
  if (missingImages > 0) {
    warnings.push(`${missingImages} of ${cards.length} cards had no image src for ${landingRaw}`);
  }

  if (cards.length === 0) {
    warnings.push(`No property cards found for ${landingRaw}`);
  }

  return { cards: cards.slice(0, maxCards), pagesFetched, warnings };
}
