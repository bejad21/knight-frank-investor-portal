import { labelOf, SECTORS } from '@/lib/domain';
import type { Answer } from './env';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9% ]+/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s: string) => new Set(norm(s).split(' ').filter((w) => w.length > 3));

/** True when two questions ask nearly the same thing. */
export function sameAsk(a: string, b: string): boolean {
  const x = words(a), y = words(b);
  if (!x.size || !y.size) return false;
  let shared = 0;
  x.forEach((w) => { if (y.has(w)) shared++; });
  return shared / Math.min(x.size, y.size) >= 0.75;
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const KEY_LABELS: Record<string, string> = { search_assets: 'Search', compare_assets: 'Comparison', asset_facts: 'Investment record', mandate_fit: 'Your mandate', portfolio: 'Your portfolio', recent: 'Recent activity', shortlist: 'Shortlist', navigate: 'Navigation' };

/**
 * Up to three questions the investor could ask next, worded as the investor would say them and worked out from what the
 * answer showed. None after a refusal, a greeting, a receipt, an error or a fallback; never one that repeats a button.
 */
export function followUps(question: string, a: Answer): string[] {
  if (!a.text || a.via === 'guard' || a.via === 'down' || a.receipt || a.retry) return [];
  const q = question.toLowerCase();
  const tools = (a.tools ?? []).map((t) => KEY_LABELS[t] ?? t);
  const list = a.list ?? [];
  const out: string[] = [];

  if (list.length >= 2) {
    const ys = list.map((p) => p.yield_pct).filter((y): y is number => typeof y === 'number');
    if (ys.length >= 3) {
      const t = Math.round(median(ys) * 2) / 2;
      if (t > Math.min(...ys)) out.push(`Which of these yield above ${t}%?`);
    }
    out.push(/\b(cheap|price|priced|expens|afford)/.test(q) ? 'Which of these has the highest yield?' : 'Which of these is the cheapest?');
    if (!tools.includes('Your mandate') && !/\bmandate\b/.test(q)) out.push('Which of these fits my mandate best?');
    else if (list.some((p) => p.wault_years != null) && !/\b(lease|wault)\b/.test(q)) out.push('Which of these has the longest lease?');
  } else if (list.length === 1) {
    const p = list[0];
    if (!tools.includes('Your mandate') && !/\bmandate\b/.test(q)) out.push(`Does ${p.name} fit my mandate?`);
    if (p.wault_years != null && !/\b(lease|wault)\b/.test(q)) out.push(`How long is the lease on ${p.name}?`);
    if (p.country && p.asset_class) out.push(`Show ${labelOf(SECTORS, p.asset_class).toLowerCase()} in ${p.country}`);
  } else if (tools.includes('Your portfolio')) {
    out.push('Which of my leases end soonest?', 'How is my portfolio split by region?', 'Which holding has the weakest return?');
  } else if (tools.includes('Shortlist')) {
    out.push('Which of my shortlist has the highest yield?', 'Compare my shortlist');
  } else if (tools.includes('Meaning of a term')) {
    if (/\b(wault|lease)\b/.test(q)) out.push('Which investments have the longest average lease?');
    else if (/\byield\b/.test(q)) out.push('Show the highest-yielding investments');
    else if (/\bmandate\b/.test(q)) out.push('Which investments match my mandate?');
  }

  const buttons = (a.alts ?? []).map(([, text]) => text);
  return out
    .filter((c) => !sameAsk(c, question) && !buttons.some((b) => sameAsk(c, b)))
    .filter((c, i, all) => all.findIndex((d) => sameAsk(d, c)) === i)
    .slice(0, list.length >= 2 ? 3 : 2);
}

/** Where a source chip leads, as an address inside the current design ("" root), or null when it is only a label. */
export function sourceHref(label: string, a: Answer): string | null {
  switch (label) {
    case 'Opportunity record':
    case 'Investment record': return a.list?.length === 1 ? `/asset/${a.list[0].slug}` : null;
    case 'Your portfolio': return '/portfolio';
    case 'Your mandate': return '/portfolio?tab=mand';
    case 'Shortlist': return '/shortlist';
    case 'Comparison': return a.go ? a.go.replace(/^#/, '') : '/shortlist?tab=compare';
    case 'Recent activity': return '/shortlist?tab=act';
    default: return null;
  }
}

/** The label a source chip shows: "Search · 8 matches" says how many the search found. */
export function sourceLabel(label: string, a: Answer): string {
  if (label === 'Search' && a.total != null && a.list?.length) return `Search · ${a.total} ${a.total === 1 ? 'match' : 'matches'}`;
  if ((label === 'Investment record' || label === 'Opportunity record') && a.list?.length === 1) return `Record · ${a.list[0].name}`;
  return label;
}

/** The wording shown while the model works, by the seconds waited so far. */
export function progressText(question: string, seconds: number, count: number): string {
  const own = /\b(my|portfolio|holdings?)\b/i.test(question);
  if (seconds < 2.5) return 'Reading your question…';
  if (seconds < 6) return own ? 'Checking your holdings…' : `Searching ${count} investments…`;
  if (seconds < 12) return 'Checking the figures against the records…';
  return 'Still working. This is taking longer than usual…';
}

/** One sentence for a screen reader when an answer arrives: the lead, and how many investments are listed. */
export function announce(a: Answer): string {
  const lead = (a.text || '').split(/(?<=[.!?])\s+/)[0]?.replace(/\*\*/g, '').trim() ?? '';
  const n = a.list?.length ?? 0;
  return [lead, n > 1 ? `${n} investments are listed below.` : ''].filter(Boolean).join(' ');
}

/** The cause and the way out for a failure the engine could not recover from. */
export function failureAnswer(question: string, kind: 'load' | 'run'): Answer {
  return {
    text: kind === 'load'
      ? 'The assistant could not start, most likely because the connection dropped. Nothing was lost. Try again.'
      : 'Something went wrong while I worked that out, and nothing was guessed. Try again, or ask it another way.',
    via: 'guard',
    tools: [],
    retry: question,
  };
}
