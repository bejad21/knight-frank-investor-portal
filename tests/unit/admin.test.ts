import { describe, expect, it } from 'vitest';
import { parseMapLink } from '@/features/staff/Geo';
import { EMPTY_ADMIN, blankDraft, derive, finished, issuesOf } from '@/lib/admin';

describe('publishing rules', () => {
  it('asks for every part of a blank listing', () => {
    const issues = issuesOf(derive(blankDraft(EMPTY_ADMIN)));
    expect(new Set(issues.map((x) => x.sec))).toEqual(new Set(['basics', 'place', 'metrics', 'photos', 'docs', 'access']));
  });

  it('works the yield out from price and income, and shows none when the price is on application', () => {
    const d = { ...blankDraft(EMPTY_ADMIN), asking_price: 100_000_000, net_income: 6_000_000 };
    expect(derive(d).yield_pct).toBeCloseTo(6);
    expect(derive({ ...d, poa: true }).yield_pct).toBeNull();
  });

  it('gives a new listing an address of its own when the name is taken', () => {
    const d = derive({ ...blankDraft(EMPTY_ADMIN), name: 'Brightport Fulfilment Hub' });
    expect(finished(EMPTY_ADMIN, d, null).slug).not.toBe('brightport-fulfilment-hub');
  });
});

describe('pasted map links', () => {
  it('reads the pin from a full Google Maps address', () => {
    expect(parseMapLink('https://www.google.com/maps/place/X/@51.5074,-0.1278,17z')).toEqual({ lat: 51.5074, lon: -0.1278 });
  });

  it('explains short links and other sites, and leaves plain text for the address search', () => {
    expect(parseMapLink('https://maps.app.goo.gl/abc')).toHaveProperty('err');
    expect(parseMapLink('https://example.com/maps')).toHaveProperty('err');
    expect(parseMapLink('Sheikh Zayed Road, Dubai')).toBeNull();
  });
});
