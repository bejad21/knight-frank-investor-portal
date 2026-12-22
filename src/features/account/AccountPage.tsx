'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ProfilePanel } from '@/features/profile/ProfilePage';
import { usePortal } from '@/features/shell/portal';
import { TabStrip } from '@/features/shell/TabStrip';
import { Activity } from './Activity';
import { Mandate } from './Mandate';

export type AccountTab = 'profile' | 'mand' | 'act';
const TABS: [AccountTab, string, null][] = [['profile', 'Profile', null], ['mand', 'Mandate', null], ['act', 'Activity', null]];

export function AccountPage({ initialTab }: { initialTab?: AccountTab }) {
  const tab = useSearchParams().get('tab');
  const { design, profile } = usePortal();
  const on: AccountTab = TABS.some(([k]) => k === tab) ? (tab as AccountTab) : (initialTab ?? 'profile');
  return (
    <main id="main" className="wrap sl acct">
      <div className="phead">
        <div><h1>Your account</h1><p>{profile.contact}, {profile.org}</p></div>
        <div className="pact"><Link className="btn ghost" href={`${design.root}/team`}>Your team</Link></div>
      </div>
      <TabStrip tabs={TABS} on={on} label="Your account" />
      <div className="slp" role="tabpanel" id="pp-profile" aria-labelledby="pt-profile" hidden={on !== 'profile'}><ProfilePanel /></div>
      <div className="slp" role="tabpanel" id="pp-mand" aria-labelledby="pt-mand" hidden={on !== 'mand'}><Mandate /></div>
      <div className="slp" role="tabpanel" id="pp-act" aria-labelledby="pt-act" hidden={on !== 'act'}><Activity /></div>
    </main>
  );
}
