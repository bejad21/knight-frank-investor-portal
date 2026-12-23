import { describe, expect, it } from 'vitest';
import { buildEvents, dayLabel, readDate } from '@/lib/activity';
import type { Property } from '@/lib/types';

const p = (slug: string, name: string, ref: string) => ({ slug, name, ref }) as Property;
const ALL = [p('hub', 'Brightport Hub', 'KFS-001'), p('wharf', 'Albion Wharf', 'KFS-002')];
const none = { log: [], ims: {}, ndas: {}, messages: [] };

describe('activity feed', () => {
  it('reads both date shapes the portal stores', () => {
    expect(readDate('10 December 2026')).toEqual(new Date(2026, 11, 10));
    expect(readDate('9 Sept 2026, 14:05')).toEqual(new Date(2026, 8, 9, 14, 5));
    expect(readDate('Earlier today')).toBeNull();
  });

  it('puts the newest first and keeps undated entries last, in log order', () => {
    const events = buildEvents({
      ...none,
      log: [
        { text: 'Viewed Albion Wharf', at: '11:00', on: '2026-12-10T11:00:00' },
        { text: 'Saved Albion Wharf to your shortlist', at: '10:00' },
        { text: 'Changed your mandate', at: '09:00' },
      ],
      ims: { hub: { n: 2, last: '2026-12-12T10:00:00' } },
    }, ALL);
    expect(events.map((e) => e.t)).toEqual(['im', 'view', 'save', 'mand']);
    expect(events.slice(2).map((e) => e.time)).toEqual(['', '']);
    expect(events[0].downloads).toBe(2);
    expect(events[1].p?.slug).toBe('wharf');
  });

  it('leaves out the placeholder sign-in older accounts were given, and keeps a dated one', () => {
    const events = buildEvents({
      ...none,
      log: [
        { text: 'Signed in', at: '08:30', on: '2026-12-12T08:30:00' },
        { text: 'Signed in', at: 'Earlier today' },
      ],
    }, ALL);
    expect(events.map((e) => [e.text, e.time])).toEqual([['Signed in', '08:30']]);
  });

  it('shows a download and a signature once, with the time from the log', () => {
    const events = buildEvents({
      ...none,
      log: [
        { text: 'Downloaded the IM for Brightport Hub', at: '10:00', on: '2026-12-12T10:00:00' },
        { text: 'Signed the NDA for KFS-002', at: '09:30', on: '2026-12-12T09:30:00' },
      ],
      ims: { hub: { n: 1, last: '2026-12-12T10:00:00' } },
      ndas: { wharf: { name: 'E. Vance', role: 'Director', org: 'Sample Fund', at: '12 December 2026' } },
    }, ALL);
    expect(events.map((e) => [e.t, e.time])).toEqual([['im', '10:00'], ['nda', '09:30']]);
  });

  it('names the days', () => {
    const today = new Date(2026, 11, 13, 8);
    expect(dayLabel(new Date(2026, 11, 13, 23), today)).toBe('Today');
    expect(dayLabel(new Date(2026, 11, 12, 1), today)).toBe('Yesterday');
    expect(dayLabel(new Date(2026, 11, 8), today)).toBe('Tue 8 Dec');
    expect(dayLabel(null, today)).toBe('Earlier');
  });
});
