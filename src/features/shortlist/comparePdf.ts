import { download } from '@/features/asset/files';
import { photoSrc } from '@/features/shell/Photo';
import { KFC, KfPdf } from '@/lib/kfpdf';
import { place } from '@/lib/format';
import type { Mandate, Property, Settings } from '@/lib/types';
import { CP_GROUPS, CP_ROWS, cpBest, cpDelta } from './Compare';

const GREEN = [0.114, 0.416, 0.263] as const;

export const kfDate = () => new Date('2026-12-10T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const plainText = (h: string) => h.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

/** The comparison as a landscape PDF: the reference column first, the others with their difference beside each figure. */
export async function comparePdf(order: Property[], lead: Property, ctx: { s: Settings; m: Mandate; who: string }): Promise<void> {
  const c = { s: ctx.s, m: ctx.m };
  const n = order.length;
  const bests = cpBest(order, c);
  const d = new KfPdf({ w: 842, h: 595, stamp: `Prepared for ${ctx.who}, ${kfDate()}` });
  const X0 = 48, LW = 124, CW = (d.W - 96 - LW) / n;
  d.band(56, `Comparison   |   ${n} investments`);
  d.text('Side by side', 48, 98, { f: 'F3', s: 26 });
  d.rect(48, 106, 36, 3, { fill: KFC.red });
  d.text(`${n} investments, ${kfDate()}, read against ${lead.name}. Green is better than the reference, red is worse; for price, lower is better. A red diamond marks the best figure in a row.`, 48, 126, { s: 9, c: KFC.grey });
  const imgs = await Promise.all(order.map((p) => d.load(photoSrc(p.photos[0], true), Math.round(CW - 14), 76)));
  const header = (y: number, slim: boolean) => {
    order.forEach((p, k) => {
      const x = X0 + LW + k * CW;
      if (!slim) {
        d.image(imgs[k], x, y, CW - 14, 76);
        if (k === 0) { d.rect(x, y, 92, 16, { fill: KFC.red }); d.text('Your reference', x + 7, y + 11.5, { f: 'F2', s: 8, c: KFC.white }); }
      }
      const ty = slim ? y + 12 : y + 92;
      const nm = d.wrap(p.name, CW - 14, 'F4', 10.5).slice(0, 2);
      nm.forEach((l, i) => d.text(l, x, ty + i * 13, { f: 'F4', s: 10.5 }));
      if (!slim) d.text(place(p), x, ty + (nm.length > 1 ? 28 : 15), { s: 8, c: KFC.grey });
      if (k === 0) d.rect(x - 6, y - 4, 2.5, slim ? 26 : 112, { fill: KFC.red });
    });
    return y + (slim ? 30 : 124);
  };
  let y = header(140, false);
  const fresh = () => { d.newPage(); d.rect(0, 0, d.W, 8, { fill: KFC.ink }); y = header(30, true); };
  CP_GROUPS.forEach(([g, t]) => {
    const rows = CP_ROWS.map((m, i) => ({ m, i })).filter(({ m }) => m.g === g);
    if (y + 40 > d.H - 40) fresh();
    d.text(t, X0, y + 16, { f: 'F3', s: 12 });
    d.line(X0, y + 22, d.W - 48, y + 22, { c: KFC.ink });
    y += 24;
    rows.forEach(({ m, i }) => {
      const deltas = order.map((p, k) => (k ? cpDelta(m, p, lead, c) : null));
      const RH = deltas.some(Boolean) ? 28 : 19;
      if (y + RH > d.H - 40) fresh();
      d.text(m.t, X0, y + 13, { s: 8.5, c: KFC.grey });
      order.forEach((p, k) => {
        const x = X0 + LW + k * CW;
        const v = plainText(m.plain(p, c));
        const top = !!m.v && m.v(p, c) === bests[i];
        d.text(v, x, y + 13, { s: 9.5, f: top ? 'F2' : 'F1' });
        if (top) d.diamond(x + d.width(v, 'F2', 9.5) + 8, y + 10, 3);
        const dd = deltas[k];
        if (dd) d.text(dd.txt === 'Level' ? 'Level with the reference' : dd.txt + (dd.words ? '  ' + dd.words.split(' ').slice(-1)[0] : ''), x, y + 24, { s: 8, f: 'F2', c: dd.dir === 'good' ? GREEN : dd.dir === 'bad' ? KFC.red : KFC.grey });
      });
      y += RH;
      d.line(X0, y, d.W - 48, y, { c: KFC.line });
    });
    y += 6;
  });
  d.text('Sample data. Yield after buying costs adds illustrative taxes and fees for each country so that investments in different countries can be compared.', 48, Math.min(y + 14, d.H - 30), { s: 8, c: KFC.grey });
  download('knight-frank-comparison.pdf', d.bytes());
}
