# Knight Frank investment portal

A prototype portal where private investors browse global property investments, compare them, track their portfolio and ask an AI assistant questions. It's a job-application prototype, not a Knight Frank product. Every property, price, yield and advisor is made-up sample data.

**Live site:** https://knight-frank-investor-portal.vercel.app (sign in as `investor@sample.kf`; the password was sent with the application).

**Technical note:** [one-page PDF](docs/TECHNICAL_NOTE.pdf) or [the full text](docs/TECHNICAL_NOTE.md).

<img src="docs/screenshots/investments-cards.jpg" alt="The Investments page showing photo cards with price, yield and tenure" width="900">

## Three designs, one product

There are three versions. Only two pages differ: **Discover** (the home page) and **Investments** (search and results). Everything else is identical. A small A B C switch at the bottom left jumps between the designs and keeps your page. Point at it to see the full names.

| | Discover | Investments |
|---|---|---|
| **A** (default, `/a`) | <img src="docs/screenshots/discover-a.jpg" alt="Design A Discover" width="280"><br>Photo with a region menu on the right | <img src="docs/screenshots/investments-a.jpg" alt="Design A Investments" width="280"><br>Search and filters in one row, photo cards |
| **B** (`/b`) | <img src="docs/screenshots/discover-b.jpg" alt="Design B Discover" width="280"><br>Full-width photo with Asset and Region tabs | <img src="docs/screenshots/investments-b.jpg" alt="Design B Investments" width="280"><br>Headline filters: "All assets in all regions" |
| **C** (`/c`) | <img src="docs/screenshots/discover-c.jpg" alt="Design C Discover" width="280"><br>Dark index list with a rotating photo | <img src="docs/screenshots/investments-c.jpg" alt="Design C Investments" width="280"><br>Same filter row as A, compact cards |

Sign in as the sample investor, `investor@sample.kf`, or as staff, `admin@sample.kf`. The passwords were sent with the application.

## Pages

