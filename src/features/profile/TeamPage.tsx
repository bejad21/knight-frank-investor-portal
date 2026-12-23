'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mandateText } from '@/lib/mandate';
import { budgetMoney, portfolioCurrency, portfolioMoney } from '@/lib/money';
import { Tav, contactFor, copyText, telHref, whatsappHref } from '@/features/shell/Contact';
import { BrandPlate } from '@/features/shell/Header';
import { Pico } from '@/features/shell/icons';
import { usePortal } from '@/features/shell/portal';
import { BRANDS } from '@/features/shell/profiles';

const KF_SUPPORT = [['Tomasz Brandt', 'Deputy relationship manager'], ['Priya Nair', 'Research analyst'], ['Colin Ashby', 'Transaction support']];

/** One contact channel: icon, label, detail and an arrow. A phone channel copies its number instead of dialling. */
export function Chan({ icon, label, detail, href, external, copy }: { icon: 'phone' | 'whatsapp' | 'mail'; label: string; detail: string; href: string; external?: boolean; copy?: string }) {
  const { toast } = usePortal();
  const [note, setNote] = useState('');
  return (
    <a className={`ch${note ? ' copied' : ''}`} href={href} {...(external ? { target: '_blank', rel: 'noopener' } : {})}
      onClick={copy ? async (e) => {
        e.preventDefault();
        const ok = await copyText(copy);
        setNote(ok ? 'Copied to clipboard' : copy);
        setTimeout(() => setNote(''), 2200);
        toast(ok ? `Phone number copied: ${copy}` : `Select and copy: ${copy}`);
      } : undefined}>
      <span className="chi"><Pico k={icon} /></span>
      <span className="cht"><b>{label}</b><small>{note || detail}</small></span>
      <span className="cha"><Pico k="arrow" /></span>
    </a>
  );
}

/** Your team: the Knight Frank contact, your own team and how the portal is set up. */
export function TeamPage() {
  const { design, profile: pr, mandate, settings } = usePortal();
  const b = BRANDS[pr.id];
  const { advisor: a, contact: c, ini } = contactFor(pr);
  return (
    <main id="main" className="wrap paper prof team">
      <div className="phead">
        <div><h1>Your team</h1><p>Your Knight Frank contacts and who on your side can use the portal. Sample data.</p></div>
        <Link className="btn ghost" href={`${design.root}/account?tab=profile`}>Your profile</Link>
      </div>
      <div className="tgrid">
        <div className="pmain">
          <section aria-labelledby="tk"><h2 id="tk">Knight Frank</h2>
            <div className="kf-main"><Tav name={ini} kf size="xl" /><div><b>{a.name}</b><span>Relationship manager</span><small><Pico k="clock" />{c.hours}</small></div></div>
            <div className="chans" role="group" aria-label={`Contact ${a.name} directly`}>
              <Chan icon="phone" label="Call" detail={`${c.phone}. Tap to copy`} href={telHref(c.phone)} copy={c.phone} />
              <Chan icon="whatsapp" label="WhatsApp" detail="Opens a chat" href={whatsappHref(c.phone, `Hello, this is ${pr.contact} from ${pr.org}.`)} external />
              <Chan icon="mail" label="Email" detail={c.mail} href={`mailto:${c.mail}`} />
            </div>
            <ul className="kf-others" aria-label="The rest of your Knight Frank team">
              {KF_SUPPORT.map(([n, r]) => <li key={n}><Tav name={n} kf /><span><b>{n}</b><small>{r}</small></span></li>)}
            </ul></section>
          <section aria-labelledby="ti"><h2 id="ti">{b.short}</h2>
            <table className="ptable"><caption className="sr">Your investment team</caption>
              <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">In the portal</th></tr></thead>
              <tbody>{b.team.map(([n, r, t]) => <tr key={n}><td><span className="pn"><Tav name={n} /><b>{n}</b></span></td><td>{r}</td><td><span className={`role ${t === 'View only' ? 'v' : ''}`}>{t}</span></td></tr>)}</tbody></table>
            <p className="note">&quot;Signs NDAs&quot; can sign for {b.short}. &quot;View only&quot; can read but not sign or download. Ask your relationship manager to add or remove someone.</p></section>
        </div>
        <aside className="sheet" aria-label={`Portal set up for ${pr.org}`}>
          <div className="sh-top"><img src={`/assets/knight-frank-logo.svg`} alt="Knight Frank" width={112} height={46} /><BrandPlate profile={pr} size="md" /></div>
          <p className="sh-for">Prepared for</p><p className="sh-name">{pr.org}</p>
          <p className="sh-p">This portal is set up for you by your Knight Frank team. The investments you see, the way they are ranked and the documents you can open follow your mandate and your agreements with us.</p>
          <dl className="sh-dl"><div><dt>Client since</dt><dd>{pr.since}</dd></div><div><dt>Type</dt><dd>{b.kind}</dd></div><div><dt>People with access</dt><dd>{b.seats}</dd></div><div><dt>Mandate</dt><dd>{mandateText(mandate, (v) => budgetMoney(v, 'USD', portfolioCurrency(settings)))}</dd></div></dl>
          <p className="sh-foot">Logo, team and contact are managed by Knight Frank. <Link className="link" href={`${design.root}/account?tab=mand`}>Edit your mandate</Link></p>
        </aside>
      </div>
    </main>
  );
}
