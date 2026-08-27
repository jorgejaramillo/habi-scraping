import { scrapeLanding } from "./lib/paginate.js";
import { runBatch } from "./lib/batchRunner.js";

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const args: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

function usage(): never {
  console.error(
    [
      "Usage:",
      "  tsx src/cli.ts scrape-one --url <habi.co landing URL> [--max <n>]",
      "  tsx src/cli.ts scrape-csv --input <path> --output <path> [--concurrency <n>] [--max <n>] [--no-resume]",
    ].join("\n"),
  );
  process.exit(1);
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);

  if (command === "scrape-one") {
    const url = args.url;
    if (typeof url !== "string") usage();
    const maxCards = typeof args.max === "string" ? Number(args.max) : undefined;

    const result = await scrapeLanding(url, maxCards);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === "scrape-csv") {
    const inputPath = args.input;
    const outputPath = args.output;
    if (typeof inputPath !== "string" || typeof outputPath !== "string") usage();

    const summary = await runBatch({
      inputPath,
      outputPath,
      concurrency: typeof args.concurrency === "string" ? Number(args.concurrency) : undefined,
      maxCards: typeof args.max === "string" ? Number(args.max) : undefined,
      resume: args["no-resume"] === true ? false : undefined,
    });
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  usage();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
