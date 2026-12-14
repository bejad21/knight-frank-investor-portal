'use client';

/**
 * Discover hero, design C: the categories as tiles (icon or locator map, name, investments) beside a framed
 * photograph that is wiped in from below when a tile is pointed at.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type CSSProperties } from 'react';
import { usePortal } from '@/features/shell/portal';
import { useDefaultView } from '@/features/shell/useDefaultView';
import { ALL, REGIONS, SECTORS } from '@/lib/domain';
import { SECTOR_SHORT, opportunities } from '@/lib/mandate';
import { HX_LOC } from './hx-data';
import { HeroSearch } from './HeroSearch';

/** Unsplash photographs; the ix- files are this design's own picks, credited in the static design's photo notes. */
const PHOTO: Record<string, string> = {
  's:all': 'ix-QJ77XQjPQoM', 's:industrial_logistics_dc': 'ix-MzCa7HbwtHE', 's:retail': 'ix-4p2BwvuDk1k', 's:offices': 'ix-l71vkYSEuyE', 's:hotels': '4Y7DTHX1ins', 's:mixed_use': 'ix-nuvaRAeaMdc', 's:other': 'ix-mYGlLo99fLw',
  'r:asia': '2EfjMRDYVrY', 'r:australia': 'Qoa0_qlwEOs', 'r:europe': 'wTSXKJBtznA', 'r:uk': 'J-wEJwSiAbQ', 'r:usa': 'ix-u64sw37eHZY', 'r:africa': 'DhoNqQDgmH4', 'r:middle_east': 'derEyKBcgo4', 'r:rest_of_world': 'b2ZN6bjwVCQ',
};
/** Phosphor Light (MIT). */
const ICON: Record<string, string> = {
  industrial_logistics_dc: 'M240,186H230V56.28l11.26-2.41a6,6,0,1,0-2.52-11.74l-224,48a6,6,0,0,0,2.52,11.74L26,100v86H16a6,6,0,0,0,0,12H240a6,6,0,0,0,0-12ZM38,97.42,218,58.85V186H190V128a6,6,0,0,0-6-6H72a6,6,0,0,0-6,6v58H38ZM178,154H78V134H178ZM78,166H178v20H78Z',
  offices: 'M248,210H230V94h2a6,6,0,0,0,0-12H182V46h2a6,6,0,0,0,0-12H40a6,6,0,0,0,0,12h2V210H24a6,6,0,0,0,0,12H248a6,6,0,0,0,0-12ZM218,94V210H182V94ZM54,46H170V210H142V160a6,6,0,0,0-6-6H88a6,6,0,0,0-6,6v50H54Zm76,164H94V166h36ZM74,80a6,6,0,0,1,6-6H96a6,6,0,0,1,0,12H80A6,6,0,0,1,74,80Zm48,0a6,6,0,0,1,6-6h16a6,6,0,0,1,0,12H128A6,6,0,0,1,122,80ZM80,126a6,6,0,0,1,0-12H96a6,6,0,0,1,0,12Zm42-6a6,6,0,0,1,6-6h16a6,6,0,0,1,0,12H128A6,6,0,0,1,122,120Z',
  retail: 'M26.22,94.41A6,6,0,0,0,26,96v16A38,38,0,0,0,42,143V216a6,6,0,0,0,6,6H208a6,6,0,0,0,6-6V143A38,38,0,0,0,230,112V96a5.91,5.91,0,0,0-.23-1.64L215.43,44.15A14.07,14.07,0,0,0,202,34H54A14.07,14.07,0,0,0,40.57,44.15Zm25.89-47A2,2,0,0,1,54,46H202a2,2,0,0,1,1.92,1.45L216.05,90H40ZM102,102h52v10a26,26,0,0,1-52,0Zm-64,0H90v10a26,26,0,0,1-38.18,23,6,6,0,0,0-1.65-1A26,26,0,0,1,38,112ZM202,210H54V148.66a38,38,0,0,0,42-16.21,37.95,37.95,0,0,0,64,0,38,38,0,0,0,42,16.21Zm3.83-76a6,6,0,0,0-1.65,1A26,26,0,0,1,166,112V102h52v10A26,26,0,0,1,205.83,134Z',
  hotels: 'M24,182H232a6,6,0,0,0,0-12H222V152a94.1,94.1,0,0,0-88-93.8V38h18a6,6,0,0,0,0-12H104a6,6,0,0,0,0,12h18V58.2A94.1,94.1,0,0,0,34,152v18H24a6,6,0,0,0,0,12Zm22-30a82,82,0,0,1,164,0v18H46Zm192,56a6,6,0,0,1-6,6H24a6,6,0,0,1,0-12H232A6,6,0,0,1,238,208Z',
  mixed_use: 'M240,210H230V88a6,6,0,0,0-6-6H160a6,6,0,0,0-6,6v42H102V40a6,6,0,0,0-6-6H32a6,6,0,0,0-6,6V210H16a6,6,0,0,0,0,12H240a6,6,0,0,0,0-12ZM166,94h52V210H166Zm-12,48v68H102V142ZM38,46H90V210H38ZM70,72V88a6,6,0,0,1-12,0V72a6,6,0,0,1,12,0Zm0,48v16a6,6,0,0,1-12,0V120a6,6,0,0,1,12,0Zm0,48v16a6,6,0,0,1-12,0V168a6,6,0,0,1,12,0Zm52,16V168a6,6,0,0,1,12,0v16a6,6,0,0,1-12,0Zm64,0V168a6,6,0,0,1,12,0v16a6,6,0,0,1-12,0Zm0-48V120a6,6,0,0,1,12,0v16a6,6,0,0,1-12,0Z',
  other: 'M240,210H222V96a14,14,0,0,0-14-14H142V32a14,14,0,0,0-21.77-11.64l-80,53.33A14,14,0,0,0,34,85.34V210H16a6,6,0,0,0,0,12H240a6,6,0,0,0,0-12ZM208,94a2,2,0,0,1,2,2V210H142V94ZM46,85.34a2,2,0,0,1,.89-1.66l80-53.34A2,2,0,0,1,130,32V210H46ZM110,112v16a6,6,0,0,1-12,0V112a6,6,0,0,1,12,0Zm-32,0v16a6,6,0,0,1-12,0V112a6,6,0,0,1,12,0Zm0,56v16a6,6,0,0,1-12,0V168a6,6,0,0,1,12,0Zm32,0v16a6,6,0,0,1-12,0V168a6,6,0,0,1,12,0Z',
  all: 'M104,42H56A14,14,0,0,0,42,56v48a14,14,0,0,0,14,14h48a14,14,0,0,0,14-14V56A14,14,0,0,0,104,42Zm2,62a2,2,0,0,1-2,2H56a2,2,0,0,1-2-2V56a2,2,0,0,1,2-2h48a2,2,0,0,1,2,2Zm94-62H152a14,14,0,0,0-14,14v48a14,14,0,0,0,14,14h48a14,14,0,0,0,14-14V56A14,14,0,0,0,200,42Zm2,62a2,2,0,0,1-2,2H152a2,2,0,0,1-2-2V56a2,2,0,0,1,2-2h48a2,2,0,0,1,2,2Zm-98,34H56a14,14,0,0,0-14,14v48a14,14,0,0,0,14,14h48a14,14,0,0,0,14-14V152A14,14,0,0,0,104,138Zm2,62a2,2,0,0,1-2,2H56a2,2,0,0,1-2-2V152a2,2,0,0,1,2-2h48a2,2,0,0,1,2,2Zm94-62H152a14,14,0,0,0-14,14v48a14,14,0,0,0,14,14h48a14,14,0,0,0,14-14V152A14,14,0,0,0,200,138Zm2,62a2,2,0,0,1-2,2H152a2,2,0,0,1-2-2V152a2,2,0,0,1,2-2h48a2,2,0,0,1,2,2Z',
};
const GO = 'M220.24,132.24l-72,72a6,6,0,0,1-8.48-8.48L201.51,134H40a6,6,0,0,1,0-12H201.51L139.76,60.24a6,6,0,0,1,8.48-8.48l72,72A6,6,0,0,1,220.24,132.24Z';

