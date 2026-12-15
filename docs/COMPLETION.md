# Medication Tapering Calculator: completion log

Update this file at the end of **every** iteration: the status block, the phase checklist, a new row in the iteration log, the verification section and the open items. The plan it tracks is [`IMPROVEMENT-PLAN.md`](IMPROVEMENT-PLAN.md).

---

## Status

| | |
|---|---|
| **Current repo version** | **v1.8** (15 Dec 2026): v1.7 plus the phone layout and the audit fixes. v1.0 is in `archive/Tapering - Triple (v1.0)/`. |
| **Live version** | `Tapering - Triple`, confirmed from the dashboard download on 15 Dec 2026: same JavaScript, older CSS (no footer styles), `index.html` without the local asset lines. Snapshot in `archive/live-server-2026-12-15/`. |
| **Plugin folder / shortcode** | `tapering-calculator` / `[tapering_calculator]` (legacy built-in entry; no `calculator.json`) |
| **Current phase** | Phase 7 done in the repo (v1.8 built, tested, packaged). What remains is Jeremy's: upload v1.8 and check the live page, and the open questions below. PRs #1 (to v1.2) and #2 (to v1.5) merged; PR #3 holds v1.6 to v1.8. |
| **Last updated** | 15 Dec 2026 |
| **Package** | `tapering-calculator-v1.8.zip` in the project files (from `dist/`, which git ignores; on Jeremy's PC `dist\` holds the zip and a copy of this log as `COMPLETION-REPORT.md`). 38028 bytes, 10 files, SHA-256 `7da9b8a9b3c17b6a0d3c166560741758daa2761e732ec4d896579d207cd5c5a3`. Built with the skill's `make-zip.ps1`, no warnings. |

## Phase checklist

Status key: `[ ]` not started, `[~]` in progress, `[x]` done, `[-]` dropped (say why in the log).

### Phase 0: Baseline
- [x] Download the live `tapering-calculator` folder from the dashboard; diff against `Tapering - Triple`; record differences (see Status and plan 1.1)
- [x] Old folders moved to `archive/` (D1); live snapshot kept in `archive/live-server-2026-12-15/`
- [x] README rewritten
- [x] Reference cases captured from the running v1.0 code: `docs/REFERENCE-CASES.md` (A–C normal, D–F bugs), script `tools/capture-reference-cases.cjs`

### Phase 1: Foundations (v1.1)
- [x] `taper-engine.js` (pure) / `app.js` (UI) split
- [x] Scoped CSS (every rule under `#taperingCalculator`)
- [x] Iframe pattern: `index.html`, `wordpress.html` (`alignwide`), `calculator.json` (folder and shortcode unchanged), `frame-height.js`, `wordpress-embed.js`
- [x] Version markers in every place (comment, title, footer, `?v=`, wrapper, JS headers)
- [x] `tests/test.html` (engine, 21 tests) and `tests/app-test.html` (page, 13 tests)
- [x] Inline validation messages instead of `alert()`
- [x] Changing mode keeps each mode's entered steps
- [ ] Uploaded by Jeremy and checked on the live page

### Phase 2: Correctness (v1.2)
- [x] Deliverability check: a "Tablets can be split into" setting (whole / halves, default / quarters); every dose must be a whole number of pieces, with the nearest doses that can be given. Liquids move to Phase 3 with formulations.
- [x] Sig formatted in every mode: mg dose, ½ ¼ ¾, "at night", times of day in order, "1 day"
- [x] Quantities: main count assumes the rest of a split tablet is kept; a second count shows the total if it is thrown away (v1.0's single count was already right for the kept case, so no "waste" was invented)
- [x] Final-table validation: zero/negative values, whole days and times a day, empty or repeated dose-time pairs; old results cleared when inputs fail; a rise between steps or more than 4 times a day is a warning, not a block

### Phase 3: Unified schedule and formulations
Split into 3a (v1.3) and 3b (v1.4).
- [x] 3a. One schedule model: a products list plus a dosing style ("same dose N times a day" or "set times of day"); the three v1.0 calculator types are gone (variable strength = several products)
- [x] 3a. Tablet (own splitting setting) / capsule (whole) / liquid (mg/mL, measured to 0.05–1 mL) / other (as labelled), chosen per step
- [x] 3a. Switching dosing style keeps both sets of fields; product removal blocked while a step uses it
- [x] 3b. Optional NZ product presets (`products.js`) with source and check date for each; funding from the switch planner's Dec 2026 Pharmac check for antidepressants; prednisone/prednisolone funding **not checked** (the Pharmac schedule PDF was too large to read here)

### Phase 4: Generators (v1.5)
- [x] Fixed-amount generator (`generators.js` `linear`)
- [x] Percentage-of-current-dose (hyperbolic) generator, optionally carrying on below the products' smallest dose with a compounded "other" product
- [x] Chapter 46 SSRI taper (6 medicines from Table 46-1), tested against the table's liquid column. Cross-check against primary sources (Horowitz & Taylor 2019, Maudsley) **still open**: the full texts weren't available here
- [x] Preview before accepting; result replaces the steps and stays editable
- [x] Jeremy's requests during the phase: product names show the strength (prednisone bug); presets use generic names, no brands; venlafaxine preset

### Phase 5: Clinical content (v1.6)
- [x] Withdrawal vs relapse guidance; pause or go back advice (chapter 46; NHS SPS)
- [x] Steroid adrenal insufficiency, withdrawal syndrome, morning cortisol and sick-day rules (2024 ESE/ES guideline, read in full from PMC11180513)
- [x] Steroid taper method in "Build a taper" from the guideline's Table 4
- [x] Sources panel with editions and dates; independent-tool notice; privacy line and versioned footer (footer since v1.1)

### Phase 6: Outputs (v1.7)
- [x] Clinical note to copy (dates, sig, dispense quantities, steps with dates, warnings); `allow="clipboard-write"` on the site iframe, with a select-and-copy fallback
- [x] Printable handout (date ranges, one row per step, headings repeat on each page, rows never split) with optional patient notes, daily tick list (starts on a new page) and steroid sick-day advice
- [x] jsPDF removed (D3); no external scripts or styles, no network calls (tested)
- [-] Optional dose-over-time chart: not done; the handout's table already shows the dose by date. Can be added in Phase 7 if wanted

### Phase 7: Polish and release (v1.8)
- [x] 375px mobile check: steps put dose, times a day and days side by side (a step went from 513 to 235 px tall; a 14-step prednisone taper page from 15042 to 11035 px)
- [x] Preview like WordPress (the cloud equivalent of `preview.ps1`: a mock page on a second origin with hostile theme styles): height follows content at 1280 and 375 px, print and copy work, no console errors, no remote requests
- [x] Packaged with `make-zip.ps1 -Folder tapering-calculator`; no warnings
- [x] Audit round, done here rather than by a separate reviewer: property test of the four generators with thousands of random product sets and settings (4 seeds, about 48,000 runs) found four real bugs, all fixed and now covered by tests (see iteration 10); accessibility of the remove buttons; stale clinical note; wording
- [ ] Uploaded by Jeremy; live page checked (height, print, copy, phone)

## Iteration log

Add one row per iteration, newest last. Say what changed, what was verified, and the version.

| # | Date | Version | What changed | Verified |
|---|---|---|---|---|
| 0 | 15 Dec 2026 | v1.0 (unchanged) | Planning. Confirmed `Tapering - Triple` is the live variant (matches the live page's three modes and PDF box; only folder changed since 2023; identical to `E:\Github\Tapering\Tapering - Triple`). Read the code and listed 18 problems. Read chapter 46. Wrote `IMPROVEMENT-PLAN.md` and this log. No code changed. | Live page text compared via web fetch; local and repo copies diffed (identical). Server copy not yet downloaded. |
| 1 | 15 Dec 2026 | v1.0 (unchanged) | Recorded Jeremy's answers to D1–D7 in the plan and this log. Handout may run to several pages (plan updated). No code changed. | Docs only. |
| 2 | 15 Dec 2026 | v1.0 (unchanged) | **Phase 0.** Diffed the live server folder against the repo: JS identical, live CSS older (missing footer styles), live `index.html` is a full HTML document inserted inline and loads jsPDF from cdnjs. Moved Standard, Dual and Dose Time Pairs to `archive/` with a snapshot of the live folder. Rewrote README. Captured 6 reference cases from the running code; confirmed bugs D (0.34 of a tablet accepted) and E (raw fraction in sig, a third of a tablet accepted); no validation fired in any case. No calculator code changed. | Reference capture run twice with identical output. |
| 3 | 15 Dec 2026 | **v1.1** | **Phase 1.** Calculator moved to the repo root: `index.html` (full page), `styles.css` (scoped), `taper-engine.js` (pure functions: validate, calculate, buildSchedule), `app.js` (form, messages, PDF). Iframe embedding per the calculators skill, keeping folder `tapering-calculator` and shortcode `tapering_calculator`. Problems now listed beside the form with the fields marked (no pop-ups); also checked before the PDF (v1.0 made a PDF from incomplete steps without warning); "Add at least one taper step" when there are none; a clear message if jsPDF fails to load. Each calculator type keeps its own steps when switching. PDF: same layout, page number now on every page (v1.0 only numbered the last). The Add/Calculate button colours that v1.0's CSS intended now apply. v1.0 moved to `archive/`. `.gitignore` for `dist/`. | Engine tests 21/21, page tests 13/13 (Playwright, Chromium). Reference cases A–F identical to v1.0. Mock WordPress page on a second origin with hostile theme styles (red labels, orange buttons): no style leakage either way, iframe height equals the document height at 1280 and 375 px, grows with steps (1204 → 2164 px) and shrinks back, no console errors. Real jsPDF 2.5.1 (from npm) produced the PDF inside the iframe. Zip built with `make-zip.ps1`: no warnings. |
| 4 | 15 Dec 2026 | **v1.2** | **Phase 2.** Dose checks against a new "Tablets can be split into" setting (whole, halves by default, quarters): refused doses name the tablet fraction and the nearest doses that can be given (v1.0 accepted 0.34 of a 10 mg tablet). Sig rewritten: "Take 1½ tablets (7.5 mg) once a day for 5 days, then …", with ½ ¼ ¾, mg doses, "at night", times of day in day order; variable strength reads "1 × 20 mg tablet" or "½ of a 15 mg tablet". Totals read "105 × 5 mg tablets", strengths sorted; when tablets are split, a note gives the total if the rest of a split tablet is thrown away. Stricter checks: no zero or negative values, whole days and times a day, a dose-time step needs at least one pair and no repeated time; results from earlier inputs are cleared when a check fails. Warnings (results still shown): a daily dose higher than the step before; more than 4 times a day. PDF rows use the same wording ("40 mg (8 × 5 mg tablets)", "once a day", "Morning"); dose column header now "Dose". | Engine tests 34/34, page tests 17/17. Reference cases A, B, C, F: same quantities, durations and dates as v1.0, new wording; D and E refused (docs/REFERENCE-CASES.md, v1.2 section). Mock WordPress page at 1280 and 375 px: height follows content, no console errors. Real jsPDF: PDF text extracted with pdftotext shows ½ and × correctly. `make-zip.ps1`: no warnings. |
| 5 | 15 Dec 2026 | **v1.3** | **Phase 3a.** Engine rewritten around a plan `{ style, products, steps }`. Products: tablet (strength, split whole/halves/quarters per product), capsule (whole only), liquid (mg/mL, measured to 0.05, 0.1, 0.2, 0.5 or 1 mL; default 0.1), other (compounded, printed in mg "as labelled", not checked, with a warning). Optional product name, shown in totals. Steps pick a product (the choice appears once there are two products; a new step takes the previous step's product). Dosing style replaces the calculator type; each step keeps both per-day and time-of-day fields so switching loses nothing. Liquids: sig in mL ("2.5 mL (5 mg)", or "2.5 mL of the 2 mg/mL liquid" with several products), total mL rounded up, warning below 0.2 mL. Totals follow the order of the products list (v1.2 sorted by strength). Steps are numbered on screen. | Engine tests 40/40, page tests 21/21 (Chromium). Reference cases A–F give v1.2's results (C's totals now in product order). Mock WordPress page at 1280 and 375 px: height follows, no console errors; real jsPDF download works. `make-zip.ps1`: no warnings. |
| 6 | 15 Dec 2026 | **v1.4** | **Phase 3b.** `products.js`: optional NZ presets for prednisone (Apo-Prednisone 1, 2.5, 5, 20 mg; whole tablets, because the data sheet says the 20 mg score line is "not to divide into equal doses" and the others have none), prednisolone oral liquid 5 mg/mL (Redipred), citalopram (Celapram 20 mg, halves), escitalopram (Ipca 10 and 20 mg funded, 5 mg not funded; whole, as equal halves are not stated), fluoxetine (capsule whole; Fluox dispersible halves, funded by endorsement), paroxetine (Loxamine 20 mg, halves), sertraline (Setrona 100 mg whole, 50 mg halves). A preset replaces the blank starting product and shows its note and source while its products are in the list. When the products in use have different names, the sig names them ("½ of a 20 mg tablet (10 mg, Fluox dispersible)"). Fluvoxamine (in Table 46-1) has no preset: no verified NZ product data. | Engine tests 43/43, page tests 24/24. Apo-Prednisone and Redipred data sheets read on Medsafe 15 Dec 2026; antidepressant data taken from the switch planner (data sheets read 12 Dec 2026, Pharmac Dec 2026). Mock WordPress page: height follows at 1280 and 375 px, no console errors. `make-zip.ps1`: no warnings. |
| 7 | 15 Dec 2026 | **v1.5** | **Phase 4.** `generators.js`: "Build a taper" panel under Products with three methods. *SSRI (chapter 46)*: linear reductions (table's usual step, editable) to the minimum dose, then Table 46-1's tapering doses, one month at the first, then a chosen number of days each; liquids round to their measuring step; doses no product can give are marked and an "Other" product (liquid or compounded from a pharmacy) is added. *Percentage*: each cut a percentage of the current dose, nearest deliverable dose, notes on cuts larger than asked and dead ends; optionally carries on below the smallest product dose with a compounded product. *Linear*: fixed mg every N days. Tablets preferred over liquid when within 10% above the target. Preview table (amount per product) and notes with evidence text; "Replace the taper schedule" sets once-a-day steps and calculates. Choosing an SSRI preset sets the medicine; venlafaxine switches to percentage. Also, from Jeremy: product names always show strength and form ("20 mg tablet, Prednisone"), fixing indistinguishable prednisone strengths; presets renamed generically (no brands, no funding claims) with a "check the product dispensed" note; venlafaxine XR preset (37.5/75/150 mg capsules, whole). | Engine tests 56/56, page tests 29/29. Mock WordPress page at 1280 and 375 px: height follows, no console errors. Builder screenshot checked at 375 px. `make-zip.ps1`: no warnings. |
| 8 | 15 Dec 2026 | **v1.6** | **Phase 5.** Read the ESE/Endocrine Society 2024 guideline in full (PubMed Central PMC11180513). "Build a taper" gains *Prednisone or prednisolone after long-term use*: Table 4 bands (above 40 mg 5 or 10 mg a week; 20 to 40 mg 5 mg a week; 10 to 20 mg 2.5 mg every 7 to 28 days; 5 to 10 mg 1 mg every 7 to 28 days; from 5 mg 1 mg every 4 weeks to stop, or hold at 5 mg with the R 2.6/2.7 next steps). New "Clinical guidance and sources" section (closed by default; choosing a medicine or method opens the matching part): antidepressants (two-stage taper, baseline symptoms, withdrawal vs relapse by timing, pause or go back then smaller steps, switching, venlafaxine) from chapter 46 and NHS SPS; steroids (who needs a taper, Table 4, withdrawal syndrome, morning cortisol cut-offs, sick-day rules from Table 8, adrenal crisis, patient education and emergency card, other steroid routes and CYP3A4 inhibitors, long-acting steroids) with recommendation numbers; sources with editions, dates and DOI; independent-tool notice. More Info mentions Build a taper and the guidance. | Engine tests 59/59, page tests 31/31. Mock WordPress page at 1280 and 375 px: height follows, no console errors. Guidance and steroid builder screenshots checked at 375 px. `make-zip.ps1`: no warnings. |
| 9 | 15 Dec 2026 | **v1.7** | **Phase 6.** "Schedule PDF Download" becomes "Handout and clinical note". *Print handout* builds a print-only section and opens the print window ("Save as PDF" for a file): title with the medicine, start and finish dates, one row per step (dates, what to take each day with strengths named, total mg a day), the prescriber's notes for the patient, general advice (don't stop suddenly; contact the prescriber if unwell), optional steroid sick-day rules (ticked automatically for the steroid presets or method; from the ESE/ES 2024 guideline, with 111 for emergencies), optional daily tick list, and a footer with the version. *Copy clinical note* copies and shows a plain-text note. Engine: `buildRanges` and `clinicalNote`. jsPDF and its cdnjs script removed. `wordpress.html`: iframe gets `allow="clipboard-write"`. | Engine tests 61/61, page tests 33/33. Print to PDF checked (15 pages for a 294-day taper with the tick list). Mock WordPress page at 1280 and 375 px: height follows, print and copy work, no console errors, no remote requests. `make-zip.ps1`: no warnings. |
| 10 | 15 Dec 2026 | **v1.8** | **Phase 7.** Phone layout for steps (three fields side by side at 375 px; smaller labels and remove buttons; dose-time pairs in two columns). Audit by property testing the generators found and fixed: (1) a start dose that needed more than 10 tablets or capsules gave steps with no dose (now refused with a message); (2) a start dose the products couldn't give could round *up* (30 mg with quarters of 25 mg gave 31.25 mg); the first step is now never above the start; (3) rounding could repeat or raise a dose (25, 25; fluvoxamine 200 → 100 → 180) because the next target ignored the dose actually given and `exact` ignored the previous step; (4) a fixed-amount taper could go below its last dose. Remove buttons get `aria-label`s; the clinical note hides when anything changes; "Total to Prescribe" (not "Tablets"); More Info lists venlafaxine and says products are generic. | Engine tests 63/63, page tests 34/34; property test about 48,000 random runs across 4 seeds with no failures (3000 seeded runs kept in the suite). Mock WordPress page at 1280 and 375 px: height follows, print and copy work, no console errors or remote requests. `make-zip.ps1`: no warnings. |

## Decisions on record

| # | Topic | Decision | Made by / date |
|---|---|---|---|
| D1 | Old folders | Archive to `archive/` | Jeremy, 15 Dec 2026 |
| D2 | Inline vs iframe | Iframe, following the jackofallorgans-calculators skill; folder and shortcode unchanged | Jeremy, 15 Dec 2026 |
| D3 | jsPDF vs print handout | Printable handout; more than one page is fine | Jeremy, 15 Dec 2026 |
| D4 | Scope of drug-specific content | Generic engine + ch 46 SSRI presets + prednisone template first | Jeremy, 15 Dec 2026 |
| D5 | NZ product presets | Yes, optional, with Pharmac check date | Jeremy, 15 Dec 2026 |
| D6 | Table 46-1 vs primary sources | Derive from primary sources, cross-check Table 46-1, cite both | Jeremy, 15 Dec 2026 |
| D7 | Medsafe WAND notification | Not notified as a medical device (fact recorded) | Jeremy, 15 Dec 2026 |

## Verification (current, v1.8)

- **Engine tests** (`tests/test.html`): 63/63 pass. New in v1.8: the audit's regression cases, and a seeded property test (3000 random settings across the four generators: every step positive, falling, at most 60 steps, never above the start, and valid in the engine).
- v1.7 (61 tests): `buildRanges` (dates across a year end, mg a day with times of day and times a day), `clinicalNote` (default name, product names when they differ, warnings).
- v1.6 (59 tests): steroid taper 60 mg to stop with the prednisone preset (doses, durations, deliverable), 5 mg steps above 40, band edges, hold at 5 mg, starting below 5 mg, 5 mg tablets only (rounded, dead end explained), missing setting named.
- v1.5 (56 tests): product names keep the strength; presets carry no brand names; linear, percentage and SSRI generators (deliverable doses, never rising, Table 46-1 liquid volumes reproduced for citalopram, escitalopram, fluoxetine and paroxetine at 0.1 mL; sertraline at 0.05 mL within half a step; doses no product can give go to an "other" product; venlafaxine capsules then compounded below 37.5 mg).
- Earlier (v1.4): 43/43. As v1.3, plus the presets: every preset product is valid and sourced, splitting matches the data sheets, a prednisone 40 → 3 mg taper works with whole tablets and half a 5 mg tablet is refused, and a shared product name is not repeated in the sig.
- **Page tests** (`tests/app-test.html`): 34/34 pass. New in v1.8: remove buttons name their step or product; a shown clinical note hides when an input changes.
- v1.7 (33 tests) (the three PDF tests replaced by five): handout for case A (one row per step, hidden on screen, print called), notes, tick list across a month end and sick-day advice ticked by the steroid preset; clinical note text and copy; blocked with messages when inputs are missing; no remote scripts or styles.
- v1.6 (31 tests): the prednisone preset picks the steroid method and opens the steroid guidance (closed on page load); build 40 mg to 1 mg (18 steps, 266 days); each guidance section names its sources, steroid points carry recommendation numbers, editions and DOI listed, independent-tool notice.
- v1.5 (29 tests): prednisone strengths can be told apart in the step list; build, preview and replace for the SSRI, percentage and venlafaxine cases; a changed setting hides an old preview; problems shown in the builder.
- Earlier (v1.4): 24/24. As v1.3, plus: a preset replaces the blank starting product and the step follows it; notes and sources show and go with their products; the fluoxetine preset gives capsules for 20 mg and half dispersible tablets for 10 mg, named in the sig.
- **Mock WordPress page**: height handshake at 1280 and 375 px (grows when the note appears); print and copy work from the cross-origin iframe once it has `allow="clipboard-write"` (without it Chrome blocks the clipboard, and the fallback selects the text); no console errors; no requests to other sites.
- **Print output**: a 40 mg prednisone taper with the tick list printed to PDF from Chromium (print media): 15 A4 pages, schedule and advice on pages 1 to 2, tick list from page 3, headings repeated, no split rows.
- **Package**: `make-zip.ps1` reports no warnings.

**Not verified:** Pharmac funding for prednisone and prednisolone; the real theme, iOS Safari, a real upload. Tests run in the cloud session (Chromium), not yet on Jeremy's PC.

**Known limitations:** generators make once-a-day steps with one product per step (e.g. 112.5 mg venlafaxine is 3 × 37.5 mg, not 75 + 37.5; in the steroid taper 17.5 mg is 7 × 2.5 mg and 9 mg is 9 × 1 mg tablets, where a prescriber would write 5 mg + 4 × 1 mg). Combining strengths in one dose needs an engine change (proposed for Phase 6 or 7); venlafaxine is not in Table 46-1, so it uses the percentage method; sertraline liquid at 0.05 mL gives 1.25/0.45 mL where the table rounds to 1.3/0.5 mL (closer to the mg doses); no fluvoxamine preset; no SSRI oral liquids on file (use "Other"); Printing from inside the site's iframe prints the calculator frame only in Chrome, Edge and Firefox; Safari not checked.

## Open items for Jeremy

1. **Upload v1.8** (`tapering-calculator-v1.8.zip`; replaces any earlier version): Dashboard → Calculators → Installed calculators → choose the zip → **Update** for the tapering calculator → Upload → clear page and CDN cache. Then check /tapering/ on a computer and a phone: the whole calculator shows with no inner scrollbar, **Print handout** prints only the handout, **Copy clinical note** copies. **Versions → Restore** undoes it. Dashboard → Calculators → Installed calculators → choose the zip → under **This zip is for** pick **Update** for the tapering calculator → Upload → clear the page and CDN cache. Check the /tapering/ page; **Versions → Restore** undoes it. The form has changed: "Calculator Type" is replaced by Products and Dosing.
2. **Review the clinical guidance text** (bottom of the page) and the handout's steroid sick-day advice, which follow the ESE/ES 2024 guideline rather than an NZ source. Not yet answered.
3. **Combining strengths in one dose** (e.g. 9 mg = 5 mg + 4 × 1 mg): worth adding? It is an engine change. Not yet answered.
4. **Venlafaxine preset** is modified-release capsules 37.5, 75 and 150 mg, whole. Say if you want a different default method or settings for it.
5. **Prednisone presets are whole tablets** because the Apo-Prednisone data sheet doesn't support halving. Prescribers can switch a row to halves. Say if you want a different default.
