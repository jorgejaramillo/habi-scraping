import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { readLandingInputCsv, readCompletedLandingIds } from "./csvReader.js";
import { IncrementalCsvWriter } from "./csvWriter.js";
import { buildOutputRow } from "./csvSchema.js";
import { scrapeLanding } from "./paginate.js";
import { DEFAULT_CONCURRENCY, MAX_CARDS_PER_LANDING } from "../config.js";

export interface BatchRunOptions {
  inputPath: string;
  outputPath: string;
  concurrency?: number;
  resume?: boolean;
  maxCards?: number;
}

export interface BatchRunSummary {
  outputPath: string;
  errorLogPath: string;
  totalRows: number;
  succeeded: number;
  failed: number;
  failedLandingIds: string[];
  durationMs: number;
}

async function logFailure(errorLogPath: string, entry: Record<string, unknown>): Promise<void> {
  await mkdir(path.dirname(errorLogPath), { recursive: true });
  await appendFile(errorLogPath, `${JSON.stringify(entry)}\n`, "utf-8");
}

/** Simple fixed-size worker pool over an array of async jobs. */
async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let cursor = 0;

  async function runNext(): Promise<void> {
    const index = cursor++;
    if (index >= items.length) return;
    await worker(items[index], index);
    await runNext();
  }

  const workers = Array.from({ length: Math.max(1, concurrency) }, () => runNext());
  await Promise.all(workers);
}

export async function runBatch(options: BatchRunOptions): Promise<BatchRunSummary> {
  const {
    inputPath,
    outputPath,
    concurrency = DEFAULT_CONCURRENCY,
    resume = true,
    maxCards = MAX_CARDS_PER_LANDING,
  } = options;

  const errorLogPath = outputPath.replace(/\.csv$/i, "") + ".errors.jsonl";
  const startedAt = Date.now();

  const rows = await readLandingInputCsv(inputPath);
  const completed = resume ? await readCompletedLandingIds(outputPath) : new Set<string>();
  const pending = rows.filter((row) => !completed.has(String(row.landing_id)));

  const writer = await IncrementalCsvWriter.open(outputPath);

  let succeeded = 0;
  const failedLandingIds: string[] = [];

  try {
    await runWithConcurrency(pending, concurrency, async (row) => {
      try {
        const { cards, warnings } = await scrapeLanding(row.landing_raw, maxCards);
        await writer.writeRow(buildOutputRow(row, cards));

        if (warnings.length > 0) {
          await logFailure(errorLogPath, {
            landingId: row.landing_id,
            landingRaw: row.landing_raw,
            level: "warning",
            warnings,
            timestamp: new Date().toISOString(),
          });
        }
        succeeded++;
      } catch (err) {
        // Deliberately not writing a placeholder row here: leaving this
        // landing_id absent from the output CSV is what lets a future
        // resume run pick it up and retry it, instead of resume treating a
        // hard failure as "already done".
        failedLandingIds.push(row.landing_id);
        await logFailure(errorLogPath, {
          landingId: row.landing_id,
          landingRaw: row.landing_raw,
          level: "error",
          error: (err as Error).message,
          timestamp: new Date().toISOString(),
        });
      }
    });
  } finally {
    await writer.close();
  }

  return {
    outputPath,
    errorLogPath,
    totalRows: rows.length,
    succeeded,
    failed: failedLandingIds.length,
    failedLandingIds,
    durationMs: Date.now() - startedAt,
  };
}
