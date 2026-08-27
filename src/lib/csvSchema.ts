import { APARTMENT_FIELDS, MAX_CARDS_PER_LANDING } from "../config.js";
import type { PropertyCard } from "./habiExtractor.js";

export interface LandingInputRow {
  landing_raw: string;
  landing_id: string;
  landing_slug: string;
  [extraColumn: string]: string;
}

export const INPUT_REQUIRED_COLUMNS = ["landing_raw", "landing_id", "landing_slug"] as const;

export const OUTPUT_COLUMNS: string[] = [
  "landing_raw",
  "landing_id",
  "landing_slug",
  ...Array.from({ length: MAX_CARDS_PER_LANDING }, (_, i) =>
    APARTMENT_FIELDS.map((field) => `apartamentos__${i + 1}__${field}`),
  ).flat(),
];

/**
 * Builds one output CSV row: the landing identity columns plus up to
 * MAX_CARDS_PER_LANDING groups of apartamentos__N__{img,link,location,title}.
 * Slots beyond the number of cards found are left as empty strings.
 */
export function buildOutputRow(
  input: LandingInputRow,
  cards: PropertyCard[],
): Record<string, string> {
  const row: Record<string, string> = {
    landing_raw: input.landing_raw,
    landing_id: input.landing_id,
    landing_slug: input.landing_slug,
  };

  for (let i = 0; i < MAX_CARDS_PER_LANDING; i++) {
    const card = cards[i];
    for (const field of APARTMENT_FIELDS) {
      row[`apartamentos__${i + 1}__${field}`] = card ? card[field] : "";
    }
  }

  return row;
}
