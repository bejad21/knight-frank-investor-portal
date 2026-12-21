/* Switzer (ITF Free Font Licence 2.0) must not be committed, so it is fetched from Fontshare before a build or dev run, or reused from a local copy. */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const TARGET = 'public/assets/fonts/switzer-variable.woff2';
// SHA-256 of Switzer-Variable.woff2 as served by Fontshare on 2026-12-20 (same file as the local copies and the live site).
const EXPECTED_SHA256 = 'd1bf801ffb1a6096def70a7c532255722ad87d948b13a8a586e342f7091f8ee4';
const LOCAL_COPIES = ['docs/design-a', 'docs/design-b', 'docs/design-c'].map((d) => `${d}/assets/fonts/switzer-variable.woff2`);

if (!existsSync(TARGET)) {
  mkdirSync(dirname(TARGET), { recursive: true });
  const local = LOCAL_COPIES.find(existsSync);
  if (local) copyFileSync(local, TARGET);
  else {
    const { unzipSync } = await import('fflate');
    const res = await fetch('https://api.fontshare.com/v2/fonts/download/switzer', { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`Fontshare answered ${res.status}`);
    const zip = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const entry = zip['Switzer_Complete/Fonts/WEB/fonts/Switzer-Variable.woff2'];
    if (!entry) throw new Error('Switzer-Variable.woff2 not found in the archive');
    writeFileSync(TARGET, entry);
  }
}
const actual = createHash('sha256').update(readFileSync(TARGET)).digest('hex');
if (actual !== EXPECTED_SHA256) {
  const msg = `Switzer font does not match the pinned fingerprint (got ${actual}). Check that the new file is the one you want, then update EXPECTED_SHA256 in scripts/fetch-fonts.mjs.`;
  if (process.env.SWITZER_STRICT === '1') throw new Error(msg);
  console.warn('WARNING: ' + msg);
}
console.log('Switzer font ready at', TARGET);
