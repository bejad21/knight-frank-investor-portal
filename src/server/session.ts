/** Who is asking, read from their session cookie. */
import 'server-only';
import { cache } from 'react';
import { serverDb } from '@/lib/supabase/server';

export const userId = cache(async (): Promise<string | null> => {
  const db = await serverDb();
  const { data } = await db.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
});

export const isStaff = cache(async (): Promise<boolean> => {
  const id = await userId();
  if (!id) return false;
  const db = await serverDb();
  const { data } = await db.from('profiles').select('role').eq('id', id).single();
  return data?.role === 'admin';
});
