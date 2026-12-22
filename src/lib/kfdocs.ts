import about from '@/data/about.json';
import { facts, type FactCtx } from './facts';
import { KFC, KfPdf, kfH2, kfHead, kfKV, kfTiles } from './kfpdf';
import { date, kind, place, tenureOf } from './format';
import { SECTOR_SHORT } from './mandate';
import { labelOf, SECTORS } from './domain';
import { pct, sqm } from './money';
import { uploads } from './admin';
import type { PortfolioModel } from './portfolio';
import type { Property, Settings } from './types';

const ABOUT = about as unknown as Record<string, [string, string[]]>;

export const kfDate = () => new Date('2026-12-10T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export interface Signer { name: string; role: string; org: string; at: string }
export const stampOf = (nd: Signer) => `Prepared for ${nd.name}, ${nd.org}, ${nd.at}`;

export interface DocCtx extends FactCtx {
  /** Where the design's images are served from. */
  clauses: ReadonlyArray<readonly [string, string]>;
  priceOf: (p: Property) => string;
  incomeOf: (p: Property) => string;
  settings: Settings;
}

/** One data room file as a branded PDF: the photograph, key figures, what the document covers and the key terms. */
export async function dataRoomPdf(p: Property, docName: string, no: string, group: string, nd: Signer, c: DocCtx): Promise<Blob> {
  const d = new KfPdf({ stamp: stampOf(nd) });
  d.band(92, `Data room   |   Document ${no}`);
  const img = await d.load(uploads[p.photos[0]] || `/assets/img/${p.photos[0]}.webp`, 499, 98);
  let y = kfHead(d, { kicker: `${group}, ${no}`, title: docName, sub: `${p.name}. ${kind(p)}, ${place(p)}. Reference ${p.ref}.`, y: 128 });
  d.image(img, 48, y - 6, 499, 98);
  y += 134;
  y = kfTiles(d, y, [['Asking price', c.priceOf(p)], ['Yield as quoted', pct(p.yield_pct)], ['Net income', c.incomeOf(p)], ['Tenure', tenureOf(p)], ['Size', `${sqm(p.size_sqm, c.settings)} ${p.size_basis}`], ['Reference', p.ref]]);
  y += 14;
  const info = ABOUT[docName] || ['', []];
  y = kfH2(d, 'About this document', y);
  y = d.para(info[0], 48, y, 499, { s: 10, lh: 1.55 }) + 6;
  info[1].forEach((b) => { d.diamond(53, y + 8, 2.6); d.text(b, 64, y + 11, { s: 10, c: KFC.ink }); y += 17; });
  y += 12;
  y = kfH2(d, 'Key terms', y);
  const f = Object.fromEntries(facts(p, c));
  y = kfKV(d, y, ['Asset class', 'Strategy', 'Occupancy', 'Average unexpired lease term', 'Offers due'].filter((k) => f[k]).map((k) => [k, String(f[k])] as [string, string]));
  d.rect(48, 752, 499, 44, { fill: KFC.surface });
  d.rect(48, 752, 3, 44, { fill: KFC.red });
  d.para('This is a sample page made by the prototype. The working service would hold the real document here, with your name on every page. Every property, figure and name in this file is fictional sample data and is not an offer.', 62, 758, 470, { s: 8.5, lh: 1.45, c: KFC.ink2 });
  return d.bytes();
}

/** The signed confidentiality agreement, with the signature set in italics. */
export async function ndaPdf(p: Property, nd: Signer, clauses: DocCtx['clauses']): Promise<Blob> {
  const d = new KfPdf({ stamp: `Signed by ${nd.name}, ${nd.org}, ${nd.at}` });
  d.band(92, 'Data room   |   Confidentiality agreement');
  let y = kfHead(d, { kicker: 'Agreement', title: 'Confidentiality agreement', sub: `${p.confidential ? 'Confidential investment ' + p.ref : p.name}. Reference ${p.ref}.`, y: 128 });
  y += 4;
  clauses.forEach(([t, x], i) => {
    d.line(48, y, 547, y, { c: KFC.line });
    d.text(String(i + 1), 48, y + 24, { f: 'F3', s: 18, c: KFC.red });
    d.text(t, 84, y + 20, { f: 'F2', s: 10.5 });
    y = d.para(x, 84, y + 26, 463, { s: 10, lh: 1.5 }) + 12;
  });
  d.line(48, y, 547, y, { c: KFC.line });
  y += 22;
  y = kfH2(d, 'Signed electronically', y);
  d.rect(48, y + 4, 499, 118, { stroke: KFC.line });
  d.text(nd.name, 66, y + 52, { f: 'F5', s: 26 });
  d.line(66, y + 62, 300, y + 62, { c: KFC.ink });
  d.text('Signature', 66, y + 75, { s: 8, c: KFC.grey });
  ([['Name', nd.name], ['Role', nd.role], ['Company', nd.org], ['Date', nd.at]] as const).forEach(([k, v], i) => {
    d.text(k, 330, y + 30 + i * 22, { s: 8.5, c: KFC.grey });
    d.text(v, 380, y + 30 + i * 22, { s: 9.5, f: 'F2' });
  });
  d.text('This is a sample agreement made by a design mockup. It is not a legal document.', 48, y + 146, { s: 8.5, c: KFC.grey });
  return d.bytes();
}

/** The three-page portfolio report: performance, income and exposure, then the mandate and the holdings. */
export async function portfolioPdf(P: PortfolioModel, c: { usd: (n: number) => string; currencyName: string; who: string; mandate: string }): Promise<Blob> {
  const d = new KfPdf({ stamp: `Prepared for ${c.who}, ${kfDate()}`, note: 'Sample portfolio, fictional data' });
  const { usd } = c;
  const sgn = (g: number) => (g > 0 ? '+' : g < 0 ? '-' : '') + Math.abs(g * 100).toFixed(0) + '%';
  d.band(92, 'Portfolio report');
  let y = kfHead(d, { kicker: 'Portfolio', title: `${P.H.length} assets, ${usd(P.tot)}, yielding ${pct((P.inc / P.tot) * 100)} with ${P.wault.toFixed(1)} years of income`, sub: `Sample holdings for the sample investor. Values are in ${c.currencyName}.`, y: 126 });
  y = kfTiles(d, y - 6, [['Cost', usd(P.cost)], ['Value today', usd(P.tot)], ['Income yield', pct((P.inc / P.tot) * 100)], ['Average income term', P.wault.toFixed(1) + ' years'], ['Largest three', (P.top3 * 100).toFixed(0) + '%']], 5);
  y += 18;
  y = kfH2(d, 'Performance', y);
  y = d.para(P.perfText, 48, y, 499, { f: 'F3', s: 11.5, lh: 1.45, c: KFC.ink2 }) + 8;
  d.text('Change in value since purchase', 48, y + 10, { f: 'F2', s: 9 });
  y += 22;
  const mg = Math.max(...P.H.map((h) => Math.abs(h.gain))), mid = 48 + 150 + 120;
  P.byGain.forEach((h, i) => {
    const yy = y + i * 19, w = (Math.abs(h.gain) / mg) * 110;
    d.line(48, yy, 547, yy, { c: KFC.line });
    d.text(h.name.replace('Sample ', ''), 48, yy + 13, { s: 9 });
    d.rect(h.gain >= 0 ? mid : mid - w, yy + 4, w, 10, { fill: h.gain < 0 ? KFC.red : KFC.ink });
    d.text(sgn(h.gain), 547, yy + 13, { s: 9, f: 'F2', align: 'right' });
  });
  d.line(mid, y - 2, mid, y + P.byGain.length * 19, { c: KFC.grey });
  y += P.byGain.length * 19 + 22;
  d.text('Where the return came from', 48, y, { f: 'F2', s: 9 });
  const tt = P.cum + Math.max(P.cap, 0), wi = (P.cum / tt) * 499;
  d.rect(48, y + 8, wi, 16, { fill: KFC.ink });
  d.rect(48 + wi, y + 8, 499 - wi, 16, { fill: KFC.red });
  d.rect(48, y + 36, 8, 8, { fill: KFC.ink });
  d.text(`Income received, about ${usd(P.cum)}`, 62, y + 44, { s: 9 });
  d.rect(250, y + 36, 8, 8, { fill: KFC.red });
  d.text(`Change in value, ${P.cap >= 0 ? '+' : '-'}${usd(Math.abs(P.cap))}`, 264, y + 44, { s: 9 });
  d.para("Income is estimated as today's net income for each year held, so treat it as a guide.", 48, y + 54, 499, { s: 8, c: KFC.grey });

  d.newPage();
  d.rect(0, 0, d.W, 8, { fill: KFC.ink });
  y = 50;
  y = kfH2(d, 'Income and leases', y);
  y = d.para(`${(P.by2030 * 100).toFixed(0)}% of your income is due to end by 2030. ${P.firstName} is the first, in ${P.firstYear}. The average term is ${P.wault.toFixed(1)} years.`, 48, y, 499, { f: 'F3', s: 11.5, lh: 1.45, c: KFC.ink2 }) + 8;
  d.text('Income by the year its lease ends', 48, y + 10, { f: 'F2', s: 9 });
  y += 22;
  const lmx = Math.max(...P.ladder.map((x) => x[1])), cw = 499 / P.ladder.length, base = y + 96;
  P.ladder.forEach(([yr, v], i) => {
    const h = (v / lmx) * 80, x = 48 + i * cw + 10;
    d.rect(x, base - h, cw - 20, h, { fill: parseInt(yr) <= 2030 ? KFC.red : KFC.ink });
    d.text(((v / P.inc) * 100).toFixed(0) + '%', x + (cw - 20) / 2, base - h - 5, { s: 8.5, f: 'F2', align: 'center' });
    d.text(yr, x + (cw - 20) / 2, base + 13, { s: 8.5, c: KFC.grey, align: 'center' });
  });
  d.line(48, base, 547, base, { c: KFC.ink });
  y = base + 24;
  d.text('Red marks income that ends by 2030.', 48, y, { s: 8, c: KFC.grey });
  y += 22;
  d.text('Where income comes from, against where the money is', 48, y, { f: 'F2', s: 9 });
  y += 8;
  P.sector.forEach((r, i) => {
    const yy = y + i * 22, ip = ((P.incBy[r.k] || 0) / P.inc) * 100;
    d.line(48, yy, 547, yy, { c: KFC.line });
    d.text(r.label, 48, yy + 14, { s: 9 });
    d.rect(210, yy + 5, (r.now / 50) * 220, 5, { fill: KFC.ink });
    d.rect(210, yy + 12, (ip / 50) * 220, 5, { fill: KFC.red });
    d.text(`${r.now.toFixed(0)}% value, ${ip.toFixed(0)}% income`, 547, yy + 14, { s: 8.5, align: 'right', c: KFC.ink2 });
  });
  y += P.sector.length * 22 + 28;
  y = kfH2(d, 'Exposure', y);
  const cols: [string, typeof P.region][] = [['By region', P.region], ['By sector', P.sector], ['By currency', P.currency]];
  cols.forEach(([t, rows], k) => {
    const x = 48 + k * 172, w = 155;
    d.text(t, x, y + 6, { f: 'F3', s: 12 });
    const mx = Math.max(...rows.map((r) => r.now));
    rows.slice(0, 6).forEach((r, i) => {
      const yy = y + 18 + i * 28;
      d.line(x, yy, x + w, yy, { c: KFC.line });
      d.text(r.label.length > 24 ? r.label.slice(0, 23) + '...' : r.label, x, yy + 12, { s: 8.5 });
      d.text(r.now.toFixed(0) + '%', x + w, yy + 12, { s: 8.5, f: 'F2', align: 'right' });
      d.rect(x, yy + 17, w, 4, { fill: KFC.surface });
      d.rect(x, yy + 17, (r.now / mx) * w, 4, { fill: KFC.ink });
    });
  });
  y += 18 + 6 * 28 + 24;
  y = kfH2(d, 'How concentrated', y);
  y = kfTiles(d, y, [['Largest holding', (P.topShare * 100).toFixed(0) + '%'], ['Largest three', (P.top3 * 100).toFixed(0) + '%'], ['Equal-sized holdings', (1 / P.hhi).toFixed(1)]]);

  d.newPage();
  d.rect(0, 0, d.W, 8, { fill: KFC.ink });
  y = 50;
  y = kfH2(d, 'Against your mandate', y);
  y = d.para(c.mandate + '.', 48, y, 499, { f: 'F3', s: 11.5, lh: 1.45, c: KFC.ink2 }) + 8;
  ([['Measure', 48], ['Your portfolio', 230], ['Your mandate', 320], ['Result', 420]] as const).forEach(([t, x]) => d.text(t, x, y + 10, { s: 8, c: KFC.grey }));
  y += 16;
  P.mandRows.forEach((r) => {
    d.line(48, y, 547, y, { c: KFC.line });
    d.text(r.t, 48, y + 15, { s: 9.5 });
    d.text(r.now, 230, y + 15, { s: 9.5, f: 'F2' });
    d.text(r.goal, 320, y + 15, { s: 9.5 });
    d.diamond(425, y + 12, 2.6, r.ok ? KFC.ink : KFC.red);
    d.text(r.ok ? 'On target' : 'Gap', 434, y + 15, { s: 9.5, f: 'F2', c: r.ok ? KFC.ink : KFC.red });
    d.text(d.wrap(r.why, 499, 'F1', 8)[0], 48, y + 28, { s: 8, c: KFC.grey });
    y += 40;
  });
  d.line(48, y, 547, y, { c: KFC.line });
  y += 28;
  y = kfH2(d, 'Holdings', y);
  const C: [string, number, 'left' | 'right'][] = [['Holding', 48, 'left'], ['Class', 178, 'left'], ['Cost', 292, 'right'], ['Value', 346, 'right'], ['Change', 390, 'right'], ['Income', 446, 'right'], ['Yield', 488, 'right'], ['Lease to', 547, 'right']];
  C.forEach(([t, x, a]) => d.text(t, x, y + 10, { s: 8, c: KFC.grey, align: a }));
  y += 16;
  P.H.forEach((h) => {
    d.line(48, y, 547, y, { c: KFC.line });
    d.text(h.name.replace('Sample ', ''), 48, y + 14, { s: 9, f: 'F2' });
    d.text(`${h.country}, held ${h.held.toFixed(1)} years`, 48, y + 26, { s: 7.5, c: KFC.grey });
    d.text(SECTOR_SHORT[h.asset_class] || labelOf(SECTORS, h.asset_class), 178, y + 14, { s: 8.5 });
    ([[usd(h.acquisition_price_usd), 292], [usd(h.valuation_usd), 346], [sgn(h.gain), 390], [usd(h.net_income_usd), 446], [pct(h.yov * 100), 488], [date(h.lease_expiry, { month: 'short', year: 'numeric' }), 547]] as [string, number][]).forEach(([v, x], i) =>
      d.text(v, x, y + 14, { s: 8.5, align: 'right', c: i === 2 && h.gain < 0 ? KFC.red : KFC.ink, f: i === 2 ? 'F2' : 'F1' }));
    y += 34;
  });
  d.line(48, y, 547, y, { c: KFC.ink });
  d.text('Totals', 48, y + 14, { s: 9, f: 'F2' });
  ([[usd(P.cost), 292], [usd(P.tot), 346], [sgn(P.tot / P.cost - 1), 390], [usd(P.inc), 446], [pct((P.inc / P.tot) * 100), 488]] as [string, number][]).forEach(([v, x]) => d.text(v, x, y + 14, { s: 8.5, f: 'F2', align: 'right' }));
  d.para('Sample holdings. Cost, value and income are fictional. Return a year adds change in value to income and divides by years held.', 48, y + 28, 499, { s: 8, c: KFC.grey });
  return d.bytes();
}
