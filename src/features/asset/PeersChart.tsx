'use client';

import { BarChart, ScatterChart } from 'echarts/charts';
import { GridComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePortal } from '@/features/shell/portal';
import { ALL } from '@/lib/domain';
import { place } from '@/lib/format';
import { convert, money, pct, portfolioCurrency, yieldNum } from '@/lib/money';
import type { Property } from '@/lib/types';
import { PeersList } from './Peers';

echarts.use([ScatterChart, BarChart, GridComponent, TooltipComponent, MarkLineComponent, SVGRenderer]);

const INK = '#202320', RED = '#d0103a', GREY = '#5e615e', LINE = '#d3d3d3', LINE_DK = '#8a8d8a';
const FONT = 'Switzer, Arial, sans-serif';
const Y0 = 3, Y1 = 11.5, P0 = 15, P1 = 520;

interface Win { x: [number, number]; y: [number, number] }
interface Pt { value: [number, number]; slug: string; name: string; where: string; price: number }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clampWin = (a: number, b: number, lo: number, hi: number, minSpan: number): [number, number] => {
  const span = Math.min(hi - lo, Math.max(minSpan, b - a));
  let s = a;
  if (s < lo) s = lo;
  if (s + span > hi) s = hi - span;
  return [s, s + span];
};

const IDLE = 'Press a diamond to preview it, press it again to open it. Zoom in on a crowded patch with + or by pinching.';

