import type { Mandate } from '@/lib/types';

/** The three sample investor profiles. A real sign-in supplies exactly one. */
export interface Profile {
  id: 'sovereign' | 'pension' | 'family';
  org: string;
  contact: string;
  role: string;
  email: string;
  since: string;
  phone: string;
  /** How the investor prefers to be reached. */
  pref?: string;
  mandate: Mandate;
}

// Phone numbers are from the ranges regulators reserve for drama, so they never ring a real person.
export const PROFILES: Profile[] = [
  {
    id: 'sovereign', org: 'Sample Sovereign Fund', contact: 'Elena Vance', role: 'Director, direct real estate',
    email: 'investor@example.com', since: 'March 2025', phone: '+44 7700 900321',
    mandate: { regions: ['europe', 'uk', 'middle_east'], sectors: ['industrial_logistics_dc', 'offices', 'hotels'], min: 50e6, max: 150e6, cur: 'USD', y: 6, tenure: 'freehold' },
  },
  {
    id: 'pension', org: 'Sample Pension Trust', contact: 'Marcus Reid', role: 'Head of property',
    email: 'm.reid@example.com', since: 'June 2024', phone: '+44 7700 900322',
    mandate: { regions: ['uk', 'europe'], sectors: ['offices', 'retail'], min: 20e6, max: 120e6, cur: 'USD', y: 6.5, tenure: '' },
  },
  {
    id: 'family', org: 'Sample Family Office', contact: 'Amara Okafor', role: 'Principal',
    email: 'a.okafor@example.com', since: 'January 2026', phone: '+44 7700 900323',
    mandate: { regions: ['usa', 'asia', 'australia'], sectors: ['mixed_use', 'hotels', 'retail'], min: 10e6, max: 80e6, cur: 'USD', y: 5, tenure: '' },
  },
];

export interface Brand {
  ini: string;
  short: string;
  kind: string;
  adv: string;
  seats: number;
  /** Inline SVG drawn in code so no real company's logo is imitated. A fixed constant, never user input. */
  mark: string;
  team: ReadonlyArray<readonly [name: string, role: string, access: string]>;
}

export const BRANDS: Record<Profile['id'], Brand> = {
  sovereign: {
    ini: 'ME', short: 'Sovereign Fund', kind: 'Sovereign wealth fund', adv: 'adv-mea', seats: 4,
    mark: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#0b5a52"/><path d="M20.5 7.5a9.5 9.5 0 1 0 0 17 7.4 7.4 0 1 1 0-17z" fill="#fff"/></svg>',
    team: [['Elena Vance', 'Director, direct real estate', 'Mandate owner'], ['Haruto Mori', 'Senior investment manager', 'Signs NDAs'], ['Sofia Lindqvist', 'Analyst, acquisitions', 'View only'], ['Daniel Okoye', 'General counsel', 'Signs NDAs']],
  },
  pension: {
    ini: 'EU', short: 'Pension Trust', kind: 'Pension scheme', adv: 'adv-europe-uk', seats: 3,
    mark: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" fill="#1d3763"/><path d="M16 5 5 11h22z" fill="#fff"/><path d="M8 13.5h3v10H8zM14.5 13.5h3v10h-3zM21 13.5h3v10h-3z" fill="#fff"/><path d="M6 25.5h20" stroke="#fff" stroke-width="2"/></svg>',
    team: [['Marcus Reid', 'Head of property', 'Mandate owner'], ['Anneke de Vries', 'Investment committee secretary', 'Signs NDAs'], ['Tobias Grant', 'Property analyst', 'View only']],
  },
  family: {
    ini: 'AM', short: 'Family Office', kind: 'Single family office', adv: 'adv-americas', seats: 2,
    mark: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#8a5a1f"/><text x="16" y="21.6" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-size="15" font-weight="500" fill="#fff">AO</text></svg>',
    team: [['Amara Okafor', 'Principal', 'Mandate owner'], ['Jun Takeda', 'Investment associate', 'Signs NDAs']],
  },
};

export const ADV_CONTACT: Record<string, { phone: string; mail: string; hours: string }> = {
  'adv-asia-pacific': { phone: '+44 7700 900101', mail: 'asia-pacific.advisor@example.com', hours: 'Mon to Fri, 9:00 to 18:00 Singapore time' },
  'adv-europe-uk': { phone: '+44 7700 900102', mail: 'europe-uk.advisor@example.com', hours: 'Mon to Fri, 9:00 to 18:00 UK time' },
  'adv-americas': { phone: '+44 7700 900103', mail: 'americas.advisor@example.com', hours: 'Mon to Fri, 9:00 to 18:00 New York time' },
  'adv-mea': { phone: '+44 7700 900104', mail: 'mea.advisor@example.com', hours: 'Sun to Thu, 9:00 to 18:00 Dubai time' },
};

export const initials = (name: string): string =>
  name.split(' ').map((w) => w[0]).slice(0, 2).join('');
