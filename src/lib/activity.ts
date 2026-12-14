/** Shortlist, Activity: the log, the memoranda downloaded, the NDAs signed and the messages sent, as one list, newest first. */
import type { Property } from './types';

export interface LogEntry { text: string; at: string; on?: string }
export interface Download { n: number; last: string }
export interface Signature { name: string; role: string; org: string; at: string }
export interface Message { to: string; from?: { name: string; org: string; phone?: string } | null; slug?: string; text: string; at: string }

export type Kind = 'view' | 'save' | 'cmp' | 'mand' | 'doc' | 'im' | 'msg' | 'nda' | 'other';
export type Filter = 'all' | 'doc' | 'msg' | 'nda' | 'view';

export const FILTER_OF: Record<Kind, Filter | 'other'> = { view: 'view', save: 'view', cmp: 'view', mand: 'view', doc: 'doc', im: 'doc', msg: 'msg', nda: 'nda', other: 'other' };

export interface Event {
  t: Kind;
  p?: Property;
  when: Date | null;
  time: string;
  text: string;
  downloads?: number;
  signed?: Signature;
  message?: Message;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Reads "10 December 2026" and "10 Dec 2026, 14:05". */
export function readDate(s: string): Date | null {
  const m = /(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})(?:\D+?(\d{1,2}):(\d{2}))?/.exec(s || '');
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  return m && month >= 0 ? new Date(+m[3], month, +m[1], +(m[4] || 0), +(m[5] || 0)) : null;
}

const clock = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
/** The names a log entry may use for an investment. */
export const namesOf = (p: Property): string[] => [p.name, `Confidential, ${p.ref}`, p.ref].filter(Boolean);

const kindOf = (s: string): Kind =>
  /^Viewed /.test(s) ? 'view' : /shortlist$/.test(s) ? 'save' : /comparison$/.test(s) ? 'cmp' : /mandate/i.test(s) ? 'mand'
    : /^Signed the NDA/.test(s) ? 'nda' : /^Downloaded/.test(s) ? 'doc' : /^Sent /.test(s) ? 'msg' : 'other';

export function buildEvents(
  data: { log: LogEntry[]; ims: Record<string, Download>; ndas: Record<string, Signature>; messages: Message[] },
  all: Property[],
): Event[] {
  const find = (slug: string) => all.find((p) => p.slug === slug);
  const log = data.log.map((a) => ({ ...a, when: a.on ? new Date(a.on) : null }));
  const taken = new Set<(typeof log)[number]>();
  /** A download or signature has its own card, so its log lines are used for the time and then left out. */
  const logged = (prefix: string, p: Property) => {
    const hits = log.filter((a) => a.text.startsWith(prefix) && namesOf(p).includes(a.text.slice(prefix.length)));
    hits.forEach((a) => taken.add(a));
    return hits[0];
  };
  const events: Event[] = [];
  for (const [slug, e] of Object.entries(data.ims)) {
    const p = find(slug);
    if (!p) continue;
    logged('Downloaded the IM for ', p);
    const when = new Date(e.last);
    events.push({ t: 'im', p, downloads: e.n, when, time: clock(when), text: 'Information memorandum downloaded' });
  }
  for (const [slug, n] of Object.entries(data.ndas)) {
    const p = find(slug);
    if (!p) continue;
    const hit = logged('Signed the NDA for ', p);
    events.push({ t: 'nda', p, signed: n, when: hit?.when || readDate(n.at), time: hit?.at || '', text: 'Signed the NDA' });
  }
  for (const m of data.messages) {
    const when = readDate(m.at);
    events.push({ t: 'msg', p: m.slug ? find(m.slug) : undefined, message: m, when, time: when ? clock(when) : m.at, text: `To ${m.to}` });
  }
  for (const a of log) {
    if (taken.has(a)) continue;
    events.push({ t: kindOf(a.text), p: all.find((p) => namesOf(p).some((n) => a.text.includes(n))), when: a.when, time: a.at, text: a.text });
  }
  // Entries from before dates were kept have none: they follow the dated ones, in the order they were logged.
  const stamp = (e: Event) => e.when?.getTime() ?? -1;
  return events.map((e, i) => [e, i] as const).sort(([a, i], [b, j]) => stamp(b) - stamp(a) || i - j).map(([e]) => e);
}

export function dayLabel(when: Date | null, today = new Date()): string {
  if (!when) return 'Earlier';
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const ago = Math.round((start(today) - start(when)) / 864e5);
  return ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : when.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}
