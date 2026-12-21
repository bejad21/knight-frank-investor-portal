export const INK = '#202320', RED = '#d0103a', GREY = '#5e615e', LINE = '#d3d3d3', LINE_DK = '#8a8d8a';
export const FONT = 'Switzer, Arial, sans-serif';
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
export const sgn = (v: number, d = 0) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d) + '%';
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const tip = (extra: Record<string, unknown> = {}) => ({
  confine: true, appendToBody: false, backgroundColor: '#fff', borderColor: INK, borderWidth: 1, padding: [9, 12], transitionDuration: 0.12,
  textStyle: { color: INK, fontFamily: FONT, fontSize: 13, lineHeight: 18 }, extraCssText: 'border-radius:0;box-shadow:0 14px 34px -14px rgba(32,35,32,.5);', ...extra,
});
export const common = () => ({
  animation: !reduced(), animationDuration: 750, animationDurationUpdate: 450, animationEasing: 'cubicOut' as const, animationEasingUpdate: 'cubicOut' as const,
  animationDelay: (i: number) => i * 55, textStyle: { fontFamily: FONT, color: INK, fontSize: 12 },
});
export const rowsOf = (n: number) => n * 36 + 12;
