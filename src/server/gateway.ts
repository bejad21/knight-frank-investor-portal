import 'server-only';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

type Core = {
  KEYS: string[];
  PROVIDER: string;
  MODELS: Record<string, string>;
  ROUTER: { route: (q: string) => Promise<unknown> } | null;
  limited: (ip: string) => boolean;
  handle: (body: Record<string, unknown>) => Promise<{ status: number; json: unknown }>;
};

let core: Promise<Core> | undefined;
export function gateway(): Promise<Core> {
  core ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ pathToFileURL(path.join(process.cwd(), 'src/server/ai/ai-core.mjs')).href) as Promise<Core>;
  return core;
}

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.get('host'); } catch { return false; }
}

/** Vercel sets its own header from the real connection; a forwarded-for header sent by the visitor is only trusted off Vercel. */
export const clientIp = (req: Request) =>
  req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';

export async function readJson(req: Request, max: number): Promise<{ body?: Record<string, unknown>; raw?: string; error?: Response }> {
  if (Number(req.headers.get('content-length')) > max) return { error: json(413, { error: 'too large' }) };
  const raw = await req.text();
  if (raw.length > max) return { error: json(413, { error: 'too large' }) };
  try {
    const body: unknown = JSON.parse(raw);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: json(400, { error: 'bad json' }) };
    return { body: body as Record<string, unknown>, raw };
  } catch { return { error: json(400, { error: 'bad json' }) }; }
}

export { json };
