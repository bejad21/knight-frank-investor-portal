import place from '@/data/place.json';
import { ADVISORS, ALL, NEWEST, REGIONS, SECTORS, STRATEGIES, labelOf } from './domain';
import { asksEffect, asksSeveral, effectParts } from './effect';
import { date, LONG, stationLabel, tenureOf } from './format';
import { afterCosts, areaIn, budgetValue, convert, money, moneyFull, pct, portfolioCurrency, shownGap } from './money';
import { hotelTerms, specOf } from './specifics';
import { REGION_WORDS, SECTOR_WORDS, subMatch } from './understand';
import type { Mandate, Property, Settings } from './types';

export type AskTab = 'facts' | 'area' | 'returns' | 'room';

export interface Answer {
  /** The answer's first sentence. */
  text: string;
  /** Figures set out one to a line: [label, value]; an empty label is a plain list item. */
  rows?: Array<[string, string]>;
  /** A closing sentence under the rows. */
  after?: string;
  /** Where the answer came from, for the line under it. */
  source?: string;
  /** True when the record does not hold the answer: the box offers to send the question to the advisor. */
  miss?: true;
  /** A question for Ask AI. With `auto` it is sent at once; without, it is offered as a button. */
  ai?: string;
  aiLabel?: string;
  auto?: true;
  /** A tab on this page that holds more, offered as a button. */
  tab?: AskTab;
  tabLabel?: string;
  /** A follow-up this box can answer itself, offered as a button. */
  next?: string;
  nextLabel?: string;
}

export interface AskContext {
  mandate?: Mandate;
  /** The investor has signed this investment's NDA. */
  nda?: boolean;
}

type AreaData = { at: [number, number]; pop: [number, number, number] | null; rail: { km: number | null; name?: string } | null; air: { name: string; iata: string; km: number } | null };
const AREA = place.areaReal as unknown as Record<string, AreaData>;

const article = (w: string) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
const has = (re: RegExp, t: string) => re.test(t);

const TYPOS: Array<[RegExp, string]> = [
  [/\by[ei]{1,2}l?d(s?)\b|\byeidl(s?)\b|\byiled(s?)\b/g, 'yield$1$2$3'],
  [/\bo+c+u+p[aei]n[cs]e?y\b|\boccupan(?:cy)?\b|\boccupancey\b/g, 'occupancy'],
  [/\bten+[ae]n+t(s?)\b/g, 'tenant$1'],
  [/\bpri[sz]e\b|\bpirce\b|\bprcie\b/g, 'price'],
  [/\bincom\b/g, 'income'],
  [/\bleese\b/g, 'lease'],
  [/\bmand[ae]te?s?\b/g, 'mandate'],
  [/\bvacan[sc]y\b|\bvacany\b/g, 'vacancy'],
  [/\bfree ?hold\b/g, 'freehold'],
  [/\blease ?hold\b/g, 'leasehold'],
  [/\bsq\.? ?ft\.?|\bsqft\b|\bsquare (?:foot|feet)\b|\bft2\b|\bft²/g, 'sq ft'],
  [/\bsq\.? ?m\.?(?!\w)|\bsqm\b|\bsquare met(?:re|er)s?\b|\bm2\b|m²/g, 'sq m'],
];

