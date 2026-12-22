'use client';

import { signOut } from '@/features/login/actions';
import { leave, push } from '@/lib/sync';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import gsap from 'gsap';
import { createPortal } from 'react-dom';
import { ADVISORS } from '@/lib/domain';
import { Channels, Tav, contactFor } from './Contact';
import { BRANDS, PROFILES, initials, type Profile } from './profiles';
import { Chev, Pico, SearchGlass, Spark } from './icons';
import { PhoneMenu } from './PhoneMenu';
import { usePortal } from './portal';
import { useDefaultView } from './useDefaultView';
import { useBanner } from './useBanner';
import { readStored } from '@/lib/store';

/** Phosphor Light (MIT). */
const Globe = ({ className }: { className?: string }) => <svg className={className} viewBox="0 0 256 256" aria-hidden="true"><path d="M128,26A102,102,0,1,0,230,128,102.12,102.12,0,0,0,128,26Zm90,102a89.55,89.55,0,0,1-7.46,35.86l-46.69-28.71a13.94,13.94,0,0,0-5.46-2l-22.82-3.07A14.06,14.06,0,0,0,121.06,138h-9.92a2,2,0,0,1-1.8-1.13l-3.8-7.86a13.94,13.94,0,0,0-9.66-7.59l-10.71-2.3L94.4,103a2,2,0,0,1,1.74-1h16.71a13.9,13.9,0,0,0,6.76-1.75l12.25-6.75a14.73,14.73,0,0,0,2.62-1.88l26.91-24.33a13.93,13.93,0,0,0,2.83-17.21L161,44.25A90.16,90.16,0,0,1,218,128ZM144.6,39.54l9.15,16.39a2,2,0,0,1-.41,2.46L126.43,82.72a1.84,1.84,0,0,1-.37.27l-12.25,6.76a2,2,0,0,1-1,.25H96.14A14,14,0,0,0,84,97L73.18,115.91a2,2,0,0,1-.19-.35L61.5,84.89a2,2,0,0,1,0-1.48L72.68,57.06A89.9,89.9,0,0,1,144.6,39.54ZM38,128A89.52,89.52,0,0,1,49.38,84.23a13.85,13.85,0,0,0,.89,4.87l11.49,30.67a13.94,13.94,0,0,0,10.16,8.78l21.44,4.6a2,2,0,0,1,1.38,1.09l3.8,7.86a14.07,14.07,0,0,0,12.6,7.9h4.56l-8.49,19a14,14,0,0,0,2.51,15.2l.1.11,19.68,20.26a2,2,0,0,1,.46,1.7L127.7,218A90.1,90.1,0,0,1,38,128Zm102.08,89.19,1.67-8.6a14.07,14.07,0,0,0-3.47-12.16l-.1-.11L118.5,176.06a2,2,0,0,1-.33-2.14l13.7-30.73A2,2,0,0,1,134,142l22.82,3.08a2,2,0,0,1,.78.27L205,174.55A90.18,90.18,0,0,1,140.08,217.19Z" /></svg>;

/** Each currency is shown by its symbol. */
const SYMBOLS: Record<string, string> = { USD: '$', GBP: '£', EUR: '€', SGD: 'S$', AED: '\u20C3' };
const NAMES: Record<string, string> = { USD: 'US dollar', GBP: 'Sterling', EUR: 'Euro', SGD: 'Singapore dollar', AED: 'UAE dirham' };

export type NavKey = 'home' | 'search' | 'portfolio' | 'shortlist' | '';

/** The client's logo drawn on a white plate, so any shape of logo reads on the dark header. */
export function BrandPlate({ profile, size = '' }: { profile: Profile; size?: string }) {
  const b = BRANDS[profile.id];
  return (
    <span className={`plate ${size}`} role="img" aria-label={`${profile.org} logo`}>
      <span className="lg-mark" dangerouslySetInnerHTML={{ __html: b.mark }} />
      <span className={`wm wm-${profile.id}`}>{b.short}</span>
    </span>
  );
}

