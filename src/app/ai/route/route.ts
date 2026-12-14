import { clientIp, gateway, json, readJson, sameOrigin } from '@/server/gateway';
import { userId } from '@/server/session';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json(403, { error: 'origin not allowed' });
  if (!(await userId())) return json(401, { error: 'sign in first' });
  const g = await gateway();
  if (!g.ROUTER) return json(200, { intent: null, kind: null });
  if (g.limited(clientIp(req))) return json(429, { error: 'too many requests' });
  const { body, error } = await readJson(req, 4000);
  if (error || !body) return error!;
  if (typeof body.question !== 'string' || !body.question.trim()) return json(400, { error: 'no question' });
  try {
    return json(200, await g.ROUTER.route(body.question));
  } catch {
    return json(502, { error: 'router unavailable' });
  }
}