/** Asset classes get their icon, regions a small locator map. */
function Mark({ k }: { k: string }) {
  if (ICON[k]) return <svg viewBox="0 0 256 256" fill="currentColor"><path d={ICON[k]} /></svg>;
  const m = HX_LOC[k];
  return m ? <svg className="ix-map" viewBox={m.vb} preserveAspectRatio="xMidYMid meet" fill="currentColor"><path className="d" d={m.dim} /><path className="l" d={m.lit} /></svg> : null;
}

const FIRST = { asset: 's:offices', region: 'r:middle_east' };
type Tab = keyof typeof FIRST;

const itemsOf = (tab: Tab) =>
  tab === 'region'
    ? REGIONS.map(([k, name]) => ({ key: 'r:' + k, k, name, list: ALL.filter((p) => p.region === k), query: `region=${k}&` }))
    : [['all', 'All assets'] as const, ...SECTORS.map(([k]) => [k, SECTOR_SHORT[k]] as const)].map(([k, name]) => ({
        key: 's:' + k, k, name, list: k === 'all' ? ALL : ALL.filter((p) => p.asset_class === k), query: k === 'all' ? '' : `sector=${k}&`,
      }));

function statOf(list: typeof ALL) {
  const ys = list.map((p) => p.yield_pct).filter((y): y is number => !!y);
  return { n: list.length, lo: Math.min(...ys), hi: Math.max(...ys), cities: [...new Set(list.map((p) => p.city))] };
}
const rangeText = (s: { lo: number; hi: number }) => `${s.lo.toFixed(1)}–${s.hi.toFixed(1)}%`;