export function Avatar({ profile, className = 'av' }: { profile: Profile; className?: string }) {
  const { photos } = usePortal();
  const photo = photos[profile.id];
  return (
    <span className={className} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : initials(profile.contact)}
    </span>
  );
}

type MenuKind = 'set' | 'acct' | 'team';

interface OpenMenu {
  kind: MenuKind;
  btn: HTMLElement;
}

export function Header({ nav }: { nav: NavKey }) {
  const { design, settings, saved, profile } = usePortal();
  const count = useRef<HTMLElement>(null);
  const savedBefore = useRef(saved.length);
  useEffect(() => {
    if (savedBefore.current === saved.length) return;
    savedBefore.current = saved.length;
    if (!count.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(count.current, { scale: 1.45 }, { scale: 1, duration: 0.55, ease: 'back.out(2.4)', overwrite: true });
  }, [saved.length]);
  const view = useDefaultView();
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [phoneMenu, setPhoneMenu] = useState(false);
  const root = design.root;
  const top = useRef<HTMLElement>(null);
  useBanner(top);

  const toggle = (kind: MenuKind) => (e: React.MouseEvent<HTMLElement>) => {
    const btn = e.currentTarget;
    setMenu((m) => (m?.btn === btn ? null : { kind, btn }));
  };
  const close = useCallback((refocus = false) => {
    setMenu((m) => {
      if (m && refocus) m.btn.focus();
      return null;
    });
  }, []);

  const current = (k: NavKey) => (nav === k ? ({ 'aria-current': 'page' } as const) : {});
  const money = settings.cur === 'local' ? 'Quoted' : `${SYMBOLS[settings.cur] ?? ''} ${settings.cur}`.trim();
  const settingsLabel = `${money} · ${settings.unit === 'sqft' ? 'sq ft' : 'sq m'}`;

  return (
    <header ref={top} className={`top dark${phoneMenu ? ' mm-open' : ''}`}>
      <div className="wrap">
        <Link href={`${root}/home`} aria-label="Home">
          <img src={`/assets/knight-frank-logo-white.svg`} alt="Knight Frank" width={105} height={43} />
        </Link>
        <button
          type="button"
          className="mm-btn"
          aria-expanded={phoneMenu}
          aria-controls="mm"
          aria-label={phoneMenu ? 'Close menu' : 'Open menu'}
          onClick={() => setPhoneMenu((o) => !o)}
        >
          <span className="mm-bars" aria-hidden="true"><i></i><i></i><i></i></span>
        </button>
        <div className="cm-wrap">
          <button
            className="clientmark"
            aria-haspopup="menu"
            aria-expanded={menu?.kind === 'team'}
            aria-label={`Prepared for ${profile.org}. Open your Knight Frank contact and team`}
            onClick={toggle('team')}
          >
              <span className="bn-mark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: BRANDS[profile.id].mark }} />
              <span className="bn-cli"><b>{BRANDS[profile.id].short}</b><small>Sample data</small></span>
            <Chev className="chv" />
          </button>
        </div>
        <nav aria-label="Main">
          <i className="bn-glide" aria-hidden="true" />
          <Link href={`${root}/home`} {...current('home')}>Discover</Link>
          <Link href={`${root}/search?view=${view}`} {...current('search')}>Investments</Link>
          <Link href={`${root}/portfolio`} {...current('portfolio')}>Portfolio</Link>
          <Link href={`${root}/shortlist`} {...current('shortlist')}>
            Shortlist <b ref={count}>{saved.length}</b>
          </Link>
        </nav>
        <div className="tools">
          <button type="button" className="kf-cmdk" aria-label="Search the portal" aria-keyshortcuts="Control+K Meta+K" onClick={() => window.dispatchEvent(new CustomEvent('kf:palette'))}>
            <SearchGlass />
            <span>Search</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button className="askai" aria-label="Ask AI" aria-expanded="false" aria-controls="ai" onClick={() => window.dispatchEvent(new CustomEvent('kf:ai'))}>
            <Spark />
            <span>Ask AI</span>
          </button>
          <button
            className="mbtn set"
            aria-haspopup="menu"
            aria-expanded={menu?.kind === 'set'}
            aria-label={`Display settings: currency, area unit and yield basis. Now ${settingsLabel}`}
            onClick={toggle('set')}
          >
            <Globe className="bn-globe" />
            <span>{settingsLabel}</span>
            <Chev />
          </button>
          <button
            className="mbtn acct"
            aria-haspopup="menu"
            aria-expanded={menu?.kind === 'acct'}
            aria-label={`Your account, ${profile.contact}`}
            onClick={toggle('acct')}
          >
            <Avatar profile={profile} />
            <span className="who">
              <b>{profile.contact}</b>
              <small>{profile.org}</small>
            </span>
            <Chev />
          </button>
        </div>
      </div>
      <i className="bn-prog" aria-hidden="true" />
      <PhoneMenu open={phoneMenu} onClose={() => setPhoneMenu(false)} openTeam={(btn) => setMenu({ kind: 'team', btn })} />
      {menu && <MenuPanel kind={menu.kind} anchor={menu.btn} onClose={close} />}
    </header>
  );
}

const MENU_LABEL: Record<MenuKind, string> = {
  set: 'Display settings',
  team: 'Your Knight Frank contact and team',
  acct: 'Account',
};

/** A menu under its button. It sits in the page body so no header overflow can clip it. */
function MenuPanel({ kind, anchor, onClose }: { kind: MenuKind; anchor: HTMLElement; onClose: (refocus?: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: string } | null>(null);

  const place = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const r = anchor.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return onClose();
    const w = el.offsetWidth;
    setPos({
      top: Math.round(r.bottom + 6),
      left: Math.max(8, Math.min(innerWidth - w - 8, r.right - w)),
      maxHeight: `calc(100vh - ${Math.round(r.bottom + 14)}px)`,
    });
  }, [anchor, onClose]);

  useLayoutEffect(place, [place]);

  useEffect(() => {
    const el = ref.current;
    (el?.querySelector<HTMLElement>('[aria-checked=true]') ?? el?.querySelector<HTMLElement>('.mi'))?.focus();
    const items = () => [...(el?.querySelectorAll<HTMLElement>('.mi') ?? [])];
    const key = (e: KeyboardEvent) => {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0]?.focus(); }
      else if (e.key === 'End') { e.preventDefault(); list.at(-1)?.focus(); }
      else if (e.key === 'Tab') onClose();
    };
    const outside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!el?.contains(t) && !anchor.contains(t)) onClose();
    };
    document.addEventListener('keydown', key, true);
    document.addEventListener('click', outside, true);
    const resize = () => onClose();
    addEventListener('resize', resize);
    addEventListener('scroll', place, { passive: true });
    return () => {
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('click', outside, true);
      removeEventListener('scroll', place);
      removeEventListener('resize', resize);
    };
  }, [anchor, onClose, place]);

  return createPortal(
    <div
      ref={ref}
      className={`menu ${kind}`}
      role="menu"
      aria-label={MENU_LABEL[kind]}
      style={pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight } : { visibility: 'hidden' }}
    >
      {kind === 'set' && <SettingsMenu onDone={onClose} />}
      {kind === 'acct' && <AccountMenu onDone={onClose} />}
      {kind === 'team' && <TeamMenu onDone={onClose} />}
    </div>,
    document.body,
  );
}

