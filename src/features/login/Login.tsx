'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { Photo } from '@/features/shell/Photo';
import { SIGNED_IN } from '@/lib/sync';
import { signIn, type SignInState } from './actions';

/** The sign-in page. The email and password are typed in; nothing is filled in. */
export function Login() {
  const { design } = usePortal();
  const [state, action, busy] = useActionState(signIn, {} as SignInState);
  const [show, setShow] = useState(false);
  const [next, setNext] = useState('');
  const email = useRef<HTMLInputElement>(null);
  useEffect(() => setNext(new URLSearchParams(window.location.search).get('next') ?? ''), []);
  useEffect(() => {
    if (!state.error) return;
    window.sessionStorage.removeItem(SIGNED_IN);
    // The form clears after a failed try, so the cursor goes back to the email to start again.
    email.current?.focus();
  }, [state]);
  const bad = state.error ? { 'aria-invalid': true, 'aria-describedby': 'login-error' } as const : {};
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
        <form action={action} onSubmit={() => window.sessionStorage.setItem(SIGNED_IN, '1')}>
          <h2>Sign in</h2>
          {state.error && (
            <div key={state.tries} id="login-error" className="lg-err" role="alert">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M12 7.5v5.5M12 16.4v.1" /></svg>
              <p><strong>Those details did not sign you in.</strong> {state.error}</p>
            </div>
          )}
          <input type="hidden" name="root" value={design.root} />
          <input type="hidden" name="next" value={next} />
          <div className="ff">
            <input ref={email} id="login-email" type="email" name="email" autoComplete="username" spellCheck={false} placeholder=" " required {...bad} />
            <label htmlFor="login-email">Email</label>
          </div>
          <div className="ff">
            <input id="login-pw" type={show ? 'text' : 'password'} name="pw" autoComplete="current-password" placeholder=" " required {...bad} />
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
        </form>
        <p className="small">Design mockup by a job candidate, not an official Knight Frank product.</p>
      </section>
    </main>
  );
}
