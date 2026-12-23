import { ALL, STRATEGIES } from './domain';
import type { Filters } from './types';

export interface Understood {
  f: Filters;
  /** Things the parser had to guess, shown to the investor so nothing is silent. */
  assumed: string[];
  /** Topics the question asks about that the sample record does not hold. */
  skipped: string[];
  compare: boolean;
}

const WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };

// The first match wins, so the more specific phrases come first.
export const REGION_WORDS: ReadonlyArray<readonly [string, RegExp]> = [
  ['middle_east', /middle east|gulf|gcc/],
  ['rest_of_world', /rest of (the )?world/],
  ['europe', /europe/],
  ['uk', /\buk\b|united kingdom|britain|england/],
  ['usa', /\busa\b|united states|america/],
  ['asia', /\basia/],
  ['africa', /\bafrica\b/],
  ['australia', /australia/],
];

// A third entry is a subtype the sector word implies; the specific phrase must come before the general one.
export const SECTOR_WORDS: ReadonlyArray<readonly [string, RegExp, string?]> = [
  ['industrial_logistics_dc', /data cent/, 'data centre'],
  ['industrial_logistics_dc', /logistic|warehous/, 'logistics'],
  ['industrial_logistics_dc', /industrial/],
  ['retail', /retail park/, 'retail park'],
  ['retail', /retail|\bshops?\b|\bmalls?\b/],
  ['offices', /office/],
  ['hotels', /resort/, 'resort'],
  ['hotels', /hotel/],
  ['mixed_use', /mixed/],
  ['other', /care homes?|senior (?:living|housing)|retirement|elderly|aged care|assisted living|nursing homes?/, 'care home'],
  ['other', /school|education|learning campus|universit/, 'education'],
  ['other', /student/, 'student'],
  ['other', /health|medical|hospital|clinic/, 'health'],
  ['other', /life science|laborator/, 'life science'],
];

const SUB_WORD: Record<string, string> = { 'care home': 'care home', health: 'healthcare', education: 'education', student: 'student housing', 'life science': 'life science' };
export const subLabel = (sub: string): string => sub.split('|').map((s) => SUB_WORD[s] ?? s).join(' or ');
export const subMatch = (sub: string, subtype: string): boolean => sub.split('|').some((s) => subtype.includes(s));

/** Questions about data the sample record does not hold, so the answer can say so instead of guessing. */
const NOT_HELD: ReadonlyArray<readonly [RegExp, string]> = [
  [/\birr\b/, 'IRR'],
  [/\b(epc|breeam|leed|esg)\b|green|sustainab/, 'sustainability ratings'],
  [/\bnear\b|close to|minutes/, 'distances'],
  [/growth|forecast/, 'forecasts'],
  [/covenant|tenant rating/, 'tenant ratings'],
];

const CURRENCY_SYMBOL: Record<string, string> = { '€': 'EUR', '£': 'GBP', $: 'USD' };

