import { BROWSER_RENDERING_BASE_URL, RENDER_VIEWPORT, env } from "../config.js";

export class BrowserRenderingError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly retryable = false,
  ) {
    super(message);
    this.name = "BrowserRenderingError";
  }
}

interface ContentResponse {
  success: boolean;
  result?: string;
  errors?: Array<{ code?: number; message: string }>;
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
// Cloudflare returns HTTP 422 for several distinct internal error codes,
// including transient ones (render timeout) mixed with permanent ones (DNS
// resolution failure for a bad domain) -- retry only the transient ones.
// 6002: "A timeout was reached" (render/goto timeout, often transient).
const RETRYABLE_ERROR_CODES = new Set([6002]);
const DEFAULT_RETRIES = 3;
const BASE_BACKOFF_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetches the fully JS-rendered HTML of a page via Cloudflare's Browser
 * Rendering REST API (/content), retrying on rate limits/5xx/timeouts.
 */
export async function fetchRenderedHtml(url: string): Promise<string> {
  let lastError: BrowserRenderingError | undefined;

  for (let attempt = 1; attempt <= DEFAULT_RETRIES; attempt++) {
    try {
      const response = await fetch(`${BROWSER_RENDERING_BASE_URL}/content`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.CF_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url,
          viewport: RENDER_VIEWPORT,
          gotoOptions: { waitUntil: "networkidle2", timeout: 30000 },
        }),
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        let errorCode: number | undefined;
        try {
          errorCode = (JSON.parse(bodyText) as ContentResponse).errors?.[0]?.code;
        } catch {
          // body wasn't JSON; fall through with errorCode undefined
        }
        const retryable =
          RETRYABLE_STATUSES.has(response.status) ||
          (errorCode !== undefined && RETRYABLE_ERROR_CODES.has(errorCode));
        lastError = new BrowserRenderingError(
          `Browser Rendering /content failed with ${response.status}: ${bodyText.slice(0, 500)}`,
          response.status,
          retryable,
        );
        if (!retryable) throw lastError;
      } else {
        const data = (await response.json()) as ContentResponse;
        if (!data.success || typeof data.result !== "string") {
          throw new BrowserRenderingError(
            `Browser Rendering /content returned an unsuccessful response: ${JSON.stringify(data.errors ?? data).slice(0, 500)}`,
          );
        }
        return data.result;
      }
    } catch (err) {
      if (err instanceof BrowserRenderingError) {
        lastError = err;
        if (!err.retryable) throw err;
      } else {
        lastError = new BrowserRenderingError(
          `Network error calling Browser Rendering: ${(err as Error).message}`,
          undefined,
          true,
        );
      }
    }

    if (attempt < DEFAULT_RETRIES) {
      const backoff = BASE_BACKOFF_MS * 2 ** (attempt - 1) + Math.random() * 250;
      await sleep(backoff);
    }
  }

  throw lastError ?? new BrowserRenderingError("Browser Rendering request failed for an unknown reason");
}
