import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { scrapeLanding } from "../lib/paginate.js";
import { runBatch } from "../lib/batchRunner.js";
import { MAX_CARDS_PER_LANDING } from "../config.js";

export function registerHabiScrapingTools(server: McpServer): void {
  server.registerTool(
    "scrape_habi_landing",
    {
      title: "Scrape a single habi.co listing page",
      description:
        "Renders a habi.co listing/landing URL (e.g. https://habi.co/venta-apartamentos/bogota) via Cloudflare Browser Rendering and extracts up to maxCards property cards (image, link, location, title), paginating with ?page=N as needed.",
      inputSchema: {
        landingRaw: z.string().url().describe("The habi.co listing page URL to scrape"),
        maxCards: z
          .number()
          .int()
          .min(1)
          .max(MAX_CARDS_PER_LANDING)
          .optional()
          .describe(`Max property cards to collect (default ${MAX_CARDS_PER_LANDING})`),
      },
    },
    async ({ landingRaw, maxCards }) => {
      const result = await scrapeLanding(landingRaw, maxCards);
      const payload = {
        landingRaw,
        cardsFound: result.cards.length,
        cards: result.cards.map((card, i) => ({ position: i + 1, ...card })),
        pagesFetched: result.pagesFetched,
        warnings: result.warnings,
      };
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      };
    },
  );

  server.registerTool(
    "scrape_habi_csv",
    {
      title: "Scrape a CSV of habi.co landing pages into an output CSV",
      description:
        "Reads a master CSV with columns landing_raw, landing_id, landing_slug, scrapes each landing via Cloudflare Browser Rendering, and writes an output CSV with apartamentos__1..20__{img,link,location,title} columns. Writes incrementally and supports resuming a partial run.",
      inputSchema: {
        inputPath: z.string().describe("Path to the input CSV (landing_raw, landing_id, landing_slug)"),
        outputPath: z.string().describe("Path to write the output CSV to"),
        concurrency: z.number().int().min(1).max(10).optional().describe("Parallel landings to process (default 2)"),
        resume: z.boolean().optional().describe("Skip landing_ids already present in outputPath (default true)"),
        maxCards: z
          .number()
          .int()
          .min(1)
          .max(MAX_CARDS_PER_LANDING)
          .optional()
          .describe(`Max property cards per landing (default ${MAX_CARDS_PER_LANDING})`),
      },
    },
    async ({ inputPath, outputPath, concurrency, resume, maxCards }) => {
      const summary = await runBatch({ inputPath, outputPath, concurrency, resume, maxCards });
      return {
        content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
      };
    },
  );
}
