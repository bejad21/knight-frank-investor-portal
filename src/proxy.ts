/** Every page behind the sign-in page needs a session; without one the visitor is sent back to sign in. */
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const db = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Nothing may run between creating the client and reading the claims, or a refreshed session is lost.
  const { data } = await db.auth.getClaims();
  if (data?.claims) return response;
  const { pathname, search } = request.nextUrl;
  const to = new URL(`/${pathname.split('/')[1]}`, request.url);
  to.searchParams.set('next', pathname + search);
  return NextResponse.redirect(to);
}

export const config = { matcher: ['/a/:path+', '/b/:path+', '/c/:path+'] };
