'use client';

import Link from 'next/link';
import gsap from 'gsap';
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

  const section = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const glide = useRef<HTMLLIElement>(null);
  const [glides, setGlides] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    const ul = list.current;
    if (!ul || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const check = () => setGlides(getComputedStyle(ul).gridTemplateColumns.trim().split(/\s+/).length === 1);
    check();
    addEventListener('resize', check);
    return () => removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    const el = glide.current;
    const on = list.current?.querySelector<HTMLElement>('a.on');
    if (!glides || !el || !on) return;
    const to = { y: on.offsetTop, height: on.offsetHeight };
    if (first.current) { first.current = false; gsap.set(el, to); return; }
    gsap.to(el, { ...to, duration: 0.55, ease: 'power3.out', overwrite: true });
  }, [current, glides]);

  useEffect(() => {
    const root = section.current;
    if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const img = root.querySelector(`.stage img[data-r="${current}"]`);
    const cap = root.querySelector('#cap');
    if (img) gsap.fromTo(img, { scale: 1 }, { scale: 1.08, duration: 9, ease: 'power1.out', overwrite: true });
    if (cap) gsap.fromTo(cap, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out', overwrite: true });
    return () => { if (cap) gsap.killTweensOf(cap); };
  }, [current]);

  return (
    <section ref={section} className={glides ? 'hero hs-b glides' : 'hero hs-b'}>
      <div className="stage">
        {REGIONS.map(([k, , id]) => (
          seen.has(k) ? <Photo key={k} id={id} big data-r={k} className={k === current ? 'on' : ''} /> : null
        ))}
        <div className="cap">
          <h1>Where are you looking to invest?</h1>
          <p id="cap">{labelOf(REGIONS, current)}. {summary(current)}</p>
        </div>
      </div>
      <ul ref={list} className="regions dark" aria-label="Regions">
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
        {glides && <li ref={glide} className="reg-glide" aria-hidden="true" />}
      </ul>
    </section>
  );
}
