# Medication Tapering Calculator: completion log

Update this file at the end of **every** iteration: the status block, the phase checklist, a new row in the iteration log, the verification section and the open items. The plan it tracks is [`IMPROVEMENT-PLAN.md`](IMPROVEMENT-PLAN.md).

---

## Status

| | |
|---|---|
| **Current repo version** | **v1.1** (15 Dec 2026): same calculations as v1.0, restructured into the repo root, iframe embedding. v1.0 is in `archive/Tapering - Triple (v1.0)/`. |
| **Live version** | `Tapering - Triple`, confirmed from the dashboard download on 15 Dec 2026: same JavaScript, older CSS (no footer styles), `index.html` without the local asset lines. Snapshot in `archive/live-server-2026-12-15/`. |
| **Plugin folder / shortcode** | `tapering-calculator` / `[tapering_calculator]` (legacy built-in entry; no `calculator.json`) |
| **Current phase** | Phase 1 done (v1.1 built, tested, packaged; **not yet uploaded**). Phase 2 (correctness, v1.2) next. |
| **Last updated** | 15 Dec 2026 |
| **Package** | `tapering-calculator-v1.1.zip` in the project files (from `dist/`, which git ignores). 12167 bytes, 8 files, SHA-256 `dcb5aa9cc122a51170128a35b5db51292b1d41f04452693811c2e7ba2826fa8b`. Built with the skill's `make-zip.ps1` (PowerShell 7 in the cloud session), no warnings. |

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
- [ ] Deliverability check (tablet fractions, liquid volume)
- [ ] Sig formatted in every mode (no raw fractions)
- [ ] Quantities count broken-tablet waste
- [ ] Final-table validation (blank, zero, negative, deleted steps)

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

## Verification (current, v1.1)

- **Engine tests** (`tests/test.html`): 21/21 pass. They include reference cases A–F (exact v1.0 outputs), validation per field, date handling (month and leap-year ends, NZ daylight-saving change) and time-dose rows.
- **Page tests** (`tests/app-test.html`): 13/13 pass. They drive the real form: reference cases A, B, C and F, messages and field marking, no pop-ups, mode switching keeps steps, label/field links, the PDF's content (through a recording stand-in for jsPDF), PDF blocked when incomplete, More Info toggle, version markers.
- **Mock WordPress page** (second origin, theme styles that would clash): height handshake works at 1280 and 375 px, grows and shrinks; no leakage; no console errors; real jsPDF download works.
- **Package**: `make-zip.ps1` reports no warnings.

**Not verified:** the real theme, iOS Safari, a real upload, printing or opening the PDF on a phone. Tests were run in the cloud session (Chromium); not yet run on Jeremy's PC.

**Known limitations (v1.0 behaviour kept on purpose until Phase 2):** fractions of a tablet that cannot be cut are accepted (case D); the variable-strength sig prints unrounded counts (case E); quantities ignore broken-tablet waste. jsPDF still loads from cdnjs (removed in Phase 6).

## Open items for Jeremy

1. **Optional: upload v1.1** (`tapering-calculator-v1.1.zip`). Dashboard → Calculators → Installed calculators → choose the zip → under **This zip is for** pick **Update** for the tapering calculator → Upload → clear the page and CDN cache. Then check the /tapering/ page: the whole calculator shows with no inner scrollbar, and the PDF downloads. If anything is wrong: the row's **Versions → Restore**. Or wait and upload after Phase 2.
