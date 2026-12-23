/** A confidential listing's real details, read as the signed-in staff member. Row-level security returns nothing to anyone else. */
import { browserDb } from '@/lib/supabase/client';

export interface Secrets { real_name: string; main_occupier: string | null }

export async function readSecrets(slug: string): Promise<Secrets | null> {
  const db = browserDb();
  if (!db || !slug) return null;
  const { data: row } = await db.from('properties').select('id').eq('slug', slug).maybeSingle();
  if (!row) return null;
  const { data } = await db.from('property_secrets').select('real_name, main_occupier').eq('property_id', row.id).maybeSingle();
  return (data as Secrets | null) ?? null;
}
