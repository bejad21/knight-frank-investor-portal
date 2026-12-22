import { clientIp, gateway, json, readJson, sameOrigin } from '@/server/gateway';
import { userId } from '@/server/session';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json(403, { error: 'origin not allowed' });
  if (!(await userId())) return json(401, { error: 'sign in first' });
  const g = await gateway();
  if (g.limited(clientIp(req))) return json(429, { error: 'too many requests' });
  if (!g.KEYS.length) return json(503, { error: 'no model key configured' });
  const { body, raw, error } = await readJson(req, 90000);
  if (error || !body) return error!;
  if (body.task !== 'agent' && (raw?.length ?? 0) > 24000) return json(413, { error: 'too large' });
  try {
    const r = await g.handle(body);
    return json(r.status, r.json);
  } catch (e) {
    return (e as { status?: number })?.status === 429 ? json(429, { error: 'model busy' }) : json(502, { error: 'model unavailable' });
  }
}
