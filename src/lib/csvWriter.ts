import { createWriteStream, existsSync, statSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { stringify } from "csv-stringify/sync";
import { OUTPUT_COLUMNS } from "./csvSchema.js";

export class IncrementalCsvWriter {
  private stream: ReturnType<typeof createWriteStream>;

  private constructor(stream: ReturnType<typeof createWriteStream>) {
    this.stream = stream;
  }

  static async open(outputPath: string): Promise<IncrementalCsvWriter> {
    await mkdir(path.dirname(outputPath), { recursive: true });

    const isNewOrEmpty = !existsSync(outputPath) || statSync(outputPath).size === 0;
    const stream = createWriteStream(outputPath, { flags: "a" });

    if (isNewOrEmpty) {
      const header = stringify([OUTPUT_COLUMNS]);
      stream.write(header);
    }

    return new IncrementalCsvWriter(stream);
  }

  async writeRow(row: Record<string, string>): Promise<void> {
    const line = stringify([OUTPUT_COLUMNS.map((col) => row[col] ?? "")]);
    if (!this.stream.write(line)) {
      await new Promise<void>((resolve) => this.stream.once("drain", resolve));
    }
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.stream.end((err: Error | null | undefined) => (err ? reject(err) : resolve()));
    });
  }
}
