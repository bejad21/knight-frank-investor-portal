'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { usePortal, type Nda } from '@/features/shell/portal';
import { usePersisted } from '@/lib/store';
import { LONG } from '@/lib/format';
import { areaIn, areaName, incomeOf, priceOf } from '@/lib/money';
import type { Property } from '@/lib/types';
import { dataRoomPdf, ndaPdf } from '@/lib/kfdocs';
import { imWhenShort, cashFlowCsv, tenancyCsv, download, fileName } from './files';
import { recordNdaRequest } from '@/lib/records';

export const NDA_CLAUSES: ReadonlyArray<readonly [string, string]> = [
  ['What is confidential', 'Everything in the data room, and the name, address and occupiers of this investment, until Knight Frank says otherwise in writing.'],
  ['What you may do', 'Use it only to decide whether to bid. Share it only with your own directors, advisers and lenders who need it and who agree to the same terms.'],
  ['What you may not do', 'Approach the owner, the occupiers or their staff directly, or tell anyone else that the investment is for sale.'],
  ['How long it lasts', 'Two years from the date you sign. If you do not bid, you return or delete the documents when asked.'],
  ['Records', 'Knight Frank records your signature and each document you open or download, and prints your name on every page.'],
];

type Doc = readonly [no: string, name: string, meta: string, kind: 'pdf' | 'csv'];
const ROOM: ReadonlyArray<readonly [string, string, ReadonlyArray<Doc>]> = [
  ['1', 'Marketing', [['1.1', 'Investment summary', 'PDF', 'pdf'], ['1.2', 'Photographs and plans', 'PDF', 'pdf']]],
  ['2', 'Legal', [['2.1', 'Title summary', 'PDF', 'pdf'], ['2.2', 'Draft sale contract', 'PDF', 'pdf']]],
  ['3', 'Tenancy', [['3.1', 'Tenancy schedule', 'CSV, opens in Excel', 'csv'], ['3.2', 'Lease summaries', 'PDF', 'pdf']]],
  ['4', 'Technical', [['4.1', 'Building survey', 'PDF', 'pdf'], ['4.2', 'Energy certificate', 'PDF', 'pdf']]],
  ['5', 'Financial', [['5.1', 'Investment memorandum', 'PDF', 'pdf'], ['5.2', 'Cash-flow summary', 'CSV, opens in Excel', 'csv']]],
];

/** What a viewer may open: a signed NDA, or nothing needed for an open listing. Null means the room is closed. */
export function useRoomAccess(p: Property): (Nda & { open?: true }) | null {
  const { ndas, profile } = usePortal();
  if (ndas[p.slug]) return ndas[p.slug];
  if (p.confidential) return null;
  return { name: profile.contact || 'Sample investor', role: profile.role || '', org: profile.org || 'Sample Fund', at: new Date().toLocaleDateString('en-GB', LONG), open: true };
}

const today = () => new Date().toLocaleDateString('en-GB', LONG);

/** Builds and downloads a data room file, and keeps the short log of what this browser has taken. Shared with the information memorandum button beside the price. */
export function useRoomFiles(p: Property) {
  const { recordIm, logAct, toast, settings, design } = usePortal();
  const nd = useRoomAccess(p);
  const [log, setLog] = usePersisted<Record<string, string[]>>('ndalog', {});
  const note = (text: string) =>
    setLog((all) => ({ ...all, [p.slug]: [`${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}: ${text}`, ...(all[p.slug] || [])].slice(0, 6) }));

  const get = async (no: string) => {
    if (!nd) return;
    const ctx = { settings, clauses: NDA_CLAUSES, priceOf: (q: Property) => priceOf(q, settings), incomeOf: (q: Property) => incomeOf(q, settings) };
    if (no === 'nda') {
      download(fileName(p, 'signed-nda', 'pdf'), await ndaPdf(p, nd, NDA_CLAUSES));
      note('you downloaded your signed NDA');
    } else {
      const g = ROOM.find((x) => x[2].some((d) => d[0] === no));
      const doc = g?.[2].find((d) => d[0] === no);
      if (!g || !doc) return;
      const csv = doc[3] === 'csv';
      const sheet = () => (no === '5.2' ? cashFlowCsv(p) : tenancyCsv(p, areaName(settings), (n) => areaIn(n, settings)));
      download(fileName(p, doc[1], csv ? 'csv' : 'pdf'), csv ? sheet() : await dataRoomPdf(p, doc[1], no, g[1], nd, ctx));
      note(`you downloaded ${no} ${doc[1]}`);
      if (no === '5.1') recordIm(p.slug);
      else logAct(`Downloaded ${doc[1]} for ${p.confidential ? p.ref : p.name}`);
    }
    toast('Downloaded. Check your downloads folder');
  };
  return { get, log };
}

