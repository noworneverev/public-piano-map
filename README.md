# Public Piano Map

Global, map-first, zero-login collaborative atlas of street and public pianos — built to run at **\$0 / month** on Cloudflare Workers + D1 + MapLibre GL JS + OpenFreeMap.

## Core Architecture

- **Map-First Workspace**: Full-bleed `MapLibre GL JS` WebGL canvas powered by free, unlimited `OpenFreeMap` (light) & `CARTO Dark Matter` (nocturne) vector tiles, custom geometric Grand/Upright pins with freshness dots, and `Supercluster`.
- **Multilingual Instant Search**: Sub-10ms browser-side search across Traditional/Simplified Chinese, Japanese (Kanji, Hiragana, Katakana, Romaji transliteration), English, and European diacritics with typo tolerance, timezone-aware **Open Now** filtering, and free `Photon (OSM)` worldwide place jump.
- **Zero-Login Wiki Editing**: Anyone can tap **"Still here & playable"**, edit any field inline, drag exact pin coordinates, or drop a new piano with automatic reverse geocoding — backed by immutable `piano_revisions`, 1-click version revert, anti-blanking guards, and D1 rate limiting.
- **9,377+ Global Public Pianos across 131 Countries**: Spatially deduplicated hybrid dataset (Japan 712+, Europe 3,200+, North America 3,880+, Taiwan & Asia-Pacific 700+) combining curated flagship entries with CC0 global open piano data.
- **Zero-Cost Scaling (\$0 / Month Forever)**: Baseline dataset is served from Cloudflare Static Assets CDN (`public/data/pianos-base.json`, ~500 KB Brotli, **zero D1 reads**); Cloudflare D1 stores only live community edits, verifications, newly added pianos, and immutable revision history, backed by strong `ETag` + `Cache-Control` headers, CC0 GeoJSON export at `/api/pianos.geojson`, and dynamic Open Graph meta injection on `/p/:slug`.

## Local Development (Zero Cloud Setup)

```bash
npm install
npm run dev
```

`npm run dev` starts both the Vite React frontend and the local Cloudflare Workers (`workerd`) + SQLite D1 backend automatically. On first request, the local D1 database initializes its schema and seeds 62 curated global public pianos across Japan, Taiwan, Europe, North America, and Asia-Pacific.

## \$0 Global Production Deployment (Cloudflare Workers + D1, No Credit Card)

1. Sign in to Cloudflare CLI:
   ```bash
   npx wrangler login
   ```
2. Create your free D1 database:
   ```bash
   npx wrangler d1 create public-piano-map-db
   ```
3. Copy the returned `database_id` into `wrangler.jsonc`.
4. Apply migrations and deploy:
   ```bash
   npm run db:migrate:remote
   npm run deploy
   ```
