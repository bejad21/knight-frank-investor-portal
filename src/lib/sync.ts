/**
 * Keeps an investor's shortlist, mandate, settings, messages and history with their account, so they follow them to
 * another browser. The pages keep reading localStorage; this copies it to and from the investor's own profile row.
 */
import { browserDb } from '@/lib/supabase/client';

/** Photographs and the staff desk's records are left out: they are large, and the staff desk is a sample. */
/** Kept in this browser only (the staff desk's drafts and photographs, profile photos, the AI gateway override); cleared on sign-out too. */
const LOCAL_ONLY = ['adm', 'admph', 'admlog', 'pphoto', 'draft', 'sam2', 'aiGateway'];
export const SYNCED = ['saved', 'cmp', 'recent', 'profile', 'mandate', 'cur', 'unit', 'basis', 'act', 'ndas', 'ndalog', 'ims', 'pedit', 'enquiries', 'assume', 'maplayer'];

const PREFIX = 'kfm:';
/** Set while this browser holds a change the account has not received, such as one cut off by a reload. */
const UNSENT = PREFIX + 'unsent';
export const markUnsent = () => window.localStorage.setItem(UNSENT, '1');
export const SIGNED_IN = PREFIX + 'signin';
/** Set by tests so that one run cannot change what the next one sees. */
const off = () => window.localStorage.getItem('kfm:nosync') === '1';

async function session() {
  const db = browserDb();
  if (!db || off()) return null;
  const { data } = await db.auth.getSession();
  const id = data.session?.user.id;
  return id ? { db, id } : null;
}

function snapshot(): Record<string, string> {
  const out: Record<string, string> = {};
  SYNCED.forEach((k) => {
    const v = window.localStorage.getItem(PREFIX + k);
    if (v != null) out[k] = v;
  });
  return out;
}

/** Writes what the account holds into this browser and tells the pages. */
export async function pull(): Promise<void> {
  const s = await session();
  if (!s) return;
  if (window.localStorage.getItem(UNSENT)) return push();
  const { data, error } = await s.db.from('profiles').select('preferences').eq('id', s.id).single();
  if (error) return void console.warn('Saved settings could not be read:', error.message);
  const kept = (data?.preferences as { portal?: Record<string, string> } | null)?.portal ?? {};
  SYNCED.forEach((k) => {
    const v = kept[k];
    if (typeof v !== 'string' || window.localStorage.getItem(PREFIX + k) === v) return;
    window.localStorage.setItem(PREFIX + k, v);
    window.dispatchEvent(new CustomEvent('kfm:changed', { detail: k }));
  });
}

export async function push(portal: Record<string, string> = snapshot()): Promise<void> {
  const s = await session();
  if (!s) return;
  const { data } = await s.db.from('profiles').select('preferences').eq('id', s.id).single();
  const preferences = { ...(data?.preferences as Record<string, unknown> | null), portal };
  const { error } = await s.db.from('profiles').update({ preferences }).eq('id', s.id);
  if (error) console.warn('Saved settings could not be written:', error.message);
  else window.localStorage.removeItem(UNSENT);
}

/** On signing out the account keeps the records and this browser forgets them, so the next person does not see them. */
export async function leave(): Promise<void> {
  await push();
  SYNCED.forEach((k) => window.localStorage.removeItem(PREFIX + k));
  LOCAL_ONLY.forEach((k) => window.localStorage.removeItem(PREFIX + k));
  window.localStorage.removeItem(UNSENT);
}
