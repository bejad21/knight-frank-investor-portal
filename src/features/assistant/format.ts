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

/** @param known investment and holding names, longest first */
export function structureAnswer(text: string, known: string[]): string {
  const raw = String(text || '').replace(/\*\*/g, '').replace(/([.:!?;])\s+-\s+(?=[A-Z0-9])/g, '$1\n- ').trim();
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
    if (hits.length < 3 && (lead.length < 6 || !/(:|\b(are|is|include|includes|has|have))$/i.test(lead))) return null;
    const rows = hits.map((h, k) => {
      let d = s.slice(h.i + h.n.length, hits[k + 1] ? hits[k + 1].i : s.length).trim()
        .replace(/\.$/, '').replace(/(,\s*and|,|\band|;)\s*$/i, '').trim().replace(/^[:,–-]\s*/, '');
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
      const ns = sents.findIndex((x) => nameSplit(x));
      const r = ns >= 0 ? nameSplit(sents[ns]) : null;
      if (!r) { out.push(l); continue; }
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

/** One top-level element of an answer. The stylesheet styles these as direct children, so none may be wrapped. */
export interface Block { tag: 'p' | 'ul' | 'ol'; className?: string; html: string }

function listOf(items: string[]): Block {
  const ordered = items.length > 1 && items.every((i) => /^\d+[.)]\s/.test(i));
  const tag = ordered ? 'ol' : 'ul';
  const rows = items.map((i) => {
    const number = ordered ? `<span class="sr">${esc(i.match(/^\d+[.)]/)?.[0])} </span>` : '';
    return `<li>${number}${itemHtml(ordered ? i.replace(/^\d+[.)]\s+/, '') : i)}<span class="sr">; </span></li>`;
  });
  return { tag, className: 'al', html: rows.join('') };
}

/** @param raw show the text as written, without reshaping it into rows */
export function answerBlocks(text: string, known: string[], raw = false): Block[] {
  const lines = (raw ? String(text || '') : structureAnswer(text, known)).split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const blocks: (Block | { p: string })[] = [];
  let buf: string[] = [];
  const paras = (s: string) => shortParas(s).forEach((p) => blocks.push({ p }));
  const flush = () => { if (buf.length) { blocks.push(listOf(buf)); buf = []; } };

  for (const l of lines) {
    if (BULLET.test(l)) { buf.push(l.replace(/^[-•*]\s+/, '')); continue; }
    flush();
    const cl = raw ? null : commaList(l);
    if (cl) {
      paras(cl.lead);
      blocks.push(listOf(cl.items));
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
    paras(l.slice(0, colon + 1));
    blocks.push(listOf(items.map((i) => i.replace(/\.$/, ''))));
    if (tail) paras(tail);
  }
  flush();

  // The lead: a single short sentence set in the serif. A longer first sentence stays an ordinary paragraph.
  let lead = -1;
  const head = blocks[0];
  if (head && 'p' in head) {
    const first = sentencesOf(head.p)[0] || '';
    if (first.length >= 12 && first.length <= 150 && first.length < head.p.length) {
      const rest = head.p.slice(first.length).trim();
      blocks.splice(0, 1, { p: first }, ...shortParas(rest).map((p) => ({ p })));
      lead = 0;
    } else if (head.p.length <= 150) lead = 0;
  }
  return blocks.map((b, i) => ('tag' in b ? b : { tag: 'p', className: i === lead ? 'alead' : undefined, html: inl(b.p) }));
}

export const fmtAnswer = (text: string, known: string[], raw = false): string =>
  answerBlocks(text, known, raw).map((b) => `<${b.tag}${b.className ? ` class="${b.className}"` : ''}>${b.html}</${b.tag}>`).join('');
