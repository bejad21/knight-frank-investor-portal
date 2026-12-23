'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { applyAdmin } from '@/lib/admin';
import { DEFAULT_MANDATE, SHIPPED, bySlug } from '@/lib/domain';
import { usePersisted } from '@/lib/store';
import type { Mandate, Settings } from '@/lib/types';
import { DESIGNS, type Design, type DesignKey } from './designs';
import { PROFILES, type Profile } from './profiles';

export { DESIGNS, type Design, type DesignKey };

/** `on` is the full date and time; entries logged before it was kept have only `at`. */
export interface Act { text: string; at: string; on?: string }
interface Im { n: number; last: string }
/** Who signed an NDA, and when; the signature is held in this browser only. */
export interface Nda { name: string; role: string; org: string; at: string }

export interface Portal {
  design: Design;
  /** True when the signed-in account is a Knight Frank staff account. */
  staff: boolean;
  /** False until the browser has read saved state, so pages can avoid flashing defaults. */
  ready: boolean;
  /** Changes when the staff desk changes what investors may see. */
  catalog: number;
  settings: Settings;
  setSetting: (key: keyof Settings, value: string) => void;
  saved: string[];
  toggleSaved: (slug: string) => void;
  setSaved: (slugs: string[]) => void;
  cmp: string[];
  setCmp: (slugs: string[]) => void;
  toggleCmp: (slug: string) => void;
  recent: string[];
  pushRecent: (slug: string) => void;
  profile: Profile;
  /** Photos the investor added, by profile id, as small data URLs kept in this browser only. */
  photos: Record<string, string>;
  saveProfile: (edit: Partial<Profile> & { pref?: string }, photo?: string | null) => void;
  setProfile: (id: Profile['id']) => void;
  mandate: Mandate;
  setMandate: (m: Mandate) => void;
  ndas: Record<string, Nda>;
  setNdas: (n: Record<string, Nda>) => void;
  ims: Record<string, Im>;
  /** Counts one more download of an investment's information memorandum. */
  recordIm: (slug: string) => void;
  acts: Act[];
  /** Adds a dated line to the activity log. A repeat of the latest line is skipped unless `again` is set. */
  logAct: (text: string, again?: boolean) => void;
  toast: (text: string) => void;
}

const Ctx = createContext<Portal | null>(null);

export function usePortal(): Portal {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePortal must be used inside PortalProvider');
  return v;
}

const SAVED_DEFAULT = ['brightport-fulfilment-hub', 'elbe-crossdock-park', 'corredor-henares-logistics-park'];
const RECENT_DEFAULT = ['falcon-square-offices', 'albion-wharf', 'dune-marina-hotel'];
const IMS_DEFAULT: Record<string, Im> = {
  'brightport-fulfilment-hub': { n: 1, last: '2026-12-08T10:12:00' },
  'albion-wharf': { n: 2, last: '2026-12-05T15:40:00' },
};
const ACTS_DEFAULT: Act[] = [];

