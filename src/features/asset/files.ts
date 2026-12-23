import { model, type Assumptions } from '@/lib/returns';
import type { Property } from '@/lib/types';
import { sep } from '@/lib/format';

/** Short date for a download, such as "8 Dec". */
export const imWhenShort = (iso: string): string => sep(new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));

// A PDF text string can only hold basic Latin characters, so typographic marks are swapped for plain ones and the rest are escaped.
const ansi = (s: string): string =>
  String(s)
    .replace(/\u20C3/g, 'AED').replace(/\u2212/g, '-').replace(/[\u00a0\u202f]/g, ' ').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...')
    .replace(/£/g, '\\243').replace(/€/g, '\\200')
    .replace(/[()\\]/g, (c) => (c === '\\' ? c : '\\' + c))
    .replace(/[^\x20-\x7e]/g, (c) => (c.charCodeAt(0) < 256 ? '\\' + c.charCodeAt(0).toString(8).padStart(3, '0') : '?'));

/** A minimal one-font PDF, built by hand, marked SAMPLE across every page. */
export function makePdf(title: string, lines: string[], stamp: string): Blob {
  const wrap = (t: string) => {
    const out: string[] = [];
    let cur = '';
    String(t).split(' ').forEach((w) => {
      if ((cur + ' ' + w).length > 88) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    });
    out.push(cur);
    return out;
  };
  const body = lines.flatMap((l) => (l === '' ? [''] : wrap(l)));
  const perPage = 46;
  const pages: string[][] = [];
  for (let i = 0; i < body.length; i += perPage) pages.push(body.slice(i, i + perPage));
  if (!pages.length) pages.push([]);
  const objs: string[] = [];
  const add = (s: string) => { objs.push(s); return objs.length; };
  const catalog = add('');
  const pagesObj = add('');
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = pages.map((pg, n) => {
    let c = `BT /F2 16 Tf 56 790 Td (${ansi(title)}) Tj ET\nBT /F1 8 Tf 56 24 Td (${ansi(stamp)}  -  Sample document, page ${n + 1} of ${pages.length}) Tj ET\n`;
    pg.forEach((l, i) => { c += `BT /F1 10 Tf 56 ${760 - i * 15} Td (${ansi(l)}) Tj ET\n`; });
    c += 'q 0.82 g BT /F2 40 Tf 0.7071 0.7071 -0.7071 0.7071 150 250 Tm (SAMPLE) Tj ET Q\n';
    const cs = add(`<< /Length ${c.length} >>\nstream\n${c}endstream`);
    return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${cs} 0 R >>`);
  });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n';
  const off: number[] = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${x}\n%%EOF`;
  return new Blob([Uint8Array.from(out, (ch) => ch.charCodeAt(0) & 255)], { type: 'application/pdf' });
}

const seed = (s: string): number => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** A made-up tenancy schedule for the sample data room, the same every time for the same investment. */
export function tenancyCsv(p: Property, areaName: string, areaIn: (sqm: number) => number): Blob {
  const n = 5 + (seed(p.slug) % 3);
  const rows: (string | number)[][] = [['Unit', 'Occupier (sample)', `Area (${areaName})`, 'Annual rent', 'Lease expiry', 'Break option']];
  let left = p.size_sqm || 10000;
  for (let i = 0; i < n; i++) {
    const a = Math.round((left * (i === n - 1 ? 1 : 0.22 + (seed(p.slug + i) % 10) / 100)) / 10) * 10;
    left -= a;
    const rent = p.net_income && p.size_sqm ? Math.round((p.net_income * a) / p.size_sqm / 1000) * 1000 : 0;
    rows.push([`Unit ${i + 1}`, `Occupier ${String.fromCharCode(65 + i)}`, Math.round(areaIn(a)), rent ? `${p.currency} ${rent.toLocaleString('en-GB')}` : 'n/a', `${2028 + (seed(p.slug + 'x' + i) % 9)}-0${1 + (i % 9)}-28`, i % 3 === 0 ? 'Yes' : 'No']);
  }
  return new Blob([rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n')], { type: 'text/csv' });
}

const csvOf = (rows: (string | number)[][]): Blob =>
  new Blob([rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n')], { type: 'text/csv' });

export function cashFlowCsv(p: Property): Blob {
  const { asking_price: price, net_income: inc, yield_pct: y } = p;
  const head = ['Year', 'Net income (sample)', 'Loan interest', 'Income after interest', 'Sale, after costs and loan', 'Cash flow to equity'];
  if (!price || !inc || y == null) return csvOf([head, ['Not disclosed', 'The price or income is not disclosed, so no cash flow can be shown.']]);
  const o: Assumptions = { ltv: 50, rate: 5, hold: 5, g: 2, exit: Math.min(y + 2, Math.max(3, y - 2, Math.round(y * 4) / 4 + 0.25)) };
  const m = model(p, o);
  const loan = (price * o.ltv) / 100;
  const amt = (v: number) => `${p.currency} ${Math.round(v).toLocaleString('en-GB')}`;
  const rows: (string | number)[][] = [head, ['Purchase', '', '', '', '', amt(-m.equity)]];
  for (let t = 1; t <= o.hold; t++) {
    const noi = inc * (1 + o.g / 100) ** (t - 1);
    rows.push([`Year ${t}`, amt(noi), amt(-(loan * o.rate) / 100), amt(m.income[t - 1]), t === o.hold ? amt(m.sale) : '', amt(m.flows[t])]);
  }
  rows.push([], ['Sample data, fictional figures. A modelled illustration, not a forecast.'], [`Assumptions: loan of ${o.ltv}% of the price at ${o.rate}% interest, held ${o.hold} years, income growing ${o.g}% a year, exit yield ${o.exit.toFixed(2)}%, 2% sale costs.`]);
  return csvOf(rows);
}

export function download(name: string, blob: Blob): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const fileName = (p: Property, name: string, ext: string): string => `${p.slug}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
