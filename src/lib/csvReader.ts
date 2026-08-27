import { createReadStream, existsSync } from "node:fs";
import { parse } from "csv-parse";
import { INPUT_REQUIRED_COLUMNS, type LandingInputRow } from "./csvSchema.js";

export async function readLandingInputCsv(path: string): Promise<LandingInputRow[]> {
  if (!existsSync(path)) {
    throw new Error(`Input CSV not found: ${path}`);
  }

  const rows: LandingInputRow[] = [];

  const parser = createReadStream(path).pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }),
  );

  let checkedHeader = false;

  for await (const record of parser) {
    if (!checkedHeader) {
      checkedHeader = true;
      const missing = INPUT_REQUIRED_COLUMNS.filter((col) => !(col in record));
      if (missing.length > 0) {
        throw new Error(
          `Input CSV ${path} is missing required column(s): ${missing.join(", ")}`,
        );
      }
    }
    rows.push(record as LandingInputRow);
  }

  return rows;
}

/** Reads landing_id values already present in a previously-written output CSV. */
export async function readCompletedLandingIds(path: string): Promise<Set<string>> {
  const completed = new Set<string>();

  if (!existsSync(path)) {
    return completed;
  }

  const parser = createReadStream(path).pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }),
  );
  for await (const record of parser) {
    if (record.landing_id) completed.add(String(record.landing_id));
  }

  return completed;
}
