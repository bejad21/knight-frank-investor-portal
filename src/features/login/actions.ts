'use server';

import { redirect } from 'next/navigation';
import { serverDb } from '@/lib/supabase/server';
import { afterSignIn, rootOf } from './next';

export interface SignInState { error?: string; tries?: number }

export async function signIn(prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('pw') ?? '');
  const db = await serverDb();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Check the email and password, then try again.', tries: (prev.tries ?? 0) + 1 };
  redirect(afterSignIn(form.get('next'), form.get('root')));
}

export async function signOut(root: string): Promise<void> {
  const db = await serverDb();
  // Only this browser: other people trying the demonstration account stay signed in.
  await db.auth.signOut({ scope: 'local' });
  redirect(rootOf(root));
}
