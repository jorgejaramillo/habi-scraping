import * as cheerio from "cheerio";

export interface PropertyCard {
  img: string;
  link: string;
  location: string;
  title: string;
}

/**
 * Extracts property cards from a JS-rendered habi.co listing page (the HTML
 * returned by Cloudflare Browser Rendering's /content endpoint).
 *
 * Selectors verified empirically against real rendered output from
 * https://habi.co/venta-apartamentos/bogota:
 *   - card boundary:   li.card[id^="listing-card-"]
 *   - detail link:     a[data-id^="listing-to-"]  -> href
 *   - title:           [data-text^="listing-title-"] -> text
 *   - location/city:   [data-text^="listing-city-"]  -> text
 *   - photo:           img.card-img -> src (only populated once the site's
 *                       lazy-load intersection observer has fired, which
 *                       requires rendering with a tall enough viewport)
 */
export function extractPropertyCards(renderedHtml: string): PropertyCard[] {
  const $ = cheerio.load(renderedHtml);
  const cards: PropertyCard[] = [];

  $('li.card[id^="listing-card-"]').each((_, el) => {
    const card = $(el);

    const link = card.find('a[data-id^="listing-to-"]').first().attr("href")?.trim() ?? "";
    const title = card.find('[data-text^="listing-title-"]').first().text().trim();
    const location = card.find('[data-text^="listing-city-"]').first().text().trim();
    const img = card.find("img.card-img").first().attr("src")?.trim() ?? "";

    if (!link && !title) {
      // Not a real property card (defensive: skip anything that matched the
      // selector but has none of the expected fields).
      return;
    }

    cards.push({ img, link, location, title });
  });

  return cards;
}
