import { ALL, REGIONS, SECTORS, labelOf } from './domain';
import { place } from './format';
import { money, pct, yieldNum } from './money';
import type { Settings } from './types';

/** One row of the command palette: a place to go or a thing to do. */
export interface Entry {
  group: 'Go to' | 'Browse' | 'Investments';
  title: string;
  icon: string;
  /** Path inside the design, such as `/portfolio?tab=hold`. Actions have none. */
  path?: string;
  action?: 'settings' | 'advisor' | 'ai';
  sub?: string;
  meta?: string;
  hint?: string;
  /** Extra words that find the row. */
  words?: string;
}

const PAGES = (view: string): Array<[title: string, path: string, icon: string, words: string]> => [
  ['Discover', '/home', 'Home', 'home start regions recommended for you'],
  ['Investments', `/search?view=${view}`, 'LayoutGrid', 'all investments listings browse search opportunities properties assets'],
  ['Investments on the map', '/search?view=map', 'Map', 'map locations pins where'],
  ['Investments as a table', '/search?view=table', 'LayoutGrid', 'table list rows columns'],
  ['Portfolio', '/portfolio', 'Briefcase', 'portfolio my assets owned summary'],
  ['Portfolio holdings', '/portfolio?tab=hold', 'Briefcase', 'holdings holding assets owned table what i own'],
  ['Portfolio performance', '/portfolio?tab=perf', 'TrendingUp', 'performance gain loss value change cost returns'],
  ['Portfolio income and leases', '/portfolio?tab=lease', 'Briefcase', 'income leases lease expiry wault rent'],
  ['Portfolio exposure', '/portfolio?tab=exp', 'Layers', 'exposure concentration diversification region sector currency'],
  ['Shortlist', '/shortlist', 'Bookmark', 'saved bookmarks favourites shortlisted'],
  ['Compare your shortlist', '/shortlist?tab=compare', 'Columns2', 'compare comparison side by side'],
  ['Your mandate', '/account?tab=mand', 'SlidersHorizontal', 'mandate criteria targets requirements preferences yield price region tenure'],
  ['Activity', '/account?tab=act', 'TrendingUp', 'activity history log recent viewed searches messages'],
  ['Signed NDAs', '/account?tab=act#nda', 'Lock', 'nda ndas confidentiality agreement signed confidential'],
  ['Downloaded IMs', '/account?tab=act#ims', 'Download', 'im ims information memorandum memoranda downloads downloaded documents'],
  ['Messages to Knight Frank', '/account?tab=act#msgs', 'Info', 'messages enquiries sent inbox advisor'],
  ['Your profile and photo', '/account?tab=profile', 'Info', 'profile photo account details name email phone company role settings'],
  ['Your team and Knight Frank contact', '/team', 'Globe', 'team advisor relationship manager contact call whatsapp email knight frank'],
  ['Staff desk: manage investments', '/admin', 'Building2', 'staff admin desk manage listings opportunities publish drafts'],
  ['Add an investment (staff)', '/admin/new', 'Building2', 'add new create listing opportunity staff admin'],
];

export function entries(view: string, settings: Settings, staff = false): Entry[] {
  const out: Entry[] = PAGES(view).filter(([, path]) => staff || !path.startsWith('/admin')).map(([title, path, icon, words]) => ({ group: 'Go to', title, path, icon, words: `${title} ${words}` }));
  out.push({ group: 'Go to', title: 'Display settings', action: 'settings', icon: 'SlidersHorizontal', hint: 'Currency, area unit, yield basis', words: 'Display settings currency unit sq ft sq m square feet metres yield basis quoted' });
  out.push({ group: 'Go to', title: 'Speak to an advisor', action: 'advisor', icon: 'Info', hint: 'Send a message', words: 'Speak to an advisor contact message enquiry call help' });
  out.push({ group: 'Go to', title: 'Ask AI about the portal', action: 'ai', icon: 'Sparkles', hint: 'Assistant', words: 'Ask AI about the portal assistant copilot chat question' });
  const count = (k: 'asset_class' | 'region', v: string) => ALL.filter((p) => p[k] === v).length;
  for (const [k, n] of SECTORS) out.push({ group: 'Browse', title: n, meta: `${count('asset_class', k)} investments`, path: `/search?sector=${k}&view=${view}`, icon: 'Building2' });
  for (const [k, n] of REGIONS) out.push({ group: 'Browse', title: n, meta: `${count('region', k)} investments`, path: `/search?region=${k}&view=${view}`, icon: 'Globe' });
  for (const p of ALL) {
    out.push({
      group: 'Investments', title: p.name, sub: place(p), path: `/asset/${p.slug}`, icon: 'MapPin',
      meta: p.asking_price ? `${money(p.asking_price, p.currency)}${p.yield_pct ? ', ' + pct(yieldNum(p, settings)) : ''}` : 'Price on application',
      words: `${p.name} ${p.city} ${p.country} ${labelOf(SECTORS, p.asset_class)} ${labelOf(REGIONS, p.region)}`,
    });
  }
  return out;
}

export const norm = (s: string): string => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const FILLER = new Set(['a', 'an', 'and', 'the', 'my', 'me', 'i', 'to', 'of', 'for', 'in', 'on', 'with', 'show', 'open', 'go', 'see', 'view', 'page', 'please']);

const stem = (w: string): string => w.replace(/(ly|ies|es|s|ing|ed)$/, '');

/**
 * Every meaningful typed word must appear, or its stem. A word at the start of the text scores highest, then at the
 * start of a word; a page or action that holds the word whole scores more again, so "table" opens the table view
 * before Table Bay Lodge. Ties go to pages before investments, then to the page whose words match earliest. With nothing
 * typed, the first pages and sectors are offered.
 */
export function findEntries(all: Entry[], q: string): Entry[] {
  const typed = norm(q).split(/\s+/).filter(Boolean);
  if (!typed.length) return all.filter((e) => e.group === 'Go to').slice(0, 8).concat(all.filter((e) => e.group === 'Browse').slice(0, 3));
  const meant = typed.filter((w) => !FILLER.has(w));
  const words = meant.length ? meant : typed;
  return all
    .map((e) => {
      const hay = norm(e.words || `${e.title} ${e.sub || ''}`);
      const whole = ` ${hay.replace(/[^a-z0-9]+/g, ' ')} `;
      let score = 0;
      let first = Infinity;
      for (const w of words) {
        let i = hay.indexOf(w);
        const s = stem(w);
        if (i < 0 && s.length >= 3) i = hay.indexOf(s);
        if (i < 0) return null;
        first = Math.min(first, i);
        score += i === 0 ? 3 : hay.includes(' ' + w) || hay.includes(' ' + s) ? 2 : 1;
        if (e.group === 'Go to' && whole.includes(` ${w} `)) score += 3;
      }
      if (norm(e.title).startsWith(words[0])) score += 2;
      return { e, score, first: e.group === 'Go to' ? first : 0 };
    })
    .filter((x) => x !== null)
    .sort((a, b) => b.score - a.score || Number(a.e.group === 'Investments') - Number(b.e.group === 'Investments') || a.first - b.first)
    .slice(0, 9)
    .map((x) => x.e);
}
