import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  CF_ACCOUNT_ID: z.string().min(1, "CF_ACCOUNT_ID is required in .env"),
  CF_API_TOKEN: z.string().min(1, "CF_API_TOKEN is required in .env"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(
    `Invalid environment configuration: ${parsed.error.issues.map((i) => i.message).join(", ")}`,
  );
}

export const env = parsed.data;

export const MAX_CARDS_PER_LANDING = 20;
export const APARTMENT_FIELDS = ["img", "link", "location", "title"] as const;
export const MAX_PAGES_PER_LANDING = 5;

// Tall enough to bring every card on a habi.co listing page into the
// "visible" viewport in one shot, so the site's IntersectionObserver-based
// lazy image loader fires for all cards without needing scroll actions.
// Verified empirically: a 9000px-tall viewport loaded all 32 cards on
// https://habi.co/venta-apartamentos/bogota in a single /content call.
export const RENDER_VIEWPORT = { width: 1280, height: 15000 };

export const BROWSER_RENDERING_BASE_URL = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/browser-rendering`;

export const DEFAULT_CONCURRENCY = 2;
