import type { Property } from './types';

/** Internal rate of return of yearly cash flows, found by bisection; null when no rate between -95% and 150% fits. */
export function irr(cf: number[]): number | null {
  if (cf.length < 2) return null;
  const npv = (r: number) => cf.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
  let lo = -0.95;
  let hi = 1.5;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let k = 0; k < 100; k++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

export interface Assumptions {
  /** Loan to value, percent. */
  ltv: number;
  /** Interest rate, percent. */
  rate: number;
  /** Years held. */
  hold: number;
  /** Income growth a year, percent. */
  g: number;
  /** Exit yield, percent. */
  exit: number;
}

export interface Model {
  flows: number[];
  income: number[];
  sale: number;
  gross: number;
  irr: number | null;
  uirr: number | null;
  multiple: number;
  coc: number;
  equity: number;
  inc: number;
  dscr: number | null;
  dy: number | null;
}

type Priced = Pick<Property, 'asking_price' | 'net_income' | 'buying_costs_pct'>;

/** Levered and unlevered returns for an interest-only loan, 2% sale costs, income growing at a steady rate. */
export function model(p: Priced, o: Assumptions): Model {
  const price = p.asking_price as number;
  const income0 = p.net_income as number;
  const costs = (price * p.buying_costs_pct) / 100;
  const loan = (price * o.ltv) / 100;
  const equity = price + costs - loan;
  const flows = [-equity];
  const uflows = [-(price + costs)];
  const income: number[] = [];
  const gross = ((income0 * (1 + o.g / 100) ** o.hold) / (o.exit / 100)) * 0.98;
  const sale = gross - loan;
  for (let t = 1; t <= o.hold; t++) {
    const noi = income0 * (1 + o.g / 100) ** (t - 1);
    const cf = noi - (loan * o.rate) / 100;
    income.push(cf);
    flows.push(t < o.hold ? cf : cf + sale);
    uflows.push(t < o.hold ? noi : noi + gross);
  }
  const back = flows.slice(1).reduce((s, c) => s + c, 0);
  const inc = income.reduce((s, c) => s + c, 0);
  return {
    flows, income, sale, gross, irr: irr(flows), uirr: irr(uflows), multiple: back / equity,
    coc: (flows[1] / equity) * 100, equity, inc,
    dscr: loan ? income0 / ((loan * o.rate) / 100) : null,
    dy: loan ? (income0 / loan) * 100 : null,
  };
}

/** The exit yield at which a measure (IRR or multiple) just reaches a target; null when even the lowest tested exit falls short. */
export function solveExit(p: Priced, o: Assumptions, fn: (m: Model) => number, target: number): number | null {
  let lo = 2;
  let hi = 20;
  if (fn(model(p, { ...o, exit: lo })) < target) return null;
  if (fn(model(p, { ...o, exit: hi })) >= target) return hi;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (fn(model(p, { ...o, exit: m })) >= target) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

export const SCEN: Record<string, readonly [string, number, number]> = {
  cautious: ['Cautious', 0.5, 0.5],
  base: ['Base', 2, 0.25],
  strong: ['Strong', 3, -0.25],
};

/** The levered return each strategy is expected to beat, in percent. */
export const TARGET_IRR: Record<string, number> = { core: 6.5, core_plus: 8, value_add: 9.5, opportunistic: 12 };