| Page | What's on it |
|---|---|
| Discover | Pick a region or asset class, search by name, see investments recommended for your mandate |
| Investments | Filters and sorting, then four views: split with map, cards, table and map. Switch between quoted yield and yield after buying costs |
| Investment | Photos, map and street view, value drivers, a ranked comparison with similar investments, how it meets your mandate, returns, data room, area figures, a question box, memorandum download |
| Shortlist | Saved investments and side-by-side compare (up to four) |
| Portfolio | Performance, income and leases, exposure, mandate, holdings, PDF download |
| Staff desk | Add, edit, hide or archive investments. Changes show on the investor side straight away |
| Your account | Profile, your mandate, and activity (including the messages you've sent to Knight Frank) |

Currency and area units (sq m or sq ft) can be changed from the header and apply to every page.

## Features

- Search by name, city, country or asset type, with suggestions as you type, and a site-wide search (Ctrl K).
- Filter by asset, region, country, yield, size, lease length, tenure and NDA status.
- See investments as a split list and map, cards, a table or a map.
- Read returns under cautious, base and strong cases, see how your cash turns into profit, and test your own assumptions.
- Compare up to four investments side by side and download the comparison as a PDF.
- Set a mandate and see how many of your five criteria each investment meets, and which ones it misses, on the investment page itself.
- Track a portfolio: performance, income and leases, exposure and holdings.
- Open a data room, sign a sample NDA and download a branded memorandum.
- Ask the AI to search, compare, shortlist or explain a figure.
- Review the messages you've sent to Knight Frank.
- Manage the listings from a staff desk.

Page-by-page detail is in [docs/FEATURES.md](docs/FEATURES.md).

<table>
<tr>
<td><img src="docs/screenshots/investment-returns.jpg" alt="Returns tab with cautious, base and strong cases" width="440"><br>Returns: cautious, base and strong cases</td>
<td><img src="docs/screenshots/compare.jpg" alt="Comparing three UK offices side by side" width="440"><br>Compare up to four side by side</td>
</tr>
<tr>
<td><img src="docs/screenshots/investment-peers.jpg" alt="Investment page with a ranked peer list and the mandate panel open" width="440"><br>Against its peers, and the five mandate parts</td>
<td><img src="docs/screenshots/portfolio.jpg" alt="Portfolio performance" width="440"><br>Portfolio</td>
</tr>
<tr>
<td><img src="docs/screenshots/mandate.jpg" alt="Mandate settings with the live funnel" width="440"><br>Your mandate</td>
<td><img src="docs/screenshots/staff-desk.jpg" alt="Staff desk table of investments" width="440"><br>Staff desk</td>
</tr>
</table>

## The AI assistant

Press **Ask AI** and ask in plain English, for example "compare the three highest-yielding UK offices". It can search, compare, shortlist, explain a number, change the currency or open a page. Every figure in an answer is checked against the portal's own data before it's shown, and it never sends messages for you.

<img src="docs/screenshots/assistant.jpg" alt="The AI assistant answering a comparison question" width="900">

## On a phone

The portal works on phones and tablets as well as on a computer. The same pages reflow to the screen: on a phone the menu sits behind a button, the main links move to a bar along the bottom, and each investment shows its photograph above the figures.

<img src="docs/screenshots/phone-discover.jpg" alt="Discover on a phone" width="200"> <img src="docs/screenshots/phone-investments.jpg" alt="Investments on a phone" width="200">

## How it's built

- **Next.js 16** with React and TypeScript runs the pages and the AI routes. The source is in `src/`: pages in `src/app`, features in `src/features`, shared logic in `src/lib`, server code in `src/server`.
- **Styles** are in `src/styles`. Each of the three designs has one entry file (`design-a.css` and so on) that lists its style sheets in cascade order, and style sheets the designs share are stored once in `src/styles/shared`. Images and fonts are in `public/assets`.
- **Data.** The 64 sample investments, advisors and exchange rates are read from Supabase when a signed-in page loads. The sample portfolio ships with the app. `scripts/seed-listings.mjs` brings the database in line with `src/data/sample.json`.
- **Supabase** handles sign-in and keeps each investor's shortlist, mandate, settings and history, so they follow the investor to another browser. Messages, requirements and NDA requests are recorded as rows. Row-level rules in the database decide what each account may read or change. The tables and rules are in `supabase/migrations/`.
- **The staff desk** opens only for a staff account, and its menu link shows only to staff. It is a sample: its edits stay in the browser that made them.
- **AI** runs on a server route, so the model key never reaches the browser. The browser sends only the question and sample data. The gateway that talks to the model is in `src/server/ai`; it tries the first key and falls over to the second if the first is refused or rate limited.
- **Maps** use MapLibre, plus Google street view on the investment page.
- **Testing** is Playwright in Chromium and Vitest.
- **Hosting** is on Vercel: https://knight-frank-investor-portal.vercel.app.

## Run it

You need Node 22 or later and a Supabase project. `supabase/migrations/` creates the tables, storage and access rules. This repository does not yet include a script that loads the sample listings and the two demo accounts into a new project, so the portal runs against the author's hosted project. `scripts/seed-listings.mjs` only brings an existing project's listings in line with `src/data/sample.json`.

```bash
npm install
cp .env.example .env.local   # fill in the Supabase values and an AI key
npm run build              # also fetches the Switzer font, which is not stored in the repository
npm start                    # http://localhost:3000
npm test                     # unit tests
npm run test:site            # browser checks against the running site
```

Sign-in needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `DEMO_INVESTOR_PASSWORD`. The browser tests also use `SUPABASE_SECRET_KEY` to clean up the rows they create, and `DEMO_ADMIN_PASSWORD` for the staff pages. The assistant and the staff desk need a signed-in user. Without an AI key the site still works, and the assistant answers from its built-in tools and says the model isn't reachable.

## Deploy

1. Push the repository to a GitHub repo.
2. Import it into Vercel. It detects Next.js.
3. Under Environment Variables, add `AI_PROVIDER=nvidia`, `NVIDIA_API_KEY_1`, `NVIDIA_API_KEY_2`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DEMO_INVESTOR_PASSWORD`, `SUPABASE_SECRET_KEY` and `CRON_SECRET`, then deploy. The last two are for the daily job in `vercel.json` that stops a free database from pausing.

## Sample data notice

No figure is attached to a real building. Photographs are representative stock images. Exchange rates and buying costs are illustrative.
