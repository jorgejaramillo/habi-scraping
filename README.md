# habi-scraping

Llenar los datos de ubicación en HABI.

Servidor MCP + CLI en Node.js/TypeScript que scrapea listados de propiedades de habi.co (ej. `https://habi.co/venta-apartamentos/bogota`) usando la [REST API de Cloudflare Browser Rendering](https://developers.cloudflare.com/browser-run/), y produce un CSV con hasta 20 propiedades (imagen, link, ubicación, título) por cada landing.

## Setup

```bash
npm install
cp .env.example .env   # completar CF_ACCOUNT_ID y CF_API_TOKEN (Browser Rendering - Edit)
```

## Uso por CLI

```bash
# Una sola landing (debug puntual)
npm run cli -- scrape-one --url https://habi.co/venta-apartamentos/bogota

# CSV completo: lee landing_raw, landing_id, landing_slug y escribe apartamentos__1..20__*
npm run cli -- scrape-csv --input input/mi-lista.csv --output output/resultado.csv
```

`scrape-csv` escribe el CSV de forma incremental (una fila por landing procesada) y por defecto reanuda: si `output/resultado.csv` ya existe, salta los `landing_id` que ya estén ahí. Los fallos por landing no abortan el batch — quedan logueados en `output/resultado.errors.jsonl` y la fila igual se escribe con las columnas de apartamentos vacías.

Flags opcionales de `scrape-csv`: `--concurrency <n>` (default 2), `--max <n>` (tope de tarjetas por landing, default 20), `--no-resume`.

## Uso como servidor MCP

El repo trae `.mcp.json` en la raíz — Claude Code lo detecta automáticamente (puede requerir reconectar el MCP en la sesión). Expone dos herramientas:

- `scrape_habi_landing` — scrapea una sola URL y devuelve las tarjetas encontradas.
- `scrape_habi_csv` — procesa un CSV maestro completo y escribe el CSV de salida.

## Notas técnicas

- El texto de cada tarjeta (título, link, ubicación) viene en el HTML servido por habi.co (Gatsby, server-rendered). La imagen se carga vía JS del lado del cliente, por eso todo el scraping pasa por Browser Rendering con un viewport alto (`src/config.ts`) que fuerza a que todas las tarjetas entren en pantalla y disparen su lazy-load en una sola llamada.
- Selectores usados están documentados en `src/lib/habiExtractor.ts`.
