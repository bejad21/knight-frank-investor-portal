'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CompareButton, SaveButton } from '@/features/cards/buttons';
import { FitText, PhotoBox } from '@/features/cards/PhotoBox';
import { ListingCard } from '@/features/cards/ListingCard';
import { Photo, photoSrc } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { useDefaultView } from '@/features/shell/useDefaultView';
import { Typeahead } from '@/features/search/Typeahead';
import { useKeywordSearch } from '@/features/search/useKeywordSearch';
import { ALL, REGIONS, SECTORS, bySlug, labelOf } from '@/lib/domain';
import { mandateText, opportunities, SECTOR_SHORT } from '@/lib/mandate';
import { AskLine } from './HeroSearch';
import { IndexHero } from './IndexHero';
import { TabbedHero } from './TabbedHero';
import { incomeOf, pct, priceOf, priceYield, yieldOf } from '@/lib/money';
import { fit, filtersToQuery } from '@/lib/search';

const count = (k: 'region' | 'asset_class', v: string) => ALL.filter((p) => p[k] === v).length;

/** "3 investments, yielding 6.1% to 7.4%" for the caption under the hero photograph. */
function summary(region: string): string {
  const list = ALL.filter((p) => p.region === region);
  const ys = list.map((p) => p.yield_pct).filter((y): y is number => !!y);
  return `${opportunities(list.length)}, yielding ${pct(Math.min(...ys))} to ${pct(Math.max(...ys))}`;
}

/** Discover: each design has its own way in at the top, followed by the same recommendations. */
export function HomeA() {
  const { design, mandate, settings, recent } = usePortal();
  const view = useDefaultView();
  const goKeyword = useKeywordSearch(false);
  const root = design.root;

  const best = ALL.filter((p) => p.status === 'available')
    .sort((a, b) => fit(b, mandate).met - fit(a, mandate).met || (b.yield_pct ?? 0) - (a.yield_pct ?? 0))
    .slice(0, design.key === 'c' ? 4 : 5);
  const [lead, ...rest] = best;

  return (
    <main id="main">
      {design.key === 'b' ? <TabbedHero /> : design.key === 'c' ? <IndexHero /> : (
        <>
          <Hero />
          <section className="seam find">
            <div className="wrap">
              <div className="seam-in">
                <p className="fb-l">
                  <b>Or search for a specific investment</b>
                  <span>{ALL.length} investments, by name, city, country or asset type</span>
                </p>
                <Typeahead onSubmitText={goKeyword} />
              </div>
              <AskLine />
            </div>
          </section>
          <section className="wrap sectors">
            <div className="head">
              <h2>Explore by asset class</h2>
              <Link className="link" href={`${root}/search?view=${view}`}>All assets</Link>
            </div>
            <ul className="strip">
              {SECTORS.map(([k, n, id]) => (
                <li key={k}>
                  <Link href={`${root}/search?sector=${k}&view=${view}`} aria-label={`${n}, ${opportunities(count('asset_class', k))}`}>
                    <Photo id={id} />
                    <span className="lab">
                      <b>{SECTOR_SHORT[k]}</b>
                      <small>{opportunities(count('asset_class', k))}</small>
                      <span className="go">View them<svg viewBox="0 0 14 10" aria-hidden="true"><path d="M0 5h12M8 1l4 4-4 4" /></svg></span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <section className="mandate">
        <div className="wrap">
          <div className="head">
            <h2>Recommended for you</h2>
            <p>{mandateText(mandate)}. <Link className="link" href={`${root}/shortlist?tab=mand`}>Change your mandate</Link></p>
          </div>
          <div className="lead" data-card data-s={lead.slug}>
            <PhotoBox p={lead} />
            <div>
              <h3><Link href={`${root}/asset/${lead.slug}`} data-hero>{lead.name}</Link></h3>
              <p>{lead.summary}</p>
              <dl className="figs">
                <div><dt>Price</dt><dd>{priceOf(lead, settings)}</dd></div>
                <div><dt>Yield</dt><dd>{yieldOf(lead, settings)}</dd></div>
                <div><dt>Net income</dt><dd>{incomeOf(lead, settings)}</dd></div>
              </dl>
              <FitText p={lead} />
              <div className="icons wide"><SaveButton p={lead} text /><CompareButton p={lead} text /></div>
            </div>
          </div>
          <div className="cards">{rest.map((p) => <ListingCard key={p.slug} p={p} row />)}</div>
          <p className="more">
            <Link className="btn more-btn" href={`${root}/search${filtersToQuery({ view: 'cards', sort: 'fit' })}`}>
              View more recommendations
              <svg viewBox="0 0 14 10" aria-hidden="true"><path d="M0 5h12M8 1l4 4-4 4" /></svg>
            </Link>
            <span>{opportunities(ALL.filter((p) => p.status === 'available').length)} available, closest to your mandate first</span>
          </p>
        </div>
      </section>
      <section className="wrap recent">
        <div className="head"><h2>Recently viewed</h2></div>
        <ul>
          {recent.slice(0, 4).map(bySlug).filter((p) => !!p).map((p) => (
            <li key={p!.slug}>
              <Link href={`${root}/asset/${p!.slug}`} data-hero>
                <Photo id={p!.photos[0]} />
                <span><b>{p!.name}</b>{priceYield(p!, settings)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

const REGION_KEYS = REGIONS.map(([k]) => k);

/** The region slideshow: a new region every five seconds, paused while one of the region links is pointed at. */
function Hero() {
  const { design } = usePortal();
  const view = useDefaultView();
  const [current, setCurrent] = useState('middle_east');
  const hold = useRef(false);
  const [seen, setSeen] = useState(() => new Set([current, REGION_KEYS[(REGION_KEYS.indexOf(current) + 1) % REGION_KEYS.length]]));
  useEffect(() => {
    const next = REGION_KEYS[(REGION_KEYS.indexOf(current) + 1) % REGION_KEYS.length];
    setSeen((s) => (s.has(current) && s.has(next) ? s : new Set([...s, current, next])));
  }, [current]);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (!hold.current && !document.hidden) setCurrent((c) => REGION_KEYS[(REGION_KEYS.indexOf(c) + 1) % REGION_KEYS.length]);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="hero hs-b">
      <div className="stage">
        {REGIONS.map(([k, , id]) => (
          seen.has(k) ? <Photo key={k} id={id} big data-r={k} className={k === current ? 'on' : ''} /> : null
        ))}
        <div className="cap">
          <h1>Where are you looking to invest?</h1>
          <p id="cap">{labelOf(REGIONS, current)}. {summary(current)}</p>
        </div>
      </div>
      <ul className="regions dark" aria-label="Regions">
        {REGIONS.map(([k, n, id]) => (
          <li key={k}>
            <Link
              style={{ '--bg': `url("${photoSrc(id, true)}")` } as CSSProperties}
              href={`${design.root}/search?region=${k}&view=${view}`}
              data-region={k}
              className={k === current ? 'on' : ''}
              onMouseEnter={() => { hold.current = true; setCurrent(k); }}
              onFocus={() => { hold.current = true; setCurrent(k); }}
              onMouseLeave={() => { hold.current = false; }}
              onBlur={() => { hold.current = false; }}
            >
              <span>{n}</span>
              <b>{count('region', k)}</b>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