export function IndexHero() {
  const { design } = usePortal();
  const view = useDefaultView();
  const router = useRouter();
  const root = useRef<HTMLElement>(null);
  const pic = (key: string) => `/assets/hero/${PHOTO[key]}.webp`;

  useEffect(() => {
    const hero = root.current;
    if (!hero) return;
    const all = <T extends HTMLElement>(sel: string) => [...hero.querySelectorAll<T>(sel)];
    const one = <T extends HTMLElement>(sel: string) => hero.querySelector<T>(sel)!;
    const src = (key: string) => `/assets/hero/${PHOTO[key]}.webp`;
    const frame = one('.ix-frame');
    const meta = one('.ix-meta');
    const amb = all<HTMLImageElement>('.ix-amb img');
    const open = one<HTMLAnchorElement>('#ix-open');
    const tabs = all<HTMLButtonElement>('[data-ixtab]');
    const bar = one('.ix-bar');
    const list = one('.ix-lst');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const items = [...itemsOf('asset'), ...itemsOf('region')];
    let tab: Tab = 'asset';
    let cur = '';
    let ambient = 0;
    let swap: ReturnType<typeof setTimeout>;
    let timer: ReturnType<typeof setInterval>;
    let hold = false;
    let pending: HTMLImageElement | null = null;

    const preload = (keys: string[]) => {
      const work = () => keys.forEach((k) => { new Image().src = src(k); });
      if ('requestIdleCallback' in window) requestIdleCallback(work);
      else setTimeout(work, 800);
    };
    const barTo = () => {
      const b = tabs.find((x) => x.getAttribute('aria-selected') === 'true');
      if (b) bar.style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`;
    };
    const show = (key: string) => {
      if (key === cur) return;
      cur = key;
      const t = items.find((x) => x.key === key)!;
      const s = statOf(t.list);
      // The old picture stays underneath. Only the newest request may be shown, so a late one never lands on top.
      pending?.remove();
      const img = (pending = new Image());
      img.alt = '';
      img.decoding = 'async';
      img.src = src(key);
      img.dataset.k = key;
      frame.prepend(img);
      img.decode().then(
        () => requestAnimationFrame(() => requestAnimationFrame(() => {
          if (pending !== img) return;
          pending = null;
          all('.ix-frame img.under').forEach((i) => i.remove());
          const old = frame.querySelector('img.ix-cur');
          if (old) { old.classList.remove('ix-cur'); old.classList.add('under'); }
          img.classList.add('ix-cur');
        })),
        () => { if (pending === img) { pending = null; img.remove(); } },
      );
      // The room takes on the picture's light.
      ambient ^= 1;
      amb[ambient].src = src(key);
      amb[ambient].classList.add('on');
      amb[ambient ^ 1].classList.remove('on');
      meta.classList.add('swap');
      clearTimeout(swap);
      swap = setTimeout(() => {
        one('#ix-yr').textContent = rangeText(s);
        one('#ix-lb').textContent = `${t.name}. Yield range, net income over asking price`;
        one('#ix-wh').textContent = t.k === 'all' ? 'Every region and asset class' : `${s.cities.slice(0, 4).join(', ')}${s.cities.length > 4 ? ' and more' : ''}`;
        meta.classList.remove('swap');
      }, calm ? 0 : 180);
      open.setAttribute('href', `${design.root}/search?${t.query}view=${view}`);
      open.textContent = `View ${opportunities(s.n)}`;
      open.setAttribute('aria-label', `View ${opportunities(s.n)}: ${t.name}`);
      all('.ix-loc').concat(all('.ix-rows a')).forEach((el) => el.classList.toggle('on', el.getAttribute('data-k') === key));
    };
    const setTab = (name: Tab, focus?: boolean) => {
      tab = name;
      tabs.forEach((b) => {
        const on = b.dataset.ixtab === name;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      all('.ix-rows').forEach((u) => { u.hidden = u.id !== 'ix-' + name; });
      barTo();
      show(FIRST[name]);
      if (name === 'region') preload(itemsOf('region').map((t) => t.key));
    };
    // The pictures advance every six seconds and rest while the pointer or keyboard is on the list.
    const run = () => {
      clearInterval(timer);
      if (calm) return;
      timer = setInterval(() => {
        if (hold || document.hidden) return;
        const keys = itemsOf(tab).map((t) => t.key);
        show(keys[(keys.indexOf(cur) + 1) % keys.length]);
      }, 6000);
    };

    const off = new AbortController();
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) =>
      el.addEventListener(type, fn, { signal: off.signal });
    tabs.forEach((b) => on(b, 'click', () => { setTab(b.dataset.ixtab as Tab); run(); }));
    on(one('[role=tablist]'), 'keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      setTab(tab === 'region' ? 'asset' : 'region', true);
    });
    const pointed = (e: Event) => {
      const a = (e.target as Element).closest<HTMLElement>('.ix-rows a');
      if (a) show(a.dataset.k!);
    };
    on(list, 'pointerover', pointed);
    on(list, 'focusin', pointed);
    [list, frame].forEach((el) => {
      on(el, 'pointerenter', () => { hold = true; });
      on(el, 'pointerleave', () => { hold = false; run(); });
    });
    on(list, 'focusin', () => { hold = true; });
    on(list, 'focusout', () => { hold = false; run(); });
    on(open, 'click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      router.push(open.getAttribute('href')!);
    });
    addEventListener('resize', barTo, { signal: off.signal });
    preload(itemsOf('asset').map((t) => t.key));
    show(FIRST.asset);
    barTo();
    run();

    // One entrance sequence, started once the fonts are in so nothing jumps.
    const go = () => { if (!hero.isConnected) return; barTo(); requestAnimationFrame(() => hero.classList.remove('ix-pre')); };
    void document.fonts.ready.then(go);
    const late = setTimeout(go, 1200);

    return () => {
      off.abort();
      clearInterval(timer);
      clearTimeout(swap);
      clearTimeout(late);
      pending?.remove();
      all('.ix-frame img').forEach((i) => i.remove());
    };
  }, [design, view, router]);

  const rows = (tab: Tab) => (
    <ul className="ix-rows" id={`ix-${tab}`} role="tabpanel" aria-labelledby={`ixt-${tab}`} hidden={tab === 'region'}>
      {itemsOf(tab).map((t, i) => {
        const s = statOf(t.list);
        return (
          <li key={t.key} style={{ '--i': i } as CSSProperties}>
            <Link href={`${design.root}/search?${t.query}view=${view}`} data-k={t.key} aria-label={`${t.name}, ${opportunities(s.n)}`}>
              <span className="ix-ic" aria-hidden="true"><Mark k={t.k} /></span>
              <span className="ix-tx"><span className="ix-nm">{t.name}</span><span className="ct">{opportunities(s.n)}</span></span>
              <svg className="ix-go" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={GO} /></svg>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <section className="ix ix-pre" aria-label="Find investments" ref={root}>
      <div className="ix-amb" aria-hidden="true"><img alt="" src={pic(FIRST.asset)} /><img alt="" src={pic(FIRST.asset)} /></div>
      <div className="ix-in">
        <h1><span className="ln"><span>Where are you</span></span> <span className="ln"><span>looking to invest?</span></span></h1>
        <div className="ix-fnd"><HeroSearch /></div>
        <div className="ix-lst">
          <div className="ix-by">
            <span>Browse by</span>
            <div role="tablist" aria-label="Browse by">
              <button type="button" role="tab" id="ixt-asset" aria-selected="true" aria-controls="ix-asset" data-ixtab="asset">Asset</button>
              <button type="button" role="tab" id="ixt-region" aria-selected="false" aria-controls="ix-region" tabIndex={-1} data-ixtab="region">Region</button>
              <span className="ix-bar" aria-hidden="true" />
            </div>
                      </div>
          {rows('asset')}
          {rows('region')}
        </div>
        <figure className="ix-frame">
          <a className="ix-open" href={`${design.root}/search`} id="ix-open">View investments</a>
          {REGIONS.map(([k]) => {
            const loc = HX_LOC[k];
            return loc ? <svg key={k} className="ix-loc" data-k={`r:${k}`} viewBox={loc.vb} preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path className="d" d={loc.dim} /><path className="l" d={loc.lit} /><path className="p" d={loc.pins} /></svg> : null;
          })}
          <figcaption className="ix-meta" aria-live="polite"><span className="yr" id="ix-yr" /><span className="ix-lbl" id="ix-lb" /><span className="wh" id="ix-wh" /></figcaption>
        </figure>
      </div>
    </section>
  );
}
