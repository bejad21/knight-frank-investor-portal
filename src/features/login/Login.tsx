'use client';

import { useActionState, useState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { Photo } from '@/features/shell/Photo';
import { signIn } from './actions';

/** The sign-in page. The email and password are typed in; nothing is filled in. */
export function Login() {
  const { design } = usePortal();
  const [state, action, busy] = useActionState(signIn, {});
  const [show, setShow] = useState(false);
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
          <div className="ff">
            <input id="login-email" type="email" name="email" autoComplete="username" placeholder=" " required />
            <label htmlFor="login-email">Email</label>
          </div>
          <div className="ff">
            <input id="login-pw" type={show ? 'text' : 'password'} name="pw" autoComplete="current-password" placeholder=" " required />
            <label htmlFor="login-pw">Password</label>
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide characters' : 'Show characters'} aria-pressed={show}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {!show && <path d="M4 4l16 16" />}
              </svg>
            </button>
          </div>
          <button className="btn" aria-disabled={busy || undefined}>Sign in<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
          <p>Sign in with your sample account details.</p>
          {state.error && <p role="alert">{state.error}</p>}
        </form>
        <p className="small">Design mockup by a job candidate, not an official Knight Frank product.</p>
      </section>
    </main>
  );
}
