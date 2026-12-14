'use server';

import { redirect } from 'next/navigation';
import { serverDb } from '@/lib/supabase/server';
import { DEMO_EMAIL, DEMO_WORD } from './demo';

const rootOf = (value: FormDataEntryValue | string | null) => (value === '/b' || value === '/c' ? value : '/a');

export async function signIn(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  let email = String(form.get('email') ?? '').trim();
  let password = String(form.get('pw') ?? '');
  // The filled-in demonstration details stand for the demo investor, whose real password stays on the server.
  if (email === DEMO_EMAIL && password === DEMO_WORD) {
    email = 'investor@sample.kf';
    password = process.env.DEMO_INVESTOR_PASSWORD ?? '';
  }
  const db = await serverDb();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: 'That did not sign you in. Check the email and password, or reload the page for the demonstration account.' };
  redirect(`${rootOf(form.get('root'))}/home`);
}

export async function signOut(root: string): Promise<void> {
  const db = await serverDb();
  // Only this browser: other people trying the demonstration account stay signed in.
  await db.auth.signOut({ scope: 'local' });
  redirect(rootOf(root));
}
