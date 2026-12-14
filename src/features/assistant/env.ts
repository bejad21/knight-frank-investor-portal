/** What the generated assistant engine needs from the app, and what it gives back. */
import { ADVISORS, ALL, DEFAULT_MANDATE, FX } from '@/lib/domain';
import { HOLDINGS } from '@/lib/portfolio';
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
    LABEL: Record<string, string>;
  };
  /** Reads the saved shortlist, settings and mandate again; call before each question. */
  refresh(): void;
}

export type AssistantEnv = ReturnType<typeof assistantEnv>;

const profile = (): Profile => PROFILES.find((p) => p.id === readStored('profile', 'sovereign')) ?? PROFILES[0];

/**
 * @param path the current address in the static form, "/search?region=uk"
 * @param go follows an address in the same form
 */
export function assistantEnv(path: () => string, go: (path: string) => void) {
  return {
    DATA: { properties: ALL, fx: FX, advisors: ADVISORS },
    HOLDINGS,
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
