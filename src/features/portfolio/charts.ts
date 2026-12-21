import type { EChartsCoreOption } from 'echarts/core';
import { FONT, GREY, INK, RED, common, esc, sgn, tip } from '@/features/plus/chart-style';
import { SECTOR_SHORT } from '@/lib/mandate';
import { labelOf, SECTORS } from '@/lib/domain';
import type { PortfolioModel, Share } from '@/lib/portfolio';

type Money = (usd: number) => string;
type P = { value: number; dataIndex: number; seriesName: string; name: string; color: string };

/** Axis labels use the short sector names; tooltips keep the full ones. */
const shortName = (t: string) => {
  const s = SECTORS.find((x) => x[1] === t);
  return (s && SECTOR_SHORT[s[0]]) || t;
};

export function gainChart(d: PortfolioModel, pf: Money, w = 800): EChartsCoreOption {
  const H = d.byGain;
  const narrow = w < 380;
  const vals = H.map((h) => +(h.gain * 100).toFixed(1));
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  return {
    ...common(), grid: { left: narrow ? 104 : 150, right: narrow ? 30 : 8, top: 4, bottom: 4 },
    tooltip: tip({ trigger: 'item', formatter: (p: P) => { const h = H[p.dataIndex]; return `<b>${esc(h.name.replace('Sample ', ''))}</b><br>Cost ${pf(h.acquisition_price_usd)}, now ${pf(h.valuation_usd)}<br><b style="color:${h.gain < 0 ? RED : INK}">${sgn(h.gain * 100, 1)}</b> since purchase`; } }),
    xAxis: { type: 'value', show: false, min: lo < 0 ? lo * (narrow ? 2.3 : 1.45) : 0, max: hi * (narrow ? 1.3 : 1.28) },
    yAxis: { type: 'category', inverse: true, data: H.map((h) => h.name.replace('Sample ', '')), axisLine: { show: false, onZero: false }, axisTick: { show: false }, axisLabel: { color: INK, fontSize: narrow ? 12 : 13, width: narrow ? 96 : 134, overflow: 'break', margin: narrow ? 8 : 14 } },
    series: [{
      type: 'bar', barWidth: 14, cursor: 'default',
      data: vals.map((v) => ({ value: v, itemStyle: { color: v < 0 ? RED : INK }, label: { position: v < 0 ? 'left' : 'right' } })),
      label: { show: true, fontSize: 13, fontWeight: 600, color: INK, fontFamily: FONT, formatter: (p: P) => sgn(p.value, 0) },
      emphasis: { itemStyle: { color: RED }, focus: 'self' }, blur: { itemStyle: { opacity: 0.35 } },
      markLine: { silent: true, symbol: 'none', label: { show: false }, lineStyle: { color: INK, width: 1, type: 'solid' }, data: [{ xAxis: 0 }] },
    }],
  };
}

export function sourceChart(d: PortfolioModel, pf: Money, w = 800): EChartsCoreOption {
  const inc = d.cum, cap = Math.max(d.cap, 0);
  const narrow = (w * cap) / (inc + cap) < 84;
  const capLabel = narrow
    ? { show: true, position: 'top' as const, align: 'right' as const, offset: [((w * cap) / (inc + cap)) / 2, 0], color: INK, fontFamily: FONT, fontSize: 13, fontWeight: 600 }
    : { show: true, position: 'insideLeft' as const, color: '#fff', fontFamily: FONT, fontSize: 13, fontWeight: 600 };
  return {
    ...common(), grid: { left: 0, right: 0, top: narrow ? 24 : 2, bottom: 2 },
    tooltip: tip({ trigger: 'item', formatter: (p: P) => `<b>${p.seriesName}</b><br>${pf(p.seriesName === 'Income received' ? d.cum : d.cap)}` }),
    xAxis: { type: 'value', show: false, max: inc + cap }, yAxis: { type: 'category', show: false, data: [''] },
    series: [
      { name: 'Income received', type: 'bar', stack: 's', barWidth: narrow ? 32 : 52, data: [inc], itemStyle: { color: INK, borderColor: '#fff', borderWidth: 1 }, label: { show: true, position: 'insideLeft', color: '#fff', fontFamily: FONT, fontSize: 13, fontWeight: 600, formatter: () => 'Income ' + pf(d.cum) } },
      { name: 'Change in value', type: 'bar', stack: 's', barWidth: narrow ? 32 : 52, data: [cap], itemStyle: { color: RED, borderColor: '#fff', borderWidth: 1 }, label: { ...capLabel, formatter: () => (d.cap >= 0 ? '+' : '−') + pf(Math.abs(d.cap)) } },
    ],
  };
}