export function PortalProvider({ design, staff, children }: { design: Design; staff: boolean; children: ReactNode }) {
  const [cur, setCur, curReady] = usePersisted<Settings['cur']>('cur', 'local');
  const [basis, setBasis] = usePersisted<Settings['basis']>('basis', 'quoted');
  const [unit, setUnit] = usePersisted<Settings['unit']>('unit', 'sqm');
  const [saved, setSavedState] = usePersisted<string[]>('saved', SAVED_DEFAULT);
  const [cmp, setCmpState] = usePersisted<string[]>('cmp', []);
  const [recent, setRecent] = usePersisted<string[]>('recent', RECENT_DEFAULT);
  const [profileId, setProfileId] = usePersisted<Profile['id']>('profile', 'sovereign');
  const [mandate, setMandateState] = usePersisted<Mandate>('mandate', DEFAULT_MANDATE);
  const [ndas, setNdasState] = usePersisted<Record<string, Nda>>('ndas', {});
  const [ims, setIms] = usePersisted<Record<string, Im>>('ims', IMS_DEFAULT);
  const [acts, setActs] = usePersisted<Act[]>('act', ACTS_DEFAULT);

  const [toastText, setToastText] = useState('');
  const [toastOn, setToastOn] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((text: string) => {
    setToastText(text);
    setToastOn(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastOn(false), 2600);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const logAct = useCallback(
    (text: string, again = false) =>
      setActs((prev) =>
        !again && prev[0]?.text === text
          ? prev
          : [{ text, at: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), on: new Date().toISOString() }, ...prev].slice(0, 200),
      ),
    [setActs],
  );

  const [pedit, setPedit] = usePersisted<Record<string, Partial<Profile> & { pref?: string }>>('pedit', {});
  const [pphoto, setPphoto] = usePersisted<Record<string, string>>('pphoto', {});

  const [catalog, setCatalog] = useState(0);
  useEffect(() => {
    const apply = () => {
      // Before sign-in there are no listings, and pruning against none would empty the shortlist.
      if (!SHIPPED.length) return;
      applyAdmin();
      // A listing that staff delete or archive must leave the shortlist and comparison, or it keeps a place unseen.
      const live = (s: string) => !!bySlug(s);
      setSavedState((all) => (all.every(live) ? all : all.filter(live)));
      setCmpState((all) => (all.every(live) ? all : all.filter(live)));
      setCatalog((n) => n + 1);
    };
    const changed = (e: Event) => {
      const key = e instanceof StorageEvent ? e.key : `kfm:${(e as CustomEvent<string>).detail}`;
      if (key === 'kfm:adm') apply();
    };
    if (window.localStorage.getItem('kfm:adm')) apply();
    window.addEventListener('kfm:changed', changed);
    window.addEventListener('storage', changed);
    return () => {
      window.removeEventListener('kfm:changed', changed);
      window.removeEventListener('storage', changed);
    };
  }, [setSavedState, setCmpState]);

  const base = PROFILES.find((p) => p.id === profileId) ?? PROFILES[0];
  const profile = useMemo<Profile>(() => ({ ...base, pref: 'email', ...pedit[base.id] }), [base, pedit]);

  const value = useMemo<Portal>(
    () => ({
      design,
      staff,
      ready: curReady,
      catalog,
      settings: { cur, basis, unit },
      setSetting: (key, v) => {
        if (key === 'cur') setCur(v);
        else if (key === 'basis') setBasis(v as Settings['basis']);
        else setUnit(v as Settings['unit']);
      },
      saved,
      setSaved: setSavedState,
      toggleSaved: (slug) => {
        const was = saved.includes(slug);
        setSavedState(was ? saved.filter((x) => x !== slug) : [...saved, slug]);
        toast(was ? 'Removed from your shortlist' : 'Added to your shortlist');
        logAct(`${was ? 'Removed' : 'Saved'} ${bySlug(slug)?.name} ${was ? 'from' : 'to'} your shortlist`);
      },
      cmp,
      // The comparison holds at most four investments.
      setCmp: (slugs) => setCmpState(slugs.slice(0, 4)),
      toggleCmp: (slug) => {
        const was = cmp.includes(slug);
        if (!was && cmp.length >= 4) return toast('You can compare up to four');
        const next = was ? cmp.filter((x) => x !== slug) : [...cmp, slug];
        setCmpState(next);
        logAct(`${was ? 'Removed' : 'Added'} ${bySlug(slug)?.name} ${was ? 'from' : 'to'} your comparison`);
        toast(was ? 'Removed from your comparison' : `Added to your comparison (${next.length} of 4). See them side by side under Shortlist`);
      },
      recent,
      pushRecent: (slug) => setRecent((r) => [slug, ...r.filter((x) => x !== slug)].slice(0, 12)),
      profile,
      photos: pphoto,
      saveProfile: (edit, photo) => {
        setPedit((all) => ({ ...all, [base.id]: edit }));
        // null removes the stored photo, undefined leaves it alone.
        if (photo === null) setPphoto((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== base.id)));
        else if (photo) setPphoto((all) => ({ ...all, [base.id]: photo }));
      },
      setProfile: (id) => {
        const next = PROFILES.find((p) => p.id === id) ?? PROFILES[0];
        setProfileId(next.id);
        setMandateState(next.mandate);
        logAct(`Switched to ${next.org}`);
        toast(`Showing ${next.org}. Your mandate has changed`);
      },
      mandate,
      setMandate: setMandateState,
      ndas,
      setNdas: setNdasState,
      ims,
      recordIm: (slug) => setIms((all) => ({ ...all, [slug]: { n: (all[slug]?.n ?? 0) + 1, last: new Date().toISOString() } })),
      acts,
      logAct,
      toast,
    }),
    [design, staff, curReady, catalog, cur, basis, unit, saved, cmp, recent, profile, base.id, pphoto, mandate, ndas, ims, setIms, acts, logAct, toast, setPedit, setPphoto,
      setCur, setBasis, setUnit, setSavedState, setCmpState, setRecent, setProfileId, setMandateState, setNdasState],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div id="toast" role="status" className={toastOn ? 'on' : undefined}>{toastText}</div>
    </Ctx.Provider>
  );
}
