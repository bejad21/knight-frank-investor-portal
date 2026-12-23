'use client';

/**
 * Adding or editing a listing, one part at a time: a progress rail, Back and Next, the investor's card building as
 * staff type, and a review step before publishing.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { ListingCard } from '@/features/cards/ListingCard';
import { InvestorView } from './InvestorView';
import { Sic } from '@/features/asset/Sic';
import { Dropdown, type Choice } from '@/features/search/Dropdown';
import { photoSrc } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import {
  SECTIONS, SEED, countries, subtypes, advisorIdFor, allListings, applyAdmin, blankDraft, derive, draftOf, finished, issuesOf, previewOf,
  readAdmin, samplePhotos, saveAdmin, statusOf, uploads, withLog, type AdminData, type AdminStatus, type Draft, type Listing, type SectionKey,
} from '@/lib/admin';
import { ADVISORS, FX, REGIONS, SECTORS, STRATEGIES } from '@/lib/domain';
import { SECTOR_SHORT, cap } from '@/lib/mandate';
import { AdmIcon } from './AdmIcon';
import { Combo } from './Combo';
import { Geo } from './Geo';
import { snack } from './Snack';
import { readSecrets } from './secrets';

type Step = SectionKey | 'publish';
const ORDER: Step[] = [...SECTIONS.map(([k]) => k), 'publish'];
const RAIL = ['The basics', 'Place', 'Numbers', 'Photographs', 'IM', 'Access', 'Review'];
const QUESTIONS: Record<Step, [string, string]> = {
  basics: ['What is it?', 'Choose the kind of asset and give it the name investors will see.'],
  place: ['Where is it?', 'The region decides which Knight Frank advisor takes the enquiries.'],
  metrics: ['What are the numbers?', 'Price and income give the yield. Investors compare on these figures.'],
  photos: ['Show it', 'The first photograph is the cover on every card.'],
  docs: ['Attach the memorandum', 'The IM is what investors download.'],
  access: ['Who can see it?', 'Open investments show everything. Confidential ones hold back the location and the IM until the NDA is signed.'],
  publish: ['Ready to publish?', 'Check each part, then publish or keep it as a draft.'],
};

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sizeText = (bytes: number) => (bytes ? (bytes / 1048576).toFixed(1) + ' MB, ' : '');
const imName = (name: string) => `${(name || 'investment').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-investment-memorandum.pdf`;

/** Resizes a photograph to 1400 px on its long side, so several fit in browser storage. */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', 0.72);
}

/** A file target that also accepts a drop. */
function Drop({ slim, onFiles, children }: { slim?: boolean; onFiles: (f: FileList) => void; children: ReactNode }) {
  const [over, setOver] = useState(false);
  const stop = (e: DragEvent, on: boolean) => { e.preventDefault(); setOver(on); };
  return (
    <label className={`drop${slim ? ' slim' : ''}${over ? ' over' : ''}`} onDragEnter={(e) => stop(e, true)} onDragOver={(e) => stop(e, true)}
      onDragLeave={(e) => stop(e, false)} onDrop={(e) => { stop(e, false); onFiles(e.dataTransfer.files); }}>
      {children}
    </label>
  );
}

export function StaffForm({ slug }: { slug: string | null }) {
  const { ready } = usePortal();
  // "Start again" and "Add another" draw a blank form by giving it a new key.
  const [round, setRound] = useState(0);
  if (!ready) return <main id="main" className="adm admedit" />;
  return <Form key={`${slug}-${round}`} slug={slug} again={() => setRound((r) => r + 1)} />;
}

