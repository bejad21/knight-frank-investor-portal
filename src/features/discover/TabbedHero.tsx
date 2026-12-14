'use client';

/**
 * Discover hero, design B: two tabs (Asset, Region) of tiles with counts, one search bar and one picture behind it.
 * The motion is driven on the elements themselves, as hx classes and measured positions that CSS transitions between.
 */
import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { usePortal } from '@/features/shell/portal';
import { useDefaultView } from '@/features/shell/useDefaultView';
import { ALL, REGIONS, SECTORS, labelOf } from '@/lib/domain';
import { SECTOR_SHORT, opportunities } from '@/lib/mandate';
import { pct } from '@/lib/money';
import { HX_ICON, HX_LOC } from './hx-data';
import { HeroSearch } from './HeroSearch';

/** Unsplash photographs (free licence) cropped to 16:9; credits are in the static design's research notes. */
const PHOTO: Record<string, string> = {
  'r:asia': '2EfjMRDYVrY', 'r:australia': 'Qoa0_qlwEOs', 'r:europe': 'wTSXKJBtznA', 'r:uk': 'J-wEJwSiAbQ', 'r:usa': 'u64sw37eHZY', 'r:africa': 'DhoNqQDgmH4', 'r:middle_east': 'derEyKBcgo4', 'r:rest_of_world': 'b2ZN6bjwVCQ',
  's:all': 'QdBI1hkgMpY', 's:industrial_logistics_dc': 'NfOZ_Of6DZU', 's:retail': '4p2BwvuDk1k', 's:offices': 'vfUCAsHDlqg', 's:hotels': '4Y7DTHX1ins', 's:mixed_use': 'Z4PxYDvIJDw', 's:other': 'pdGrQOGxW3c',
};
const FIRST = { asset: 's:offices', region: 'r:middle_east' };
type Tab = keyof typeof FIRST;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const listOf = (key: string) => {
  const k = key.slice(2);
  return ALL.filter((p) => (key[0] === 'r' ? p.region === k : k === 'all' || p.asset_class === k));
};

function captionOf(key: string): string {
  const list = listOf(key);
  const k = key.slice(2);
  const name = key[0] === 'r' ? labelOf(REGIONS, k) : k === 'all' ? 'All assets' : SECTOR_SHORT[k];
  const ys = list.map((p) => p.yield_pct).filter((y): y is number => !!y);
  return `${name}. ${opportunities(list.length)}${ys.length ? `, yielding ${pct(Math.min(...ys))} to ${pct(Math.max(...ys))}` : ''}`;
}