export const normalise = (q: string): string => {
  let t = ` ${q.toLowerCase().replace(/[’‘]/g, "'").replace(/[?!.]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
  for (const [re, to] of TYPOS) t = t.replace(re, to);
  return t
    .replace(/\b(what|where|who|how|when|that|it)s\b/g, "$1's")
    .replace(/\b(?:income|gross) yield\b/g, 'yield')
    .replace(/\s+/g, ' ').trim();
};

const CURRENCY_WORDS: Array<[RegExp, string]> = [
  [/singapore dollars?|\bsgd\b/, 'SGD'], [/hong ?kong dollars?|\bhkd\b/, 'HKD'], [/australian dollars?|\baud\b/, 'AUD'],
  [/canadian dollars?|\bcad\b/, 'CAD'], [/egyptian pounds?|\begp\b/, 'EGP'], [/qatari? riyals?|\bqar\b/, 'QAR'],
  [/saudi riyals?|\briyals?\b|\bsar\b/, 'SAR'], [/\beuros?\b|\beur\b|€/, 'EUR'], [/\bpounds?\b|sterling|\bgbp\b|£/, 'GBP'],
  [/\bdirhams?\b|\baed\b/, 'AED'], [/\byen\b|\bjpy\b/, 'JPY'], [/\brupees?\b|\binr\b/, 'INR'], [/\brand\b|\bzar\b/, 'ZAR'],
  [/shillings?|\bkes\b/, 'KES'], [/\breais\b|\breal\b|\bbrl\b/, 'BRL'], [/\bpesos?\b|\bmxn\b/, 'MXN'],
  [/\bdollars?\b|\busd\b|\$/, 'USD'],
];
const askedCurrency = (t: string): string | null => CURRENCY_WORDS.find(([re]) => re.test(t))?.[1] ?? null;

const BASIS: Record<string, string> = { GLA: 'gross lettable area', NLA: 'net lettable area', GIA: 'gross internal area' };
const STRATEGY_MEANS: Record<string, string> = {
  core: 'stable, long-let income with little to change',
  core_plus: 'steady income with some scope to add value',
  value_add: 'income with work to do, such as letting space or refurbishing',
  opportunistic: 'higher risk, with larger change needed to earn the return',
};

const TERMS: Array<[RegExp, string, string]> = [
  [/\bwault\b|weighted average (?:unexpired )?lease/, 'WAULT', 'WAULT is the weighted average unexpired lease term: how many years of rent are left on the leases, on average, weighted by rent.'],
  [/net initial yield|\bniy\b/, 'Net initial yield', 'Net initial yield is the net income a year divided by the price, shown as a percentage.'],
  [/cap(?:italisation|italization)? rate/, 'Cap rate', 'A cap rate is the net income a year divided by the price; in these records it is the quoted yield.'],
  [/\byields?\b/, 'Yield', 'Yield is the net income a year divided by the price, shown as a percentage. These records quote it before buying costs.'],
  [/occupancy/, 'Occupancy', 'Occupancy is the share of the space that is let to tenants.'],
  [/\bleasehold\b/, 'Leasehold', 'Leasehold means the building is owned for a fixed number of years under a lease, not for ever.'],
  [/\bfreehold\b/, 'Freehold', 'Freehold means the land and the building are owned outright, with no end date.'],
  [/\bgla\b/, 'GLA', 'GLA is gross lettable area: the floor area that can be let, measured to the outside walls.'],
  [/\bnla\b/, 'NLA', 'NLA is net lettable area: the floor area tenants can use, without shared parts such as stairs and lobbies.'],
  [/\bgia\b/, 'GIA', 'GIA is gross internal area: the whole floor area inside the outer walls.'],
  [/\bepc\b|energy performance certificate/, 'EPC', 'An EPC (Energy Performance Certificate) rates a building’s energy efficiency from A, the best, to G.'],
  [/\bbreeam\b/, 'BREEAM', 'BREEAM is a UK-born rating of a building’s environmental performance, from Pass to Outstanding.'],
  [/\bleed\b/, 'LEED', 'LEED is a US-born green building rating, from Certified to Platinum.'],
  [/\bnabers\b/, 'NABERS', 'NABERS is an Australian rating of a building’s energy and environmental performance, in stars.'],
  [/\besg\b/, 'ESG', 'ESG stands for environmental, social and governance: how a building or business is judged beyond its returns.'],
  [/buying costs|transaction costs|acquisition costs/, 'Buying costs', 'Buying costs are the taxes and fees paid on top of the price, such as transfer tax and legal fees.'],
  [/\birr\b|internal rate of return/, 'IRR', 'IRR, the internal rate of return, is the yearly return over the whole holding period, counting the income and the sale at the end.'],
  [/capital value/, 'Capital value', 'Capital value is the price divided by the floor area: what each square metre or foot costs.'],
  [/\bcore plus\b/, 'Core plus', 'Core plus means steady income with some scope to add value.'],
  [/value[ -]add/, 'Value add', 'Value add means income with work to do, such as letting space or refurbishing.'],
  [/opportunistic/, 'Opportunistic', 'Opportunistic means higher risk, with larger change needed to earn the return.'],
  [/\bcore\b/, 'Core', 'Core means stable, long-let income with little to change.'],
  [/\bmandate\b/, 'Mandate', 'Your mandate is what you have said you buy: regions, asset classes, a price range, a minimum yield and a tenure. It is set in your account, under Mandate.'],
  [/\bnda\b|non[- ]disclosure/, 'NDA', 'An NDA, a non-disclosure agreement, is signed before the seller shares confidential details such as the name, address and data room.'],
  [/data room/, 'Data room', 'The data room holds the documents for an investment: marketing, legal, tenancy, technical and financial.'],
  [/\bpue\b/, 'PUE', 'PUE, power usage effectiveness, compares a data centre’s total power with the power its servers use; closer to 1.0 is better.'],
  [/revpar/, 'RevPAR', 'RevPAR, revenue per available room, is a hotel’s room rate multiplied by its occupancy.'],
];

const DEFINE = /^(?:what(?:'s| is| are)(?: an?)? |what does (?:an? |the term )?|define |definition of |meaning of |explain (?:what )?(?:an? )?|what do you mean by |tell me what )/;
const asksDefinition = (t: string) =>
  (DEFINE.test(t) || /\bmean(?:s|ing)?\b|\bstand for\b|\bdifference between\b/.test(t))
  && !/^what(?:'s| is| are) (?:the|its|this|their)\b(?! difference)/.test(t)
  && !/\b(this|its|it is|is it|for it|here|does it have)\b/.test(t);

const NOT_HELD: Array<[RegExp, string, AskTab?, string?]> = [
  [/\b(?:built|constructed|completed|construction|year of build|how old|age of (?:the |it)|refurb\w*|renovat\w*|capex|capital expenditure|condition|maintenance|state of repair|needs? (?:any )?work|work needed|repairs?)\b/, 'when it was built, its condition or any planned spending', 'room', 'Open the data room'],
  [/\b(?:rent reviews?|indexation|index[- ]linked|indexed|cpi|inflation[- ]linked|escalation)\b/,'rent reviews or indexation for each lease', 'room', 'Open the data room'],
  [/\b(?:service charges?|opex|operating costs?|running costs?|insurance|business rates|property tax(?:es)?|council tax|utilities)\b/, 'running costs, service charges, insurance or property taxes'],
  [/\b(?:planning|zoning|permitted use|development potential|extend|extension|air rights|redevelop\w*)\b/, 'planning or development potential'],
  [/\b(?:parking|car spaces?|car park|loading (?:docks?|bays?)|docks?|lifts?|elevators?|storeys?|how many floors|number of floors|floors? (?:does|do|has)|amenities in the building|gym|bike storage)\b/, 'parking, floors or other parts of the specification', 'facts', 'See the value drivers'],
  [/\b(?:debt|loan|mortgage|financ\w*|leverage|gearing|ltv|loan to value|interest rate|borrow\w*)\b/, 'any financing; you can model a loan on the Returns tab', 'returns', 'Model the returns'],
  [/\b(?:income tax|capital gains|tax on (?:income|gains|rent)|withholding|vat|tax(?:es)? (?:will|would|do) i)\b/, 'tax on the income or a sale; that depends on how you buy it'],
  [/\b(?:covenant|credit (?:rating|quality|risk|score|worthy)|creditworthy|tenant (?:strength|rating|financials)|(?:tenant|occupier|operator) (?:is )?(?:reliable|strong|solid|safe)|reliable tenant|strong tenant|financially (?:strong|sound|stable))\b/, 'the tenant’s credit rating'],
  [/\b(?:flood\w*|contaminat\w*|asbestos|environmental (?:report|survey|risk))\b/, 'environmental surveys; the data room lists a building survey', 'room', 'Open the data room'],
  [/\b(?:why (?:is it|are they|is the (?:owner|seller)|does the (?:owner|seller)) (?:being )?(?:sell\w*|sold|want to sell)|reason for (?:the )?sale|motivat\w*)\b/, 'why it is being sold'],
  [/\b(?:negotiab\w*|discount|best offer|accept (?:less|lower)|haggle|room on (?:the )?price)\b/, 'how far the seller might move on price; it gives only the asking price'],
  [/\b(?:view\w*|visit\w*|tour|inspect\w*|see it in person)\b/, 'viewings; your advisor can arrange one'],
  [/\b(?:tenancy schedule|lease (?:expiry|expiries|end) dates?|each lease)\b/, 'each lease’s dates; the value drivers tab shows the term to the first break, and the data room has the tenancy schedule', 'room', 'Open the data room'],
];

const AREA_Q = /\b(?:neighbou?rhood|surround\w*|nearby|near(?:est)? (?:station|airport|train|metro|transport)|transport|station|metro|subway|railway|train|airport|amenit\w*|population|people live|catchment|footfall|demographic\w*|what(?:'s| is) (?:around|near)|(?:area|location|neighbou?rhood|place|city) (?:like|good|safe)|safe area|good (?:area|location)|central|city cent(?:re|er)|downtown|out of town|well connected|accessib\w*|commute)\b/;

const COMPARE = /\b(?:compar\w*|versus|vs\.?|stack up|benchmark\w*|similar|alternatives?|other (?:investments?|options?|propert\w+|deals?|listings?|buildings?|ones?|assets?)|anything (?:else|like|similar)|like this one|instead|cheaper|elsewhere|rest of the (?:market|listings)|average (?:yield|price)|typical|comparables?|comps)\b|\b(?:better|worse|higher|lower|cheaper|bigger|smaller) than (?:the )?(?:others?|average|market|most|similar|rest)\b/;
const JUDGE = /\b(?:(?:price|yield|rent|valuation) (?:is )?(?:fair|reasonable|good|attractive|competitive|too high|too low|high|low)|good (?:investment|deal|buy|price|value|idea|opportunity)|bad (?:investment|deal|idea)|worth (?:it|buying|the (?:price|money))|should i (?:buy|invest|bid|offer|consider|go for)|would you (?:buy|recommend|invest)|is it (?:a )?(?:good|bad|safe|risky|sound|solid|wise)|risks?|risky|downsides?|pros and cons|strengths?|weakness\w*|red flags?|concerns?|go wrong|expensive|cheap|fair(?:ly)? price|fair value|over ?priced|under ?priced|too expensive|a bargain|why (?:is|does) (?:the )?(?:yield|price)|what do you think|your (?:view|opinion|take)|recommend\w*|advice|advise|opinion|outlook|forecast\w*|future|growth|appreciat\w*|market|trends?|demand|supply|exit value|resale)\b/;
const HOLDINGS_Q = /\b(?:my (?:holdings?|shortlist|portfolio|investments|properties|buildings|assets)|i own|i hold|do i own|owned)\b/;
const LIST_Q = /^(?:show|find|list|search(?: for)?|give me|get me|are there|any)\b.*\b(?:investments|propert(?:y|ies)|listings|deals|buildings|options|assets|ones|others|logistics|offices|hotels|retail|warehouses|care homes|data centres)\b|\bwhich (?:investments?|propert\w+|ones|buildings|deals|listings|offices|hotels|logistics|warehouses|data centres|care homes|retail (?:parks|centres))\b|\b(?:best|top(?: \d+| three| five| ten)?|how many|cheapest|biggest|highest[- ]yielding) (?:investments?|propert(?:y|ies)|deals|listings|opportunit\w+|ones)\b/;
const FORECAST = /\bin (?:\d+|one|two|three|five|ten|\w+) years?(?:'? time)?\b|\bnext (?:year|\d+ years)\b|\bwill (?:it|the (?:price|value|rent|income)|rents?|values?) (?:be|rise|grow|go up|go down|fall|increase|drop)\b|\bfuture value\b|\bforecast\w*|\b(?:rental|capital|income|value|price) growth\b|\bappreciat\w*|\bresale value\b/;
const MANDATE_Q = /\b(?:mandate|criteria|brief|my (?:requirements?|strategy|targets?|goals?|objectives?|budget|minimum|range|rules|limits?|profile|preferences)|fits? (?:me|my|with my|in(?:to)? my|what i)|good fit|right fit|right for me|suits? (?:me|my)|suitable for me|for me\b|match(?:es)? (?:my|me|what i)|aligns? with|in line with my|meets? my|within (?:my )?budget|in (?:my )?budget|over (?:my )?budget|afford|tick (?:my|the|all (?:my|the)) boxes|(?:meet|suit|fit) my needs|what i(?:'m| am) looking for)\b/;
const PORTFOLIO_SHIFT = /\b(?:diversif\w*|concentrat\w*|exposure|balance\w*|overweight|spread|how much of my (?:portfolio|holdings)|too much in)\b/;

const named = (p: Property) => p.name;

/** The question as Ask AI should see it: "it" and "this" become the investment's name, so nothing is ambiguous. */
export function forAskAi(p: Property, q: string): string {
  const name = named(p);
  if (q.toLowerCase().includes(name.toLowerCase())) return q.trim();
  const re = /\b(this (?:investment|property|building|asset|one|deal|listing|place|opportunity)|the (?:investment|property|building|asset|listing|opportunity)|this|it)\b/i;
  if (re.test(q)) return q.trim().replace(re, name);
  if (/\bits\b/i.test(q)) return q.trim().replace(/\bits\b/i, `${name}'s`);
  return `${q.trim().replace(/[?.!]*$/, '')} for ${name}?`;
}

