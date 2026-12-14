'use client';

import Link from 'next/link';
import { useEffect, useState, type DragEvent, type FormEvent } from 'react';
import { Pico } from '@/features/shell/icons';
import { usePortal } from '@/features/shell/portal';
import { initials } from '@/features/shell/profiles';

const PREFS = [['email', 'Email', 'mail'], ['phone', 'Phone', 'phone'], ['whatsapp', 'WhatsApp', 'whatsapp']] as const;
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_OK = /^\+?[\d\s()-]{7,20}$/;

/** Crops to a centred square and shrinks, so the picture kept in this browser stays small. */
function shrinkPhoto(file: File): Promise<string> {
  return new Promise((res, rej) => {
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return rej(new Error('Use a JPG, PNG or WebP picture.'));
    if (file.size > 12e6) return rej(new Error('That picture is over 12 MB. Choose a smaller one.'));
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const s = Math.min(im.width, im.height);
      const c = document.createElement('canvas');
      c.width = c.height = 320;
      c.getContext('2d')?.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 320, 320);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.86));
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file is not a picture we can read.')); };
    im.src = url;
  });
}

type Errs = Partial<Record<'contact' | 'org' | 'email' | 'phone', string>>;

/** Your profile: the details used for access requests and the NDA, plus a photo. */
export function ProfilePage() {
  const { design, profile, photos, saved, ndas, saveProfile, logAct, toast } = usePortal();
  const stored = photos[profile.id];
  const [v, setV] = useState({ contact: profile.contact, role: profile.role, org: profile.org, email: profile.email, phone: profile.phone });
  const [pref, setPref] = useState(profile.pref || 'email');
  // undefined: unchanged, null: removed, string: new picture waiting to be saved
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [errs, setErrs] = useState<Errs>({});
  const [msg, setMsg] = useState<{ text: string; bad: boolean }>({ text: 'JPG, PNG or WebP, or drop one on the picture. Kept on this device only.', bad: false });
  const [savedNote, setSavedNote] = useState('');
  const [over, setOver] = useState(false);
  const shown = photo === undefined ? stored : photo;
  // The saved values arrive after the page first draws, and switching profile changes them too.
  useEffect(() => {
    setV({ contact: profile.contact, role: profile.role, org: profile.org, email: profile.email, phone: profile.phone });
    setPref(profile.pref || 'email');
  }, [profile.id, profile.contact, profile.role, profile.org, profile.email, profile.phone, profile.pref]);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value }));

  const take = async (file: File) => {
    try {
      setPhoto(await shrinkPhoto(file));
      setMsg({ text: 'New photo ready. Select Save changes to keep it.', bad: false });
    } catch (e) { setMsg({ text: (e as Error).message, bad: true }); }
  };
  const pick = () => document.getElementById('pfile')?.click();
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) take(f); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = { contact: v.contact.trim(), role: v.role.trim(), org: v.org.trim(), email: v.email.trim(), phone: v.phone.trim() };
    const bad: Errs = {};
    if (!t.contact) bad.contact = 'Enter your full name.';
    if (!t.org) bad.org = 'Enter your company.';
    if (!EMAIL_OK.test(t.email)) bad.email = t.email ? 'Check the email address, for example name@company.com.' : 'Enter your email address.';
    if (t.phone && !PHONE_OK.test(t.phone)) bad.phone = 'Use digits, spaces and a leading +, for example +44 7700 900000.';
    setErrs(bad);
    const first = Object.keys(bad)[0];
    if (first) { (document.querySelector(`[name="${first}"]`) as HTMLElement | null)?.focus(); return; }
    saveProfile({ ...t, pref }, photo);
    setPhoto(undefined);
    logAct('Updated your profile');
    toast('Profile saved');
    setSavedNote('Saved just now.');
  };
  const discard = () => {
    setV({ contact: profile.contact, role: profile.role, org: profile.org, email: profile.email, phone: profile.phone });
    setPref(profile.pref || 'email'); setPhoto(undefined); setErrs({}); setSavedNote('');
    toast('Changes discarded');
  };

  const field = (name: keyof typeof v, label: string, extra: Record<string, unknown> = {}) => (
    <label className="field"><span>{label}</span>
      <input name={name} value={v[name]} onChange={set(name)} aria-invalid={errs[name as keyof Errs] ? true : undefined} {...extra} />
      <small className="err" role="alert">{errs[name as keyof Errs] || ''}</small></label>
  );

  return (
    <main id="main" className="wrap paper prof">
      <div className="phead">
        <div><h1>Your profile</h1><p>The details Knight Frank sees when you ask for access or contact an advisor. They also fill in the NDA for you. Sample profile: changes stay in this browser.</p></div>
        <div className="pact"><Link className="btn ghost" href={`${design.root}/team`}>Your team</Link><Link className="btn ghost" href={`${design.root}/shortlist?tab=mand`}>Edit your mandate</Link></div>
      </div>
      <form className="pform" noValidate onSubmit={submit}>
        <div className="pmain">
          <section aria-labelledby="pd"><h2 id="pd">Contact details</h2>
            <div className="pgrid">
              {field('contact', 'Full name', { required: true, autoComplete: 'name' })}
              {field('role', 'Role', { autoComplete: 'organization-title' })}
              {field('org', 'Company', { required: true, autoComplete: 'organization' })}
              {field('email', 'Email', { type: 'email', required: true, autoComplete: 'email', inputMode: 'email' })}
              {field('phone', 'Phone, with country code', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '+44 7700 900000' })}
            </div></section>
          <section aria-labelledby="pp"><h2 id="pp">How should we reach you?</h2><p className="note">Your advisor will use this first.</p>
            <div className="chipset prefs" role="radiogroup" aria-label="Preferred way to be contacted">
              {PREFS.map(([k, l, i]) => (
                <button key={k} type="button" role="radio" className="tog withico" aria-checked={pref === k} aria-pressed={pref === k} onClick={() => setPref(k)}><Pico k={i} />{l}</button>
              ))}
            </div></section>
        </div>
        <aside className="pphoto" aria-labelledby="ph"><h2 id="ph">Photo</h2>
          <div className={`pav${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragEnter={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
            <span className="av xl">{shown ? <img src={shown} alt="" /> : initials(v.contact.trim() || '?')}</span>
            <button type="button" className="pcam" onClick={pick} aria-label="Choose a photo"><Pico k="camera" /></button>
          </div>
          <p className="pname"><b>{v.contact || 'Your name'}</b><small>{v.role}</small></p>
          <input id="pfile" type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) take(f); e.target.value = ''; }} />
          <div className="pbtns">
            <button type="button" className="btn ghost" onClick={pick}><Pico k="camera" /><span>{stored ? 'Change photo' : 'Add a photo'}</span></button>
            <button type="button" className="link" disabled={!shown} onClick={() => { setPhoto(null); setMsg({ text: 'Photo removed. Select Save changes to keep this.', bad: false }); }}>Remove</button>
          </div>
          <p className={`note${msg.bad ? ' bad' : ''}`} aria-live="polite">{msg.text}</p>
          <dl className="pst"><div><dt>Shortlist</dt><dd>{saved.length}</dd></div><div><dt>NDAs signed</dt><dd>{Object.keys(ndas).length}</dd></div><div><dt>Member since</dt><dd>{profile.since}</dd></div></dl>
        </aside>
        <div className="pfoot"><p className="note" aria-live="polite">{savedNote}</p><button type="button" className="link" onClick={discard}>Discard changes</button><button className="btn">Save changes</button></div>
      </form>
    </main>
  );
}
