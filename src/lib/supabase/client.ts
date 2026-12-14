/** The signed-in investor's own connection from the browser. Row-level security decides what it may read or write. */
import { createBrowserClient } from '@supabase/ssr';

export function browserDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createBrowserClient(url, key) : null;
}