function SettingsMenu({ onDone }: { onDone: () => void }) {
  const { settings, setSetting } = usePortal();
  const pick = (k: 'cur' | 'unit' | 'basis', v: string) => () => { setSetting(k, v); onDone(); };
  const opt = (on: boolean, k: 'cur' | 'unit' | 'basis', v: string, label: string, body: ReactNode) => (
    <button key={v} type="button" role="menuitemradio" aria-checked={on} aria-label={label} className="mi" onClick={pick(k, v)}>{body}</button>
  );
  const coin = (v: string, label: string, sym: ReactNode, code: string) =>
    opt(settings.cur === v, 'cur', v, label, <><b aria-hidden="true">{sym}</b><span>{code}</span></>);
  return (
    <>
      <div className="mh">Show prices in</div>
      <div className="bn-cur">
        {coin('local', 'Quoted currency, as listed', <Globe />, 'Quoted')}
        {Object.keys(SYMBOLS).map((c) => coin(c, `${NAMES[c]}, ${c}`, SYMBOLS[c], c))}
      </div>
      <div className="mh">Show areas in</div>
      <div className="bn-seg">
        {opt(settings.unit === 'sqm', 'unit', 'sqm', 'Square metres', 'sq m')}
        {opt(settings.unit === 'sqft', 'unit', 'sqft', 'Square feet', 'sq ft')}
      </div>
      <div className="mh">Show yields</div>
      <div className="bn-seg">
        {opt(settings.basis === 'quoted', 'basis', 'quoted', 'Yields as quoted', 'As quoted')}
        {opt(settings.basis === 'net', 'basis', 'net', 'Yields after buying costs, illustrative', 'After costs')}
      </div>
      <p className="bn-note">Exchange rates and buying costs are illustrative.</p>
    </>
  );
}