const otherNamed = (p: Property, t: string): Property | undefined =>
  ALL.find((o) => {
    if (o.slug === p.slug) return false;
    const n = o.name.toLowerCase();
    const two = n.split(/\s+/).slice(0, 2).join(' ');
    return t.includes(n) || (two.split(' ').length === 2 && new RegExp(`\\b${two.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t));
  });

/** Gaps against the mandate, written in the site's currency. */
export function mandateRows(p: Property, m: Mandate, s: Settings): { met: number; rows: Array<[string, string]>; gaps: string[] } {
  const cur = portfolioCurrency(s);
  const inCur = (v: number, from: string) => money(convert(v, from, cur), cur);
  const budget = (v: number) => money(budgetValue(v, m.cur, cur), cur);
  const rows: Array<[string, string]> = [];
  const gaps: string[] = [];
  const regionLabel = labelOf(REGIONS, p.region) || p.region;
  const sectorLabel = labelOf(SECTORS, p.asset_class) || p.asset_class;
  const inReg = m.regions.includes(p.region);
  rows.push(['Region', inReg ? `${regionLabel}: in your regions` : `${regionLabel}: outside your regions (${m.regions.map((r) => labelOf(REGIONS, r)).join(', ')})`]);
  if (!inReg) gaps.push('region');
  const inSec = m.sectors.includes(p.asset_class);
  rows.push(['Asset class', inSec ? `${sectorLabel}: in your asset classes` : `${sectorLabel}: outside your asset classes`]);
  if (!inSec) gaps.push('asset class');
  const band = `${budget(m.min)} to ${budget(m.max)}`;
  if (p.asking_price == null) { rows.push(['Price', `On application, so it cannot be checked against your ${band} range`]); gaps.push('price'); }
  else {
    const v = convert(p.asking_price, p.currency, m.cur);
    const shownPrice = inCur(p.asking_price, p.currency);
    const gapTo = (bound: number) => shownGap(convert(p.asking_price!, p.currency, cur), budgetValue(bound, m.cur, cur), cur);
    if (v > m.max) { rows.push(['Price', `${shownPrice}: ${gapTo(m.max)} above your maximum of ${budget(m.max)}`]); gaps.push('price'); }
    else if (v < m.min) { rows.push(['Price', `${shownPrice}: ${gapTo(m.min)} below your minimum of ${budget(m.min)}`]); gaps.push('price'); }
    else rows.push(['Price', `${shownPrice}: inside your ${band} range`]);
  }
  if (p.yield_pct == null) { rows.push(['Yield', 'Not disclosed']); gaps.push('yield'); }
  else if (p.yield_pct < m.y) { rows.push(['Yield', `${pct(p.yield_pct)}: ${(m.y - p.yield_pct).toFixed(1)} points below your ${pct(m.y)} minimum`]); gaps.push('yield'); }
  else rows.push(['Yield', `${pct(p.yield_pct)}: at or above your ${pct(m.y)} minimum`]);
  if (!m.tenure) rows.push(['Tenure', `${tenureOf(p)}: you accept either`]);
  else if (p.tenure === m.tenure) rows.push(['Tenure', `${tenureOf(p)}: as you prefer`]);
  else { rows.push(['Tenure', `${tenureOf(p)}: you prefer ${m.tenure}`]); gaps.push('tenure'); }
  return { met: 5 - gaps.length, rows, gaps };
}

interface Field { key: string; re: RegExp }

const FIELDS: Field[] = [
  { key: 'process', re: /\b(?:how (?:do|can|would) i (?:make|submit|put in|place) an? (?:offer|bid)|(?:can|could) i (?:make|submit|put in) an? (?:offer|bid)|make an offer|next steps?|how (?:do|can|would) i (?:buy|purchase|acquire|invest in) (?:it|this)|what happens (?:after|next|once)|buying process|how to buy)\b/ },
  { key: 'offers', re: /\b(?:how much time|how long do i have|time left|time remaining|how many days)\b/ },
  { key: 'occupier', re: /\b(?:who (?:occupies|is in|uses|rents|leases|runs|operates|lives)|what (?:company|business|firm) (?:rents|leases|occupies|uses|runs)|which (?:company|business|firm)|how many tenants|number of tenants|multi[- ]?let|single[- ](?:let|tenant)|one tenant)\b/ },
  { key: 'wault', re: /\b(?:how secure is the (?:income|rent)|income security|how long (?:do|will|does) (?:the )?(?:tenants?|occupiers?) (?:stay|remain|have))\b/ },
  { key: 'costs', re: /\btax(?:es)? on (?:the )?(?:purchase|buying|acquisition)|purchase tax\b/ },
  { key: 'priceAll', re: /\b(?:(?:price|cost|pay)\w* (?:after|including|incl|plus|with|inc) (?:the )?(?:buying |transaction )?costs|all[- ]in (?:price|cost)|total (?:cost|price|outlay)(?: to buy)?|how much (?:in total|altogether|all in)|(?:pay|cost|spend) (?:in total|altogether|all in))\b/ },
  { key: 'yieldAfter', re: /\b(?:yield (?:after|net of|less|including) (?:the )?(?:buying |transaction )?costs|net yield|yield net|after (?:buying |transaction )?costs|net of costs)\b/ },
  { key: 'costs', re: /\b(?:buying costs?|purchase costs?|transaction costs?|acquisition costs?|stamp duty|transfer tax|closing costs|fees? (?:to|on|for) buy\w*|costs? (?:to|of) buy\w*|purchaser'?s costs)\b/ },
  { key: 'rentArea', re: /\b(?:rent|income|noi)\w* (?:per|a|each|\/) ?(?:sq (?:m|ft)|square|unit of area)|(?:rent|income) psf|(?:rent|income) psm|per sq (?:m|ft) (?:rent|income)\b/ },
  { key: 'priceArea', re: /\b(?:(?:price|cost|value) (?:per|a|each|\/) ?(?:sq (?:m|ft)|square)|per sq (?:m|ft)|per square|psf|psm|capital value)\b/ },
  { key: 'groundLease', re: /\b(?:ground lease|head ?lease|leasehold (?:term|length|years)|how long is the leasehold|years (?:left )?on the leasehold|lease ?hold (?:remaining|left)|unexpired (?:leasehold|ground lease))\b/ },
  { key: 'wault', re: /\b(?:wault|walt|weighted average (?:unexpired )?lease|lease (?:length|term|left|remaining|expir\w*|end\w*|duration)|leases? (?:run|last|end|expire)|how long (?:is|are) (?:the )?(?:lease|leases|income|tenants?|rent)|how long (?:is|are) (?:the )?(?:income|rent) (?:secure\w*|guaranteed|locked)|income secure\w*|secured income|years of income|unexpired|how (?:many|much) years (?:left|of income|remain)|leases?|leasing)\b/ },
  { key: 'occupancy', re: /\b(?:occupancy|occupied|vacan\w*|empty|unlet|let out|how much is (?:let|leased|empty|vacant|free)|fully (?:let|leased|occupied)|how full|space (?:free|available)|available space|percent(?:age)? (?:is )?let|is it let|leased up)\b|%\s*(?:is )?(?:let|leased|occupied|vacant)\b/ },
  { key: 'owner', re: /\b(?:who (?:owns|is selling|sells|is the (?:owner|seller|vendor|landlord))|owner|seller|vendor|landlord)\b/ },
  { key: 'occupier', re: /\b(?:tenants?|occupiers?|operators?|lessees?|who (?:occupies|is in|uses|rents|leases|runs|operates|lives)|who'?s in (?:it|there)|in occupation)\b/ },
  { key: 'income', re: /\b(?:net income|income|rent(?:al)?(?: income)?|noi|net operating income|cash ?flow|revenue|passing rent|how much (?:\w+ )?(?:does it|will it|would it|can it)? ?(?:earn|make|generate|bring in|pay|produce)|earn\w*|brings? in|makes? (?:a|per|each) year|a year in rent)\b/ },
  { key: 'yield', re: /\b(?:yields?|cap rate|cap(?:italisation)? rate|return|returns|roi|niy|net initial)\b/ },
  { key: 'price', re: /\b(?:price|asking|cost|costs|how much (?:is it|does it cost|to buy|are they asking|for it|is this|is the (?:property|building|asset|investment))|how much|worth|valuation|value(?![- ]add)|guide|going for|selling (?:it )?for|on the market for|ballpark)\b/ },
  { key: 'tenure', re: /\b(?:tenure|freehold|leasehold|own the land|ownership type)\b/ },
  { key: 'size', re: /\b(?:size|how big|how large|floor ?area|floor ?space|square footage|footprint|gla|nla|gia|sq (?:m|ft)|area|site|plot|land)\b/ },
  { key: 'offers', re: /\b(?:offers?|deadline|bids?|bidding|closing date|closing|due date|due|tender|timeline|timing)\b/ },
  { key: 'status', re: /\b(?:status|available|still for sale|for sale|under offer|sold|on the market still|still on the market|taken)\b/ },
  { key: 'listed', re: /\b(?:listed|on the market|came to market|launched|marketed since|days on market|new listing)\b/ },
  { key: 'strategy', re: /\b(?:strategy|core plus|core|value[- ]add|opportunistic|risk profile|risk level)\b/ },
  { key: 'location', re: /\b(?:where|location|located|address|street|postcode|post code|zip|city|country|region|coordinates|map|which (?:city|country|part))\b/ },
  { key: 'type', re: /\b(?:what (?:type|kind|sort) of (?:property|building|asset|investment|real estate|place|use|thing)|what (?:type|kind|sort) is it|asset class|sector|property type|what is it used|used for|use of|what (?:is it|does it do)|subtype|category)\b/ },
  { key: 'advisor', re: /\b(?:advis[eo]r|agent|broker|contact|who (?:do i|should i|can i) (?:talk|speak|call|email|contact)|get in touch|enquir\w*|inquir\w*|(?:speak|talk) (?:to|with) (?:someone|a person|a human|somebody|an expert)|call me|phone)\b/ },
  { key: 'currency', re: /\b(?:what currency|which currency|currency|quoted in)\b/ },
  { key: 'docs', re: /\b(?:documents?|docs|brochure|data room|information memorandum|memorandum|floor ?plans?|plans|photos?|pictures|due diligence|title|contract|legal pack|nda)\b/ },
  { key: 'summary', re: /\b(?:tell me (?:about|more)|summary|summar\w*|overview|describe|description|highlights?|key (?:points|facts|features)|selling points|why (?:buy|invest)|what(?:'s| is) (?:special|interesting|good) about|about (?:it|this)|the story)\b/ },
];

const TILE_WORDS: Array<[RegExp, RegExp]> = [
  [/price per (?:room|key)/, /^Price per room$/], [/revpar|revenue per room/, /RevPAR/], [/room rate|\badr\b/, /Average room rate/], [/\b(?:rooms?|keys)\b/, /^Rooms$/],
  [/\b(?:gop|profit margin|margin)\b/, /Profit margin/], [/\bcontract\b|management agreement|operator lease/, /^Contract$/],
  [/first break|break (?:date|option|clause)|earliest (?:a tenant|they) can leave/, /Term to first break/], [/clear height|eaves|ceiling height/, /Clear height/],
  [/(?:rent|rents) (?:against|vs|versus|compared (?:to|with)|below|above|under|over|in line with) (?:the )?market|reversion\w*|under-?rented|over-?rented|market rent/, /Rent against market/],
  [/footfall|visits|visitors/, /Visits a year/], [/rent (?:as a share|to sales)|occupancy cost ratio|share of sales/, /Rent as a share of sales/],
  [/largest tenant|biggest tenant|main tenant'?s share|tenant concentration/, /Largest tenant/], [/power leased|power let/, /^Power leased$/], [/\bpower\b|\bmw\b|megawatt/, /^Power available$/],
  [/\bpue\b|power efficiency/, /PUE/], [/energy rating|energy[- ]efficien\w*|\bepc\b|green certif\w*/, /Energy rating/],
  [/\bbeds?\b/, /^Beds$/], [/\bplaces\b|students?/, /^Places$/], [/\bunits\b/, /^Units$/], [/rent cover/, /Rent cover/], [/rent (?:increases?|reviews?)|index\w*|inflation/, /Rent increases/],
  [/\btenancies\b|how many tenants|number of tenants/, /^Tenancies$/], [/\buses\b|what uses/, /^Uses$/], [/operator (?:strength|quality|covenant)|who runs/, /^Operator$/],
];

function tileAnswer(p: Property, t: string): Answer | null {
  const tiles = specOf(p).tiles;
  for (const [ask, label] of TILE_WORDS) {
    if (!ask.test(t)) continue;
    const tile = tiles.find(([l]) => label.test(l));
    if (tile) return { text: `${tile[0]}: ${tile[1]}. ${tile[2]}.`, source: 'the Value drivers tab (sample figures)', tab: 'facts', tabLabel: 'See the value drivers' };
  }
  return null;
}

export function askAsset(p: Property, q: string, s: Settings, ctx: AskContext = {}): Answer {
  const t = normalise(q);
  const name = named(p);
  const shownCur = askedCurrency(t) ?? (s.cur === 'local' ? p.currency : s.cur);
  const cash = (v: number) => money(convert(v, p.currency, shownCur), shownCur);
  const full = (v: number) => moneyFull(convert(v, p.currency, shownCur), shownCur);
  const saysFt = /\bsq ft\b|\bfeet\b|\bfoot\b|psf/.test(t), saysM = /\bsq m\b|met(?:re|er)s?\b|psm/.test(t);
  const unit: Settings = { ...s, unit: saysFt && !saysM ? 'sqft' : saysM && !saysFt ? 'sqm' : s.unit };
  const areaWord = unit.unit === 'sqft' ? 'sq ft' : 'sq m';
  const shown = !p.confidential || ctx.nda;
  const toAi = (why: string, attach = true): Answer => ({ text: `Sent to Ask AI, which ${why}.`, ai: attach ? forAskAi(p, q) : q.trim(), aiLabel: 'Open Ask AI', auto: true, source: 'Ask AI' });

  if (!t) return { text: `Ask about anything in the record for ${name}, for example how much is vacant.` };
  if (/^(?:hi|hello|hey|thanks?|thank you|cheers|ok(?:ay)?|good (?:morning|afternoon|evening)|yo)\b[\s\w]{0,12}$/.test(t))
    return { text: `Ask about anything in the record for ${name}: the price, income, leases, occupancy, tenure, size or the offer date. Questions about other investments go to Ask AI.` };
  if (!/[aeiouy]/.test(t) || (t.length < 3 && !/\d/.test(t))) return { text: `I did not catch that. Ask about ${name}, for example: how much is vacant?` };

  if (UNRELATED.test(t) && !(RECORD_WORD.test(t) && /\b(?:it|its|this|the (?:building|property|investment|asset|site|tenants?))\b/.test(t))) return unrelated(name);

  const other = otherNamed(p, t);
  const aboutMandate = MANDATE_Q.test(t);
  if (asksSeveral(t) && !/\b(?:tenants?|leases|occupiers|operators|documents|figures|costs)\b|\bthey (?:are )?(?:asking|selling|want|quot\w*|charg\w*)\b/.test(t)) return toAi('can weigh several investments together');
  if (other) return toAi(`can set ${name} beside ${other.name}`);
  if (COMPARE.test(t) && !aboutMandate) return toAi('can compare it with the other investments');
  if (LIST_Q.test(t)) return toAi('can search all the investments', /\b(?:this|it|like (?:this|it))\b/.test(t));

  if (asksEffect(t) || (PORTFOLIO_SHIFT.test(t) && /\bportfolio|holdings?\b|\b(?:i|me|my)\b/.test(t))) {
    const cur = portfolioCurrency(s);
    const e = ctx.mandate ? effectParts(p, ctx.mandate, (usd) => money(convert(usd, 'USD', cur), cur)) : null;
    if (!e) return { text: `The record does not give both a price and a net income for ${name}, so the effect on your portfolio cannot be worked out. Your advisor can.`, miss: true };
    const m = mandateRows(p, ctx.mandate!, s);
    return {
      text: e.lead,
      rows: [...e.rows, ['Your mandate', `Meets ${m.met} of 5${m.gaps.length ? ` (misses ${m.gaps.join(', ')})` : ''}`]],
      after: e.foot,
      source: 'your sample holdings and this investment’s record',
      ai: 'Which investments best match my mandate?',
      aiLabel: 'Ask AI for closer matches',
    };
  }
  const budget = t.match(/\b(?:afford|budget|have|got|with|spend|up to)\b\D{0,25}?([\d.,]+)\s*(m\b|million|mn\b|bn\b|billion|k\b|thousand)/);
  if (budget && p.asking_price != null) {
    const amount = Number(budget[1].replace(/,/g, '')) * (/bn|billion/.test(budget[2]) ? 1e9 : /k|thousand/.test(budget[2]) ? 1e3 : 1e6);
    const price = convert(p.asking_price, p.currency, shownCur), all = price * (1 + p.buying_costs_pct / 100);
    const said = money(amount, shownCur);
    const text = all <= amount
      ? `Yes: ${said} covers the asking price of ${cash(p.asking_price)} and the buying costs, about ${cash(p.asking_price * (1 + p.buying_costs_pct / 100))} in all.`
      : price <= amount
        ? `Only just: ${said} covers the asking price of ${cash(p.asking_price)}, but not the buying costs of ${p.buying_costs_pct}%, which take the total to about ${cash(p.asking_price * (1 + p.buying_costs_pct / 100))}.`
        : `No: the asking price is ${cash(p.asking_price)}, above ${said}${p.buying_costs_pct ? `, and about ${cash(p.asking_price * (1 + p.buying_costs_pct / 100))} with buying costs` : ''}.`;
    return { text, after: 'Debt is not included; the Returns tab models a loan.', tab: 'returns', tabLabel: 'Model the returns', source: 'this investment’s record' };
  }
  if (aboutMandate && ctx.mandate && !asksDefinition(t)) {
    const m = mandateRows(p, ctx.mandate, s);
    return {
      text: m.met === 5 ? `${name} meets all 5 points of your mandate.` : `${name} meets ${m.met} of the 5 points of your mandate: it misses on ${m.gaps.join(', ')}.`,
      rows: m.rows,
      after: 'Ask AI can weigh it against your holdings and find investments that match more closely.',
      source: 'this investment’s record and the mandate in your account',
      ai: m.met === 5 ? `How would ${name} change my portfolio, and what are its risks?` : 'Which investments best match my mandate?',
      aiLabel: 'Continue in Ask AI',
      next: 'What would it do to my portfolio?',
      nextLabel: 'What it would do to my portfolio',
    };
  }
  if (HOLDINGS_Q.test(t)) return toAi('can read your holdings and shortlist', /\b(?:this|it)\b/.test(t));

  if (asksDefinition(t)) {
    const terms = TERMS.filter(([re]) => re.test(t)).filter(([, l], i, all) => !(l === 'Core' && all.some(([, o]) => o === 'Core plus')) && !(l === 'Yield' && all.some(([, o]) => /yield|rate/i.test(o) && o !== 'Yield')));
    if (terms.length > 1) return { text: 'In plain words:', rows: terms.slice(0, 4).map(([, l, d]) => [l, d.replace(/^[^ ]+ (?:\([^)]*\) )?(?:is|are|means|stands for) /, '')]), source: 'plain definitions' };
    const term = terms[0];
    if (term) {
      const own = term[1] === 'EPC' || term[1] === 'BREEAM' || term[1] === 'LEED' || term[1] === 'NABERS' || term[1] === 'ESG' ? tileAnswer(p, 'energy rating') : null;
      const figure = ownFigure(p, term[1], s);
      return { text: term[2], after: own ? `For ${name}, the value drivers tab shows ${own.text.replace(/\.\s.*$/, '')} (a sample figure).` : figure ? `For ${name}: ${figure}` : undefined, source: 'a plain definition' + (figure ? ' and this investment’s record' : '') };
    }
  }

  const yn = yesNo(p, t, ctx);
  if (yn) return yn;

  const tile = tileAnswer(p, t);
  if (tile) return tile;

  const green = t.match(/\b(?:epc|energy (?:rating|certificate|performance)|breeam|leed|nabers|esg|green (?:rating|certif\w*|building)|sustainab\w*|carbon|net zero|solar)\b/);
  const energyTile = specOf(p).tiles.find(([l]) => l === 'Energy rating');
  const greenWhat = green ? (/solar|carbon|net zero/.test(green[0]) ? `The record does not cover solar panels or carbon plans for ${name}.` : `The record holds no ${/breeam|leed|nabers|esg/.test(green[0]) ? green[0].toUpperCase() : 'sustainability'} rating for ${name}.`) : '';
  if (green && energyTile)
    return { text: `${greenWhat} The value drivers tab shows an energy rating of ${energyTile[1]} (a sample figure).`, tab: 'facts', tabLabel: 'See the value drivers', source: 'the Value drivers tab (sample figures)' };
  if (green)
    return { text: `The record for ${name} holds no EPC, energy or sustainability rating.${shown ? ' The data room lists an energy certificate.' : ' The data room, which lists an energy certificate, opens after you sign the NDA.'}`, miss: true, tab: 'room', tabLabel: 'Open the data room', source: 'this investment’s record' };

  if (AREA_Q.test(t) && !/\bhow big|floor ?area|sq (?:m|ft)|size\b/.test(t)) return areaAnswer(p, t, !!shown);

  if (FORECAST.test(t))
    return { text: `The records hold no forecasts for ${name}. The Returns tab models income growth and a future sale from your own assumptions.`, tab: 'returns', tabLabel: 'Model the returns', source: 'this investment’s record' };
  if (/\b(?:irr|internal rate|equity multiple|cash[- ]on[- ]cash|hold(?:ing)? period|exit (?:yield|price)|total return|model (?:the )?returns?|what (?:return|returns) (?:will|would|could) i (?:get|make|earn))\b/.test(t))
    return {
      text: /exit/.test(t)
        ? `The record holds no exit yield for ${name}; the Returns tab lets you set one and see the IRR it gives.`
        : `The record gives a yield of ${pct(p.yield_pct)}, not an IRR. The Returns tab models the IRR from your own loan, growth, holding period and exit yield.`,
      tab: 'returns', tabLabel: 'Model the returns', source: 'this investment’s record',
    };

  const fields = findFields(t);
  const gap = NOT_HELD.find(([re]) => re.test(t));
  if (!fields.length) {
    const said = fromHighlights(p, t);
    if (said) return { text: `The record’s highlights say: ${said}.`, after: 'It gives no more detail; your advisor can.', miss: true, source: 'highlights in this investment’s record' };
  }
  const several = /\band\b|,|\balso\b|\bplus\b|\bas well\b/.test(t);
  if (gap && (!fields.length || !several)) return { text: `The record for ${name} does not give ${gap[1]}.`, miss: true, tab: gap[2], tabLabel: gap[3], source: 'this investment’s record' };

  const th = threshold(p, t, cash, shownCur);
  if (th) return th;

  if (JUDGE.test(t.replace(/\b(?:on|to|off) the market\b|\bcame to market\b/g, '')) && !fields.some((f) => ['price', 'yield', 'income'].includes(f) && /^(?:what|how much)\b/.test(t))) return toAi('can weigh it from the records and your mandate');

  if (fields.length) {
    const parts = fields.map((k) => fieldAnswer(k, p, t, unit, areaWord, cash, full, ctx)).filter((a): a is FieldAnswer => !!a);
    if (gap) parts.push({ label: cap1(gap[1].split(';')[0]), value: 'Not in the record', sentence: '', source: '', missing: true });
    if (parts.length === 1) {
      const a = parts[0];
      if (a.missing) return { text: a.sentence || `The record for ${name} does not give the ${a.label.toLowerCase()}.`, miss: true, source: 'this investment’s record' };
      return { text: a.sentence, rows: a.rows, source: `${a.source} in this investment’s record`, tab: a.tab, tabLabel: a.tabLabel, miss: a.askAdvisor };
    }
    return {
      text: `${name}, from its record:`,
      rows: parts.map((a) => [a.label, a.missing ? 'Not in the record' : a.value]),
      source: 'this investment’s record',
      miss: parts.some((a) => a.missing) ? true : undefined,
    };
  }

  if (!DOMAIN.test(t)) {
    if (!/\s/.test(t)) return { text: `I did not catch that. Ask about ${name}, for example: how much is vacant?` };
    return unrelated(name);
  }
  return toAi('understands more ways of asking');
}

const unrelated = (name: string): Answer => ({ text: `I can’t answer that: it isn’t related to ${name}. I answer questions about its price, income, leases, occupancy, tenure, size and offer date.` });

const UNRELATED = /\b(?:weather|forecast for (?:today|tomorrow)|temperature|rain\w*|jokes?|poems?|poetry|songs?|lyrics|recipes?|cook\w*|bitcoin|crypto\w*|football|soccer|cricket|nba|movies?|films?|celebrit\w*|horoscope|lottery|politic\w*|elections?|president|prime minister|dating|homework|translate|time is it|what day is it)\b/;
const RECORD_WORD = /\b(?:price|yield|income|rent|lease|wault|occupan|vacan|tenure|freehold|leasehold|offers?|tenant|occupier)\w*/;

const DOMAIN = /\b(?:it|its|this|here|there|building|propert|asset|investment|deal|tenan|lease|rent|income|yield|price|cost|space|area|location|offer|buy|sell|own|occup|vacan|portfolio|mandate|fund|return|value|market|record|floor|site|land|office|warehouse|hotel|retail|shop|care|data|logistic|lett?ing|let)\w*|\d+ ?%/;

const STOP = new Set('what which where when does have with this that from there their about into over under more less much many very also just like the and for are was were will would could should can its they them your mine some any been being tell show give need want know think really please investment property building asset record figure value price income lease leases years year rent yield space does doing done there here than then'.split(' '));

function fromHighlights(p: Property, t: string): string | null {
  const words = t.split(/[^a-z]+/).filter((w) => w.length >= 4 && !STOP.has(w));
  if (!words.length) return null;
  const stem = (w: string) => w.slice(0, 5);
  const hit = p.highlights.find((h) => {
    const hw = h.toLowerCase().split(/[^a-z]+/).filter((x) => x.length >= 4).map(stem);
    return words.some((w) => hw.includes(stem(w)));
  });
  return hit ?? null;
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function ownFigure(p: Property, term: string, s: Settings): string | null {
  switch (term) {
    case 'WAULT': return p.wault_years != null ? `${p.wault_years} years.` : 'the record does not give it.';
    case 'Yield': case 'Net initial yield': case 'Cap rate': return p.yield_pct != null ? `${pct(p.yield_pct)} as quoted, ${pct(afterCosts(p))} after buying costs.` : 'the record does not give it.';
    case 'Occupancy': return p.occupancy_pct != null ? `${p.occupancy_pct}% let.` : 'the record does not give it.';
    case 'Freehold': case 'Leasehold': return `${tenureOf(p)}.`;
    case 'GLA': case 'NLA': case 'GIA': return p.size_sqm ? `${Math.round(areaIn(p.size_sqm, s)).toLocaleString('en-GB')} ${s.unit === 'sqft' ? 'sq ft' : 'sq m'} ${p.size_basis}.` : null;
    case 'Buying costs': return `${p.buying_costs_pct}% of the price.`;
    case 'Core': case 'Core plus': case 'Value add': case 'Opportunistic': return `marketed as ${labelOf(STRATEGIES, p.strategy).toLowerCase()}.`;
    case 'IRR': return 'the Returns tab models it from your own assumptions.';
    default: return null;
  }
}

function findFields(t: string): string[] {
  let rest = ` ${t} `;
  const hits: Array<[number, string]> = [];
  for (const f of FIELDS) {
    const m = rest.match(f.re);
    if (!m || m.index == null) continue;
    hits.push([m.index, f.key]);
    rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length);
  }
  let keys = [...new Set(hits.sort((a, b) => a[0] - b[0]).map(([, k]) => k))];
  if (keys.includes('location') && keys.some((k) => ['docs', 'advisor', 'process'].includes(k)) && /^where\b/.test(t) && !/located|address|city|country|location/.test(t)) keys = keys.filter((k) => k !== 'location');
  if (keys.includes('yieldAfter')) keys = keys.filter((k) => k !== 'yield');
  if (keys.includes('process')) keys = keys.filter((k) => k !== 'offers' && k !== 'price');
  if (keys.includes('offers') && keys.includes('wault') && /how long (?:until|till|before|to go|left (?:until|to))|when/.test(t) && !/lease|wault|income/.test(t)) return keys.filter((k) => k !== 'wault');
  if (keys.length > 1 && keys.includes('price') && /how much/.test(t) && !/price|cost|asking|worth|value/.test(t)) return keys.filter((k) => k !== 'price');
  return keys;
}

interface FieldAnswer {
  label: string;
  value: string;
  sentence: string;
  source: string;
  rows?: Array<[string, string]>;
  missing?: true;
  askAdvisor?: true;
  tab?: AskTab;
  tabLabel?: string;
}

function fieldAnswer(key: string, p: Property, t: string, unit: Settings, areaWord: string, cash: (v: number) => string, full: (v: number) => string, ctx: AskContext): FieldAnswer | null {
  const name = p.name;
  const shown = !p.confidential || ctx.nda;
  const gone = (label: string, sentence?: string): FieldAnswer => ({ label, value: '', sentence: sentence ?? '', source: '', missing: true });
  switch (key) {
    case 'price':
      if (p.asking_price == null) return gone('Asking price', `The record for ${name} gives no asking price: it is on application. Your advisor can give it.`);
      return { label: 'Asking price', value: cash(p.asking_price), sentence: /worth|valuation|value(?!\s*add)/.test(t) && !/price|asking/.test(t) ? `The record gives an asking price of ${cash(p.asking_price)}; it holds no independent valuation.` : `The asking price is ${cash(p.asking_price)}.`, source: 'asking price' };
    case 'priceAll': {
      if (p.asking_price == null) return gone('Price with buying costs', `The record for ${name} gives no asking price, so the total cannot be worked out.`);
      const all = p.asking_price * (1 + p.buying_costs_pct / 100);
      return { label: 'Price with buying costs', value: cash(all), sentence: `About ${cash(all)}: the asking price of ${cash(p.asking_price)} plus buying costs of ${p.buying_costs_pct}%.`, source: 'asking price and buying costs' };
    }
    case 'costs': {
      const amount = p.asking_price != null ? `, about ${cash(p.asking_price * (p.buying_costs_pct / 100))}` : '';
      return { label: 'Buying costs', value: `${p.buying_costs_pct}% of the price${amount}`, sentence: `Buying costs are ${p.buying_costs_pct}% of the price${amount}.${p.yield_pct != null ? ` They take the yield from ${pct(p.yield_pct)} to ${pct(afterCosts(p))}.` : ''} The record does not break them down.`, source: 'buying costs' };
    }
    case 'yieldAfter':
      if (p.yield_pct == null) return gone('Yield after buying costs', `The record for ${name} gives no yield, so the yield after buying costs cannot be worked out.`);
      return { label: 'Yield after buying costs', value: pct(afterCosts(p)), sentence: `${pct(afterCosts(p))} after buying costs of ${p.buying_costs_pct}%, compared with ${pct(p.yield_pct)} as quoted.`, source: 'yield and buying costs' };
    case 'yield':
      if (p.yield_pct == null) return gone('Yield', `The record for ${name} gives no yield.`);
      return { label: 'Yield', value: `${pct(p.yield_pct)} (${pct(afterCosts(p))} after buying costs)`, sentence: `The yield is ${pct(p.yield_pct)} as quoted (net income divided by the asking price), or ${pct(afterCosts(p))} after buying costs of ${p.buying_costs_pct}%.`, source: 'yield' };
    case 'income':
      if (p.net_income == null || p.asking_price == null) return gone('Net income', `The record for ${name} does not disclose the net income.`);
      return { label: 'Net income', value: `${cash(p.net_income)} a year`, sentence: `Net income is ${cash(p.net_income)} a year${/month/.test(t) ? `, about ${cash(p.net_income / 12)} a month` : ''}.`, source: 'net income' };
    case 'process': {
      const due = p.offers_due ? ` Offers are due on ${date(p.offers_due, LONG)}.` : '';
      return { label: 'Next steps', value: 'Through your advisor', sentence: `Offers go through your Knight Frank advisor, who explains the process and terms.${due}${p.confidential && !ctx.nda ? ' The first step is to sign the NDA.' : ''}`, source: 'offer process', askAdvisor: true, tab: p.confidential && !ctx.nda ? 'room' : undefined, tabLabel: p.confidential && !ctx.nda ? 'Sign the NDA' : undefined };
    }
    case 'rentArea': {
      if (p.net_income == null || p.asking_price == null || !p.size_sqm) return gone('Net income per area', `The record for ${name} does not give the net income, so it cannot be set against the floor area.`);
      const per = full(p.net_income / areaIn(p.size_sqm, unit));
      return { label: `Net income per ${areaWord}`, value: `${per} a year`, sentence: `Net income works out at ${per} per ${areaWord} a year, from the net income and the ${p.size_basis}. The record does not give the contracted rent.`, source: 'net income and size' };
    }
    case 'priceArea': {
      if (p.asking_price == null || !p.size_sqm) return gone(`Price per ${areaWord}`, `The record for ${name} gives no asking price, so the price per ${areaWord} cannot be worked out.`);
      const per = full(p.asking_price / areaIn(p.size_sqm, unit));
      return { label: `Price per ${areaWord}`, value: per, sentence: `${per} per ${areaWord}, from the asking price and the ${p.size_basis}.`, source: 'price and size' };
    }
    case 'groundLease':
      if (p.tenure === 'freehold') return { label: 'Ground lease', value: 'None: freehold', sentence: `${name} is freehold, so there is no ground lease.`, source: 'tenure' };
      return p.lease_years_remaining
        ? { label: 'Lease remaining', value: `${p.lease_years_remaining} years`, sentence: `It is leasehold, with ${p.lease_years_remaining} years left on the lease.`, source: 'tenure' }
        : gone('Lease remaining', `It is leasehold; the record does not give the years left on the lease.`);
    case 'wault': {
      const h = hotelTerms(p);
      if (h) return h.years
        ? { label: 'Lease', value: h.lease, sentence: `${name} is let to its operator on a ${h.years}-year lease, so the rent is secured for ${h.years} years.`, source: 'the hotel contract (sample)' }
        : { label: 'Lease', value: h.lease, sentence: `${name} has no lease: it is run under a ${h.lease.replace(/^No lease, /, '')}, so the income moves with trading.`, source: 'the hotel contract (sample)' };
      if (p.wault_years == null) return gone('Average lease left', `The record for ${name} does not give the average lease length.`);
      return { label: 'Average lease left', value: `${p.wault_years} years`, sentence: `${p.wault_years} years of income left on average (the weighted average unexpired lease term).${/expir|end|each|when/.test(t) ? ' The record does not give each lease’s end date; the data room has the tenancy schedule.' : ''}`, source: 'lease term' };
    }
    case 'occupancy': {
      const h = hotelTerms(p);
      if (h) { const occ = parseInt(h.occupancy, 10); return { label: 'Occupancy', value: h.occupancy, sentence: `On average ${occ}% of its rooms are occupied, so ${100 - occ}% stand empty on a typical night.`, source: 'the hotel figures (sample)' }; }
      if (p.occupancy_pct == null) return gone('Occupancy', `The record for ${name} does not give its occupancy.`);
      return { label: 'Occupancy', value: `${p.occupancy_pct}% let`, sentence: p.occupancy_pct >= 100 ? 'It is fully let: 100% of the space is let.' : `${p.occupancy_pct}% is let, so ${100 - p.occupancy_pct}% is vacant.`, source: 'occupancy' };
    }
    case 'occupier':
      if (!shown) return { label: 'Main occupier', value: 'Shared after the NDA', sentence: `The occupier of ${name} is shared in the data room after you sign the NDA.`, source: 'confidentiality terms', tab: 'room', tabLabel: 'Sign the NDA' };
      if (!p.main_occupier) return gone('Main occupier', `The record for ${name} does not describe the occupier.`);
      if (/how many tenants|number of tenants|multi[- ]?let|single[- ](?:let|tenant)|one tenant/.test(t))
        return { label: 'Main occupier', value: cap1(p.main_occupier), sentence: `The record describes one main occupier, ${article(p.main_occupier)}; it does not give the number of tenants. The data room has the tenancy schedule.`, source: 'main occupier', tab: 'room', tabLabel: 'Open the data room' };
      return { label: 'Main occupier', value: cap1(p.main_occupier), sentence: `The record describes the main occupier as ${article(p.main_occupier)}${/\bname\b|which company|called/.test(t) ? '; it does not give a company name' : ''}.`, source: 'main occupier' };
    case 'owner':
      return { label: 'Owner', value: 'Not named', sentence: `The record does not name the owner or seller of ${name}. Your advisor can say what can be shared.`, source: 'record', askAdvisor: true };
    case 'tenure':
      return { label: 'Tenure', value: tenureOf(p), sentence: p.tenure === 'freehold' ? `${name} is freehold: the land and building are owned outright.` : `${name} is leasehold${p.lease_years_remaining ? `, with ${p.lease_years_remaining} years left on the lease` : ''}.`, source: 'tenure' };
    case 'size': {
      if (!p.size_sqm) return gone('Size');
      const v = `${Math.round(areaIn(p.size_sqm, unit)).toLocaleString('en-GB')} ${areaWord}`;
      const askedBasis = (['GLA', 'NLA', 'GIA'] as const).find((b) => new RegExp(`\\b${b.toLowerCase()}\\b`).test(t));
      const note = /\b(?:site|plot|land)\b/.test(t)
        ? ' That is the building’s floor area; the record does not give the site or land area.'
        : askedBasis && askedBasis !== p.size_basis ? ` The record gives the ${p.size_basis}, not the ${askedBasis}.` : '';
      return { label: 'Size', value: `${v} ${p.size_basis}`, sentence: `${v} of ${BASIS[p.size_basis] ?? p.size_basis} (${p.size_basis}).${note}`, source: 'size' };
    }
    case 'offers':
      if (!p.offers_due) return gone('Offers due', `The record gives no offer date for ${name}. Your advisor can tell you the timing.`);
      return { label: 'Offers due', value: date(p.offers_due, LONG), sentence: `Offers are due on ${date(p.offers_due, LONG)}.`, source: 'offer date' };
    case 'status':
      return { label: 'Status', value: p.status === 'under_offer' ? 'Under offer' : 'Available', sentence: p.status === 'under_offer' ? `${name} is under offer.` : `${name} is available.`, source: 'status' };
    case 'listed': {
      const days = NEWEST ? Math.round((new Date(NEWEST + 'T12:00').getTime() - new Date(p.listed_on + 'T12:00').getTime()) / 864e5) : null;
      return { label: 'Listed', value: date(p.listed_on, LONG), sentence: `It was listed on ${date(p.listed_on, LONG)}${days != null ? `, ${days === 0 ? 'the newest listing in the sample' : `${days} days before the newest listing in the sample`}` : ''}.`, source: 'listing date' };
    }
    case 'strategy': {
      const label = labelOf(STRATEGIES, p.strategy) || p.strategy;
      return { label: 'Strategy', value: label, sentence: `It is marketed as ${label.toLowerCase()}: ${STRATEGY_MEANS[p.strategy] ?? ''}.`, source: 'strategy' };
    }
    case 'location': {
      const region = labelOf(REGIONS, p.region) || p.region;
      const where = `${p.city}, ${p.country}`;
      const exact = /address|street|postcode|post code|zip|exact|coordinates/.test(t);
      return {
        label: 'Location', value: where,
        sentence: `${name} is in ${where} (${region}).${exact ? (shown ? ' The record gives the city and country, not the street address.' : ' The address is shared after you sign the NDA.') : ''}`,
        source: 'location', tab: 'area', tabLabel: 'See the map',
      };
    }
    case 'type': {
      const sector = labelOf(SECTORS, p.asset_class) || p.asset_class;
      return { label: 'Type', value: `${cap1(p.subtype)} (${sector})`, sentence: `${name} is listed as ${p.subtype}, under ${sector}.`, source: 'asset class' };
    }
    case 'advisor': {
      const a = ADVISORS.find((x) => x.id === p.advisor_id);
      return { label: 'Advisor', value: a ? a.name : 'Knight Frank', sentence: `Your Knight Frank advisor for ${name} is ${a ? a.name : 'named on the enquiry form'}. Send them a question with the button below.`, source: 'advisor', askAdvisor: true };
    }
    case 'currency':
      return { label: 'Currency', value: p.currency, sentence: `The record is quoted in ${p.currency}. Prices here follow the currency chosen at the top of the page.`, source: 'currency' };
    case 'docs':
      if (/\bphotos?\b|pictures?|images?|gallery/.test(t))
        return { label: 'Photographs', value: 'At the top of the page', sentence: `The photographs are at the top of this page; press one to see it full size.${shown ? ' The data room also has photographs and plans.' : ''}`, source: 'this page' };
      if (/\bnda\b|non[- ]disclosure/.test(t))
        return p.confidential
          ? { label: 'NDA', value: ctx.nda ? 'Signed' : 'Needed', sentence: ctx.nda ? `You have signed the NDA for ${name}, so its data room is open.` : `Yes: ${name} is confidential, so its name, address, occupier and data room are shared after you sign the NDA.`, source: 'confidentiality terms', tab: 'room', tabLabel: ctx.nda ? 'Open the data room' : 'Sign the NDA' }
          : { label: 'NDA', value: 'Not needed', sentence: `No NDA is needed: ${name} is an open listing and its data room is open.`, source: 'confidentiality terms', tab: 'room', tabLabel: 'Open the data room' };
      return { label: 'Documents', value: shown ? 'In the data room' : 'After the NDA', sentence: shown ? 'The data room holds the marketing, legal, tenancy, technical and financial documents.' : `The data room for ${name} opens after you sign the NDA.`, source: 'data room', tab: 'room', tabLabel: shown ? 'Open the data room' : 'Sign the NDA' };
    case 'summary': {
      const rows = p.highlights.map((h): [string, string] => ['', h]);
      return { label: 'Summary', value: p.summary, sentence: p.summary, rows: rows.length ? rows : undefined, source: 'summary and highlights' };
    }
    default:
      return null;
  }
}

function threshold(p: Property, t: string, cash: (v: number) => string, shownCur: string): Answer | null {
  const m = t.match(/\b(above|over|more than|higher than|greater than|at least|exceed\w*|bigger than|longer than|larger than|below|under|less than|lower than|at most|no more than|smaller than|shorter than)\s+(?:an? |€|£|\$)?([\d.,]+)\s*(%|percent|per cent|m\b|million|mn\b|bn\b|billion|k\b|thousand|years?|sq (?:m|ft))?/);
  if (!m) return null;
  const op = /above|over|more|higher|greater|least|exceed|bigger|longer|larger/.test(m[1]) ? 'gt' : 'lt';
  const n = Number(m[2].replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  const u = m[3] || '';
  const say = (ok: boolean, what: string) => ({ text: `${ok ? 'Yes' : 'No'}: ${what}.`, source: 'this investment’s record' });
  const cmp = (v: number, x: number) => (op === 'gt' ? (m[1] === 'at least' ? v >= x : v > x) : (/at most|no more/.test(m[1]) ? v <= x : v < x));
  if (/yield|return/.test(t) || (/%|percent/.test(u) && !/let|occup|vacan/.test(t))) {
    if (p.yield_pct == null) return { text: 'The record gives no yield, so that cannot be checked.', miss: true };
    return say(cmp(p.yield_pct, n), `the yield is ${pct(p.yield_pct)} as quoted (${pct(afterCosts(p))} after buying costs)`);
  }
  if (/occup|let\b|leased|vacan/.test(t)) {
    if (p.occupancy_pct == null) return { text: 'The record gives no occupancy, so that cannot be checked.', miss: true };
    const v = /vacan/.test(t) ? 100 - p.occupancy_pct : p.occupancy_pct;
    return say(cmp(v, n), `${p.occupancy_pct}% is let${p.occupancy_pct < 100 ? `, ${100 - p.occupancy_pct}% vacant` : ''}`);
  }
  if (/lease|wault|income secur/.test(t) || /year/.test(u)) {
    if (p.wault_years == null) return { text: 'The record gives no average lease length, so that cannot be checked.', miss: true };
    return say(cmp(p.wault_years, n), `the leases have ${p.wault_years} years left on average`);
  }
  if (/sq (?:m|ft)/.test(u) || /\b(?:size|big|large|area)\b/.test(t)) {
    if (!p.size_sqm) return null;
    const v = /sq ft/.test(u) ? p.size_sqm * 10.7639 : p.size_sqm;
    return say(cmp(v, n), `it has ${Math.round(v).toLocaleString('en-GB')} ${/sq ft/.test(u) ? 'sq ft' : 'sq m'} ${p.size_basis}`);
  }
  if (/price|cost|asking|budget|\bit\b/.test(t) && /m|million|mn|bn|billion|k|thousand/.test(u)) {
    if (p.asking_price == null) return { text: 'The record gives no asking price, so that cannot be checked.', miss: true };
    const mult = /bn|billion/.test(u) ? 1e9 : /k|thousand/.test(u) ? 1e3 : 1e6;
    const priceShown = convert(p.asking_price, p.currency, shownCur);
    return say(cmp(priceShown, n * mult), `the asking price is ${cash(p.asking_price)}`);
  }
  return null;
}

function yesNo(p: Property, t: string, ctx: AskContext): Answer | null {
  if (!/^(?:is|are|does|do|has|was)\b|^(?:can you tell me )?if\b/.test(t)) return null;
  const src = 'this investment’s record';
  const sector = labelOf(SECTORS, p.asset_class) || p.asset_class;
  if (/^(?:is|are)\b/.test(t) && !/\b(?:near|close|in|located|based|within|let|leased|occupied|vacant|empty|available|freehold|leasehold|under offer|sold|confidential|off[- ]market)\b/.test(t)) {
    const word = SECTOR_WORDS.find(([, re]) => re.test(t));
    if (word) {
      const [sec, , sub] = word;
      const ok = sub ? subMatch(sub, p.subtype) || (sub === 'logistics' && /logistic/.test(p.subtype)) : p.asset_class === sec;
      return { text: `${ok ? 'Yes' : 'No'}: ${p.name} is listed as ${p.subtype}, under ${sector}.`, source: src };
    }
  }
  if (/\b(?:fully|completely|100%) (?:let|leased|occupied)|\bis it (?:let|leased|occupied|vacant|empty)\b|\bany (?:vacanc\w*|empty space|space (?:free|available))\b|\bvacant space\b/.test(t)) {
    const h = hotelTerms(p);
    if (h) { const occ = parseInt(h.occupancy, 10); return { text: `${/vacan|empty|free|available/.test(t) ? 'Yes' : 'No'}: on average ${occ}% of its rooms are occupied and ${100 - occ}% stand empty.`, source: src }; }
    if (p.occupancy_pct == null) return { text: `The record for ${p.name} does not give its occupancy.`, miss: true };
    const full = p.occupancy_pct >= 100;
    const asksEmpty = /vacan|empty|free|available/.test(t);
    return { text: `${(asksEmpty ? !full : full) ? 'Yes' : 'No'}: ${full ? 'it is fully let' : `${p.occupancy_pct}% is let and ${100 - p.occupancy_pct}% is vacant`}.`, source: src };
  }
  if (/\b(?:freehold|leasehold)\b/.test(t)) {
    const askedFree = /freehold/.test(t);
    return { text: `${(p.tenure === 'freehold') === askedFree ? 'Yes' : 'No'}: it is ${tenureOf(p).toLowerCase()}${p.tenure === 'leasehold' && p.lease_years_remaining ? ' left' : ''}.`, source: src };
  }
  if (/\b(?:still )?(?:available|for sale|on the market)\b|\bunder offer\b|\bsold\b/.test(t)) {
    const under = p.status === 'under_offer';
    const asksUnder = /under offer|sold/.test(t);
    return { text: `${(asksUnder ? under : !under) ? 'Yes' : 'No'}: ${p.name} is ${under ? 'under offer' : 'available'}.`, source: src };
  }
  if (/\bowner[- ]occupied\b/.test(t))
    return p.main_occupier && (!p.confidential || ctx.nda)
      ? { text: `No: it is let; the record describes the main occupier as ${article(p.main_occupier)}.`, source: src }
      : { text: 'The record does not say who occupies it.', miss: true, source: src };
  if (/\b(?:confidential|off[- ]market|private)\b/.test(t)) return { text: p.confidential ? `Yes: it is confidential, so its name, address and data room are shared after you sign the NDA.` : `No: it is an open listing, so its data room is open without an NDA.`, source: src };
  const inPlace = t.match(/\b(?:in|located in|based in|within)\s+(?:the\s+)?([a-z][a-z\s'-]{1,30})$/);
  if (inPlace) {
    const ALIAS: Record<string, string> = { uae: 'united arab emirates', emirates: 'united arab emirates', ksa: 'saudi arabia', saudi: 'saudi arabia', us: 'usa', 'u s': 'usa', 'united states of america': 'usa', holland: 'netherlands', 'hong kong sar': 'hong kong' };
    const said = inPlace[1].trim();
    const place = ALIAS[said] ?? said;
    const region = REGION_WORDS.find(([, re]) => re.test(place))?.[0];
    const city = p.city.toLowerCase(), country = p.country.toLowerCase();
    const known = region || ALL.some((o) => o.city.toLowerCase() === place || o.country.toLowerCase() === place);
    if (known || place === city || place === country) {
      const ok = region ? p.region === region || (region === 'europe' && p.region === 'uk') : place === city || place === country;
      return { text: `${ok ? 'Yes' : 'No'}: ${p.name} is in ${p.city}, ${p.country}.`, source: src, tab: 'area', tabLabel: 'See the map' };
    }
  }
  return null;
}

function areaAnswer(p: Property, t: string, shown: boolean): Answer {
  const a = AREA[p.slug];
  const ok = a && a.at && a.at[0] === p.latitude && a.at[1] === p.longitude;
  const base: Answer = { text: `The area tab shows ${p.name} on a map with the people living nearby and the nearest station and airport.`, tab: 'area', tabLabel: 'See the area', source: 'The area tab' };
  if (!ok) return base;
  const km = (v: number) => (v < 1 ? `${Math.round(v * 1000)} m` : `${v.toFixed(1)} km`);
  const rows: Array<[string, string]> = [];
  if (a.rail && a.rail.km != null) { const label = stationLabel(a.rail.name, !shown); rows.push(['Nearest station', !shown ? `${km(a.rail.km)}, name released after NDA` : label ? `${label}, ${km(a.rail.km)}` : km(a.rail.km)]); }
  if (a.air) rows.push(['Nearest airport', `${a.air.name} (${a.air.iata}), ${km(a.air.km)}`]);
  if (a.pop) {
    const sh = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'm' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n));
    rows.push(['People within 1, 5 and 15 km', a.pop.map(sh).join(', ')]);
  }
  if (!rows.length) return base;
  const safe = /safe|crime|good (?:area|location)|like\b/.test(t);
  return { text: `Around ${p.name}, in ${p.city}:`, rows, after: safe ? 'The records do not judge how safe or pleasant an area is; your advisor knows the location.' : undefined, tab: 'area', tabLabel: 'See the area', source: 'The area tab' };
}

/** Questions worth suggesting for an investment: only those its record can answer here. */
export const QA_TRY = [
  'How long is the income secured?',
  'How much is vacant?',
  'Does it fit my mandate?',
  'What is the yield after buying costs?',
  'Who is the main occupier?',
  'What is the price per sq m or sq ft?',
  'When are offers due?',
  'What is the tenure?',
  'What is the net income?',
];

export const qaSuggest = (p: Property, s: Settings, ctx: AskContext = {}): string[] =>
  QA_TRY.filter((q) => { const a = askAsset(p, q, s, ctx); return !a.miss && !a.auto && !/NDA/.test(a.text); }).slice(0, 4);
