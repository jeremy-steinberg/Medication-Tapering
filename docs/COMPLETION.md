# Medication Tapering Calculator: completion log

Update this file at the end of **every** iteration: the status block, the phase checklist, a new row in the iteration log, the verification section and the open items. The plan it tracks is [`IMPROVEMENT-PLAN.md`](IMPROVEMENT-PLAN.md).

---

## Status

| | |
|---|---|
| **Current repo version** | **v1.2** (15 Dec 2026): v1.1 plus dose checks against tablet splitting, plain sig wording, split-tablet quantities and stricter checks. v1.0 is in `archive/Tapering - Triple (v1.0)/`. |
| **Live version** | `Tapering - Triple`, confirmed from the dashboard download on 15 Dec 2026: same JavaScript, older CSS (no footer styles), `index.html` without the local asset lines. Snapshot in `archive/live-server-2026-12-15/`. |
| **Plugin folder / shortcode** | `tapering-calculator` / `[tapering_calculator]` (legacy built-in entry; no `calculator.json`) |
| **Current phase** | Phase 2 done (v1.2 built, tested, packaged; **not yet uploaded**; v1.1 was never uploaded). Phase 3 (unified schedule and formulations, v1.5) next. |
| **Last updated** | 15 Dec 2026 |
| **Package** | `tapering-calculator-v1.2.zip` in the project files (from `dist/`, which git ignores). 14789 bytes, 8 files, SHA-256 `e4a685cb0dd1f251dcaf865d64a431dc297a5f790fefff50e591409de11c5d53`. Built with the skill's `make-zip.ps1`, no warnings. |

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

### Phase 3: Unified schedule and formulations (v1.5)
- [ ] One schedule model; modes become views
- [ ] Tablet / capsule / liquid / other formulations, per step
- [ ] Optional NZ product presets with Pharmac check date

### Phase 4: Generators (v1.8)
- [ ] Fixed-amount generator
- [ ] Percentage-of-current-dose (hyperbolic) generator
- [ ] Chapter 46 SSRI presets (6 medicines), tested against Table 46-1 and primary sources
- [ ] Preview before accepting; result stays editable

### Phase 5: Clinical content (v1.9)
- [ ] Withdrawal vs relapse guidance; hold or go back advice
- [ ] Steroid adrenal insufficiency warning and sick-day rules (2024 ESE/ES guideline, read in full)
- [ ] Sources panel with editions and dates; independent-tool notice; privacy line; versioned footer

### Phase 6: Outputs (v2.0)
- [ ] Clinical note to copy
- [ ] Printable handout (date ranges, multi-page OK, clean page breaks) and optional calendar
- [ ] jsPDF removed (D3); no network calls
- [ ] Optional dose-over-time chart

### Phase 7: Polish and release
- [ ] 375px mobile check
- [ ] Preview through `preview.ps1`: height follows content
- [ ] Packaged with `make-zip.ps1 -Folder tapering-calculator`; warnings resolved
- [ ] Independent audit round
- [ ] Uploaded by Jeremy; live page checked (height, print, phone)

## Iteration log

Add one row per iteration, newest last. Say what changed, what was verified, and the version.

