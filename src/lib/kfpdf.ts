import logo from '@/data/logo.json';

type RGB = readonly [number, number, number];

/** Brand colours as PDF fractions of 1. */
export const KFC = {
  ink: [0.125, 0.137, 0.125], ink2: [0.29, 0.31, 0.29], red: [0.816, 0.063, 0.227], grey: [0.42, 0.43, 0.42],
  line: [0.84, 0.85, 0.84], surface: [0.957, 0.957, 0.949], white: [1, 1, 1], ghost: [0.93, 0.93, 0.92],
} as const satisfies Record<string, RGB>;

const KF_LOGO = logo as unknown as { w: number; h: number; paths: string[]; polys: string[] };

// Character widths per 1000 em for characters 32 to 126, so text can be measured and wrapped without a font library.
const KFW: Record<string, number[]> = {
  F1: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
  F2: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584],
  F3: [250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541],
};
KFW.F4 = KFW.F3.map((w) => Math.round(w * 1.04));
KFW.F5 = KFW.F3.map((w) => Math.round(w * 0.98));

const KF_FONTS: Record<string, string> = { F1: 'Helvetica', F2: 'Helvetica-Bold', F3: 'Times-Roman', F4: 'Times-Bold', F5: 'Times-Italic' };
const KF_MAP: Record<string, string> = {
  '–': '\\226', '—': '\\227', '‘': '\\221', '’': '\\222', '“': '\\223', '”': '\\224', '•': '\\225',
  '…': '\\205', '€': '\\200', '£': '\\243', '×': '\\327', '·': '\\267', ' ': ' ', ' ': ' ',
};
// The standard PDF fonts have no glyph for these signs: the dirham sign is written as its currency code and the minus sign as a hyphen, so neither prints as "?".
const NO_GLYPH: Record<string, string> = { '\u20C3': 'AED', '\u2212': '-' };
const kfSigns = (s: unknown) => String(s ?? '').replace(/[\u20C3\u2212]/g, (c) => NO_GLYPH[c]);
export const kfEsc = (s: unknown) =>
  kfSigns(s)
    .replace(/\\/g, '\\\\')
    .replace(/[()]/g, (c) => '\\' + c)
    .replace(/[^\x20-\x7e\\]/g, (c) => KF_MAP[c] ?? (c.charCodeAt(0) < 256 ? '\\' + c.charCodeAt(0).toString(8).padStart(3, '0') : '?'));
const kfPlain = (s: unknown) => kfSigns(s).replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[  ]/g, ' ');
const kfNum = (n: number) => (Math.round(n * 100) / 100).toString();

interface Page { c: string[]; im: Record<string, number> }
interface Img { bin: string; w: number; h: number }
interface TextOpts { f?: string; s?: number; c?: readonly number[]; align?: 'left' | 'right' | 'center' }
type Col = readonly number[];

/** A small PDF writer with no libraries. Coordinates are in points from the top left of the page. */
export class KfPdf {
  W: number;
  H: number;
  pages: Page[] = [];
  images: Img[] = [];
  stamp: string;
  note: string;
  cur!: Page;

  constructor({ w = 595, h = 842, stamp = '', note = 'Sample document, fictional data' }: { w?: number; h?: number; stamp?: string; note?: string } = {}) {
    this.W = w; this.H = h; this.stamp = stamp; this.note = note;
    this.newPage();
  }
  newPage() { this.cur = { c: [], im: {} }; this.pages.push(this.cur); return this; }
  private col(c: Col, stroke = false) { return `${c.map(kfNum).join(' ')} ${stroke ? 'RG' : 'rg'}\n`; }

