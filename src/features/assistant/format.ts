/**
 * Puts every answer, from the model or from the built-in tools, in one shape before it is drawn: a lead, then one row
 * per item, then a takeaway. No words are changed, and the same items are never listed twice.
 * All text is escaped here; the returned markup is safe to insert.
 */
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"]/g, (c) => ESCAPES[c]);
const inl = (s: string): string => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const BULLET = /^([-•*]|\d+[.)])\s+/;

/** Where the first semicolon outside brackets sits, or -1. */
function topSemi(s: string): number {
  let depth = 0;
  for (let i = 0; i < s.length - 1; i++) {
    const c = s[i];
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (c === ';' && depth === 0 && s[i + 1] === ' ') return i;
  }
  return -1;
}

function splitTop(s: string): string[] {
  const out: string[] = [];
  let rest = s;
  let k: number;
  while ((k = topSemi(rest)) >= 0) {
    out.push(rest.slice(0, k));
    rest = rest.slice(k + 2);
  }
  out.push(rest);
  return out;
}

// Breaks only before a capital, a digit that starts a count, or a $, so "8.6%" and "1. " stay whole.
const sentencesOf = (s: string): string[] =>
  s.split(/(?<=[.!?])\s+(?=[A-Z"“$]|\d+\s+(?:of|holdings?|opportunit|investment))/).map((x) => x.trim()).filter(Boolean);

function shortParas(p: string): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  for (const s of sentencesOf(p)) {
    if (cur.length && (cur.length >= 2 || (cur.join(' ') + ' ' + s).length > 250)) {
      out.push(cur.join(' '));
      cur = [];
    }
    cur.push(s);
  }
  if (cur.length) out.push(cur.join(' '));
  return out;
}

/** "Name (details)" or "Name: details" becomes a bold name over a quieter line, keeping every original character. */
export function itemHtml(raw: string): string {
  const s = raw.trim();
  let m: RegExpMatchArray | null = s.match(/^([A-Z0-9][^():;]{1,68}?)\s+\((.+)\)\.?$/s);
  let sep = [' (', ')'];
  if (!m) {
    m = s.match(/^([A-Z][^():;.]{1,48}):\s+(.{4,})$/s);
    sep = [': ', ''];
    if (m && m[1].split(/\s+/).length > 6) m = null;
  }
  if (!m) return inl(s);
  m[2] = m[2].replace(/^[\s:;,\u2013-]+/, '').trim();
  if (m[2].length < 2) return inl(m[1]);
  // A name is mostly capitalised words; a phrase such as "Compare them, or add items" is not.
  const words = m[1].split(/\s+/);
  const titled = words.filter((w) => /^[A-Z0-9£$€]/.test(w)).length;
  if (titled < Math.ceil(words.length / 2) || /^(the|a|an|these|those|there|it|they|this|that|\d+ of)\b/i.test(m[1]) || /[a-z]{3,} (is|are|has|have|was|were) /.test(m[1])) return inl(s);
  return `<b>${inl(m[1])}</b><span class="sr">${sep[0]}</span><span class="det${m[2].length > 26 ? ' long' : ''}">${inl(m[2])}</span>${sep[1] ? `<span class="sr">${sep[1]}</span>` : ''}`;
}

const AL_ITEM = '[A-Z0-9][^,()]{1,60}?\\s\\([^()]*\\d[^()]*\\)';
const AL_SEP = '(?:,\\s+and\\s+|,\\s+|\\s+and\\s+)';
const AL_ITEMS = `(${AL_ITEM}(?:${AL_SEP}${AL_ITEM})+)`;
const AL_COLON = new RegExp(`^(.+?):\\s+${AL_ITEMS}\\.?\\s*(.*)$`);
const AL_ARE = new RegExp(`^(.+?\\b(?:are|is|include|includes|were))\\s+${AL_ITEMS}\\.?\\s*(.*)$`);

/** "Lead: Name (figure), Name (figure) and Name (figure)." as a lead sentence and one item each. */
function commaList(line: string): { lead: string; items: string[]; tail: string } | null {
  const m = line.match(AL_COLON) || line.match(AL_ARE);
  if (!m) return null;
  const items = (m[2].match(new RegExp(AL_ITEM, 'g')) ?? []).map((x) => x.replace(/^and\s+/, '').trim());
  return items.length >= 2 ? { lead: m[1] + ':', items, tail: m[3].trim() } : null;
}

function splitItems(s: string): string[] {
  const out: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && c === ',' && s[i + 1] === ' ') { out.push(s.slice(from, i)); from = i + 2; }
  }
  out.push(s.slice(from));
  return out.flatMap((x, i, all) => {
    const t = x.replace(/^and\s+/, '');
    const j = i === all.length - 1 ? t.search(/\s+and\s+(?=[A-Z0-9][^,]*\d)/) : -1;
    return j > 0 ? [t.slice(0, j), t.slice(j).replace(/^\s+and\s+/, '')] : [t];
  });
}

