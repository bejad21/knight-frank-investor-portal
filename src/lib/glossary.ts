/** Plain-English meanings shown beside figures on the site. The key is the label text, lower-cased. */
export const TERMS: Record<string, string> = {
  'levered irr': 'The yearly return on your own money once the loan is counted. Borrowing lifts it when the property earns more than the loan costs.',
  'unlevered irr': 'The yearly return if you bought with cash and no loan. It shows how good the property is on its own.',
  'equity multiple': 'Total cash back divided by the equity you put in. 2.0× means you get twice your money back over the hold.',
  'cash yield, year 1': 'Income left after paying loan interest in the first year, as a share of the equity you put in.',
  'equity needed': 'The part of the price and buying costs that the loan does not cover. This is the cash you provide.',
  'interest cover': 'Net income divided by the yearly interest bill. Lenders usually ask for at least 1.25× (1.4× for hotels).',
  'debt yield': 'Net income as a share of the loan. A quick test of how safe the loan is for the lender, whatever the interest rate.',
  'average income term': 'The average time left on the leases, weighted by how much income each one pays. Longer means more certain income.',
  'income yield': 'Yearly net income as a share of the price or value.',
  'largest three': 'The share of total value held in your three biggest holdings. Lower means more spread.',
  'largest holding': 'The share of total value held in your single biggest holding.',
  'equal-sized holdings': 'How many holdings you would have if all were the same size. Closer to your real count means better spread.',
  'yield, as quoted': 'Net income divided by the asking price, as the seller states it.',
  'yield, after buying costs': 'Net income divided by the price plus the usual buying costs (tax, fees) for that country.',
  'net income': 'Rent and other income after the costs of running the property, before tax and loan interest.',
};

/** Terms the site uses in its text but does not label with a help button. Only the assistant reads these. */
const MORE_TERMS: Record<string, string> = {
  irr: 'Internal rate of return: the yearly return that balances the cash you put in against the cash you get back. The portal shows a levered IRR (after a loan) and an unlevered IRR (no loan).',
  yield: 'Yearly net income as a share of the price. The portal shows it as quoted by the seller, or after buying costs.',
  wault: 'Weighted average unexpired lease term: the average time left on the leases, weighted by how much income each one pays. Longer means more certain income.',
  nda: 'Non-disclosure agreement. On a confidential investment you sign it to see the name, address, occupiers and every file in the data room.',
  'information memorandum': 'The sales document for an investment, with its details, tenants and figures. Download it as the IM from the investment page or its data room.',
  im: 'The information memorandum: the sales document for an investment, with its details, tenants and figures. Download it from the investment page or its data room.',
  mandate: 'Your investment criteria: regions, asset classes, price range, minimum yield and tenure. Each investment shows how many of the five points it meets.',
  tenure: 'Whether you own the property outright (freehold) or for a fixed number of years (leasehold).',
  freehold: 'You own the property and the land outright, with no end date.',
  leasehold: 'You own the property for a fixed number of years, set by the head lease.',
  occupancy: 'The share of the space that is let.',
  ltv: 'Loan to value: the loan as a share of the price. The returns calculator starts at 50%.',
  'cap rate': 'Net income divided by the price. The portal calls this the yield.',
  dscr: 'Debt service cover. The portal calls it interest cover: net income divided by the yearly interest bill.',
  core: 'A stable, fully let property with a low risk of losing income. The portal expects a levered IRR of at least 6.5% from a core investment.',
  'core plus': 'A property with some management or letting work to do on top of stable income. The portal expects a levered IRR of at least 8%.',
  'value add': 'A property that needs work, such as refurbishment or re-letting, to lift its income and value. The portal expects a levered IRR of at least 9.5%.',
  opportunistic: 'A higher risk investment such as a development or a turnaround. The portal expects a levered IRR of at least 12%.',
  'under offer': 'A buyer has had an offer accepted, so the seller is not taking other bids for now. Contracts are not signed yet, so the investment can still come back to the market. Your advisor can tell you whether it is likely to.',
  'asset class': 'The type of property: offices, retail, hotels, logistics and data centres, mixed use and so on.',
};

/** Everything the assistant can explain: the extra terms, then the site's own labels (which win on a clash). */
export const ASSISTANT_TERMS: Record<string, string> = { ...MORE_TERMS, ...TERMS };
