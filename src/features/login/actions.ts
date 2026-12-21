'use server';

import { redirect } from 'next/navigation';
import { serverDb } from '@/lib/supabase/server';

const rootOf = (value: FormDataEntryValue | string | null) => (value === '/b' || value === '/c' ? value : '/a');

export async function signIn(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('pw') ?? '');
  const db = await serverDb();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: 'That did not sign you in. Check the email and password.' };
  redirect(`${rootOf(form.get('root'))}/home`);
}

export async function signOut(root: string): Promise<void> {
  const db = await serverDb();
  // Only this browser: other people trying the demonstration account stay signed in.
  await db.auth.signOut({ scope: 'local' });
  redirect(rootOf(root));
}
