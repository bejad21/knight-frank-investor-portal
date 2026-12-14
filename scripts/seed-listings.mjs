/**
 * Brings the database's listings in line with src/data/sample.json where the two differ: the photographs, and the
 * approximate map position of confidential listings. Safe to run again. Needs the secret key in .env.local.
 */
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';

const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#'))
  .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^["']|["']$/g, '')]));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { properties } = JSON.parse(fs.readFileSync('src/data/sample.json', 'utf8'));
const { data: rows, error } = await db.from('properties').select('slug, photos, latitude, longitude');
if (error) throw new Error(error.message);

let changed = 0;
for (const p of properties) {
  const row = rows.find((r) => r.slug === p.slug);
  if (!row) throw new Error(`${p.slug} is not in the database`);
  const patch = {};
  if (row.photos.join() !== p.photos.join()) patch.photos = p.photos;
  for (const k of ['latitude', 'longitude']) if (Number(row[k]) !== p[k]) patch[k] = p[k];
  if (!Object.keys(patch).length) continue;
  const res = await db.from('properties').update(patch).eq('slug', p.slug);
  if (res.error) throw new Error(res.error.message);
  changed++;
}
console.log(`${changed} listings updated, ${properties.length} checked`);
