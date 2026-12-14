/**
 * Daily job (vercel.json). Supabase pauses a free project after about a week of little database activity, and a
 * plain ping may not count, so this writes one row. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
 */
import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'node:crypto';

export const dynamic = 'force-dynamic';

function authorised(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const given = Buffer.from(header);
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

export async function GET(req: Request) {
  if (!authorised(req.headers.get('authorization'))) return new Response(null, { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { error } = await db.from('heartbeat').upsert({ id: 1, at: new Date().toISOString() });
  return error ? new Response('Heartbeat write failed.', { status: 500 }) : new Response(null, { status: 204 });
}