function Form({ slug, again }: { slug: string | null; again: () => void }) {
  const { design, toast } = usePortal();
  const router = useRouter();
  const root = `${design.root}/admin`;

  const [{ found, status }] = useState(() => {
    const adm = readAdmin();
    const found = slug ? allListings(adm).find((p) => p.slug === slug) ?? null : null;
    return { found, status: (found ? statusOf(adm, found) : 'new') as AdminStatus | 'new' };
  });
  const [f, setF] = useState<Draft>(() => derive(found ? draftOf(found) : blankDraft(readAdmin())));
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<Step>('basics');
  useEffect(() => {
    if (!found?.confidential) return;
    let live = true;
    void readSecrets(found.slug).then((sec) => {
      if (!live || !sec) return;
      setF((prev) => ({ ...prev, private_name: prev.private_name || sec.real_name || '', main_occupier: prev.main_occupier || sec.main_occupier || '' }));
    });
    return () => { live = false; };
  }, [found]);
  const [done, setDone] = useState<{ o: Listing; live: boolean } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const rail = useRef<HTMLElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const direction = useRef(1);
  const moved = useRef(false);
  const fade = useRef<Animation | null>(null);

  const set = (patch: Partial<Draft>) => setF((prev) => derive({ ...prev, ...patch }));
  const issues = issuesOf(f);
  const complete = (k: SectionKey) => !issues.some((x) => x.sec === k);
  const doneCount = SECTIONS.filter(([k]) => complete(k)).length;

  const go = (k: Step) => {
    if (k === step) return;
    direction.current = ORDER.indexOf(k) >= ORDER.indexOf(step) ? 1 : -1;
    moved.current = true;
    fade.current?.cancel();
    const old = form.current?.querySelector('.sec.cur');
    if (old && !calm()) {
      fade.current = old.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-24 * direction.current}px 0` }], { duration: 160, easing: 'ease-in' });
      fade.current.onfinish = () => setStep(k);
    } else setStep(k);
  };

  useLayoutEffect(() => {
    if (!moved.current) return;
    if (!calm()) form.current?.querySelector('.sec.cur')?.animate([{ opacity: 0, translate: `${28 * direction.current}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' });
    const r = rail.current?.getBoundingClientRect();
    if (r && (r.top < 0 || r.top > window.innerHeight * 0.5)) window.scrollTo({ top: r.top + window.scrollY - 100, behavior: calm() ? 'auto' : 'smooth' });
  }, [step]);

  // The card gives a small bump when it changes, so the eye notices what typing did.
  const card = previewOf(f);
  const cardKey = JSON.stringify(card);
  const lastCard = useRef(cardKey);
  useEffect(() => {
    if (lastCard.current === cardKey) return;
    lastCard.current = cardKey;
    if (!calm()) preview.current?.firstElementChild?.animate([{ scale: 1 }, { scale: 1.015, offset: 0.4 }, { scale: 1 }], { duration: 500, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }, [cardKey]);

  useEffect(() => {
    if (done) form.current?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
  }, [done]);

  const addFiles = async (files: FileList) => {
    const list = [...files].filter((x) => x.type.startsWith('image/'));
    if (!list.length) return toast('Those files are not pictures. Choose JPEG, PNG or WebP');
    const added = [...f.photos];
    for (const file of list) {
      if (added.length >= 6) { toast('Six photographs is the most. Remove one to add another'); break; }
      try {
        const id = 'up-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        uploads[id] = await shrink(file);
        added.push(id);
      } catch {
        toast(`${file.name} could not be read as a picture`);
      }
    }
    set({ photos: added });
  };

  const takeIm = (file: File | undefined) => {
    if (!file) return;
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return toast('That is not a PDF. The IM must be a PDF');
    set({ im: { name: file.name, size: file.size } });
  };

  const photo = (op: 'left' | 'right' | 'cover' | 'remove', n: number) => {
    const ph = [...f.photos];
    if (op === 'remove') ph.splice(n, 1);
    else if (op === 'cover') ph.unshift(ph.splice(n, 1)[0]);
    else {
      const j = op === 'left' ? n - 1 : n + 1;
      [ph[n], ph[j]] = [ph[j], ph[n]];
    }
    set({ photos: ph });
  };

  const sampleDetails = () => {
    const photos = [...new Set(SEED.filter((p) => p.asset_class === 'offices').flatMap((p) => p.photos))].slice(0, 3);
    set({
      asset_class: 'offices', name: 'Project Linden', private_name: 'Linden Tower', confidential: true, chosen: true, subtype: 'Office tower', summary: 'Prime office tower in Frankfurt, 92% let with 6.4 years of average income remaining.', highlights: ['Grade A, certified sustainable', 'Four minutes from the central station', '', ''],
      region: 'europe', country: 'Germany', city: 'Frankfurt', currency: 'EUR', asking_price: 118000000, poa: false, net_income: 7400000, buying_costs_pct: 6, size_sqm: 21400, size_basis: 'GIA', occupancy_pct: 92, wault_years: 6.4, strategy: 'core_plus', main_occupier: 'Financial services tenant',
      tenure: 'freehold', lease_years_remaining: null, status: 'available', photos, im: { name: 'project-linden-investment-memorandum.pdf', size: 4404019 }, advisor_id: advisorIdFor('europe'),
      latitude: 50.1109, longitude: 8.6821, pinned: true,
    });
    toast('Sample details added. Check each step, or go to Review to publish');
  };

  const draftSummary = () => {
    const bits = [`${cap(f.subtype || 'property')} investment in ${f.city || 'a prime location'}`];
    if (f.occupancy_pct != null) bits.push(`${f.occupancy_pct}% let`);
    if (f.wault_years != null) bits.push(`${f.wault_years} years' average income remaining`);
    set({ summary: bits.join(', ') + '.' });
  };

  const commit = (state: 'live' | 'draft') => {
    setShow(true);
    const minimal = state === 'draft' ? issues.filter((x) => x.key === 'name') : issues;
    if (minimal.length) {
      const k = minimal[0];
      toast(state === 'draft' ? 'Give the draft a name first' : `Not ready yet: ${k.msg.charAt(0).toLowerCase() + k.msg.slice(1)}`);
      go(k.sec);
      setTimeout(() => form.current?.querySelector<HTMLElement>(`[data-af="${k.key}"]`)?.focus({ preventScroll: true }), 300);
      return;
    }
    const adm = readAdmin();
    const o = finished(adm, f, slug);
    const isNew = !slug;
    const wasSeed = SEED.some((p) => p.slug === slug);
    const was = slug ? status : 'new';
    const next: AdminData = {
      ...adm,
      added: isNew ? [...adm.added, o] : wasSeed ? adm.added : adm.added.map((a) => (a.slug === slug ? o : a)),
      edits: wasSeed ? { ...adm.edits, [o.slug]: o } : adm.edits,
      state: { ...adm.state, [o.slug]: state },
    };
    const used = new Set(allListings(next).flatMap((p) => p.photos));
    const keep = Object.fromEntries(Object.entries(uploads).filter(([k]) => k !== 'up-ph' && used.has(k)));
    const logged = withLog(next, state === 'live' ? `${was === 'live' ? 'Updated' : 'Published'} ${o.name} (${o.ref})` : `Saved ${o.name} (${o.ref}) as a draft`);
    if (!saveAdmin(logged, keep)) return toast('This browser is out of storage. Remove a photograph and try again');
    applyAdmin();
    if (isNew) return setDone({ o, live: state === 'live' });
    router.push(`${root}?s=${state}`);
    setTimeout(() => snack(state === 'live'
      ? { text: `${o.name} is live. Investors can see it now.`, link: ['View as investor', `${design.root}/asset/${o.slug}`] }
      : { text: `${o.name} saved as a draft. Investors cannot see it.` }), 60);
  };

  if (slug && !found) {
    return <main id="main" className="adm"><div className="wrap"><div className="empty"><h2>That investment is not here</h2><p><Link className="btn" href={root}>Back to investments</Link></p></div></div></main>;
  }

  const err = (key: string) => {
    const m = show ? issues.find((x) => x.key === key) : undefined;
    return <small className="err" hidden={!m}>{m?.msg}</small>;
  };
  const invalid = (key: string) => (show && issues.some((x) => x.key === key) ? true : undefined);

  type TextKey = 'name' | 'subtype' | 'country' | 'city' | 'main_occupier' | 'private_name' | 'offers_due';
  type NumKey = 'asking_price' | 'net_income' | 'buying_costs_pct' | 'size_sqm' | 'occupancy_pct' | 'wault_years' | 'lease_years_remaining';
  interface Field { cls?: string; opt?: boolean; hint?: ReactNode; list?: string[]; type?: string; off?: boolean; hidden?: boolean; attrs?: { min?: number; max?: number; step?: number | string } }

  const wrap = (key: string, label: ReactNode, o: Field, input: ReactNode) => (
    <label className={`field ${o.cls || ''}${o.list ? ' cb' : ''}`} hidden={o.hidden}>
      <span>{label}{o.opt && <> <em>optional</em></>}</span>
      {input}
      {o.hint && <small className="hint">{o.hint}</small>}
      {err(key)}
    </label>
  );
  const text = (key: TextKey, label: ReactNode, o: Field = {}) => {
    const value = f[key] ?? '';
    const change = (v: string) => {
      const near = key === 'city' && !f.pinned ? SEED.find((p) => p.city.toLowerCase() === v.trim().toLowerCase()) : undefined;
      set({ [key]: v, ...(near ? { latitude: near.latitude, longitude: near.longitude, country: f.country || near.country } : {}) });
    };
    return wrap(key, label, o, o.list
      ? <Combo data-af={key} aria-invalid={invalid(key)} value={value} options={o.list} listId={`cbl-${key}`} onChange={change} />
      : <input data-af={key} aria-invalid={invalid(key)} type={o.type || 'text'} value={value} autoComplete="off" onChange={(e) => change(e.target.value)} />);
  };
  const num = (key: NumKey, label: ReactNode, o: Field = {}) => wrap(key, label, o,
    <input data-af={key} aria-invalid={invalid(key)} type="number" value={f[key] ?? ''} disabled={o.off} autoComplete="off" {...o.attrs}
      onChange={(e) => set({ [key]: e.target.value === '' ? null : Number(e.target.value) })} />);

  const select = (label: string, value: string, choices: Choice[], onChange: (v: string) => void) => (
    <label className="field"><span>{label}</span><Dropdown name={label} value={value} choices={choices} onChange={onChange} /></label>
  );

  const radios = (key: 'asset_class' | 'region' | 'tenure' | 'status', legend: string, choices: Choice[], o: { icons?: boolean; cls?: string } = {}) => (
    <fieldset className={`field ${o.cls || ''}`}>
      <legend>{legend}</legend>
      <div className="rchips">
        {choices.map(([v, label]) => (
          <label className="rchip" key={v}>
            <input type="radio" name={key} data-af={key} value={v} checked={f[key] === v}
              onChange={() => set({ [key]: v, ...(key === 'region' ? { advisor_id: advisorIdFor(v) } : {}), ...(key === 'tenure' && v === 'freehold' ? { lease_years_remaining: null } : {}) })} />
            <span>{o.icons && <Sic k={v} />}{label}</span>
          </label>
        ))}
      </div>
      {err(key)}
    </fieldset>
  );

  const section = (k: Step, children: ReactNode) => (
    <section id={`adm-${k}`} className={`sec${k === 'publish' ? ' pubsec' : ''}${step === k ? ' cur' : ''}`} data-step={k} aria-labelledby={k === 'publish' ? 'pubh' : undefined}>
      <h2 id={k === 'publish' ? 'pubh' : undefined}>{QUESTIONS[k][0]}</h2>
      <p className="wq">{QUESTIONS[k][1]}</p>
      {children}
    </section>
  );

  const conf = f.confidential;
  const i = ORDER.indexOf(step);
  const left = issues.length ? `${issues.length} thing${issues.length === 1 ? '' : 's'} left before this can be published.` : '';

  return (
    <main id="main" className="adm admedit wiz">
      <div className="wrap">
        <p className="backrow"><Link className="back" href={root}><AdmIcon k="back" /><span>All investments</span></Link></p>
        <div className="phead">
          <div>
            <h1>{found ? found.name : 'Add an investment'}</h1>
            <p>{found
              ? `${found.ref}. ${status === 'live' ? 'Live: investors can see it.' : status === 'draft' ? 'Draft: hidden from investors until you publish.' : 'Archived: hidden from investors.'}`
              : 'Fill in each step and watch the card on the right. Drafts stay hidden from investors until you publish.'}</p>
          </div>
          {!found && (
            <div className="pact tools">
              <button type="button" className="btn ghost sm" onClick={sampleDetails}><Sic k="sparkle" /><span>Fill with sample details</span></button>
              <button type="button" className="btn ghost sm" onClick={() => { again(); toast('Started again with a blank form'); }}><Sic k="undo" /><span>Start again</span></button>
            </div>
          )}
        </div>
        <div className="admgrid">
          <nav className="admsteps wizrail" aria-label="Steps" ref={rail}>
            <ol>
              {ORDER.map((k, n) => {
                const ticked = (k === 'publish' ? !issues.length : complete(k)) && k !== step;
                return (
                  <li key={k}>
                    <button type="button" data-step={k} className={`${step === k ? 'cur' : ''}${ticked ? ' done' : ''}`.trim()} aria-current={step === k ? 'step' : undefined} onClick={() => go(k)}>
                      <span className="n"><i className="sn">{ticked && <Sic k="check" />}<b>{n + 1}</b></i><span className="tt">{RAIL[n]}</span>{ticked && <span className="sr">, done</span>}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="railnow" aria-hidden="true"><b>Step {i + 1} of {ORDER.length}</b><span>{RAIL[i]}</span></p>
          </nav>
          <form className="admform" noValidate aria-label="Investment details" ref={form} onSubmit={(e) => e.preventDefault()}>
            {section('basics', <>
              {radios('asset_class', 'Asset class', SECTORS.map(([k]) => [k, SECTOR_SHORT[k]] as const), { icons: true, cls: 'tiles' })}
              <div className="row2 big">
                {text('name', <span className="lbl-name">{conf ? 'Code name' : 'Name'}</span>, { hint: <span className="hint-name">{conf ? 'Investors see this. Do not use the real name.' : 'The name investors see.'}</span> })}
                {text('subtype', 'Type of property', { list: subtypes(), hint: 'For example office tower, last-mile logistics, boutique hotel.' })}
              </div>
              <label className="field">
                <span>Summary</span>
                <textarea data-af="summary" aria-invalid={invalid('summary')} rows={3} maxLength={260} value={f.summary} onChange={(e) => set({ summary: e.target.value })} />
                <small className="hint"><button type="button" className="link" onClick={draftSummary}>Write a draft from the details below</button> <span>{f.summary.length} of 260</span></small>
                {err('summary')}
              </label>
              <fieldset className="field">
                <legend>Highlights <em>optional, up to four</em></legend>
                <div className="hl">
                  {f.highlights.map((h, n) => <input key={n} type="text" value={h} aria-label={`Highlight ${n + 1}`} maxLength={110} autoComplete="off" onChange={(e) => set({ highlights: f.highlights.map((x, k) => (k === n ? e.target.value : x)) })} />)}
                </div>
              </fieldset>
            </>)}

            {section('place', <>
              {radios('region', 'Region', REGIONS.map(([k, name]) => [k, name] as const))}
              <div className="row2">{text('country', 'Country', { list: countries() })}{text('city', 'City')}</div>
              <Geo f={f} set={set} />
              {err('latitude')}
            </>)}

            {section('metrics', <>
              <div className="row3">
                {select('Currency', f.currency, Object.keys(FX).map((c) => [c, c] as const), (v) => set({ currency: v }))}
                {num('asking_price', 'Asking price', { off: f.poa, attrs: { min: 0, step: 'any' } })}
                {num('net_income', 'Net income a year', { off: f.poa, attrs: { min: 0, step: 'any' } })}
              </div>
              <div className="row2">
                <div className="yieldbox" aria-live="polite"><span>Yield</span><b data-yield>{f.yield_pct != null ? f.yield_pct.toFixed(1) + '%' : f.poa ? 'Not shown' : 'Not yet'}</b><span>Net income divided by asking price, before buying costs.</span></div>
                <div className="stk">
                  <label className="check poa"><input type="checkbox" checked={f.poa} onChange={(e) => set({ poa: e.target.checked })} /><span>Price on application</span></label>
                  {num('buying_costs_pct', 'Buying costs, %', { attrs: { min: 0, max: 20, step: 0.1 } })}
                </div>
              </div>
              <div className="row3">
                {num('size_sqm', 'Size, sq m', { attrs: { min: 0, step: 1 } })}
                {select('Measured as', f.size_basis, [['NLA', 'Net lettable area'], ['GLA', 'Gross lettable area'], ['GIA', 'Gross internal area']], (v) => set({ size_basis: v }))}
                {num('occupancy_pct', 'Let, %', { opt: true, attrs: { min: 0, max: 100, step: 1 } })}
              </div>
              <div className="row3">
                {num('wault_years', 'Average lease left, years', { opt: true, hint: 'Weighted by income.', attrs: { min: 0, step: 0.1 } })}
                {select('Strategy', f.strategy, [...STRATEGIES], (v) => set({ strategy: v }))}
                {text('main_occupier', 'Main occupier', { opt: true, hint: 'Hidden from investors until they sign the NDA if the listing is confidential.' })}
              </div>
              <div className="row2">
                {radios('tenure', 'Tenure', [['freehold', 'Freehold'], ['leasehold', 'Leasehold']])}
                {num('lease_years_remaining', 'Years left on the lease', { hidden: f.tenure !== 'leasehold', attrs: { min: 0, step: 1 } })}
              </div>
              <div className="row2">
                {radios('status', 'Market status', [['available', 'Available'], ['under_offer', 'Under offer']])}
                {text('offers_due', 'Offers due', { type: 'date', opt: true })}
              </div>
            </>)}

            {section('photos', <>
              <p className="note">The first photograph is the cover on every card. Investors see them in the same order.</p>
              <Drop onFiles={(files) => void addFiles(files)}>
                <input type="file" accept="image/*" multiple className="sr" onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} />
                <span className="di"><AdmIcon k="image" /></span><span><b>Drop photographs here, or choose files</b><small>JPEG, PNG or WebP. Up to 6. Each is resized to 1400 px on the long side.</small></span>
              </Drop>
              <p className="alt">
                <button type="button" className="link" onClick={() => {
                  const next = samplePhotos(f.asset_class, f.photos)[0];
                  if (!next) toast('No more sample photographs for this asset class');
                  else if (f.photos.length >= 6) toast('Six photographs is the most');
                  else set({ photos: [...f.photos, next] });
                }}>Use a sample photograph for this asset class</button>
                {err('photos')}
              </p>
              <div id="admph">
                {!!f.photos.length && (
                  <ol className="phgrid">
                    {f.photos.map((id, n) => (
                      <li key={id}>
                        <img src={photoSrc(id)} alt={`Photograph ${n + 1}`} />
                        {n === 0 && <b className="cover">Cover</b>}
                        <div className="phbar">
                          <button type="button" aria-label={`Move photograph ${n + 1} earlier`} disabled={n === 0} onClick={() => photo('left', n)}><AdmIcon k="left" /></button>
                          <button type="button" aria-label={`Move photograph ${n + 1} later`} disabled={n === f.photos.length - 1} onClick={() => photo('right', n)}><AdmIcon k="right" /></button>
                          {n > 0 && <button type="button" aria-label={`Make photograph ${n + 1} the cover`} onClick={() => photo('cover', n)}><AdmIcon k="up" /></button>}
                          <button type="button" aria-label={`Remove photograph ${n + 1}`} onClick={() => photo('remove', n)}><AdmIcon k="x" /></button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>)}

            {section('docs', <>
              <p className="note">The IM is what investors download. It is released straight away on open listings, and after the NDA on confidential ones.</p>
              <div id="admim">
                {f.im ? (
                  <div className="imrow">
                    <AdmIcon k="doc" />
                    <div><b>{f.im.name}</b><small>{sizeText(f.im.size)}PDF, added to this investment</small></div>
                    <button type="button" className="rb" onClick={() => set({ im: null })}><AdmIcon k="trash" /><span>Remove</span></button>
                  </div>
                ) : <>
                  <Drop slim onFiles={(files) => takeIm(files[0])}>
                    <input type="file" accept="application/pdf,.pdf" className="sr" onChange={(e) => takeIm(e.target.files?.[0])} />
                    <span className="di"><AdmIcon k="doc" /></span><span><b>Drop the IM here, or choose a PDF</b><small>One file. Replace it any time.</small></span>
                  </Drop>
                  <p className="alt"><button type="button" className="link" onClick={() => set({ im: { name: imName(f.name), size: 0 } })}>Attach a sample IM</button> <small>to try the flow without a file</small></p>
                </>}
              </div>
              {err('im')}
              <p className="note small">The working build keeps this file in private storage and stamps each investor&apos;s name on every page. Here, only the file name and size are kept.</p>
            </>)}

            {section('access', <>
              <fieldset className="field">
                <legend>Visibility</legend>
                <div className="vis">
                  {([[false, 'unlock', 'Open', 'Everyone signed in sees the name, the exact location and the IM. No NDA.'], [true, 'lock', 'Confidential', 'Investors see a code name, the city and the figures. The exact location, occupier and IM follow the NDA.']] as const).map(([value, icon, title, about]) => (
                    <label className="vcard" key={title}>
                      <input type="radio" name="confidential" data-af="confidential" checked={f.chosen && conf === value} onChange={() => set({ confidential: value, chosen: true })} />
                      <span className="vh"><AdmIcon k={icon} /><b>{title}</b></span><span className="vd">{about}</span>
                    </label>
                  ))}
                </div>
                {err('confidential')}
              </fieldset>
              <div className="row2" hidden={!conf}>
                {text('private_name', 'Real name, staff only', { hint: 'Never shown to investors, even after the NDA, until you decide.', opt: true })}
                <p className="note small vnote"><AdmIcon k="info" /><span>Use a code name above, such as Project Juniper.</span></p>
              </div>
              <div className="row2">
                {select('Knight Frank advisor', f.advisor_id || ADVISORS[0].id, ADVISORS.map((a) => [a.id, a.name] as const), (v) => set({ advisor_id: v }))}
                <p className="note small vnote"><AdmIcon k="info" /><span>Enquiries and &quot;Speak to Knight Frank&quot; go to this advisor. Chosen from the region.</span></p>
              </div>
            </>)}

            {section('publish', <>
              <ul className="rvlist review" aria-label="Parts to check">
                {SECTIONS.map(([k, title]) => {
                  const bad = issues.filter((x) => x.sec === k);
                  return (
                    <li className={bad.length ? 'todo' : 'done'} key={k}>
                      <span className="st"><Sic k={bad.length ? 'plus' : 'check'} /></span>
                      <div><b>{title}</b><small>{bad.length ? bad[0].msg : 'Done'}</small></div>
                      <button type="button" onClick={() => go(k)}>{bad.length ? 'Fix' : 'Edit'}</button>
                    </li>
                  );
                })}
              </ul>
              <div className="pubbar">
                <p className="note pvnote" aria-live="polite">{left || 'Everything needed is here.'}</p>
                <div className="pvact pubrow">
                  {status === 'live' ? <button type="button" className="btn" onClick={() => commit('live')}><Sic k="rocket" /><span>Save changes</span></button>
                    : status === 'archived' ? <button type="button" className="btn" onClick={() => commit('draft')}><Sic k="draft" /><span>Restore as draft</span></button>
                      : <>
                        <button type="button" className="btn" onClick={() => commit('live')}><Sic k="rocket" /><span>Publish</span></button>
                        <button type="button" className="btn ghost" onClick={() => commit('draft')}><Sic k="draft" /><span>Save draft</span></button>
                      </>}
                </div>
              </div>
            </>)}

            <div className="wiznav">
              <button type="button" className="btn wback" disabled={i === 0} onClick={() => go(ORDER[i - 1])}><Sic k="left" /><span>Back</span></button>
              <span className="wizhint" aria-live="polite">{step !== 'publish' && complete(step) ? 'This part is complete.' : ''}</span>
              <button type="button" className="btn" hidden={i === ORDER.length - 1} onClick={() => go(ORDER[i + 1])}><span>Next</span><Sic k="right" /></button>
            </div>

            {done && (
              <div className="fin" role="dialog" aria-label={done.live ? 'Published' : 'Saved'}>
                <div>
                  <svg className="tick" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="30" /><path d="M27 41l9 9 18-20" /></svg>
                  <h2>{done.live ? `${done.o.name} is live` : 'Saved as a draft'}</h2>
                  <p>{done.live ? 'Investors can see it now, with the figures, photographs and the IM you added.' : 'Investors cannot see it. Come back to this draft any time.'}</p>
                  <div className="pubrow">
                    <Link className="btn" href={`${root}?s=${done.live ? 'live' : 'draft'}`}><Sic k="list" /><span>Back to investments</span></Link>
                    <button type="button" className="btn ghost" onClick={again}><Sic k="plus" /><span>Add another</span></button>
                    {done.live && <Link className="btn ghost" href={`${design.root}/asset/${done.o.slug}`}><Sic k="user" /><span>View as investor</span></Link>}
                  </div>
                </div>
              </div>
            )}
          </form>
          <aside className="admprev side" aria-label="Preview">
            <div className="stick">
              <div className="pvcap"><h2>How investors see it</h2><small>Updates as you type</small></div>
              <InvestorView stage={preview} wide={design.key !== 'c'}><ListingCard p={card} /></InvestorView>
              <div className="meter">
                <p><b>{doneCount} of {SECTIONS.length} parts complete</b></p>
                <div className={`bar2${doneCount === SECTIONS.length ? ' full' : ''}`}><i style={{ scale: `${doneCount / SECTIONS.length} 1` }} /></div>
                <p>{left || 'Everything needed is here. Go to Review to publish.'}</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