/** The data room: sign the NDA, then download the files. Each file is built in the browser and marked as a sample. */
export function DataRoom({ p }: { p: Property }) {
  const { ndas, setNdas, profile, ims, logAct, toast } = usePortal();
  const nd = useRoomAccess(p);
  const { get, log } = useRoomFiles(p);
  const [sig, setSig] = useState(profile.contact || '');
  // The date is the visitor's own, so it is filled in the browser: the server's UTC date can differ and break hydration.
  const [day, setDay] = useState('');
  useEffect(() => setDay(today()), []);
  const open = !!nd;
  const signedIt = !!ndas[p.slug];
  const total = ROOM.reduce((n, g) => n + g[2].length, 0);

  const sign = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const next: Nda = { name: String(fd.get('name')).trim(), role: String(fd.get('role')).trim(), org: String(fd.get('org')).trim(), at: today() };
    setNdas({ ...ndas, [p.slug]: next });
    void recordNdaRequest(p.slug);
    logAct(`Signed the NDA for ${p.confidential ? p.ref : p.name}`);
    toast('NDA signed. The data room is open');
    setTimeout(() => document.getElementById('room')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 60);
  };

  return (
    <section className="vdr" id="room">
      <h2>Data room</h2>
      <p className="lede">{open ? `Everything is open. ${total} files, each stamped with your name.` : 'This investment is confidential. Sign the NDA to see its name, address and every file.'}</p>
      {open ? (
        signedIt ? (
          <div className="signed">
            <p><b>NDA signed</b> by {nd.name}, {nd.role}, {nd.org} on {nd.at}.</p>
            <button className="link" onClick={() => get('nda')}>Download your signed NDA (PDF)</button>
          </div>
        ) : (
          <div className="signed open"><p><b>No NDA needed</b> for this investment. Every file is open, stamped with your name.</p></div>
        )
      ) : (
        <form className="nda" aria-labelledby="ndah" onSubmit={sign}>
          <div className="ndatext">
            <h3 id="ndah">Confidentiality agreement</h3>
            <p className="note">Sample text for the mockup. It is not a legal document.</p>
            <ol>{NDA_CLAUSES.map(([t, x]) => <li key={t}><b>{t}.</b> {x}</li>)}</ol>
          </div>
          <div className="ndafields">
            <h3>Sign to open all {total} files</h3>
            <label className="field"><span>Full name</span><input name="name" required autoComplete="name" value={sig} onChange={(e) => setSig(e.target.value)} /></label>
            <label className="field"><span>Role</span><input name="role" required autoComplete="organization-title" defaultValue={profile.role} /></label>
            <label className="field"><span>Company</span><input name="org" required autoComplete="organization" defaultValue={profile.org} /></label>
            <label className="check"><input type="checkbox" name="ok" required /> I have authority to sign for my company and I agree to these terms</label>
            <p className="sigpad" aria-live="polite"><small>Signature</small><span>{sig || 'Your name'}</span><small>{day}</small></p>
            <button className="btn">Sign and open the data room</button>
            <p className="note">Takes a few seconds. You can download a signed copy straight away.</p>
          </div>
        </form>
      )}
      <ol className="folder">
        {ROOM.map(([n, t, docs]) => (
          <li key={n}>
            <h3><span>{n}</span>{t}<em className="fc">{docs.length} files</em></h3>
            <ul>
              {docs.map(([no, dn, meta]) => (
                <li key={no}>
                  <span>{no}</span>
                  <span>
                    {dn}
                    {open && no === '5.1' && ims[p.slug] && (
                      <em className="got"><svg viewBox="0 0 16 16" aria-hidden="true" className="ico"><path d="m3 8.5 3.2 3.2L13 5" /></svg>Downloaded {imWhenShort(ims[p.slug].last)}</em>
                    )}
                  </span>
                  <small>{meta}</small>
                  {open ? <button className="link doc" onClick={() => get(no)}>Download</button> : <span className="st">After NDA</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="vdr-note">Every file is stamped with your name, company and the date. Knight Frank sees who opened what.</p>
      <ul className="log">
        {(log[p.slug] || []).map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}
        {signedIt && nd && <li>{nd.at}: you signed the NDA</li>}
      </ul>
    </section>
  );
}