/** Asking price against yield for the same sector, as a chart that can be zoomed, dragged and pinched. */
export function Peers({ p }: { p: Property }) {
  const router = useRouter();
  const { settings, design, mandate } = usePortal();
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const [z, setZ] = useState<Win | null>(null);
  const [sel, setSel] = useState<Pt | null>(null);
  const zr = useRef<Win | null>(null);
  const selIdx = useRef(-1);
  const noClick = useRef(0);
  zr.current = z;

  const c = portfolioCurrency(settings);
  const full = useMemo(() => ({ lo: Math.log(convert(P0 * 1e6, 'USD', c)), hi: Math.log(convert(P1 * 1e6, 'USD', c)) }), [c]);
  const items = useMemo(() => ALL.filter((q) => q.asset_class === p.asset_class && q.asking_price && q.yield_pct), [p.asset_class]);
  const pt = (q: Property): Pt => ({ value: [Math.log(convert(q.asking_price as number, q.currency, c)), yieldNum(q, settings) as number], slug: q.slug, name: q.name, where: place(q), price: convert(q.asking_price as number, q.currency, c) });

  const option = (w: Win | null): EChartsCoreOption => {
    let ticks = (c === 'AED' ? [100, 200, 500, 1000] : [20, 50, 100, 200, 400]).filter((t) => Math.log(t * 1e6) >= full.lo && Math.log(t * 1e6) <= full.hi);
    if (w) {
      const a = Math.exp(w.x[0]) / 1e6, b = Math.exp(w.x[1]) / 1e6, all: number[] = [];
      for (let e = -1; e <= 4; e++) for (const m of [1, 2, 2.5, 5]) { const v = m * 10 ** e; if (v >= a && v <= b) all.push(v); }
      ticks = all.length > 6 ? all.filter((_, i) => i % 2 === 0) : all;
    }
    const others = items.filter((q) => q.slug !== p.slug).map(pt);
    const me = items.filter((q) => q.slug === p.slug).map(pt);
    return {
      animation: !reduced(), animationDuration: 750, animationDurationUpdate: 450, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut', animationDelay: 0,
      textStyle: { fontFamily: FONT, color: INK, fontSize: 12 },
      grid: { left: 46, right: 14, top: 18, bottom: 30 },
      tooltip: {
        trigger: 'item', confine: true, appendToBody: false, backgroundColor: '#fff', borderColor: INK, borderWidth: 1, padding: [9, 12], transitionDuration: 0.12,
        textStyle: { color: INK, fontFamily: FONT, fontSize: 13, lineHeight: 18 }, extraCssText: 'border-radius:0;box-shadow:0 14px 34px -14px rgba(32,35,32,.5);',
        formatter: (q: { data: Pt }) => `<b>${esc(q.data.name)}</b><br>${esc(q.data.where)}<br>${money(q.data.price, c)}, ${pct(q.data.value[1])}${q.data.slug === p.slug ? `<br><span style="color:${RED}">This investment</span>` : ''}`,
      },
      xAxis: { type: 'value', min: w ? w.x[0] : full.lo, max: w ? w.x[1] : full.hi, axisLine: { lineStyle: { color: INK } }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { color: GREY, fontSize: 12, margin: 10, customValues: ticks.map((t) => Math.log(t * 1e6)), formatter: (v: number) => money(Math.exp(v), c) } },
      yAxis: { type: 'value', min: w ? w.y[0] : Y0, max: w ? w.y[1] : Y1, interval: w ? undefined : 2, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: LINE, type: 'dashed' } }, axisLabel: { color: GREY, fontSize: 12, margin: 10, showMaxLabel: false, formatter: (v: number) => v + '%' } },
      series: [
        {
          type: 'scatter', symbol: 'diamond', symbolSize: 11, data: others, itemStyle: { color: LINE_DK, opacity: 0.85 }, cursor: 'pointer', z: 2,
          emphasis: { scale: 1.9, itemStyle: { color: INK, opacity: 1 } },
          markLine: { silent: true, symbol: 'none', animation: false, lineStyle: { color: RED, width: 1, type: [5, 4] }, label: { position: 'insideStartTop', color: RED, fontFamily: FONT, fontSize: 12, formatter: `Your minimum yield, ${mandate.y}%` }, data: [{ yAxis: mandate.y }] },
        },
        { type: 'scatter', symbol: 'diamond', symbolSize: 24, data: me, itemStyle: { color: RED, opacity: 1, borderColor: '#fff', borderWidth: 2 }, cursor: 'pointer', z: 5, label: { show: true, position: 'top', distance: 8, color: INK, fontFamily: FONT, fontSize: 12, fontWeight: 600, textBorderColor: '#fff', textBorderWidth: 3, formatter: (q: { data: Pt }) => (q.data.name.length > 28 ? q.data.name.slice(0, 26) + '…' : q.data.name) }, emphasis: { scale: 1.2 } },
      ],
    } as EChartsCoreOption;
  };

  const select = (d: Pt | null, idx = -1) => {
    const ch = chart.current;
    ch?.dispatchAction({ type: 'downplay', seriesIndex: 0 });
    selIdx.current = idx;
    setSel(d);
    if (d && ch) {
      ch.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: idx });
      ch.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: idx });
    }
  };
  const go = (slug: string) => router.push(`${design.root}/asset/${slug}`);
  const draw = (w: Win | null, anim: boolean) => {
    const full0 = w && w.x[0] <= full.lo + 1e-6 && w.x[1] >= full.hi - 1e-6 && w.y[0] <= Y0 + 1e-6 && w.y[1] >= Y1 - 1e-6;
    const next = full0 ? null : w;
    setZ(next);
    chart.current?.setOption({ ...option(next), animationDurationUpdate: anim ? 350 : 0 });
    if (host.current) host.current.style.touchAction = next ? 'none' : 'pan-y';
    if (sel && selIdx.current >= 0) chart.current?.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: selIdx.current });
  };
  const zoomBy = (f: number, cx?: number, cy?: number, anim = true) => {
    const w = zr.current || { x: [full.lo, full.hi] as [number, number], y: [Y0, Y1] as [number, number] };
    const x0 = cx ?? (w.x[0] + w.x[1]) / 2, y0 = cy ?? (w.y[0] + w.y[1]) / 2;
    draw({ x: clampWin(x0 - (x0 - w.x[0]) * f, x0 + (w.x[1] - x0) * f, full.lo, full.hi, (full.hi - full.lo) / 30), y: clampWin(y0 - (y0 - w.y[0]) * f, y0 + (w.y[1] - y0) * f, Y0, Y1, (Y1 - Y0) / 14) }, anim);
  };

  // The chart is made once the box has a width, and follows it when the window changes size.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let ro: ResizeObserver | null = null;
    let raf = 0;
    const make = () => {
      if (chart.current || el.clientWidth < 8) return;
      el.style.transition = 'none';
      el.style.height = '280px';
      const ch = echarts.init(el, undefined, { renderer: 'svg' });
      chart.current = ch;
      ch.setOption(option(null));
      ch.on('click', (q) => {
        if (Date.now() < noClick.current) return;
        const d = q.data as Pt | undefined;
        if (!d?.slug) return;
        if (d.slug === p.slug) { select(null); return; }
        if (selIdx.current === q.dataIndex && sel?.slug === d.slug) { go(d.slug); return; }
        select(d, q.dataIndex);
      });
      ch.getZr().on('click', (e) => { if (!e.target && Date.now() > noClick.current) select(null); });
      el.classList.add('on');
    };
    // No width means a hidden tab; the chart keeps its layout until it can be seen again.
    ro = new ResizeObserver(() => { if (!chart.current) make(); else if (el.clientWidth) chart.current.resize(); });
    ro.observe(el);
    raf = requestAnimationFrame(make);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); chart.current?.dispose(); chart.current = null; };
    // The chart is rebuilt only for another investment; currency and mandate changes go through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.slug]);

  useEffect(() => { if (chart.current) chart.current.setOption(option(zr.current), { notMerge: false }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [c, mandate.y]);

  // Drag to pan when zoomed in, pinch to zoom, and Ctrl or Cmd with the wheel.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const ptr = new Map<number, [number, number]>();
    let last: [number, number] | null = null;
    let pinch = 0;
    const px = (e: PointerEvent | WheelEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const toData = (q: [number, number]) => chart.current!.convertFromPixel({ seriesIndex: 0 }, q) as number[];
    const down = (e: PointerEvent) => {
      ptr.set(e.pointerId, px(e));
      if (ptr.size === 1) last = px(e);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    };
    const move = (e: PointerEvent) => {
      const ch = chart.current;
      if (!ptr.has(e.pointerId) || !ch) return;
      const now = px(e);
      const w = zr.current;
      if (ptr.size === 2) {
        ptr.set(e.pointerId, now);
        const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch && Math.abs(d - pinch) > 2) { const m = toData([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); zoomBy(pinch / d, m[0], m[1], false); pinch = d; noClick.current = Date.now() + 350; }
      } else if (w && last) {
        if (Math.abs(now[0] - last[0]) + Math.abs(now[1] - last[1]) < 1) return;
        const a = toData(last), b = toData(now);
        last = now;
        noClick.current = Date.now() + 350;
        draw({ x: clampWin(w.x[0] + a[0] - b[0], w.x[1] + a[0] - b[0], full.lo, full.hi, (full.hi - full.lo) / 30), y: clampWin(w.y[0] + a[1] - b[1], w.y[1] + a[1] - b[1], Y0, Y1, (Y1 - Y0) / 14) }, false);
      }
      ptr.set(e.pointerId, now);
    };
    const up = (e: PointerEvent) => { ptr.delete(e.pointerId); last = ptr.size === 1 ? [...ptr.values()][0] : null; pinch = 0; };
    const wheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !chart.current) return;
      e.preventDefault();
      const m = toData(px(e));
      zoomBy(e.deltaY < 0 ? 0.8 : 1.25, m[0], m[1], false);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => el.addEventListener(n, up as EventListener));
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => el.removeEventListener(n, up as EventListener));
      el.removeEventListener('wheel', wheel);
    };
    // Handlers read the latest window through a ref, so they are attached once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zoomButton = (dir: 'in' | 'out') => {
    const d = sel && selIdx.current >= 0 ? (chart.current?.getOption() as { series: { data: Pt[] }[] }).series[0].data[selIdx.current]?.value : null;
    zoomBy(dir === 'in' ? 0.55 : 1.8, d?.[0], d?.[1], true);
  };

  return (
    <>
      <PeersList p={p} />
      <div className="pkwrap">
        <div ref={host} className="kf-chart" data-kfc="peers" aria-hidden="true" style={{ height: 0 }} />
        <div className="pz" role="group" aria-label="Zoom the chart">
          <button type="button" data-z="in" aria-label="Zoom in" onClick={() => zoomButton('in')}>+</button>
          <button type="button" data-z="out" aria-label="Zoom out" onClick={() => zoomButton('out')}>−</button>
          <button type="button" data-z="reset" aria-label="Show everything again" hidden={!z} onClick={() => draw(null, true)}>Reset</button>
        </div>
        <div className="pk" aria-live="polite">
          {sel ? (
            <button type="button" className="pk-go" data-open={sel.slug} onClick={() => go(sel.slug)}>
              <span><b>{sel.name}</b>{sel.where}, {money(sel.price, c)}, {pct(sel.value[1])}</span><em>Open this investment</em>
            </button>
          ) : IDLE}
        </div>
      </div>
    </>
  );
}
