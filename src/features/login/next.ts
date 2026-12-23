export const rootOf = (value: unknown): '/a' | '/b' | '/c' => (value === '/b' || value === '/c' ? value : '/a');

function resolved(path: string): string | null {
  try {
    const u = new URL(path, 'http://portal.invalid');
    return u.origin === 'http://portal.invalid' ? u.pathname + u.search : null;
  } catch {
    return null;
  }
}

/**
 * Where to go after signing in: the page the visitor asked for when it is a page of this portal, otherwise Home.
 * Only plain paths under /a/, /b/ or /c/ pass, so a crafted link cannot send anyone to another site. A path the
 * browser would rewrite, such as one with "." or ".." in it, could land somewhere else, so it goes Home too.
 */
export function afterSignIn(next: unknown, root: unknown): string {
  const home = `${rootOf(root)}/home`;
  if (typeof next !== 'string') return home;
  const plain = /^\/[abc]\/[A-Za-z0-9\-._~/?=&%+,]+$/.test(next) && !next.includes('//') && !/%(2f|5c)/i.test(next);
  return plain && resolved(next) === next ? next : home;
}
