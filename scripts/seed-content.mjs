// Uploads the bundled seed JSON to Supabase `content_items`. Run AFTER 0001_init.sql.
//   node --env-file=supabase/.env.service scripts/seed-content.mjs
import { readFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in supabase/.env.service');

const read = (f) => JSON.parse(readFileSync(new URL(`../src/content/seed/${f}`, import.meta.url), 'utf8'));
const shloks = read('shloks.v1.json');
const lessons = read('lessons.v1.json');
const library = read('library.v1.json');

const rows = [
  ...shloks.shloks.map((d, i) => ({ kind: 'shlok', id: d.id, sort_index: i, data: d, version: shloks.version })),
  ...lessons.lessons.map((d) => ({ kind: 'lesson', id: d.id, sort_index: d.sequenceIndex, data: d, version: lessons.version })),
  ...library.collections.map((d, i) => ({ kind: 'collection', id: d.id, sort_index: i, data: d, version: library.version })),
  ...library.episodes.map((d, i) => ({ kind: 'episode', id: d.id, sort_index: i, data: d, version: library.version })),
];

const res = await fetch(`${url}/rest/v1/content_items?on_conflict=kind,id`, {
  method: 'POST',
  headers: {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  },
  body: JSON.stringify(rows),
});
if (!res.ok) throw new Error(`Seed failed: ${res.status} ${await res.text()}`);
console.log(`Seeded ${rows.length} content rows.`);
