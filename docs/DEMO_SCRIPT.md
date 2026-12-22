# Demo script: 12 minutes plus questions

Written for the presenter. Everything shown is sample data and the page says so.

**Before you start.** Open the live link and sign in once, so the first pages are warm. Keep the staff email (`admin@sample.kf`) and its password to hand; the password is `DEMO_ADMIN_PASSWORD` in your settings. Use one browser for the whole demo, because staff desk changes are kept in the browser that made them. Ask the assistant one question to check the model is answering.

| Min | Show | Say |
|---|---|---|
| 0:00 | `/a`: press **Sign in** | "A real sign-in. Type the sample investor details: investor@sample.kf and its password." |
| 0:30 | Discover: pick a region, then an asset class | "The page opens with this investor's mandate and recommends investments, each with its reasons." |
| 1:30 | Switch design with the A B C control at the bottom left: B, then C, then back to A | "Three designs, one product. Only Discover and Investments differ." |
| 2:30 | Investments: filters, then split, cards, table and map. Switch currency and yield basis | "Filters are in the address, so a view can be shared. Figures can be shown as quoted or after buying costs." |
| 4:00 | Open Falcon Square Offices: photos, value drivers, peers and mandate fit, returns, the area | "Cautious, base and strong cases, and the figures behind them." |
| 5:30 | Open Project Juniper: sign the sample NDA, open the data room, download a file | "Confidential listings show a code name and an approximate position. The real name and exact location are in a table the investor cannot read." |
| 6:30 | **Ask AI**: "Show me all logistics assets in Europe yielding above 6.5%", then "Compare the three highest-yielding offices in the UK" | "Searching and arithmetic are done by code. The model helps with open questions, and its figures are checked." |
| 8:00 | Shortlist: compare. Your account: mandate, activity | "Saved to the investor's account, so it follows them to another browser." |
| 9:00 | Portfolio: add a shortlisted investment | "How it would change exposure and income." |
| 9:45 | Account menu, **Staff desk**: the investor is refused. Sign out, sign in as staff, archive a listing, then Undo and archive again | "Only staff accounts can open this." |
| 10:45 | Sign out, sign in as the investor, search for the archived listing | "It has gone from the investor side. In this prototype that change stays in this browser; saving it to the database is the next step." |
| 11:15 | Close | What was left out and why, and what comes next (see the technical note). Say which design you would take forward. |

**If something fails.** If the AI is slow or off, the assistant still answers searches and comparisons from the records and says the model is not reachable; carry on. If a page is slow at first, the free server is waking up; reload once. To start again, use **Reset the sample session** in the account menu.

**Likely questions.**

- *Why three designs?* To compare presentation on the same data and behaviour.
- *Where is confidentiality enforced?* In the database, by row-level security.
- *What stops the model inventing figures?* It does not do the sums, and figures that are not in the records are rejected.
- *What would you do first with real data?* Load the listings into the same tables and finish the NDA approval step.