export function ladderChart(d: PortfolioModel, pf: Money): EChartsCoreOption {
  const L = d.ladder;
  const mx = Math.max(...L.map((x) => x[1]));
  return {
    ...common(), grid: { left: 4, right: 4, top: 30, bottom: 26 },
    tooltip: tip({ trigger: 'item', formatter: (p: P) => { const [y, v] = L[p.dataIndex]; return `<b>Leases ending ${y}</b><br>${pf(v)} of income, ${((v / d.inc) * 100).toFixed(0)}% of the total${parseInt(y) <= 2030 ? '<br><span style="color:' + RED + '">Ends by 2030</span>' : ''}`; } }),
    xAxis: { type: 'category', data: L.map((x) => x[0]), axisTick: { show: false }, axisLine: { lineStyle: { color: INK } }, axisLabel: { color: GREY, fontSize: 12, margin: 10 } },
    yAxis: { type: 'value', show: false, max: mx * 1.22 },
    series: [{
      type: 'bar', barMaxWidth: 58, barCategoryGap: '34%',
      data: L.map(([y, v]) => ({ value: v, itemStyle: { color: parseInt(y) <= 2030 ? RED : INK } })),
      label: { show: true, position: 'top', color: INK, fontFamily: FONT, fontSize: 13, fontWeight: 600, formatter: (p: P) => ((L[p.dataIndex][1] / d.inc) * 100).toFixed(0) + '%' },
      emphasis: { itemStyle: { color: RED } },
    }],
  };
}

export function twoBarsChart(rows: { label: string; v: number; i: number }[]): EChartsCoreOption {
  return {
    ...common(), grid: { left: 150, right: 40, top: 4, bottom: 4 },
    tooltip: tip({ trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(32,35,32,.05)' } }, formatter: (ps: P[]) => `<b>${esc(ps[0].name)}</b><br>${ps.map((p) => `<span style="display:inline-block;width:8px;height:8px;background:${p.color};margin-right:6px"></span>${p.seriesName}: <b>${p.value.toFixed(0)}%</b>`).join('<br>')}` }),
    xAxis: { type: 'value', show: false, max: Math.max(...rows.flatMap((r) => [r.v, r.i])) * 1.2 },
    yAxis: { type: 'category', inverse: true, data: rows.map((r) => r.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: INK, fontSize: 13, width: 134, overflow: 'break', margin: 14, formatter: shortName } },
    series: [
      { name: 'Share of value', type: 'bar', barWidth: 11, barGap: '28%', data: rows.map((r) => r.v), itemStyle: { color: INK }, label: { show: true, position: 'right', fontSize: 12, color: GREY, fontFamily: FONT, formatter: (p: P) => p.value.toFixed(0) + '%' } },
      { name: 'Share of income', type: 'bar', barWidth: 11, data: rows.map((r) => r.i), itemStyle: { color: RED }, label: { show: true, position: 'right', fontSize: 12, color: RED, fontFamily: FONT, fontWeight: 600, formatter: (p: P) => p.value.toFixed(0) + '%' } },
    ],
  };
}

export function exposureChart(rows: Share[], cand: boolean): EChartsCoreOption {
  const mx = Math.max(...rows.flatMap((r) => [r.now, r.after]));
  const one = (name: string, key: 'now' | 'after', color: string, bold = false) => ({
    name, type: 'bar', barWidth: cand ? 9 : 14, barGap: '30%', data: rows.map((r) => r[key]), itemStyle: { color },
    label: { show: true, position: 'right', fontFamily: FONT, fontSize: 12, fontWeight: bold ? 600 : 400, color: bold ? RED : INK, formatter: (p: P) => p.value.toFixed(0) + '%' },
  });
  return {
    ...common(), grid: { left: 122, right: 40, top: cand ? 26 : 4, bottom: 4 },
    legend: cand ? { show: true, top: 0, left: 0, icon: 'rect', itemWidth: 10, itemHeight: 10, itemGap: 16, textStyle: { fontFamily: FONT, fontSize: 12, color: GREY } } : { show: false },
    tooltip: tip({ trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(32,35,32,.05)' } }, formatter: (ps: P[]) => `<b>${esc(ps[0].name)}</b><br>${ps.map((p) => `${p.seriesName}: <b>${p.value.toFixed(1)}%</b>`).join('<br>')}` }),
    xAxis: { type: 'value', show: false, max: mx * 1.18 },
    yAxis: { type: 'category', inverse: true, data: rows.map((r) => r.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: INK, fontSize: 13, width: 106, overflow: 'break', margin: 12, formatter: shortName } },
    series: cand ? [one('Now', 'now', INK), one('With this investment', 'after', RED, true)] : [one('Share of value', 'now', INK)],
  };
}

export const sectorLabel = (k: string) => labelOf(SECTORS, k);