/** Reads a plain-English question into filters using rules only. The AI assistant is layered on top of this. */
export function understand(q: string): Understood {
  const t = ' ' + q.toLowerCase().replace(/[?.!]+\s*$/, '') + ' ';
  const f: Record<string, string | number> = {};
  const assumed: string[] = [];

  const city = ALL.find((p) => t.includes(p.city.toLowerCase()));
  const country =
    ALL.find((p) => t.includes(p.country.toLowerCase())) ||
    (/\buae\b|emirates/.test(t) ? ALL.find((p) => p.country === 'United Arab Emirates') : undefined);
  const region = REGION_WORDS.find(([, re]) => re.test(t));
  if (city) Object.assign(f, { region: city.region, country: city.country, city: city.city });
  else if (region) f.region = region[0];
  else if (country) Object.assign(f, { region: country.region, country: country.country });
  if (f.region === 'europe' && !f.country) assumed.push('Europe does not include the UK');

  const sector = SECTOR_WORDS.find(([, re]) => re.test(t));
  if (sector) {
    f.sector = sector[0];
    if (sector[2]) f.sub = sector[2];
  }
  if (f.sector === 'other') {
    const subs = [...new Set(SECTOR_WORDS.filter(([k, re, sub]) => k === 'other' && sub && re.test(t)).map(([, , sub]) => sub as string))];
    if (subs.length) f.sub = subs.join('|');
  }

  const up = '(?:above|over|more than|at least|from|minimum|yielding|exceeding)';
  const down = '(?:below|under|less than|up to|maximum)';
  const num = '\\s*(?:of\\s*)?(\\d+(?:\\.\\d+)?)\\s*(?:%|per ?cent)';
  const y1 = t.match(new RegExp(up + num));
  const y2 = t.match(new RegExp(down + num));
  if (y1) f.minY = Number(y1[1]);
  if (y2) f.maxY = Number(y2[1]);
  {
    // Phrasings with the direction after the number: "7% or more", "6.5 percent and above", "7%+", "yield over 7".
    const more = '(?:(?:or|and)\\s+(?:more|above|over|higher|greater|better|up|plus)|\\+)';
    const less = '(?:(?:or|and)\\s+(?:less|below|under|lower|fewer))';
    const pc = '(\\d+(?:\\.\\d+)?)\\s*(?:%|per ?cent)';
    const yc = 'yield\\w*\\s*(?:of|at|is|:)?\\s*';
    // The lookahead stops a bare number from swallowing a price, a term or a size that follows it.
    const nu = '(\\d+(?:\\.\\d+)?)(?!\\d|\\.\\d|\\s*(?:m|mn|bn|million|billion|years?|yrs?|sq|%|per ?cent)\\b)';
    const a = t.match(new RegExp(pc + '\\s*' + more)) || t.match(new RegExp(yc + nu + '\\s*(?:%|per ?cent)?\\s*' + more));
    const b = t.match(new RegExp(pc + '\\s*' + less)) || t.match(new RegExp(yc + nu + '\\s*(?:%|per ?cent)?\\s*' + less));
    if (a && f.minY == null) f.minY = Number(a[1]);
    if (b && f.maxY == null) f.maxY = Number(b[1]);
    const yu = t.match(new RegExp(yc + '(?:' + up.slice(3, -1) + ')\\s*' + nu));
    const yd = t.match(new RegExp(yc + '(?:' + down.slice(3, -1) + ')\\s*' + nu));
    if (yu && f.minY == null) f.minY = Number(yu[1]);
    if (yd && f.maxY == null) f.maxY = Number(yd[1]);
  }

  const sum = '(€|£|\\$|aed|eur|gbp|usd)?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(m|mn|million|bn|billion)\\b';
  const val = (n: string, u: string) => Number(n.replace(/,/g, '')) * (u[0] === 'b' ? 1000 : 1);
  const btw = t.match(
    /between\s*(€|£|\$|aed|eur|gbp|usd)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:and|to|-)\s*(€|£|\$|aed|eur|gbp|usd)?\s*(\d[\d,]*(?:\.\d+)?)\s*(m|mn|million|bn|billion)\b/,
  );
  // "between 50 and 100m" states the unit once, so it is copied to the lower figure.
  const two = btw ? [btw[0], btw[1], btw[2], btw[5], btw[3], btw[4], btw[5]] : t.match(new RegExp(sum + '\\s*(?:and|to|-)\\s*' + sum));
  const hi = t.match(new RegExp(down + '\\s*' + sum));
  const lo = t.match(new RegExp('(?:above|over|more than|at least|from)\\s*' + sum));
  let c: string | undefined;
  if (two) {
    f.minP = val(two[2], two[3]);
    f.maxP = val(two[5], two[6]);
    c = two[1] || two[4];
  } else {
    if (hi) {
      f.maxP = val(hi[2], hi[3]);
      c = hi[1];
    }
    if (lo) {
      f.minP = val(lo[2], lo[3]);
      c = c || lo[1];
    }
  }
  {
    const more = '(?:(?:or|and)\\s+(?:more|above|over|higher|greater|up|plus)|\\+)';
    const less = '(?:or|and)\\s+(?:less|below|under|lower|fewer)';
    const pm = !two && f.minP == null && t.match(new RegExp(sum + '\\s*' + more));
    const pl = !two && f.maxP == null && t.match(new RegExp(sum + '\\s*' + less));
    if (pm) {
      f.minP = val(pm[2], pm[3]);
      c = c || pm[1];
    }
    if (pl) {
      f.maxP = val(pl[2], pl[3]);
      c = c || pl[1];
    }
  }
  if (f.minP || f.maxP) {
    f.pcur = c ? CURRENCY_SYMBOL[c] || c.toUpperCase() : 'USD';
    if (!c) assumed.push('Prices are in US dollars');
  }

  if (/(exclud\w*|\bno|\bnot|without) leasehold|freehold/.test(t)) f.tenure = 'freehold';
  else if (/leasehold/.test(t)) f.tenure = 'leasehold';
  if (/income[- ]producing/.test(t)) {
    f.income = '1';
    assumed.push('Income-producing means a disclosed net income above zero');
  }
  // Reversed so "core plus" is tried before "core", which would otherwise match first.
  const strat = STRATEGIES.slice()
    .reverse()
    .find(([k]) => new RegExp('\\b' + k.replace('_', '[- ]') + '\\b').test(t));
  if (strat) f.strategy = strat[0];
  if (/off[- ]market|confidential|\bnda\b/.test(t)) f.conf = '1';
  if (/under offer|already sold|reserved/.test(t)) f.status = 'under_offer';
  {
    const ln = '(\\d+(?:\\.\\d+)?)\\s*(?:\\+\\s*)?(?:years?|yrs?)';
    const ctx = '(?:lease|wault|unexpired|term|income secure\\w*|secured)';
    const longer = t.match(new RegExp(ctx + '[^.]{0,30}?(?:longer than|more than|over|above|at least|greater than|exceed\\w*|>)\\s*' + ln)) ||
      t.match(new RegExp('(?:longer than|more than|over|above|at least)\\s*' + ln + '[^.]{0,20}' + ctx));
    const shorter = t.match(new RegExp(ctx + '[^.]{0,30}?(?:shorter than|less than|under|below|at most|within|up to)\\s*' + ln));
    if (longer) f.minLease = Number(longer[1]);
    if (shorter) f.maxLease = Number(shorter[1]);
    const oc =
      t.match(/(\d+(?:\.\d+)?)\s*%\s*(?:occupied|occupancy|let|leased)/) ||
      t.match(/occupancy\s*(?:of|above|over|at least)\s*(\d+(?:\.\d+)?)\s*%/);
    if (oc) f.minOcc = Number(oc[1]);
    else if (/fully (let|occupied|leased)/.test(t)) f.minOcc = 100;
  }
  if (/(highest|best|top)[- ]yield/.test(t)) f.sort = 'yield';
  else if (/largest|biggest/.test(t)) f.sort = 'price_desc';
  else if (/cheapest|smallest/.test(t)) f.sort = 'price';
  const n =
    f.sort &&
    (t.match(/\b(two|three|four|five|[2-5]) (?:highest|best|top|largest|biggest|cheapest|smallest)/) || t.match(/top (two|three|four|five|[2-5])\b/));
  if (n) f.n = WORDS[n[1]] || Number(n[1]);
  const skipped = NOT_HELD.filter(([re]) => re.test(t)).map(([, w]) => w);
  return { f: f as Filters, assumed, skipped, compare: /compare/.test(t) };
}

export const EXAMPLES: readonly string[] = [
  'Logistics in Europe yielding above 6.5%',
  'Hotels in the Middle East below AED 500 million',
  'Compare the three highest-yielding offices in the UK',
];
