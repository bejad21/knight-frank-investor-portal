'use client';

import { BarChart } from 'echarts/charts';
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef, type ReactNode } from 'react';

echarts.use([BarChart, GridComponent, TooltipComponent, MarkLineComponent, LegendComponent, SVGRenderer]);

export const INK = '#202320', RED = '#d0103a', GREY = '#5e615e', LINE = '#d3d3d3', LINE_DK = '#8a8d8a';
export const FONT = 'Switzer, Arial, sans-serif';
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
export const sgn = (v: number, d = 0) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d) + '%';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A white tooltip with a hard ink border, the same on every chart. */
export const tip = (extra: Record<string, unknown> = {}) => ({
  confine: true, appendToBody: false, backgroundColor: '#fff', borderColor: INK, borderWidth: 1, padding: [9, 12], transitionDuration: 0.12,
  textStyle: { color: INK, fontFamily: FONT, fontSize: 13, lineHeight: 18 }, extraCssText: 'border-radius:0;box-shadow:0 14px 34px -14px rgba(32,35,32,.5);', ...extra,
});
/** Motion and type that every chart shares; animation is off when the visitor asks for less motion. */
export const common = () => ({
  animation: !reduced(), animationDuration: 750, animationDurationUpdate: 450, animationEasing: 'cubicOut' as const, animationEasingUpdate: 'cubicOut' as const,
  animationDelay: (i: number) => i * 55, textStyle: { fontFamily: FONT, color: INK, fontSize: 12 },
});
/** The height a list of n rows needs when drawn as a bar chart. */
export const rowsOf = (n: number) => n * 36 + 12;

/**
 * Draws a chart where the plain HTML version sits. The HTML stays in the page for screen readers and as the
 * fallback; the two swap in the same frame once the chart is ready.
 */
export function PlusChart({ h, option, kfc, sig, children }: { h: number; option: () => EChartsCoreOption; kfc: string; sig?: string; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const build = useRef(option);
  build.current = option;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const original = el.previousElementSibling as HTMLElement | null;
    const make = () => {
      if (chart.current || el.clientWidth < 8) return;
      // The reduced-motion styles put a short transition on everything; without this the new height cannot be read yet.
      el.style.transition = 'none';
      el.style.height = h + 'px';
      chart.current = echarts.init(el, undefined, { renderer: 'svg' });
      chart.current.setOption(build.current());
      el.classList.add('on');
      original?.classList.add('kf-fb');
    };
    // A hidden tab or a shrunk window reports no width; redrawing then would collapse the chart, so it keeps its layout.
    const ro = new ResizeObserver(() => { if (!chart.current) make(); else if (el.clientWidth >= 8) chart.current.resize(); });
    ro.observe(el);
    const raf = requestAnimationFrame(make);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); chart.current?.dispose(); chart.current = null; original?.classList.remove('kf-fb'); el.classList.remove('on'); };
    // The chart is rebuilt when its height or kind changes; data changes go through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h, kfc]);

  // New figures redraw the same chart in place, so values glide instead of the chart flashing.
  // Callers pass `sig` to redraw only when the data changed; without it every render redraws.
  useEffect(() => { chart.current?.setOption(build.current(), true); }, sig === undefined ? undefined : [sig]);

  return (
    <>
      {children}
      <div ref={host} className="kf-chart" data-kfc={kfc} aria-hidden="true" style={{ height: 0 }} />
    </>
  );
}