const RESET_ICON = 'M4 10a6 6 0 1 0 2-4.5 M4 3v3.5h3.5';
const OUT_ICON = 'M8 3H4v14h4M12 6l4 4-4 4M16 10H8';

const rowIcon = (d: string) => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    {d.split(' M').map((p, i) => <path key={i} d={i ? 'M' + p : p} />)}
  </svg>
);

function Row({ icon, text, onClick, side, ...rest }: { icon: string; text: string; onClick: () => void; side?: ReactNode; 'data-signout'?: boolean }) {
  return (
    <button role="menuitem" className="mi" onClick={onClick} {...rest}>
      {rowIcon(icon)}
      <span>{text}</span>
      {side}
    </button>
  );
}
function AccountMenu({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const { design, profile, saved, ndas, ims, mandate, setProfile, staff } = usePortal();
  const root = design.root;
  const go = (href: string) => () => {
    onDone();
    router.push(href);
    // The Activity tab reads the address once it has changed, to choose its filter.
    setTimeout(() => window.dispatchEvent(new Event('kf:activity')), 150);
  };
  const enquiries = typeof window === 'undefined' ? 0 : readStored<unknown[]>('enquiries', []).length;
  const imCount = Object.keys(ims).length;
  const ndaCount = Object.keys(ndas).length;
  const speak = () => { onDone(); window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { type: 'enquire' } })); };
  const reset = () => {
    for (const k of ['saved', 'cmp', 'mandate', 'act', 'ndas', 'ndalog', 'profile', 'cur', 'unit', 'basis', 'pedit', 'pphoto', 'ims', 'adm', 'admph', 'admlog', 'assume', 'enquiries', 'draft']) localStorage.removeItem('kfm:' + k);
    // The account's copy goes too, or the next page would fetch the old choices back.
    void push({}).then(() => location.assign(`${root}/home`));
  };
  const leaveNow = () => { onDone(); void leave().then(() => signOut(root)); };

  const stat = (n: number, label: string, href: string) => (
    <button role="menuitem" className="mi" aria-label={`${label}, ${n}`} onClick={go(href)}><b>{n}</b><span>{label}</span></button>
  );

  return (
    <>
      <div className="dm-id">
        <Avatar profile={profile} className="av big" />
        <div>
          <b>{profile.contact}</b>
          <small>{profile.role}</small>
          <small>{profile.email}</small>
        </div>
      </div>
      <div className="dm-stats">
        {stat(saved.length, 'Shortlist', `${root}/shortlist`)}
        {stat(imCount, 'IMs', `${root}/account?tab=act#ims`)}
        {stat(ndaCount, 'NDAs', `${root}/account?tab=act#nda`)}
        {stat(enquiries, 'Messages', `${root}/account?tab=act#msgs`)}
      </div>
      <div className="mh">Switch profile <small>sample profiles</small></div>
      <div className="dm-profs">
        {PROFILES.map((q) => (
          <button key={q.id} role="menuitemradio" aria-checked={q.id === profile.id} aria-label={`${q.org}, ${q.contact}`} className="mi prof" onClick={() => { setProfile(q.id); onDone(); }}>
            <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: BRANDS[q.id].mark }} />
            <span><span>{BRANDS[q.id].short}</span></span>
          </button>
        ))}
      </div>
      <div className="dm-list"><Row icon="M10 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M4 17c.6-3 3-4.5 6-4.5s5.4 1.5 6 4.5" text="Your profile and photo" onClick={go(`${root}/account?tab=profile`)} />
          <Row icon="M7 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M14 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M2.5 16c.4-2.6 2.2-4 4.5-4s4.1 1.4 4.5 4M12 12.2c2.4-.5 4.8.5 5.5 3.8" text="Your team and Knight Frank contact" onClick={go(`${root}/team`)} />
          <Row icon="M3 5h9M15 5h2M3 10h2M8 10h9M3 15h11M17 15h0 M13 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M6 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M15 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" text="Edit your mandate" onClick={go(`${root}/account?tab=mand`)} />
          <Row icon="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z M10 6.5V10l2.5 2" text="Your activity" onClick={go(`${root}/account?tab=act`)} />
          <Row icon="M4 4h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z M3 8h14" text="Your portfolio" onClick={go(`${root}/portfolio`)} /></div>
      <div className="dm-adv">
        <p><small>Advisor for your mandate region</small><b>{(ADVISORS.find((a) => (a.regions as string[]).includes(mandate.regions[0])) ?? ADVISORS[0]).name}</b><small>Responds within one working day (sample)</small></p>
        <button role="menuitem" className="mi" onClick={speak}>Speak to your advisor</button>
      </div>
      {staff && <Row icon="M4 4h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z M3 8h14M7 12h3" text="Staff desk: manage investments" onClick={go(`${root}/admin`)} side={<em className="stf">Staff</em>} />}
      <div className="dm-foot">
        <Row icon={RESET_ICON} text="Reset sample session" onClick={reset} />
        <Row icon={OUT_ICON} text="Sign out" onClick={leaveNow} data-signout />
      </div>
    </>
  );
}

