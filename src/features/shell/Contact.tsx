'use client';

import type { Advisor } from '@/lib/types';
import { ADVISORS } from '@/lib/domain';
import { Pico } from './icons';
import { usePortal } from './portal';
import { ADV_CONTACT, BRANDS, initials, type Profile } from './profiles';

export const telHref = (n: string): string => 'tel:' + n.replace(/[^\d+]/g, '');
export const whatsappHref = (phone: string, message: string): string =>
  'https://wa.me/' + phone.replace(/\D/g, '') + '?text=' + encodeURIComponent(message);

/** The Knight Frank relationship manager for a profile, with contact details. */
export function contactFor(profile: Profile): { advisor: Advisor; contact: (typeof ADV_CONTACT)[string]; ini: string } {
  const b = BRANDS[profile.id];
  const advisor = ADVISORS.find((a) => a.id === b.adv) ?? ADVISORS[0];
  return { advisor, contact: ADV_CONTACT[advisor.id], ini: b.ini };
}

/** Initials in a round badge; a two or three letter code is shown as it is. */
export function Tav({ name, kf = false, size = '' }: { name: string; kf?: boolean; size?: string }) {
  return (
    <span className={`tav ${kf ? 'kf' : ''} ${size}`} aria-hidden="true">
      {/^[A-Z]{2,3}$/.test(name) ? name : initials(name)}
    </span>
  );
}

/** Copies a phone number so the Call button behaves the same on a laptop and on a phone. */
export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Some browsers refuse the clipboard API outside a secure context; fall back to the older command.
    const host = document.querySelector('dialog[open]') ?? document.body;
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    host.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

export function CallLink({ phone, label, className = 'mi', children }: { phone: string; label: string; className?: string; children: React.ReactNode }) {
  const { toast } = usePortal();
  return (
    <a
      className={className}
      href={telHref(phone)}
      aria-label={label}
      onClick={async (e) => {
        e.preventDefault();
        const ok = await copyText(phone);
        toast(ok ? `Phone number copied: ${phone}` : `Select and copy: ${phone}`);
      }}
    >
      {children}
    </a>
  );
}

/** Call, WhatsApp and Email for the profile's Knight Frank contact. */
export function Channels({ profile }: { profile: Profile }) {
  const { advisor, contact } = contactFor(profile);
  const message = `Hello, this is ${profile.contact} from ${profile.org}.`;
  return (
    <div className="tacts">
      <CallLink phone={contact.phone} label={`Copy ${advisor.name}'s phone number, ${contact.phone}`}>
        <Pico k="phone" />
        <span>Call</span>
      </CallLink>
      <a className="mi" href={whatsappHref(contact.phone, message)} target="_blank" rel="noopener" aria-label={`WhatsApp ${advisor.name}`}>
        <Pico k="whatsapp" />
        <span>WhatsApp</span>
      </a>
      <a className="mi" href={`mailto:${contact.mail}`} aria-label={`Email ${advisor.name}`}>
        <Pico k="mail" />
        <span>Email</span>
      </a>
    </div>
  );
}