| # | Date | Version | What changed | Verified |
|---|---|---|---|---|
| 0 | 15 Dec 2026 | v1.0 (unchanged) | Planning. Confirmed `Tapering - Triple` is the live variant (matches the live page's three modes and PDF box; only folder changed since 2023; identical to `E:\Github\Tapering\Tapering - Triple`). Read the code and listed 18 problems. Read chapter 46. Wrote `IMPROVEMENT-PLAN.md` and this log. No code changed. | Live page text compared via web fetch; local and repo copies diffed (identical). Server copy not yet downloaded. |
| 1 | 15 Dec 2026 | v1.0 (unchanged) | Recorded Jeremy's answers to D1–D7 in the plan and this log. Handout may run to several pages (plan updated). No code changed. | Docs only. |
| 2 | 15 Dec 2026 | v1.0 (unchanged) | **Phase 0.** Diffed the live server folder against the repo: JS identical, live CSS older (missing footer styles), live `index.html` is a full HTML document inserted inline and loads jsPDF from cdnjs. Moved Standard, Dual and Dose Time Pairs to `archive/` with a snapshot of the live folder. Rewrote README. Captured 6 reference cases from the running code; confirmed bugs D (0.34 of a tablet accepted) and E (raw fraction in sig, a third of a tablet accepted); no validation fired in any case. No calculator code changed. | Reference capture run twice with identical output. |
| 3 | 15 Dec 2026 | **v1.1** | **Phase 1.** Calculator moved to the repo root: `index.html` (full page), `styles.css` (scoped), `taper-engine.js` (pure functions: validate, calculate, buildSchedule), `app.js` (form, messages, PDF). Iframe embedding per the calculators skill, keeping folder `tapering-calculator` and shortcode `tapering_calculator`. Problems now listed beside the form with the fields marked (no pop-ups); also checked before the PDF (v1.0 made a PDF from incomplete steps without warning); "Add at least one taper step" when there are none; a clear message if jsPDF fails to load. Each calculator type keeps its own steps when switching. PDF: same layout, page number now on every page (v1.0 only numbered the last). The Add/Calculate button colours that v1.0's CSS intended now apply. v1.0 moved to `archive/`. `.gitignore` for `dist/`. | Engine tests 21/21, page tests 13/13 (Playwright, Chromium). Reference cases A–F identical to v1.0. Mock WordPress page on a second origin with hostile theme styles (red labels, orange buttons): no style leakage either way, iframe height equals the document height at 1280 and 375 px, grows with steps (1204 → 2164 px) and shrinks back, no console errors. Real jsPDF 2.5.1 (from npm) produced the PDF inside the iframe. Zip built with `make-zip.ps1`: no warnings. |
| 4 | 15 Dec 2026 | **v1.2** | **Phase 2.** Dose checks against a new "Tablets can be split into" setting (whole, halves by default, quarters): refused doses name the tablet fraction and the nearest doses that can be given (v1.0 accepted 0.34 of a 10 mg tablet). Sig rewritten: "Take 1½ tablets (7.5 mg) once a day for 5 days, then …", with ½ ¼ ¾, mg doses, "at night", times of day in day order; variable strength reads "1 × 20 mg tablet" or "½ of a 15 mg tablet". Totals read "105 × 5 mg tablets", strengths sorted; when tablets are split, a note gives the total if the rest of a split tablet is thrown away. Stricter checks: no zero or negative values, whole days and times a day, a dose-time step needs at least one pair and no repeated time; results from earlier inputs are cleared when a check fails. Warnings (results still shown): a daily dose higher than the step before; more than 4 times a day. PDF rows use the same wording ("40 mg (8 × 5 mg tablets)", "once a day", "Morning"); dose column header now "Dose". | Engine tests 34/34, page tests 17/17. Reference cases A, B, C, F: same quantities, durations and dates as v1.0, new wording; D and E refused (docs/REFERENCE-CASES.md, v1.2 section). Mock WordPress page at 1280 and 375 px: height follows content, no console errors. Real jsPDF: PDF text extracted with pdftotext shows ½ and × correctly. `make-zip.ps1`: no warnings. |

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

## Verification (current, v1.2)

- **Engine tests** (`tests/test.html`): 34/34 pass. They cover reference cases A–F, tablet-piece checks (whole, halves, quarters, nearest doses, decimal strengths without rounding errors, per-pair and per-step strengths), every final-table check, warnings, quantities (kept and thrown away, singular, strength order), wording (fractions, variable strength below one tablet, time-of-day order) and dates (month and leap-year ends, NZ daylight saving).
- **Page tests** (`tests/app-test.html`): 17/17 pass. They drive the real form: reference cases A–D and F, the splitting setting, warnings shown without blocking, results cleared after a refused input, a dose-time step without pairs, messages and field marking, mode switching, labels, the PDF's content, PDF blocked when incomplete, version markers.
- **Mock WordPress page** (second origin, clashing theme styles): height handshake works at 1280 and 375 px; no console errors. Real jsPDF output checked as text: ½ and × print correctly.
- **Package**: `make-zip.ps1` reports no warnings.

**Not verified:** the real theme, iOS Safari, a real upload, opening the PDF on a phone. Tests were run in the cloud session (Chromium), not yet on Jeremy's PC.

**Known limitations:** one splitting setting applies to every tablet in the taper (per-product settings come with formulations in Phase 3); no liquids yet; jsPDF still loads from cdnjs (removed in Phase 6); the PDF still has one row per day.

## Open items for Jeremy

1. **Optional: upload v1.2** (`tapering-calculator-v1.2.zip`; it replaces v1.1, which doesn't need uploading). Dashboard → Calculators → Installed calculators → choose the zip → under **This zip is for** pick **Update** for the tapering calculator → Upload → clear the page and CDN cache. Then check the /tapering/ page: the whole calculator shows with no inner scrollbar, and the PDF downloads. If anything is wrong: the row's **Versions → Restore**.
2. **Check the default:** tablets can be split into **halves** unless the prescriber changes it. Say if you'd rather the default were whole tablets or quarters.
