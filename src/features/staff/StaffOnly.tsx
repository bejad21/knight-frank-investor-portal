/** The staff desk is for Knight Frank accounts. Anyone else who is signed in is told so. */
import type { ReactNode } from 'react';
import { signOut } from '@/features/login/actions';
import { isStaff } from '@/server/session';

export async function StaffOnly({ root, children }: { root: string; children: ReactNode }) {
  if (await isStaff()) return children;
  return (
    <main id="main" className="wrap">
      <div className="empty">
        <h2>The staff desk is for Knight Frank staff</h2>
        <p>Sign out, then sign in with a staff account.</p>
        <form action={signOut.bind(null, root)}>
          <button className="btn">Sign out</button>
        </form>
      </div>
    </main>
  );
}
