import { gateway, json } from '@/server/gateway';

export const runtime = 'nodejs';

export async function GET() {
  const g = await gateway();
  return json(200, { ok: true, provider: g.PROVIDER, ready: g.KEYS.length > 0 });
}