const FIGURE_ITEM = /^([A-Z0-9][^,:;()]*?[A-Za-z0-9'\u2019)])\s+(?:(?:at|of|on|with|is|was)\s+)?([+\-\u2212~]?[$\u00a3\u20ac\u20C3]?\s?\d[\d.,]*\s*(?:%|bn|m|k|x|years?|yrs?|sq m)?(?:\s[^,;]*)?)$/;

function figureList(sentence: string): { lead: string; rows: string[]; tail: string } | null {
  const m = sentence.match(/^(.{6,}?(?::|\b(?:are|is|were|include|includes|was)))\s+([A-Z0-9].+)$/s);
  if (!m) return null;
  let body = m[2].trim();
  let tail = '';
  const cut = body.search(/\.\s+[A-Z]/);
  if (cut > 0) { tail = body.slice(cut + 1).trim(); body = body.slice(0, cut); }
  body = body.replace(/\.$/, '');
  const parts = splitItems(body);
  if (parts.length < 3) return null;
  const rows: string[] = [];
  for (const part of parts) {
    const it = part.trim().match(FIGURE_ITEM);
    if (!it) return null;
    const words = it[1].split(/\s+/);
    if (words.length > 8 || words.filter((w) => /^[A-Z0-9]/.test(w)).length < Math.ceil(words.length / 2)) return null;
    rows.push(`${it[1]}: ${it[2].trim()}`);
  }
  return { lead: m[1].replace(/\s+(?:are|is|were|include|includes|was)$/i, '').replace(/:?$/, ':'), rows, tail };
}

function phraseList(sentence: string): { lead: string; rows: string[]; tail: string } | null {
  const m = sentence.match(/^([^:]{12,110}:)\s+([a-zA-Z].+)$/s);
  if (!m || m[1].split(/\s+/).length < 3) return null;
  let body = m[2].trim();
  let tail = '';
  const cut = body.search(/\.\s+[A-Z]/);
  if (cut > 0) { tail = body.slice(cut + 1).trim(); body = body.slice(0, cut); }
  body = body.replace(/\.$/, '');
  if (/[:;]/.test(body)) return null;
  const parts = splitItems(body).map((x) => x.trim());
  const last = parts[parts.length - 1];
  const j = last.search(/\s+and\s+/);
  if (j > 0) parts.splice(parts.length - 1, 1, last.slice(0, j), last.slice(j).replace(/^\s+and\s+/, ''));
  if (parts.length < 3 || parts.some((x) => !x || x.split(/\s+/).length > 10)) return null;
  return { lead: m[1], rows: parts.map((x) => x.replace(/^./, (c) => c.toUpperCase())), tail };
}

/** @param known investment and holding names, longest first */
export function structureAnswer(text: string, known: string[]): string {
  let raw = String(text || '').replace(/\*\*/g, '').replace(/([.:!?;])\s+-\s+(?=[A-Z0-9])/g, '$1\n- ');
  if (known.length) {
    const alt = known.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const joined = new RegExp(`\\s+[-\u2013\u2014]\\s+(?=(?:${alt})\\s*[:(])`, 'g');
    if ((raw.match(joined) || []).length >= 1) raw = raw.replace(joined, '\n- ').replace(new RegExp(`([:])\\s+(?=(?:${alt})\\s*:)(?=[^\\n]*\\n- )`), '$1\n- ');
  }
  raw = raw.trim();
  if (!raw) return raw;
  let lines = raw.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const isBullet = (l: string) => BULLET.test(l);
  const bullets = lines.filter(isBullet);

  if (bullets.length >= 2) {
    const names = bullets.map((b) => b.replace(BULLET, '').split(/[:(]/)[0].trim()).filter((n) => n.length > 2);
    let lead = false;
    const body = lines.map((l) => {
      if (isBullet(l)) return l;
      const hit = names.filter((n) => l.includes(n));
      if (hit.length < 2) return l;
      // A sentence that repeats the listed names keeps only its opening words, once.
      const at = Math.min(...hit.map((n) => l.indexOf(n)));
      const head = l.slice(0, at).replace(/\b(are|is|include|includes|were|:)\s*$/i, '').replace(/[\s:,]+$/, '').trim();
      if (head.length < 6 || lead) return null;
      lead = true;
      return head + ':';
    }).filter((l): l is string => !!l);
    return (isBullet(lines[0]) ? ['At a glance:', ...body] : body).join('\n');
  }

  const startsKnown = (c: string) => known.find((n) => c.startsWith(n));
  // A line made of several "Name: details." sentences is split so each becomes its own row.
  lines = lines.flatMap((l) => {
    const ss = sentencesOf(l);
    return ss.length > 1 && ss.filter((x) => known.some((n) => x.startsWith(n + ':'))).length >= 2 ? ss : [l];
  });
  // Separate "Name: details" lines (a comparison) become rows.
  const nameLines = lines.filter((l) => known.some((n) => l.startsWith(n + ':') || l.startsWith(n + ' (')));
  if (nameLines.length >= 2) {
    const o: string[] = [];
    lines.forEach((l) => {
      if (!nameLines.includes(l)) return o.push(l);
      if (!o.length) o.push('At a glance:');
      return o.push('- ' + l);
    });
    return o.join('\n');
  }

  // "Lead: Name, details, and Name, details." in prose: one row per name.
  const nameSplit = (s: string): { lead: string; rows: string[] } | null => {
    const hits: { n: string; i: number }[] = [];
    known.forEach((n) => {
      let i = s.indexOf(n);
      while (i >= 0) {
        const at = i;
        if (!hits.some((h) => at < h.i + h.n.length && at + n.length > h.i)) hits.push({ n, i: at });
        i = s.indexOf(n, at + n.length);
      }
    });
    hits.sort((x, y) => x.i - y.i);
    if (hits.length < 2) return null;
    const lead = s.slice(0, hits[0].i).trim();
    if (hits.length < 3 && (lead.length < 6 || !/(:|\b(are|include|includes|have))$/i.test(lead))) return null;
    const rows = hits.map((h, k) => {
      let d = s.slice(h.i + h.n.length, hits[k + 1] ? hits[k + 1].i : s.length).trim()
        .replace(/\.$/, '').replace(/,?\s*(?:followed by|then|and then|while|whereas|versus|vs\.?)\s*$/i, '').replace(/(,\s*and|,|\band|;)\s*$/i, '').trim().replace(/^[:,–-]\s*/, '');
      if (/^\(.*\)$/.test(d)) d = d.slice(1, -1);
      d = d.replace(/^(followed by|then|and)\s+/i, '');
      return d.length >= 4 ? h.n + ': ' + d : null;
    });
    if (!rows.every((r): r is string => !!r)) return null;
    return { lead: !lead ? '' : /:$/.test(lead) ? lead : lead.replace(/\s+(are|is|include|includes|has|have)$/i, '') + ':', rows };
  };

  const out: string[] = [];
  let done = false;
  for (const l of lines) {
    if (done || isBullet(l)) { out.push(l); continue; }
    const sents = sentencesOf(l);
    const k = sents.findIndex((s) => topSemi(s) > 0 && !/^[^;]{4,70}:\s/.test(s));
    if (k < 0) {
      const emit = (fi: number, f: { lead: string; rows: string[]; tail: string }) => {
        sents.slice(0, fi).forEach((x) => out.push(x));
        out.push(f.lead);
        f.rows.forEach((x) => out.push('- ' + x));
        const after = [f.tail, ...sents.slice(fi + 1)].filter(Boolean).join(' ');
        if (after) out.push(after);
        done = true;
      };
      const fg = sents.findIndex((x) => figureList(x));
      if (fg >= 0) { emit(fg, figureList(sents[fg])!); continue; }
      const ns = sents.findIndex((x) => nameSplit(x));
      const r = ns >= 0 ? nameSplit(sents[ns]) : null;
      if (!r) {
        const pl = sents.findIndex((x) => phraseList(x));
        if (pl < 0) { out.push(l); continue; }
        emit(pl, phraseList(sents[pl])!);
        continue;
      }
      sents.slice(0, ns).forEach((x) => out.push(x));
      if (r.lead) out.push(r.lead);
      r.rows.forEach((x) => out.push('- ' + x));
      if (sents.length > ns + 1) out.push(sents.slice(ns + 1).join(' '));
      done = true;
      continue;
    }
    const clauses = splitTop(sents[k].replace(/\.$/, '')).map((c) => c.trim()).filter(Boolean);
    if (clauses.length < 2 || !(clauses.length >= 3 || clauses.every((c) => startsKnown(c)))) { out.push(l); continue; }
    // A sentence naming the items with a figure each, then what stands out about each: one row per item.
    const pre = sents.slice(0, k);
    const cl = pre.length ? commaList(pre[pre.length - 1]) : null;
    if (cl && !cl.tail) {
      const rest = sents.slice(k + 1);
      const take = (name: string) => {
        const c = clauses.find((x) => x.startsWith(name));
        if (c) return c.slice(name.length).trim();
        const j = rest.findIndex((x) => x.startsWith(name));
        return j >= 0 ? rest.splice(j, 1)[0].slice(name.length).trim().replace(/\.$/, '') : '';
      };
      pre.slice(0, -1).forEach((x) => out.push(x));
      out.push(cl.lead);
      cl.items.forEach((item) => {
        const m = item.match(/^(.*?)\s\((.*)\)$/);
        if (!m) return;
        const d = take(m[1].trim());
        out.push('- ' + m[1].trim() + ': ' + m[2] + (d ? ' · ' + d : ''));
      });
      if (rest.length) out.push(rest.join(' '));
      done = true;
      continue;
    }
    if (k > 0) out.push(sents.slice(0, k).join(' '));
    else out.push('At a glance:');
    for (const c of clauses) {
      const n = startsKnown(c);
      out.push('- ' + (n ? n + ': ' + c.slice(n.length).trim() : c));
    }
    if (sents.length > k + 1) out.push(sents.slice(k + 1).join(' '));
    done = true;
  }
  return out.join('\n');
}

const FIGURE = /(?<![\w>.])([+\-\u2212]?(?:[$\u00a3\u20ac\u20C3]\s?|(?:AED|USD|GBP|EUR|SGD|S\$)\s?)\d[\d.,]*\s?(?:bn|m|k)?\b|[+\-\u2212]?\d[\d.,]*\s?%)/g;

/** The lead's key figures in bold, at most three. Works on escaped text, outside any tag. */
export function boldFigures(html: string): string {
  if (/<strong>/.test(html)) return html;
  let n = 0;
  return html.replace(FIGURE, (m) => (n++ < 3 ? `<strong>${m}</strong>` : m));
}

/** One top-level element of an answer. The stylesheet styles these as direct children, so none may be wrapped. */
export interface Block { tag: 'p' | 'ul' | 'ol'; className?: string; html: string; after?: boolean }

/** One list sets its figures one way: if any row's figure is too long to sit beside its name, every row's goes underneath. */
export function evenRows(rows: string[]): string[] {
  return rows.some((r) => r.includes('class="det long"')) ? rows.map((r) => r.replace('class="det"', 'class="det long"')) : rows;
}

function listOf(items: string[]): Block {
  const ordered = items.length > 1 && items.every((i) => /^\d+[.)]\s/.test(i));
  const tag = ordered ? 'ol' : 'ul';
  const rows = items.map((i) => {
    const number = ordered ? `<span class="sr">${esc(i.match(/^\d+[.)]/)?.[0])} </span>` : '';
    return `<li>${number}${itemHtml(ordered ? i.replace(/^\d+[.)]\s+/, '') : i)}<span class="sr">; </span></li>`;
  });
  return { tag, className: 'al', html: evenRows(rows).join('') };
}

/**
 * A row that only repeats what the card for the same investment already shows (its name, yield, price, status) adds nothing.
 * A row that says more (lease length, occupancy, a reason) stays.
 */
export function repeatsCard(item: string, listed: string[]): boolean {
  const s = item.replace(/^\d+[.)]\s+/, '').trim();
  const name = listed.find((n) => s.startsWith(n));
  if (!name) return false;
  const rest = s.slice(name.length)
    .replace(/\b(?:AED|USD|GBP|EUR|SGD)\b|[$£€\u20C3\u00A0]|S\$/g, ' ')
    .replace(/\d[\d.,]*\s*(?:%|bn|m|k)?/gi, ' ')
    .replace(/\b(?:yield|yields|yielding|price|priced|asking|at|under offer|available|after buying costs|on offer|a|an|the|of|with|and|is|has|net|quoted)\b/gi, ' ')
    .replace(/[\s:;,.()·\u2013\u2014-]+/g, '');
  return rest.length === 0;
}

/**
 * What a row says beyond its card: the row's text with the name, price, yield and filler words taken out.
 * Short leftovers ("7.4 years lease", "92% let") belong on the card's own detail line; anything longer is a reason that stays in the list.
 */
export function extraOf(item: string, listed: string[]): { name: string; extra: string } | null {
  const s = item.replace(/^\d+[.)]\s+/, '').trim();
  const name = listed.find((n) => s.startsWith(n));
  if (!name) return null;
  const extra = s.slice(name.length)
    .replace(/(?:\b(?:AED|USD|GBP|EUR|SGD)\s?|S\$|[$£€\u20C3])\s?\d[\d.,]*\s*(?:bn|m|k)?\b/gi, ' ')
    .replace(/\b\d[\d.,]*\s*%(?!\s*(?:let|occup|leas|vacan|ltv|loan|gain|loss|growth|of|met))(?:\s*(?:yield|yielding))?/gi, ' ')
    .replace(/\b(?:in|at|near)\s+[A-Z][A-Za-z' -]*/g, ' ')
    .replace(/\b(?:yield|yields|yielding|price|priced|asking|at|available|after buying costs|on offer)\b/gi, ' ')
    .replace(/^[\s:;,.()·\u2013\u2014-]+|[\s:;,.()·\u2013\u2014-]+$/g, '')
    .replace(/\s*[,;·]\s*(?=[,;·]|$)/g, '')
    .replace(/\s{2,}/g, ' ').trim();
  if (!extra) return { name, extra: '' };
  if (extra.length > 40 || extra.split(/\s+/).length > 6 || /[()]/.test(extra)) return null;
  return { name, extra };
}

/** @param raw show the text as written, without reshaping it into rows
 *  @param listed names of the investments drawn as cards under the answer, so rows that only repeat them are left out */
export function answerBlocks(text: string, known: string[], raw = false, listed: string[] = [], extras?: Record<string, string>): Block[] {
  const lines = (raw ? String(text || '') : structureAnswer(text, known)).split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const blocks: (Block | { p: string; after?: boolean })[] = [];
  let buf: string[] = [];
  let later = false;
  const paras = (s: string) => shortParas(s).forEach((p) => blocks.push(later ? { p, after: true } : { p }));
  const listAt = (items: string[]): Block => (later ? { ...listOf(items), after: true } : listOf(items));
  const dropped = (items: string[]) => {
    const gone = drops(items);
    if (gone) later = true;
    return gone;
  };
  const drops = (items: string[]) => {
    if (listed.length < 2 || items.length < 2) return false;
    if (items.every((i) => repeatsCard(i, listed))) return true;
    if (!extras) return false;
    const found = items.map((i) => extraOf(i, listed));
    if (!found.every((f): f is { name: string; extra: string } => !!f)) return false;
    const distinct = new Set(found.map((f) => f.extra).filter(Boolean));
    if (distinct.size > 1 || found.filter((f) => f.extra).length === 1) found.forEach((f) => { if (f.extra) extras[f.name] = f.extra; });
    return true;
  };
  const flush = () => { if (buf.length) { if (!dropped(buf)) blocks.push(listAt(buf)); buf = []; } };

  for (const l of lines) {
    if (BULLET.test(l)) { buf.push(l.replace(/^[-•*]\s+/, '')); continue; }
    flush();
    const cl = raw ? null : commaList(l);
    if (cl) {
      if (drops(cl.items)) { paras(cl.lead); later = true; if (cl.tail) paras(cl.tail); continue; }
      paras(cl.lead);
      blocks.push(listAt(cl.items));
      if (cl.tail) paras(cl.tail);
      continue;
    }
    const semi = topSemi(l);
    const colon = semi > 0 ? l.lastIndexOf(': ', semi) : -1;
    if (colon <= 6) { paras(l); continue; }
    const items = splitTop(l.slice(colon + 2));
    let tail = '';
    const last = items[items.length - 1];
    // Leading numbers are masked so the full stop after them is not read as the end of the list.
    const cut = last.replace(/^\d+[.)]\s+/, (m) => '_'.repeat(m.length)).search(/\.\s+(?=[A-Z"“]|\d+\s+(?:of|holdings?|opportunit|investment))/);
    if (cut > 0) {
      tail = last.slice(cut + 1).trim();
      items[items.length - 1] = last.slice(0, cut);
    }
    const kept = items.map((i) => i.replace(/\.$/, ''));
    paras(l.slice(0, colon + 1));
    if (!dropped(kept)) blocks.push(listAt(kept));
    if (tail) paras(tail);
  }
  flush();
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    if (!('p' in b) || (blocks[i + 1] && 'tag' in blocks[i + 1])) continue;
    if (/^at a glance:?$/i.test(b.p.trim())) blocks.splice(i, 1);
  }

  let lead = -1;
  const head = blocks[0];
  if (head && 'p' in head) {
    const first = sentencesOf(head.p)[0] || '';
    if (first.length >= 12 && first.length <= 220 && first.length < head.p.length) {
      const rest = head.p.slice(first.length).trim();
      blocks.splice(0, 1, { p: first }, ...shortParas(rest).map((p) => ({ p })));
    }
    lead = 0;
  }
  return blocks.map((b, i) => ('tag' in b ? b : { tag: 'p', className: i === lead ? ((b as { p: string }).p.length > 220 ? 'alead soft' : 'alead') : undefined, html: i === lead ? boldFigures(inl(b.p)) : inl(b.p), ...(b.after ? { after: true } : {}) }));
}

export const fmtAnswer = (text: string, known: string[], raw = false, listed: string[] = []): string =>
  answerBlocks(text, known, raw, listed).map((b) => `<${b.tag}${b.className ? ` class="${b.className}"` : ''}>${b.html}</${b.tag}>`).join('');
