/** Things an investor sends to Knight Frank, written to the database as that investor. */
import { browserDb } from '@/lib/supabase/client';

async function investor() {
  const db = browserDb();
  if (!db || window.localStorage.getItem('kfm:nosync') === '1') return null;
  const { data } = await db.auth.getSession();
  const id = data.session?.user.id;
  return id ? { db, id } : null;
}

type Db = NonNullable<ReturnType<typeof browserDb>>;
const propertyId = async (db: Db, slug: string): Promise<string | null> =>
  slug ? ((await db.from('properties').select('id').eq('slug', slug).maybeSingle()).data?.id ?? null) : null;

const told = (what: string, message?: string) => { if (message) console.warn(`${what} was not saved:`, message); };

export async function recordEnquiry(slug: string, advisorId: string, message: string): Promise<void> {
  const s = await investor();
  if (!s) return;
  const { error } = await s.db.from('enquiries').insert({ user_id: s.id, property_id: await propertyId(s.db, slug), advisor_id: advisorId, message: message.slice(0, 2000) });
  told('The message', error?.message);
}

export async function recordRequirement(filters: object, note: string): Promise<void> {
  const s = await investor();
  if (!s) return;
  const { error } = await s.db.from('requirements').insert({ user_id: s.id, filters, note: note.slice(0, 1000) || null });
  told('The requirement', error?.message);
}

/** Records the request for access. It stays pending: only Knight Frank can approve it, which the database enforces. */
export async function recordNdaRequest(slug: string): Promise<void> {
  const s = await investor();
  if (!s) return;
  const property = await propertyId(s.db, slug);
  if (!property) return;
  const { error } = await s.db.from('access_requests').insert({ user_id: s.id, property_id: property, kind: 'nda' });
  // Signing again for the same investment is not a second request.
  if (error?.code !== '23505') told('The NDA request', error?.message);
}
