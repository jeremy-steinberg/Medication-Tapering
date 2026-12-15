# Medication Tapering Calculator: completion log

Update this file at the end of **every** iteration: the status block, the phase checklist, a new row in the iteration log, the verification section and the open items. The plan it tracks is [`IMPROVEMENT-PLAN.md`](IMPROVEMENT-PLAN.md).

---

## Status

| | |
|---|---|
| **Current repo version** | v1.0 (the `Tapering - Triple` code as of commit `8cbbffc`, 30 Nov 2025; no version markers yet) |
| **Live version** | `Tapering - Triple`, confirmed from the dashboard download on 15 Dec 2026: same JavaScript, older CSS (no footer styles), `index.html` without the local asset lines. Snapshot in `archive/live-server-2026-12-15/`. |
| **Plugin folder / shortcode** | `tapering-calculator` / `[tapering_calculator]` (legacy built-in entry; no `calculator.json`) |
| **Current phase** | Phase 0 done. Phase 1 (foundations, v1.1) next. |
| **Last updated** | 15 Dec 2026 |
| **Package** | none yet |

## Phase checklist

Status key: `[ ]` not started, `[~]` in progress, `[x]` done, `[-]` dropped (say why in the log).

### Phase 0: Baseline
- [x] Download the live `tapering-calculator` folder from the dashboard; diff against `Tapering - Triple`; record differences (see Status and plan 1.1)
- [x] Old folders moved to `archive/` (D1); live snapshot kept in `archive/live-server-2026-12-15/`
- [x] README rewritten
- [x] Reference cases captured from the running v1.0 code: `docs/REFERENCE-CASES.md` (A–C normal, D–F bugs), script `tools/capture-reference-cases.cjs`

### Phase 1: Foundations (v1.1)
- [ ] `taper-engine.js` (pure) / `app.js` (UI) split
- [ ] Scoped CSS
- [ ] Iframe pattern: `index.html`, `wordpress.html`, `calculator.json` (folder and shortcode unchanged), `frame-height.js`, `wordpress-embed.js`
- [ ] Version markers in every place (comment, title, footer, `?v=`, wrapper)
- [ ] `tests/test.html` covering current behaviour
- [ ] Inline validation messages instead of `alert()`
- [ ] Changing mode keeps entered steps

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

## Verification (current)

- Tests: none in the calculator yet. Reference outputs for 6 cases captured with Playwright (`tools/capture-reference-cases.cjs`); a second run gave identical results.
- Mock WordPress preview: not run.
- Live page: text checked on 15 Dec 2026 (three modes, PDF box present).

**Not verified:** server files, real theme, iOS Safari, printing.

## Open items for Jeremy

1. Nothing needed for Phase 1 to start.