  width(str: string, f = 'F1', s = 10) {
    const t = KFW[f];
    let n = 0;
    for (const ch of kfPlain(str)) { const k = ch.charCodeAt(0); n += k >= 32 && k <= 126 ? t[k - 32] : 556; }
    return (n / 1000) * s;
  }
  rect(x: number, y: number, w: number, h: number, { fill, stroke, lw = 0.75 }: { fill?: Col; stroke?: Col; lw?: number } = {}) {
    let o = '';
    if (fill) o += this.col(fill);
    if (stroke) o += this.col(stroke, true) + `${lw} w\n`;
    o += `${kfNum(x)} ${kfNum(this.H - y - h)} ${kfNum(w)} ${kfNum(h)} re ${fill && stroke ? 'B' : fill ? 'f' : 'S'}\n`;
    this.cur.c.push(o);
    return this;
  }
  line(x1: number, y1: number, x2: number, y2: number, { c = KFC.line, lw = 0.75 }: { c?: Col; lw?: number } = {}) {
    this.cur.c.push(`${this.col(c, true)}${lw} w ${kfNum(x1)} ${kfNum(this.H - y1)} m ${kfNum(x2)} ${kfNum(this.H - y2)} l S\n`);
    return this;
  }
  diamond(cx: number, cy: number, r = 3, c: Col = KFC.red) {
    this.cur.c.push(`${this.col(c)}${kfNum(cx)} ${kfNum(this.H - cy + r)} m ${kfNum(cx + r)} ${kfNum(this.H - cy)} l ${kfNum(cx)} ${kfNum(this.H - cy - r)} l ${kfNum(cx - r)} ${kfNum(this.H - cy)} l f\n`);
    return this;
  }
  text(str: unknown, x: number, y: number, { f = 'F1', s = 10, c = KFC.ink, align = 'left' }: TextOpts = {}) {
    const t = String(str ?? '');
    const tw = this.width(t, f, s);
    let px = x;
    if (align === 'right') px = x - tw; else if (align === 'center') px = x - tw / 2;
    this.cur.c.push(`BT ${this.col(c)}/${f} ${s} Tf ${kfNum(px)} ${kfNum(this.H - y)} Td (${kfEsc(t)}) Tj ET\n`);
    return this;
  }
  wrap(str: unknown, width: number, f = 'F1', s = 10) {
    const out: string[] = [];
    String(str ?? '').split('\n').forEach((para) => {
      let cur = '';
      para.split(' ').forEach((wd) => {
        const t = cur ? cur + ' ' + wd : wd;
        if (this.width(t, f, s) > width && cur) { out.push(cur); cur = wd; } else cur = t;
      });
      out.push(cur);
    });
    return out;
  }
  para(str: string, x: number, y: number, width: number, { f = 'F1', s = 10, lh = 1.5, c = KFC.ink2 }: { f?: string; s?: number; lh?: number; c?: Col } = {}) {
    const lines = this.wrap(str, width, f, s);
    lines.forEach((l, i) => this.text(l, x, y + s + i * s * lh - s * 0.25, { f, s, c }));
    return y + lines.length * s * lh;
  }
  logo(x: number, y: number, w: number, c: Col = KFC.white) {
    const sc = w / KF_LOGO.w;
    const T = (px: number, py: number) => `${kfNum(x + px * sc)} ${kfNum(this.H - (y + py * sc))}`;
    let o = this.col(c);
    KF_LOGO.polys.forEach((p) => {
      const n = p.split(/[\s,]+/).map(Number);
      o += `${T(n[0], n[1])} m `;
      for (let i = 2; i < n.length; i += 2) o += `${T(n[i], n[i + 1])} l `;
      o += 'h f\n';
    });
    KF_LOGO.paths.forEach((d) => {
      const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
      let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, p = '';
      const num = () => parseFloat(tok[i++]);
      while (i < tok.length) {
        if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
        const rel = cmd === cmd.toLowerCase();
        const C = cmd.toUpperCase();
        if (C === 'Z') { p += 'h '; cx = sx; cy = sy; continue; }
        if (C === 'M') { const a = num(), b = num(); cx = rel ? cx + a : a; cy = rel ? cy + b : b; sx = cx; sy = cy; p += `${T(cx, cy)} m `; cmd = rel ? 'l' : 'L'; }
        else if (C === 'L') { const a = num(), b = num(); cx = rel ? cx + a : a; cy = rel ? cy + b : b; p += `${T(cx, cy)} l `; }
        else if (C === 'H') { const a = num(); cx = rel ? cx + a : a; p += `${T(cx, cy)} l `; }
        else if (C === 'V') { const a = num(); cy = rel ? cy + a : a; p += `${T(cx, cy)} l `; }
        else if (C === 'C') {
          const v = [num(), num(), num(), num(), num(), num()];
          const b = rel ? [cx, cy, cx, cy, cx, cy] : [0, 0, 0, 0, 0, 0];
          const q = v.map((n, k) => n + b[k]);
          p += `${T(q[0], q[1])} ${T(q[2], q[3])} ${T(q[4], q[5])} c `;
          cx = q[4]; cy = q[5];
        } else { i++; }
      }
      o += p + 'f\n';
    });
    this.cur.c.push(o);
    return this;
  }
  /** Cover-crops an image to w by h points and keeps it as a JPEG. Resolves to a handle for image(), or 0 when it cannot load. */
  async load(src: string, w: number, h: number): Promise<number> {
    const px = Math.round(Math.max(w, h) * 2.4);
    const cw = Math.round((px * w) / Math.max(w, h));
    const ch = Math.round((px * h) / Math.max(w, h));
    try {
      const im = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
      const cv = document.createElement('canvas');
      cv.width = cw; cv.height = ch;
      const g = cv.getContext('2d')!;
      const k = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
      const dw = im.naturalWidth * k, dh = im.naturalHeight * k;
      g.drawImage(im, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      const bin = atob(cv.toDataURL('image/jpeg', 0.8).split(',')[1]);
      return this.images.push({ bin, w: cw, h: ch });
    } catch { return 0; }
  }
  image(handle: number, x: number, y: number, w: number, h: number) {
    if (!handle) { this.rect(x, y, w, h, { fill: KFC.surface }); return this; }
    this.cur.im['Im' + handle] = handle;
    this.cur.c.push(`q ${kfNum(w)} 0 0 ${kfNum(h)} ${kfNum(x)} ${kfNum(this.H - y - h)} cm /Im${handle} Do Q\n`);
    return this;
  }
  band(h: number, label?: string) {
    this.rect(0, 0, this.W, h, { fill: KFC.ink });
    this.logo(48, (h - 40) / 2, 96);
    if (label) this.text(label, this.W - 48, h / 2 + 3, { f: 'F1', s: 9, c: [0.82, 0.84, 0.82], align: 'right' });
    return this;
  }
  bytes(): Blob {
    const objs: string[] = [];
    const add = (s: string) => { objs.push(s); return objs.length; };
    const catalog = add(''), pagesObj = add('');
    const fonts: Record<string, number> = {};
    Object.entries(KF_FONTS).forEach(([k, n]) => { fonts[k] = add(`<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`); });
    const imgObj: Record<number, number> = {};
    this.images.forEach((im, i) => {
      imgObj[i + 1] = add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bin.length} >>\nstream\n${im.bin}\nendstream`);
    });
    const N = this.pages.length;
    const kids = this.pages.map((pg, n) => {
      let c = `q ${this.col([0.955, 0.955, 0.948])}BT /F2 78 Tf 0.7071 0.7071 -0.7071 0.7071 ${kfNum(this.W * 0.2)} ${kfNum(this.H * 0.28)} Tm (SAMPLE) Tj ET Q\n` + pg.c.join('');
      c += `${this.col(KFC.line, true)}0.75 w 48 ${kfNum(30)} m ${kfNum(this.W - 48)} 30 l S\n`;
      c += `BT ${this.col(KFC.grey)}/F1 7.5 Tf 48 17 Td (Knight Frank   |   ${kfEsc(this.note)}) Tj ET\n`;
      const pageOf = `Page ${n + 1} of ${N}`;
      c += `BT ${this.col(KFC.grey)}/F1 7.5 Tf ${kfNum(this.W - 48 - this.width(pageOf, 'F1', 7.5))} 17 Td (${pageOf}) Tj ET\n`;
      if (this.stamp) c += `BT ${this.col(KFC.grey)}/F1 7.5 Tf 48 7 Td (${kfEsc(this.stamp)}) Tj ET\n`;
      const cs = add(`<< /Length ${c.length} >>\nstream\n${c}endstream`);
      const xo = Object.entries(pg.im).map(([k, h]) => `/${k} ${imgObj[h]} 0 R`).join(' ');
      const fontRes = Object.entries(fonts).map(([k, o]) => `/${k} ${o} 0 R`).join(' ');
      return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << ${fontRes} >> ${xo ? `/XObject << ${xo} >>` : ''} >> /Contents ${cs} 0 R >>`);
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
}

/** The kicker, title and rule at the top of a document; returns where the next block starts. */
export const kfHead = (d: KfPdf, { kicker, title, sub, y = 130 }: { kicker: string; title: string; sub?: string; y?: number }) => {
  d.text(kicker, 48, y, { f: 'F2', s: 9, c: KFC.red });
  const lines = d.wrap(title, d.W - 96, 'F3', 28);
  lines.forEach((l, i) => d.text(l, 48, y + 34 + i * 33, { f: 'F3', s: 28 }));
  let yy = y + 34 + (lines.length - 1) * 33 + 22;
  if (sub) {
    const sl = d.wrap(sub, d.W - 96, 'F1', 10.5);
    sl.forEach((l, i) => d.text(l, 48, yy + i * 15, { s: 10.5, c: KFC.grey }));
    yy += sl.length * 15;
  }
  d.rect(48, yy + 8, 36, 3, { fill: KFC.red });
  return yy + 30;
};
export const kfTiles = (d: KfPdf, y: number, tiles: [string, string][], cols = 3, x0 = 48, width = d.W - 96) => {
  const cw = width / cols;
  tiles.forEach(([k, v], i) => {
    const cx = x0 + (i % cols) * cw, cy = y + Math.floor(i / cols) * 54;
    d.line(cx, cy, cx + cw - 14, cy, { c: KFC.ink, lw: 0.75 });
    d.text(k, cx, cy + 15, { s: 8, c: KFC.grey });
    d.text(v, cx, cy + 37, { f: 'F3', s: 16 });
  });
  return y + Math.ceil(tiles.length / cols) * 54;
};
export const kfH2 = (d: KfPdf, t: string, y: number, x = 48) => { d.text(t, x, y + 14, { f: 'F3', s: 15 }); return y + 26; };
export const kfKV = (d: KfPdf, y: number, rows: [string, string][], x = 48, w = d.W - 96) => {
  rows.forEach(([k, v], i) => {
    d.line(x, y + i * 22, x + w, y + i * 22, { c: KFC.line });
    d.text(k, x, y + i * 22 + 15, { s: 9, c: KFC.grey });
    d.text(v, x + w, y + i * 22 + 15, { s: 9.5, f: 'F2', align: 'right' });
  });
  d.line(x, y + rows.length * 22, x + w, y + rows.length * 22, { c: KFC.line });
  return y + rows.length * 22 + 8;
};
