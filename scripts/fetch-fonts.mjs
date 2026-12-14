/* Switzer (ITF Free Font Licence 2.0) must not be committed, so it is fetched from Fontshare before a build or dev run, or reused from a local copy. */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const TARGET = 'public/assets/fonts/switzer-variable.woff2';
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
console.log('Switzer font ready at', TARGET);
