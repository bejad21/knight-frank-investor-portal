/** What the generated assistant engine needs from the app, and what it gives back. */
import { ADVISORS, ALL, DEFAULT_MANDATE, FX } from '@/lib/domain';
import { HOLDINGS } from '@/lib/portfolio';
import { ASSISTANT_TERMS } from '@/lib/glossary';
import { model, SCEN, TARGET_IRR, type Assumptions } from '@/lib/returns';
import { readStored, storageBridge } from '@/lib/store';
import type { Mandate, Property } from '@/lib/types';
import { ADV_CONTACT, BRANDS, PROFILES, type Profile } from '@/features/shell/profiles';

export interface Answer {
  text: string;
  /** Text to show as written, without reshaping it into rows. */
  raw?: boolean;
  via?: 'ai' | 'tools' | 'guard' | 'down';
  tools?: string[];
  rows?: string[];
  chips?: string[];
  assumed?: string[];
  skipped?: string[];
  leftOut?: string[];
  list?: Property[];
  receipt?: { before: string[]; what: string; undone?: boolean };
  cite?: string;
  note?: string;
  /** What a search used, in plain words, for the "How I searched" line. */
  searched?: string;
  /** How many investments the search found in all; the cards show at most ten. */
  total?: number;
  /** The search page's filters for the search that produced the answer, when they match it exactly. */
  srcF?: Record<string, unknown>;
  /** The question to send again when the answer is a failure. */
  retry?: string;
  /** What the investor asked, kept so the follow-up questions can be worked out once. */
  asked?: string;
  /** Questions the investor could ask next, worked out from the answer. */
  follow?: string[];
  /** A hash address in the static design's form, such as #/shortlist?tab=compare. */
  go?: string;
  goLabel?: string;
  /** Present when the answer came from a search, so it can be shown on the map. */
  f?: Record<string, unknown>;
  alts?: [label: string, question: string][];
  ask?: boolean;
  askSlug?: string;
}

export interface Turn { role: 'user' | 'assistant'; text: string }

export interface Engine {
  agent: {
    ask(question: string, history: Turn[]): Promise<Answer>;
    /** A button under an earlier answer: acts on the investments that answer listed, not on the latest results. */
    act(kind: 'add' | 'compare', slugs: string[]): Answer | null;
    LABEL: Record<string, string>;
  };
  /** Reads the saved shortlist, settings and mandate again; call before each question. */
  refresh(): void;
}

export type AssistantEnv = ReturnType<typeof assistantEnv>;

/**
 * The figures on an investment's Returns tab, for the cautious, base or strong case, worked out by the same model.
 * The starting assumptions are the tab's own: half the price borrowed at 5%, held for 5 years.
 */
export function returnsOf(p: Property, scenario?: string): Record<string, unknown> {
  const { net_income: inc, asking_price: price, yield_pct: y } = p;
  if (!inc || !price || y == null) return { error: 'This record has no price or income, so no returns can be modelled for it.' };
  const key = scenario && scenario in SCEN ? scenario : 'base';
  const [name, g, dx] = SCEN[key];
  const lo = Math.max(3, y - 2);
  const hi = y + 2;
  const exit = Math.min(hi, Math.max(lo, Math.round(y * 4) / 4 + dx));
  const o: Assumptions = { ltv: 50, rate: 5, hold: 5, g, exit };
  const m = model(p, o);
  const hotel = p.asset_class === 'hotels';
  const target = TARGET_IRR[p.strategy] || 8;
  const pc = (v: number | null) => (v == null ? 'not available' : (v * 100).toFixed(1) + '%');
  return {
    case: name,
    kind: 'Modelled illustration on the assumptions below. It is not a forecast and not a figure from the seller.',
    assumptions: `loan of ${o.ltv}% of the price at ${o.rate}% interest, held ${o.hold} years, income growing ${g}% a year, exit yield ${exit.toFixed(2)}%, 2% sale costs`,
    levered_irr: pc(m.irr),
    unlevered_irr: pc(m.uirr),
    equity_multiple: m.multiple.toFixed(2) + '×',
    cash_yield_year_1: m.coc.toFixed(1) + '%',
    interest_cover: m.dscr == null ? 'no loan' : m.dscr.toFixed(2) + '×',
    lenders_usually_ask_for: (hotel ? 1.4 : 1.25) + '×',
    debt_yield: m.dy == null ? 'no loan' : m.dy.toFixed(1) + '%',
    lenders_usually_want: (hotel ? 10 : 8) + '% or more',
    target_levered_irr_for_this_strategy: target + '%',
    levered_irr_reaches_target: m.irr != null && m.irr * 100 >= target,
  };
}

const profile = (): Profile => PROFILES.find((p) => p.id === readStored('profile', 'sovereign')) ?? PROFILES[0];

/**
 * @param path the current address in the static form, "/search?region=uk"
 * @param go follows an address in the same form
 */
export function assistantEnv(path: () => string, go: (path: string) => void) {
  return {
    DATA: { properties: ALL, fx: FX, advisors: ADVISORS },
    HOLDINGS,
    GLOSSARY: ASSISTANT_TERMS,
    RETURNS_OF: returnsOf,
    // The engine was written for hash addresses, so it is shown one and its changes become route changes.
    location: {
      get hash() { return '#' + path(); },
      set hash(to: string) { go(to.replace(/^#/, '')); },
      get port() { return window.location.port; },
    },
    localStorage: storageBridge,
    // React redraws itself when the stored values change.
    render: () => {},
    activeProfile: profile,
    kfContact: () => {
      const brand = BRANDS[profile().id];
      const a = ADVISORS.find((x) => x.id === brand.adv) ?? ADVISORS[0];
      return { a, c: ADV_CONTACT[a.id], ini: brand.ini };
    },
    advisorFor: (p: Property | null | undefined) => {
      const region = readStored<Mandate>('mandate', DEFAULT_MANDATE).regions[0];
      return (p ? ADVISORS.find((a) => a.id === p.advisor_id) : ADVISORS.find((a) => (a.regions as string[]).includes(region))) ?? ADVISORS[0];
    },
    ADV_CONTACT,
    fetch: (input: string, init?: RequestInit) => window.fetch(input, init),
  };
}