function TeamMenu({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const { design, profile } = usePortal();
  const b = BRANDS[profile.id];
  const { advisor, contact, ini } = contactFor(profile);
  return (
    <>
      <div className="dm-id">
        <span className="dm-mark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: b.mark }} />
        <div>
          <b>{profile.org}</b>
          <small>{b.kind}. With Knight Frank since {profile.since}.</small>
        </div>
      </div>
      <div className="mh">Your Knight Frank contact</div>
      <div className="tp-rm">
        <Tav name={ini} kf size="lg" />
        <div>
          <b>{advisor.name}</b>
          <span>Relationship manager</span>
          <small>{contact.hours}</small>
        </div>
      </div>
      <Channels profile={profile} />
      <div className="mh">Your investment team <small>{b.team.length}</small></div>
      <ul className="tp-team">
        {b.team.map(([n, r, t]) => (
          <li key={n}>
            <Tav name={n} />
            <span><b>{n}</b><small>{r}</small></span>
            <em className={t === 'View only' ? 'view' : t === 'Mandate owner' ? 'own' : ''}>{t}</em>
          </li>
        ))}
      </ul>
      <button role="menuitem" className="mi tp-more" onClick={() => { onDone(); router.push(`${design.root}/team`); }}>
        <span>See the full team and how your portal is set up</span>
        <Pico k="arrow" />
      </button>
      <p className="note tp-note">Sample names and contact details. They do not reach a real person.</p>
    </>
  );
}
