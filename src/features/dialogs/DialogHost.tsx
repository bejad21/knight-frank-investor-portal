'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Chan } from '@/features/profile/TeamPage';
import { initials } from '@/features/shell/profiles';
import { usePortal } from '@/features/shell/portal';
import { telHref, whatsappHref } from '@/features/shell/Contact';
import { ADV_CONTACT } from '@/features/shell/profiles';
import { ADVISORS, bySlug } from '@/lib/domain';
import { chips, readFilters } from '@/lib/search';
import { usePersisted } from '@/lib/store';

type Kind = 'enquire' | 'requirement' | 'sample';
interface Open { kind: Kind; slug?: string; title?: string }
interface Enquiry { to: string; from: { name: string; org: string; email: string; phone: string } | null; slug: string; text: string; at: string }

import { recordEnquiry, recordRequirement } from '@/lib/records';
const COPY: Record<Kind, [title: string, go: string]> = {
  enquire: ['Speak to Knight Frank', 'Send message'],
  requirement: ['Register a requirement', 'Register requirement'],
  sample: ['Sample document', 'Close'],
};

const mailBreaks = (mail: string) => mail.replace(/-/g, '\u2011').replace('@', '\u200b@');

/**
 * The one modal dialog for the whole portal. Pages ask for it with a `kf:dialog` event so no page has to carry its own
 * copy; the form closes with a returnValue, as a native dialog does, and "ok" means the visitor confirmed.
 */
export function DialogHost() {
  const { design, profile: me, mandate, toast, logAct } = usePortal();
  const [open, setOpen] = useState<Open | null>(null);
  const [enquiries, setEnquiries] = usePersisted<Enquiry[]>('enquiries', []);
  const [draft] = usePersisted<string>('draft', '');
  const ref = useRef<HTMLDialogElement>(null);
  const msg = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ name?: string; type?: string; slug?: string; title?: string }>).detail || {};
      const kind = (d.name || d.type) as Kind;
      if (kind in COPY) setOpen({ kind, slug: d.slug, title: d.title });
    };
    window.addEventListener('kf:dialog', on);
    return () => window.removeEventListener('kf:dialog', on);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (open && el && !el.open) { el.returnValue = ''; el.showModal(); }
  }, [open]);

  const p = open?.slug ? bySlug(open.slug) : undefined;
  const advisor = p ? ADVISORS.find((a) => a.id === p.advisor_id) : ADVISORS.find((a) => (a.regions as string[]).includes(mandate.regions[0])) ?? ADVISORS[0];

  const closed = useCallback(() => {
    const el = ref.current;
    if (!el || !open) return;
    const { kind } = open;
    const ok = el.returnValue === 'ok';
    setOpen(null);
    if (!ok || kind === 'sample') return;
    if (kind === 'enquire') {
      const to = advisor?.name ?? 'Knight Frank';
      const text = (msg.current?.value || '').trim();
      const at = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      setEnquiries([{ slug: p ? p.slug : '', to, text: text || (p ? 'Enquiry about ' + (p.confidential ? p.ref : p.name) : 'My shortlist'), at, from: { name: me.contact, org: me.org, email: me.email, phone: me.phone } }, ...enquiries].slice(0, 20));
      void recordEnquiry(p ? p.slug : '', advisor?.id ?? ADVISORS[0].id, text || (p ? 'Enquiry about ' + p.ref : 'My shortlist'));
      logAct(`Sent a message to ${to}`);
      toast(`Message sent to ${to}. It is kept in your account, under Activity (mockup only)`);
    } else {
      void recordRequirement(readFilters(location.search), (msg.current?.value || '').trim());
      logAct('Registered a requirement');
      toast('Requirement registered (mockup only)');
    }
  }, [open, advisor, p, me, enquiries, setEnquiries, logAct, toast]);

  const kind = open?.kind;
  const [copyTitle, go] = kind ? COPY[kind] : ['', ''];
  const title = open?.title || copyTitle;
  const text = kind === 'enquire'
    ? (p ? `Your message goes to ${advisor?.name}, who handles ${p.name}. A copy is kept in your account, under Activity.` : 'Your shortlist is attached to this message. A copy is kept in your account, under Activity.')
    : kind === 'requirement' ? 'Knight Frank will look for this on your behalf, including investments not yet listed.'
    : 'The working prototype opens a short sample PDF here. The mockup has no document.';
  const requirement = kind === 'requirement' ? chips(readFilters(typeof location === 'undefined' ? '' : location.search)).map((c) => c.text).join(', ') : '';
  const ch = advisor ? ADV_CONTACT[advisor.id] : undefined;
  const about = p ? `${p.confidential ? 'confidential investment ' + p.ref : p.name} (${p.ref})` : 'my shortlist';
  const hello = `Hello, this is ${me.contact} from ${me.org}. I would like to talk about ${about}.`;
  const subject = p ? 'Enquiry: ' + (p.confidential ? p.ref : p.name) : 'Enquiry about my shortlist';

  return (
    <dialog id="dlg" ref={ref} aria-label="Request" className={kind === 'enquire' ? 'enq' : ''} onClose={closed}>
      {kind && (
        <form method="dialog">
          <div className="dhead"><h2>{title}</h2>
            <button className="x" value="no" formNoValidate aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" /></svg></button></div>
          <p>{text}</p>
          {kind === 'enquire' && advisor && ch && (
            <>
              <div className="advcard"><span className="av big" aria-hidden="true">{initials(advisor.name.replace('Sample ', ''))}</span>
                <div><b>{advisor.name}</b><small><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="M10 6v4l2.5 1.5" /></svg>{ch.hours}</small></div></div>
              <div className="chans" role="group" aria-label={`Contact ${advisor.name} directly`}>
                <Chan icon="phone" label="Call" detail={`${ch.phone}. Tap to copy`} href={telHref(ch.phone)} copy={ch.phone} />
                <Chan icon="whatsapp" label="WhatsApp" detail="Opens a chat" href={whatsappHref(ch.phone, hello)} external />
                <Chan icon="mail" label="Email" detail={mailBreaks(ch.mail)} href={`mailto:${ch.mail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(hello)}`} />
              </div>
              <p className="note">Sample contact details for the prototype. They do not reach a real person.</p>
              <p className="or2"><span>Or send a message here</span></p>
              <div className="from"><b>Sent from</b>
                <dl><div><dt>Name</dt><dd>{me.contact || 'Not added'}</dd></div><div><dt>Company</dt><dd>{me.org || 'Not added'}</dd></div><div><dt>Email</dt><dd>{me.email || 'Not added'}</dd></div><div><dt>Phone</dt><dd>{me.phone || 'Not added'}</dd></div></dl>
                <Link className="link" href={`${design.root}/account?tab=profile`} onClick={() => ref.current?.close('no')}>Edit in your profile</Link></div>
            </>
          )}
          {kind !== 'sample' && (
            <>
              <label htmlFor="msg">Message</label>
              <textarea id="msg" ref={msg} rows={4} defaultValue={kind === 'requirement' ? requirement : p ? draft : ''} />
            </>
          )}
          <div className="acts"><button className="btn" value="ok">{go}</button>{kind !== 'sample' && <button className="btn ghost" value="no" formNoValidate>Cancel</button>}</div>
        </form>
      )}
    </dialog>
  );
}
