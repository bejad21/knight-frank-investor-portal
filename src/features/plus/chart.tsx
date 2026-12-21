'use client';

import { BarChart } from 'echarts/charts';
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef, type ReactNode } from 'react';

echarts.use([BarChart, GridComponent, TooltipComponent, MarkLineComponent, LegendComponent, SVGRenderer]);

import { FONT, INK, reduced } from './chart-style';
export { INK, RED, GREY, LINE, LINE_DK, FONT, esc, sgn, tip, common, rowsOf } from './chart-style';

/**
 * Draws a chart where the plain HTML version sits. The HTML stays in the page for screen readers and as the
 * fallback; the two swap in the same frame once the chart is ready.
 */
const bucketOf = (w: number) => (w < 380 ? 0 : w < 560 ? 1 : 2);

export function PlusChart({ h, option, kfc, sig, children }: { h: number; option: (width: number) => EChartsCoreOption; kfc: string; sig?: string; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const build = useRef(option);
  build.current = option;
  const bucket = useRef(2);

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
      bucket.current = bucketOf(el.clientWidth);
      chart.current.setOption(build.current(el.clientWidth));
      el.classList.add('on');
      original?.classList.add('kf-fb');
    };
    // A hidden tab or a shrunk window reports no width; redrawing then would collapse the chart, so it keeps its layout.
    const ro = new ResizeObserver(() => { if (!chart.current) make(); else if (el.clientWidth >= 8) {
      chart.current.resize();
      const b = bucketOf(el.clientWidth);
      if (b !== bucket.current) { bucket.current = b; chart.current.setOption(build.current(el.clientWidth), true); }
    } });
    ro.observe(el);
    const raf = requestAnimationFrame(make);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); chart.current?.dispose(); chart.current = null; original?.classList.remove('kf-fb'); el.classList.remove('on'); };
    // The chart is rebuilt when its height or kind changes; data changes go through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h, kfc]);

  // New figures redraw the same chart in place, so values glide instead of the chart flashing.
  // Callers pass `sig` to redraw only when the data changed; without it every render redraws.
  useEffect(() => { chart.current?.setOption(build.current(host.current?.clientWidth ?? 800), true); }, sig === undefined ? undefined : [sig]);

  return (
    <>
      {children}
      <div ref={host} className="kf-chart" data-kfc={kfc} aria-hidden="true" style={{ height: 0 }} />
    </>
  );
}
