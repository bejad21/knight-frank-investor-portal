# Technical note: Knight Frank investment portal prototype

Written for the Knight Frank team reviewing this prototype. Every property, price, figure and advisor in it is made-up sample data. The live site is at https://knight-frank-investor-portal.vercel.app.

## In short

This is a working investor portal with three designs (A, B and C). They differ on the home and investment pages; everything else, including the data, is the same. An investor signs in, searches and filters investments, opens a listing, saves a shortlist, compares options, checks a portfolio and asks an AI assistant questions. It is built to be used on a phone or a tablet as well as on a computer: the same pages reflow to the screen. Knight Frank staff have their own desk for adding and editing listings. Confidential details are held back by the database, not just hidden on the page.

## Time spent

Around 50 hours.

## Tools used

| Tool | What it was used for |
|---|---|
| Claude Code (main tool) | Wrote and tested most of the code |
| Antigravity | Design ideas, mockups and research |
| Next.js, React and TypeScript | The website itself |
| Supabase | Database, sign-in and the rules for who can see what |
| MapLibre and OpenFreeMap | Maps. Street view comes from Google |
| ECharts | Charts |
| NVIDIA AI models | The assistant inside the portal |
| Vitest and Playwright | Automatic tests |
| Vercel | Hosting. The site is live |

## Where AI was used

**While building.** Claude Code did most of the work: research on competitors, data sources and tools; design mockups; building the three designs in React; the database tables and access rules; the tests; and the documents. Antigravity was used for design ideas, mockups and some research.

**Inside the portal.** The assistant answers questions about investments, a portfolio and recent searches. It works in three steps:

1. Clear requests, such as a greeting, opening a page or a shortlist action, are handled by built-in code.
2. For other questions, a small and cheap check works out what is being asked and picks the right built-in tool. Searches, comparisons and portfolio figures come from the records.
3. Only questions the tools cannot answer go to the language model. It receives the question and sample-data fields, nothing else. Each figure in its answer is checked against the records before it is shown. If the check fails, or the model cannot be reached, the assistant says so and does not guess.

The demo runs on NVIDIA. A second key takes over automatically if the first one fails.

## How it is built

- **The database decides who sees what.** The server reads listings as the signed-in user. A confidential investment shows a code name and an approximate position. Its real name, exact position and occupier sit in a separate table that investors cannot read, so they never reach the browser.
- **Saved work follows the investor.** Shortlist, mandate, settings and history are saved to the investor's profile. Messages, requirements and NDA requests are saved as records.
- **Staff pages and the AI check the session on the server.** Investors cannot open the staff desk, and its menu link shows only for staff accounts.
- **Ordinary code does the sums.** Search, currency conversion, yield after buying costs and mandate fit are plain code, not the AI.
- **A view can be shared.** Filters are kept in the web address.

## What is finished

- Sign-in and sign-out
- Discover page
- Search and filters, with split, card, table and map views
- Investment pages with returns, data room, sample NDA, memorandum download and area figures
- Shortlist, comparison and mandate
- Activity timeline
- Portfolio with a PDF report
- Profile and team pages
- Command palette (Ctrl+K)
- AI assistant
- Staff desk: add, edit, publish, mark confidential, archive, restore, photographs and memorandum
- Phone and tablet layouts

## What I chose not to build, and why

| Left out | Reason |
|---|---|
| Real listings | The prototype uses sample data only. Putting invented figures on real, named buildings would mislead |
| Self-registration | Accounts are created by hand for the demo, so the site cannot be filled with strangers' sign-ups |
| Email notifications | They need a mail service and add nothing to what the demo shows |
| Live exchange rates | Fixed sample rates are used and labelled as such. A live feed was not needed to show conversion |
| Saving staff changes to the database | Staff edits stay in the browser that made them. This was cut to meet the deadline |
| Staff approval of NDA requests | Signing the sample NDA opens the data room, but does not release the real name. This was cut to meet the deadline |

## Known gaps

- Portfolio holdings come from a file in the app, although the database has a table for them.
- The assistant's answering code was carried over from the prototype scripts and has not been rewritten in typed TypeScript.
- A new Supabase project cannot yet be filled from this repository. The migrations create the tables and rules, but the script that loads the sample listings and demo accounts is not included.

## What I would build next

1. **A smarter AI assistant.** Improve how questions are routed, so more of them are answered by built-in code and fewer reach the language model. That saves tokens and cost.
2. **Google Maps in the split view.** I used free OpenFreeMap because Google Maps needs a Google Cloud project with billing switched on. Google's map data is more accurate, so I want to switch to it.
3. **Better tools for Knight Frank staff.** Let staff follow each investor: what they viewed, saved, downloaded and asked about.
4. **Automatic adding of new investments.** Replace typing each listing by hand with an import.
5. **A better interface.** Keep improving the design, make it easier to use, and add, change or remove features that don't earn their place.
6. **Sign-up and more ways to sign in.** A sign-up page, with sign-in through Google and other providers.
7. **Finish the staff desk.** Save its changes to the database with photographs in Supabase Storage, add staff approval of NDA requests, read holdings from the database, and add accessibility and load testing.