export function TabbedHero() {
  const { design } = usePortal();
  const view = useDefaultView();
  const root = useRef<HTMLElement>(null);
  const pic = (key: string) => `/assets/hero/${PHOTO[key]}.webp`;
  // Asset is the first tab, so its pictures load straight away; the region ones wait until idle or first use.
  const layers = ['all', ...SECTORS.map(([k]) => k)].map((k) => 's:' + k).concat(REGIONS.map(([k]) => 'r:' + k));

  useEffect(() => {
    const hero = root.current;
    if (!hero) return;
    const all = <T extends HTMLElement>(sel: string) => [...hero.querySelectorAll<T>(sel)];
    const one = <T extends HTMLElement>(sel: string) => hero.querySelector<T>(sel)!;
    const imgs = all<HTMLImageElement>('.hx-bg img');
    const tabs = all<HTMLButtonElement>('[data-hxtab]');
    const cap = one('#cap span');
    const card = one('.hx-card');
    const bar = one('.hx-bar');
    const host = one('.hx-tabs');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tab: Tab = 'asset';
    let cur: string = FIRST.asset;
    let hold = false;
    let loaded = false;
    let timer: ReturnType<typeof setInterval>;
    let swap: ReturnType<typeof setTimeout>;

    const load = () => {
      if (loaded) return;
      loaded = true;
      imgs.forEach((i) => { if (i.dataset.src && i.getAttribute('src') !== i.dataset.src) i.src = i.dataset.src; });
    };
    const measure = (el: Element, within: HTMLElement) => {
      const a = el.getBoundingClientRect();
      return [a.left - within.getBoundingClientRect().left + within.scrollLeft, a.width / 100];
    };
    const placeTab = () => {
      const b = tabs.find((x) => x.getAttribute('aria-selected') === 'true');
      if (!b) return;
      const [x, w] = measure(b, host);
      bar.style.transform = `translateX(${x}px) scaleX(${w})`;
    };
    const markTile = () => {
      const ul = one(`#hx-${tab}`);
      const a = ul.querySelector('a.on');
      if (!a) return;
      const [x, w] = measure(a.parentElement!, ul);
      ul.style.setProperty('--x', x + 'px');
      ul.style.setProperty('--w', String(w));
    };
    const show = (key: string) => {
      cur = key;
      imgs.forEach((i) => i.classList.toggle('on', i.dataset.k === key));
      all('.hx-tiles a').forEach((a) => a.classList.toggle('on', a.dataset.k === key));
      markTile();
      const text = captionOf(key);
      if (cap.textContent === text) return;
      clearTimeout(swap);
      cap.parentElement!.classList.add('swap');
      swap = setTimeout(() => { cap.textContent = text; cap.parentElement!.classList.remove('swap'); }, calm ? 0 : 160);
    };
    const run = () => {
      clearInterval(timer);
      if (calm) return;
      timer = setInterval(() => {
        if (hold || document.hidden) return;
        const keys = all(`#hx-${tab} a`).map((a) => a.dataset.k!);
        show(keys[(keys.indexOf(cur) + 1) % keys.length]);
      }, 6000);
    };
    const setTab = (t: Tab, focus?: boolean) => {
      tab = t;
      load();
      tabs.forEach((b) => {
        const on = b.dataset.hxtab === t;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      all('.hx-tiles').forEach((u) => { u.hidden = u.id !== 'hx-' + t; });
      placeTab();
      show(FIRST[t]);
      run();
    };

    const off = new AbortController();
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) =>
      el.addEventListener(type, fn, { signal: off.signal });
    tabs.forEach((b) => on(b, 'click', () => setTab(b.dataset.hxtab as Tab)));
    on(host, 'keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      setTab(tab === 'region' ? 'asset' : 'region', true);
    });
    const pointed = (e: Event) => {
      const a = (e.target as Element).closest<HTMLElement>('.hx-tiles a');
      if (!a) return;
      hold = true;
      load();
      show(a.dataset.k!);
    };
    on(hero, 'mouseover', pointed);
    on(hero, 'focusin', pointed);
    all('.hx-tiles').forEach((u) => {
      on(u, 'mouseleave', () => { hold = false; });
      on(u, 'focusout', (e) => { if (!(e.relatedTarget as Element | null)?.closest('.hx-tiles')) hold = false; });
    });
    if (!calm && matchMedia('(hover: hover)').matches) {
      on(card, 'pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    }
    addEventListener('resize', () => { placeTab(); markTile(); }, { signal: off.signal });
    const hasIdle = 'requestIdleCallback' in window;
    const idle = hasIdle ? requestIdleCallback(load, { timeout: 3000 }) : setTimeout(load, 1500);
    show(cur);
    run();
    placeTab();

    // The entrance starts once the fonts are in, so nothing jumps.
    const go = () => { if (!hero.isConnected) return; placeTab(); markTile(); requestAnimationFrame(() => hero.classList.remove('hx-pre')); };
    void document.fonts.ready.then(go);
    const late = setTimeout(go, 1200);

    return () => {
      off.abort();
      clearInterval(timer);
      clearTimeout(swap);
      clearTimeout(late);
      if (hasIdle) cancelIdleCallback(idle as number);
      else clearTimeout(idle);
    };
  }, []);

  const tiles = (tab: Tab) => {
    const items = tab === 'region'
      ? REGIONS.map(([k, name]) => ({ key: 'r:' + k, k, name, href: `${design.root}/search?region=${k}&view=${view}` }))
      : [['all', 'All assets'] as const, ...SECTORS.map(([k]) => [k, SECTOR_SHORT[k]] as const)].map(([k, name]) => ({
          key: 's:' + k, k, name, href: k === 'all' ? `${design.root}/search?view=${view}` : `${design.root}/search?sector=${k}&view=${view}`,
        }));
    return (
      <ul className="hx-tiles" id={`hx-${tab}`} role="tabpanel" aria-labelledby={`hxt-${tab}`} hidden={tab === 'region'}>
        {items.map((t, i) => {
          const n = listOf(t.key).length;
          const loc = HX_LOC[t.k];
          return (
            <li key={t.key} style={{ '--i': i } as CSSProperties}>
              <Link href={t.href} data-k={t.key} aria-label={`${t.name}, ${opportunities(n)}`}>
                {tab === 'region'
                  ? loc && <svg className="hx-loc" viewBox={loc.vb} preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path className="d" d={loc.dim} /><path className="l" d={loc.lit} /><path className="p" d={loc.pins} /></svg>
                  : HX_ICON[t.k] && <svg className="hx-ic" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: HX_ICON[t.k] }} />}
                <span>{t.name}</span>
                <small>{n}</small>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <section className="hx hx-pre" aria-label="Find investments" ref={root}>
      <div className="hx-bg" aria-hidden="true">
        {layers.map((key) => (
          <img key={key} src={key[0] === 'r' ? BLANK : pic(key)} data-src={key[0] === 'r' ? pic(key) : undefined} alt="" data-k={key} className={key === FIRST.asset ? 'on' : undefined} decoding="async" />
        ))}
      </div>
      <div className="hx-in">
        <h1><span className="ln"><span>Where are you looking</span></span> <span className="ln"><span>to invest?</span></span></h1>
        <div className="hx-card">
          <div className="hx-tabs" role="tablist" aria-label="Browse by">
            <button type="button" role="tab" id="hxt-asset" aria-selected="true" aria-controls="hx-asset" data-hxtab="asset">Asset</button>
            <button type="button" role="tab" id="hxt-region" aria-selected="false" aria-controls="hx-region" tabIndex={-1} data-hxtab="region">Region</button>
            <span className="hx-bar" aria-hidden="true" />
          </div>
          {tiles('asset')}
          {tiles('region')}
          <div className="hx-find"><HeroSearch /></div>
        </div>
        <p className="hx-cap" id="cap" aria-live="polite"><span>{captionOf(FIRST.asset)}</span></p>
      </div>
    </section>
  );
}
