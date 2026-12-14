'use client';

import { useActionState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { Photo } from '@/features/shell/Photo';
import { signIn } from './actions';
import { DEMO_EMAIL, DEMO_WORD } from './demo';

/** The sign-in page, with the demonstration account filled in. */
export function Login() {
  const { design } = usePortal();
  const [state, action, busy] = useActionState(signIn, {});
  return (
    <main id="main" className="login">
      <figure>
        <Photo id="CMV9FKN9cJI" big />
        <figcaption>
          <h1>Global investments, in confidence</h1>
        </figcaption>
      </figure>
      <section className="dark">
        <img src={`/assets/knight-frank-logo-white.svg`} alt="Knight Frank" width={147} height={60} />
        <form action={action}>
          <h2>Sign in</h2>
          <input type="hidden" name="root" value={design.root} />
          <label className="field">
            <span>Email</span>
            <input type="email" name="email" defaultValue={DEMO_EMAIL} autoComplete="username" required />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" name="pw" defaultValue={DEMO_WORD} autoComplete="current-password" required />
          </label>
          <button className="btn" aria-disabled={busy || undefined}>Sign in</button>
          <p>Demonstration account, already filled in.</p>
          {state.error && <p role="alert">{state.error}</p>}
        </form>
        <p className="small">Design mockup by a job candidate, not an official Knight Frank product.</p>
      </section>
    </main>
  );
}
