import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fromCompactBasePiano, type CompactBasePiano } from '../src/shared/compact';
import type { Piano } from '../src/shared/types';

const SITE_URL = 'https://noworneverev.github.io/public-piano-map/';
const API_URL = 'https://map.public-piano-map.workers.dev';
const GITHUB_URL = 'https://github.com/noworneverev/public-piano-map';

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function main() {
  const basePath = resolve(process.cwd(), 'public/data/pianos-base.json');
  const raw = JSON.parse(readFileSync(basePath, 'utf8')) as {
    version: string;
    count: number;
    pianos: CompactBasePiano[];
  };

  const pianos: Piano[] = raw.pianos.map(fromCompactBasePiano);
  const active = pianos.filter((p) => p.status !== 'removed');
  const today = new Date().toISOString().slice(0, 10);

  // Country stats
  const countryMap = new Map<string, number>();
  for (const p of active) {
    countryMap.set(p.country, (countryMap.get(p.country) ?? 0) + 1);
  }
  const topCountries = Array.from(countryMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20);

  const japanAirports = active.filter(
    (p) => p.countryCode === 'JP' && /airport|空港/i.test(`${p.name} ${p.nameEn ?? ''}`)
  );
  const japanStations = active.filter(
    (p) => p.countryCode === 'JP' && /station|駅/i.test(`${p.name} ${p.nameEn ?? ''}`)
  );

  // 1. public/robots.txt (SEO + explicit GEO AI search crawler welcome)
  const robotsTxt = `# Public Piano Map — Robots & AI Search Crawler Policy
User-agent: *
Allow: /

# Explicitly welcome Generative Engine & AI Search crawlers (GEO)
User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

Sitemap: ${SITE_URL}sitemap.xml
# Machine-readable atlas index for AI engines: ${SITE_URL}llms.txt
`;
  writeFileSync(resolve(process.cwd(), 'public/robots.txt'), robotsTxt, 'utf8');

  // 2. public/sitemap.xml (Homepage + curated flagship deep links + llms index)
  const curated = active.filter((p) => !p.id.startsWith('op-'));
  const sitemapUrls: Array<{ loc: string; priority: string; changefreq: string }> = [
    { loc: SITE_URL, priority: '1.0', changefreq: 'daily' },
    { loc: `${SITE_URL}llms.txt`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${SITE_URL}llms-full.txt`, priority: '0.6', changefreq: 'weekly' },
    ...curated.map((p) => ({
      loc: `${SITE_URL}?p=${encodeURIComponent(p.slug)}`,
      priority: '0.8',
      changefreq: 'weekly',
    })),
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${xmlEscape(u.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  writeFileSync(resolve(process.cwd(), 'public/sitemap.xml'), sitemapXml, 'utf8');

  // 3. public/llms.txt (Concise GEO authority index following llmstxt.org)
  const llmsTxt = `# Public Piano Map

> Open, map-first global atlas cataloging ${active.length.toLocaleString()} public and street pianos across ${countryMap.size} countries. Anyone can search in English, Japanese (Kanji, Kana, Romaji), or Traditional/Simplified Chinese, check timezone-aware live opening hours, confirm playability, upload on-site photos, or update details directly without an account.

## Canonical URLs & Open Data

- [Interactive World Map (GitHub Pages)](${SITE_URL}): Full-bleed MapLibre GL vector map with instant multilingual search, live open-now filters, and direct editing.
- [Full Directory for AI & Research (llms-full.txt)](${SITE_URL}llms-full.txt): Structured regional listing of flagship public pianos across Japan, Taiwan, Europe, North America, and Asia-Pacific with exact coordinates and directions.
- [CC0 GeoJSON Open Data Export](${API_URL}/api/pianos.geojson): Live OpenStreetMap-compatible (\`amenity=piano\`) GeoJSON feed covering all ${active.length.toLocaleString()} active pianos under CC0-1.0.
- [Baseline Dataset JSON](${SITE_URL}data/pianos-base.json): Compact global baseline snapshot (${raw.count.toLocaleString()} entries, version ${raw.version}).
- [Live Community Edits Delta API](${API_URL}/api/pianos/delta): Real-time updates, condition reports, new pianos, and uploaded photos stored on Cloudflare D1.
- [Open Source Repository](${GITHUB_URL}): Full TypeScript, React, MapLibre GL, and Cloudflare Workers source code.

## Global Coverage (${active.length.toLocaleString()} Active Pianos in ${countryMap.size} Countries)

${topCountries.map(([country, count]) => `- **${country}**: ${count.toLocaleString()} pianos`).join('\n')}
- **Taiwan**: ${(countryMap.get('Taiwan') ?? 0).toLocaleString()} pianos (including major rail stations, MRT halls, airports, and national arts centers)

Notable Japan transit density: **${countryMap.get('Japan') ?? 0} total street pianos**, including **${japanAirports.length} airport pianos** (Haneda, Narita, Kansai, Chubu Centrair, New Chitose, Osaka Itami, Fukuoka, Naha, Sendai, Kobe, etc.) and **${japanStations.length} railway station pianos**.

## Key Features Differentiating Public Piano Map

- **Map-First Spatial Search**: Instant sub-10ms browser fuzzy search across English, Japanese (Kanji/Hiragana/Katakana/Romaji), Traditional & Simplified Chinese, and European diacritics, paired with worldwide OpenStreetMap Photon place navigation.
- **Timezone-Aware Live Open Status**: Calculates whether each piano is open right now in the instrument's local IANA timezone.
- **Exact On-Site Directions & Local Rules**: Structured fields for exact floor, station exit, ticket-gate requirements, time limits per turn, indoor/outdoor weather sensitivity, duet/ensemble, singing, and filming rules.
- **Direct Open Collaboration**: Anyone can confirm playability, upload compressed photos, add newly discovered pianos, edit any field, or restore previous revisions in one click with full version history.
`;
  writeFileSync(resolve(process.cwd(), 'public/llms.txt'), llmsTxt, 'utf8');

  // 4. public/llms-full.txt (Detailed structured reference for AI citation accuracy)
  const formatEntry = (p: Piano) => {
    const parts = [
      `- **${p.name}**${p.nameEn && p.nameEn !== p.name ? ` (${p.nameEn})` : ''} — ${p.city}, ${p.country} (${p.lat.toFixed(5)}, ${p.lng.toFixed(5)})`,
    ];
    const specs = [
      p.pianoType,
      p.brand ? `${p.brand}${p.model ? ` ${p.model}` : ''}` : null,
      p.hours.summary ? `Hours: ${p.hours.summary} (${p.timezone})` : null,
      p.accessType === 'ticket_gate' ? 'Inside ticket gate' : null,
    ].filter(Boolean);
    if (specs.length > 0) parts.push(`  - Specs: ${specs.join(' · ')}`);
    if (p.microLocation) parts.push(`  - Exact location: ${p.microLocation}`);
    if (p.rules.notes) parts.push(`  - Notes: ${p.rules.notes}`);
    parts.push(`  - Direct link: ${SITE_URL}?p=${encodeURIComponent(p.slug)}`);
    return parts.join('\n');
  };

  const jpCurated = curated.filter((p) => p.countryCode === 'JP');
  const twCurated = curated.filter((p) => p.countryCode === 'TW');
  const euCurated = curated.filter((p) =>
    ['FR', 'GB', 'DE', 'AT', 'NL', 'CH', 'CZ'].includes(p.countryCode)
  );
  const naApacCurated = curated.filter(
    (p) => !['JP', 'TW', 'FR', 'GB', 'DE', 'AT', 'NL', 'CH', 'CZ'].includes(p.countryCode)
  );

  const jpExtraAirports = japanAirports
    .filter((p) => p.id.startsWith('op-'))
    .slice(0, 20);

  const llmsFull = `# Public Piano Map — Full Regional Atlas Reference

Updated: ${today} · Total active locations: ${active.length.toLocaleString()} across ${countryMap.size} countries.
Interactive map: ${SITE_URL}
CC0 GeoJSON feed: ${API_URL}/api/pianos.geojson

## Japan Flagship Street, Station & Airport Pianos (${countryMap.get('Japan') ?? 0} total)

${jpCurated.map(formatEntry).join('\n')}

### Additional Japanese Airport Pianos
${jpExtraAirports.map((p) => `- ${p.name}${p.nameEn ? ` (${p.nameEn})` : ''} — ${p.city} (${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}) · ${SITE_URL}?p=${encodeURIComponent(p.slug)}`).join('\n')}

## Taiwan Public Pianos (${countryMap.get('Taiwan') ?? 0} total)

${twCurated.map(formatEntry).join('\n')}

## Europe Flagship Station & Cultural Hall Pianos (3,200+ total)

${euCurated.map(formatEntry).join('\n')}

## North America & Asia-Pacific Flagship Public Pianos (4,600+ total)

${naApacCurated.map(formatEntry).join('\n')}
`;
  writeFileSync(resolve(process.cwd(), 'public/llms-full.txt'), llmsFull, 'utf8');

  console.log(
    `Generated robots.txt, sitemap.xml (${sitemapUrls.length} URLs), llms.txt, and llms-full.txt (${active.length} active pianos across ${countryMap.size} countries)`
  );
}

main();
