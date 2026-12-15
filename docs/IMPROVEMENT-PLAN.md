# Medication Tapering Calculator: improvement plan

**Written:** 15 Dec 2026 (planning only; nothing in this plan has been built yet)
**Progress is tracked in:** [`COMPLETION.md`](COMPLETION.md), updated after every iteration.
**Live page:** https://www.jackofallorgans.com/tapering/ (shortcode `[tapering_calculator]`, plugin folder `tapering-calculator`, served from the plugin's built-in legacy list, so it has no `calculator.json` yet).

---

## 1. Where things stand

### 1.1 Which folder is live

The repo has four folders. **`Tapering - Triple` is the live version.**

| Folder | What it is | Evidence |
|---|---|---|
| `Tapering - Triple` | Standard, time-dose pairs and variable-strength modes in one page, with PDF download | The live page shows exactly these three "Calculator Type" options, the PDF box and the same labels. It is the only folder changed after Nov 2023 (last commit "Bug fixes", 30 Nov 2025). `E:\Github\Tapering\Tapering - Triple` on Jeremy's PC is byte-identical to the repo copy. |
| `Tapering - Dual` | Earlier two-mode version (standard + time-dose pairs) with PDF | Superseded by Triple (Nov 2023). |
| `Tapering - Standard` | First single-mode version | Superseded. |
| `Tapering - Dose Time Pairs` | First time-dose version | Superseded. |

**Confirmed 15 Dec 2026** from the dashboard download (snapshot in `archive/live-server-2026-12-15/`). The server folder holds `index.html`, `styles.css` and `script.js`:
- `script.js` is byte-identical to `Tapering - Triple/src/tapering.js`.
- `styles.css` is the 19 Nov 2023 version: it lacks the `#calc_source` footer styles added to the repo later, so the "Calculator written by" line is unstyled on the live page.
- `index.html` is the repo's `tapering.html` minus the two local `<link>`/`<script>` lines (the plugin enqueues the CSS and JS). It is still a **full HTML document** (`<html>`, `<head>`, `<body>`) inserted into the WordPress page, which is invalid nesting that browsers tolerate. It loads jsPDF from cdnjs.
- The disclaimer and copyright on the live page come from the theme, not the calculator.

### 1.2 What the current calculator does well

- Three useful modes: one strength with N doses a day; different doses at different times of day; a different tablet strength at each step.
- Works out total tablets (per strength), total duration and a sig.
- Dated PDF schedule with an optional medicine name.
- Simple and fast for a short prednisone taper.

### 1.3 Problems found reading the code (`Tapering - Triple/src/tapering.js`, 631 lines)

**Clinical correctness**
1. **No check that a dose can be given.** 7.5 mg from a 5 mg tablet gives "1.5 tablets", fine, but 3.4 mg from a 10 mg tablet gives "0.34 tablets" with no warning. Nothing restricts doses to whole, half or quarter tablets, or to liquid volumes a syringe can measure.
2. **Variable-strength sig prints raw fractions** (`tabletsPerDose` is not formatted), e.g. "0.3333333333333333 5mg tablet(s)".
3. **Totals ignore broken tablets.** Halves and quarters waste tablets, and a half-tablet left over at the end of one step cannot always be used in the next. The quantity is a simple `ceil` of the sum.
4. **No hyperbolic or percentage taper at all.** Every step is typed by hand; there is no help for the long low-dose tail that chapter 46 describes.
5. **No liquid formulations**, which chapter 46 says the final steps of an SSRI taper often need.
6. **No clinical guidance or sources** on the page: no withdrawal versus relapse advice, no "go back a step" instruction, no steroid adrenal-suppression warning, no version or revision date.

**Usability**
7. Six `alert()` pop-ups for validation; no inline messages showing which field is wrong.
8. Changing "Calculator Type" silently deletes every step already entered.
9. The sig uses "tablet(s)", "Take ... then ..." joined with semicolons; no NZ-style plain wording.
10. The PDF has **one row per dose per day**. A 6-month hyperbolic taper is 180+ rows (several pages); time-dose pairs multiply that. A patient needs a short table of date ranges, and ideally a tick-off calendar.
11. Nothing to copy into the clinical record.
12. No mobile layout check; inputs are full-width blocks.

**Engineering and site integration**
13. **CSS is unscoped**: rules for `label`, `form`, `input[type=number]` and so on apply to the whole WordPress page, and the theme's CSS applies to the calculator.
14. **jsPDF loads from cdnjs**, the only network call. It breaks if the CDN is blocked (some DHB/Te Whatu Ora networks), and it means the page is not fully offline-safe.
15. Logic, DOM reads and PDF drawing are mixed in single functions, so nothing can be unit-tested. No tests exist.
16. No version markers, no `?v=` cache-busting, no `calculator.json`.
17. Inline `onclick` handlers and global variables; step IDs never reused, so loops run over deleted steps.
18. Four near-duplicate folders, a one-paragraph README, no changelog.

---

## 2. Lessons carried over from the Antidepressant Switch Planner

The planner (`E:\Github\Antidepressant-calculator`, v1.24, 20 audit rounds, 408 rule tests + 332 page tests) set the pattern this calculator should follow.

| Lesson | How it applies here |
|---|---|
| **Iframe embedding with the frame-height handshake** (decided, D2) (`wordpress.html`, `frame-height.js`, `wordpress-embed.js`, `calculator.json`, `alignwide`) | Fixes the CSS leakage both ways and lets one `index.html` run locally and on the site. Keep the folder `tapering-calculator` and shortcode `tapering_calculator` so the existing page keeps working. |
| **Pure logic separated from the page** (`rules.js` data, `plan.js` pure functions, `app.js` UI) | `taper-engine.js` (pure: build steps, check deliverability, count quantities, dates), `products.js` (formulations and presets with sources), `app.js` (UI, note, handout). |
| **Browser-run tests** (`tests/test.html`, `tests/app-test.html`, run through `preview.ps1`; no Node on the PC) | Same: engine tests and page tests that open in the browser. |
| **Doses must be makeable from real products** (NZ products, break-line facts from data sheets, half-tablet tick) | Core feature: every dose is checked against the chosen formulation (whole / half / quarter tablets, liquid volume to 0.1 mL, or "compounded/other: as labelled"). |
| **Halving / hyperbolic tapers** (v1.13, v1.24: Horowitz & Taylor, NICE NG222, low certainty) | Built in as a generator, with the evidence level stated. |
| **Prescriber autonomy** (v1.8 decision: no specialist gating) | Generators suggest; the prescriber edits freely. Hard blocks only for things that cannot be dispensed or printed. Unusual choices are flagged and recorded in the note, not refused. |
| **Show the source and the version of each rule** | Every preset names its source, edition and date read. Footer shows version and revision date. |
| **Printable patient handout + clinical note** (v1.23 A4 print layout) | Replace the per-day PDF with a print stylesheet handout grouped by date range, plus an optional calendar page (multi-page is fine, D3). Removes the jsPDF CDN call. |
| **Patient data stays in the browser** | Keep: no network calls, no storage, said on the page. |
| **Version everywhere + completion report + independent audits** | Version comment, `<title>`, footer, every `?v=`, `wordpress.html`; `COMPLETION.md` updated each iteration; an audit round after each feature phase. |
| **Edge cases found by audits were mostly about the final table, not the generator** | Always validate the *final edited table*, never only the generated one. |

---

## 3. What chapter 46 adds (Aiken, *Difficult to Treat Depression: A Carlat Guide*, ch. 46)

- **Two stages for an SSRI taper:**
  1. Linear reductions (e.g. 5–10 mg) down to the minimum effective dose, every 2–4 weeks (longer after past withdrawal or long treatment). The main risk at this stage is relapse, not withdrawal.
  2. Assess baseline symptoms, drop to the first tapering dose for **one month** and reassess, then the **long-tail taper**: at least 2 weeks per step, about 4 weeks on average. Patients with withdrawal do better with **smaller steps rather than longer gaps**.
- **Table 46-1** gives tapering doses and liquid volumes for citalopram, escitalopram, fluoxetine, fluvoxamine, paroxetine and sertraline (e.g. citalopram 20 → 10 → 5 → 3.4 → 2.3 → 1.5 → 0.8 → 0.4 mg → stop; escitalopram 1 mg/mL liquid 5 → 2.7 → 1.7 → 1.2 → 0.7 → 0.4 → 0.2 mL). The minimum dose corresponds to about 80% serotonin transporter occupancy.
- **Withdrawal versus relapse:** withdrawal starts within days of a missed dose or reduction, peaks within a week and improves quickly when the dose goes back up; relapse comes on gradually, weeks later, and improves slowly.
- Switching within the class (staying on another SSRI/SNRI): withdrawal is rare; taper over 4–8 weeks. Bupropion 2–8 weeks; mirtazapine 2–4 weeks; buspirone a few weeks.
- Chapter 47 (benzodiazepines): reduce 5–25% every 2–4 weeks, larger steps first and smaller towards the end, with duration-based total taper lengths (under 2 months on it: 1 week; over 3 years: 6 months or longer).

**Design consequence:** the calculator needs a *generic* hyperbolic engine (reduce by a fixed percentage of the current dose, so steps shrink as the dose falls), plus *presets* that reproduce Table 46-1 for the six SSRIs, cross-checked against primary sources (Horowitz & Taylor, Lancet Psychiatry 2019; the Maudsley Deprescribing Guidelines 2024; NICE NG222). Table 46-1's numbers are facts with a citation; the page should credit the source rather than reproduce the book's layout.

---

## 4. Proposed design (target v2.0)

### 4.1 One schedule model instead of three modes

Each step is: **duration** + a list of **doses** (time of day, amount) + the **formulation** used. The three current modes become views of the same model:

- *Standard*: one formulation, N equal doses a day (times of day optional).
- *Time-dose*: different amounts at named times.
- *Variable strength*: formulation can change per step (e.g. 25 mg tablets, then 5 mg tablets, then 1 mg/mL liquid).

Switching view never deletes data; it only shows or hides columns.

### 4.2 Formulations and deliverability

- Formulation types: tablet (with "can halve" / "can quarter" ticks), capsule (whole only), liquid (mg/mL, measured to 0.1 mL by default), other/compounded (dose printed as mg "as labelled").
- A dose that cannot be given exactly is flagged at the step, with the nearest deliverable doses offered. Printing is blocked only when the handout would be wrong (e.g. 0.34 of a tablet).
- **Optional presets** for common NZ products (prednisone 1/2.5/5/20 mg, citalopram, escitalopram, fluoxetine incl. 20 mg dispersible, paroxetine, sertraline, venlafaxine, diazepam, etc.), with funded status and liquid availability checked against the Pharmac schedule on a stated date. Free entry always remains.

### 4.3 Taper generators (all produce an editable table)

1. **Fixed amount** (linear): reduce by X mg every N days down to a floor, then stop or hold. For short steroid tapers.
2. **Percentage of current dose** (hyperbolic / exponential): reduce by P% (e.g. 10–25%) every N days, rounded to deliverable doses, until a stop dose; optional faster linear phase down to a "switch to percentage" dose. Shows the number of steps and the end date before you accept it.
3. **Chapter 46 SSRI presets**: pick the medicine; the generator builds stage 1 (linear to the minimum dose), a 4-week reassessment step, then Table 46-1's tail at 2/4/6/8 weeks per step (default 4), with tablet or liquid volumes. Source shown beside the table.
4. **Steroid template**: linear reduction to around physiological dose (prednisone/prednisolone about 5 mg a day), then slower steps, with the adrenal insufficiency warning and sick-day rules per the 2024 ESE/Endocrine Society guideline on glucocorticoid-induced adrenal insufficiency (to be read and cited exactly in Phase 5). The tool does not decide whether a taper is needed; it states the guideline's thresholds.
5. Possibly later: **benzodiazepine template** from chapter 47 and the Maudsley guidelines.

### 4.4 Outputs

- **Summary table** on screen: step, dates, dose per time of day, formulation and how to take it (e.g. "half a 5 mg tablet"), days.
- **Quantities to prescribe**, per formulation, counting broken-tablet waste and liquid volume (mL, rounded up to bottles if the pack size is known), with optional extra days' supply.
- **Sig** in plain NZ prescription wording.
- **Clinical note** to copy: medicine, start dose, method and settings, source, quantities, review dates, any flagged choices.
- **Patient handout** (print stylesheet, A4; can run to several pages, with clean page breaks): date-range table, how to measure liquid doses, what withdrawal feels like and what to do (hold or go back to the last dose and contact us), plus optional tick-off calendar page.
- Optional: a small dose-over-time chart (dose and, for SSRI presets, approximate occupancy) to show the hyperbolic shape. Nice to have, not core.

### 4.5 Files (target layout)

```
/ (repo root = the calculator)
  index.html           full page, loaded inside the iframe
  wordpress.html       iframe wrapper (alignwide), {{calculator_url}}index.html?v=X
  calculator.json      name, shortcode tapering_calculator, html wordpress.html, jquery false
  styles.css           scoped, with print stylesheet
  products.js          formulations, presets, sources (data only)
  taper-engine.js      pure functions
  app.js               UI, note, handout
  frame-height.js / wordpress-embed.js   from the skill's assets
  tests/test.html      engine tests
  tests/app-test.html  page tests
  docs/                plan, completion log (never zipped)
  archive/             old Standard / Dual / Dose Time Pairs / Triple v1 (never zipped)
```

---

## 5. Phases

Version numbers in this table were targets; the versions actually released are in `COMPLETION.md`.

Each phase ends with: tests passing, `COMPLETION.md` updated (iteration log row, checklist, verification, open items), a version bump if anything shippable changed, and for feature phases an independent audit round.

| Phase | Goal | Main tasks | Done when |
|---|---|---|---|
| **0. Baseline** (done 15 Dec 2026) | Know exactly what is live and tidy the repo | Download the live `tapering-calculator` folder from the dashboard and diff it against `Tapering - Triple`. Move the old folders to `archive/` (D1). Rewrite README. Record the current behaviour with a few reference cases (prednisone 40 mg reducing 5 mg weekly; a time-dose case; a variable-strength case) to use as regression tests. | Live copy diffed and recorded; repo tidy; reference cases written down. |
| **1. Foundations (v1.1)** (done 15 Dec 2026) | Same features, safe structure | Split into `taper-engine.js` / `app.js`; scoped CSS; iframe pattern with `calculator.json` keeping folder and shortcode; version markers everywhere; browser tests for the existing behaviour; replace `alert()` with inline messages; keep data when switching mode. | Live page looks and behaves the same, embedded by iframe with no inner scroll, tests green. |
| **2. Correctness (v1.2)** (done 15 Dec 2026) | Fix the bugs in 1.3 | Deliverability check (tablet fractions, liquid volume); formatted sig in every mode; quantity counting with half-tablet waste; validation of the final table (no zero or negative values, no blank steps, total duration shown). | Each bug in 1.3 has a test that failed before and passes now. |
| **3. Unified schedule + formulations** (done 15 Dec 2026: 3a v1.3, 3b presets v1.4) | One model, any formulation per step | Section 4.1 and 4.2; liquid and capsule support; per-step formulation; product presets with Pharmac check date. | A taper can go 20 mg tabs → 5 mg tabs → liquid in one table and print correctly. |
| **4. Generators** (done 15 Dec 2026, v1.5; primary-source cross-check still open) | Help build the long tail | Fixed-amount and percentage generators; chapter 46 SSRI presets cross-checked against Horowitz & Taylor / Maudsley; preview before accepting; everything stays editable. | Presets reproduce Table 46-1 exactly (tested); percentage generator never rises, never skips below the floor, always deliverable. |
| **5. Clinical content** (done 15 Dec 2026, v1.6) | Guidance and provenance on the page | Withdrawal vs relapse box; "hold or go back" advice; steroid adrenal insufficiency warning and sick-day rules from the 2024 ESE/ES guideline; sources panel with versions and dates; independent-tool notice; privacy line; footer with version and revision date. | Every clinical statement on the page has a cited source with a date. |
| **6. Outputs** (done 15 Dec 2026, v1.7; chart not done) | What the prescriber and patient take away | Clinical note; printable handout with date ranges and calendar option (multi-page allowed, clean page breaks); drop jsPDF (D3); optional chart. | Handout prints cleanly on A4 for a long taper (header repeats, no step split across pages); no network calls (checked in the network panel). |
| **7. Polish and release** (done in the repo 15 Dec 2026, v1.8; upload is Jeremy's) | Ship it | 375px mobile check; preview through `preview.ps1` (height grows and shrinks); package with `make-zip.ps1 -Folder tapering-calculator`; hand over upload steps; audit round; live check after upload. | Zip handed over, live page checked. |
| **Extension: more medicines** (done in the repo 15 Dec 2026, v1.9) | Jeremy's request after phase 7 | Amitriptyline, nortriptyline, gabapentin and pregabalin presets with builder settings; doses split across the day; weekly reduction limit flag; guidance from bpac 2024 and NHS SPS. | Tests pass; zip handed over. |
| **Extension: combined strengths** (done in the repo 15 Dec 2026, v2.0) | Jeremy said yes to combining strengths | A dose may use several tablet or capsule strengths with the fewest pieces; steps and all generators; sig, quantities, handout and note name every strength. | Tests pass; zip handed over. |
| **Safety release** (done in the repo 16 Dec 2026, v2.1) | External audit of v1.5 | One medicine per taper; exact starting dose; largest cut with compounded fallback and accepted cautions; exact endpoints; step limit; stale results; handout names the medicine on every page; 0.125 mg. | Tests pass; zip handed over. |
| **Second safety release** (done in the repo 16 Dec 2026, v2.2) | External audit of v2.1 | Medicine required on every product and matched as a whole word; sick-day advice for steroids only; final action (stop, keep until reviewed, review before reducing) in sig, note and handout; hold never crosses 5 mg; steroid intervals 7 to 28 days; rolling 7-day limit; SSRI exact start; compounded description checked. | Tests pass; zip handed over. |

Phases 1–2 could ship on their own as a safe update before the bigger work.

---

## 6. Decisions (answered by Jeremy, 15 Dec 2026)

| # | Question | Decision |
|---|---|---|
| D1 | Old folders (Standard, Dual, Dose Time Pairs) | **Archive**: move to `archive/` (never zipped). |
| D2 | Inline embedding or iframe? | **Iframe**, following the jackofallorgans-calculators skill (Medical Calculators plugin conventions: `calculator.json`, `wordpress.html`, frame-height handshake, `preview.ps1`, `make-zip.ps1`). Same folder `tapering-calculator` and shortcode `tapering_calculator`. |
| D3 | jsPDF or printable handout? | **Printable handout** (print stylesheet; browsers save as PDF). jsPDF and its CDN call are removed. **More than one page is fine**: no one-page limit, but it should paginate cleanly (repeat the table header, avoid splitting a step across pages). |
| D4 | Scope of drug-specific content | **Agreed**: generic engine + chapter 46 SSRI presets + prednisone template first; others later. |
| D5 | NZ product presets | **Agreed**: optional presets with a Pharmac check date; free entry always available. |
| D6 | Table 46-1 or primary sources? | **Agreed**: derive from Horowitz & Taylor / Maudsley, cross-check against Table 46-1, cite both. |
| D7 | Medsafe WAND notification | **Not notified** as a medical device. Recorded as a fact; no work planned on it. Keep wording that frames the tool as a guide that the prescriber checks. |

## 7. Risks

- **Over-reach:** a generator that looks authoritative. Mitigation: generators label themselves as suggestions with their evidence level; the final table is the prescriber's.
- **Liquid availability in NZ** may not match the US-based Table 46-1 (some liquids are unfunded or unavailable). Mitigation: Pharmac check in Phase 3; "compounded/other" option.
- **Rounding** small doses (0.2 mL of 1 mg/mL) is at the edge of what a syringe measures. Mitigation: configurable measuring precision and a warning below 0.2 mL.
- **Theme conflicts** cannot be fully shown by the mock page; check the live page after each upload.

## 8. Sources consulted for this plan

- Aiken C. *Difficult to Treat Depression: A Carlat Guide*, chapter 46 (Deprescribing Extra Antidepressants) and chapter 47 (supplied by Jeremy).
- Horowitz MA, Taylor D. Tapering of SSRI treatment to mitigate withdrawal symptoms. *Lancet Psychiatry* 2019;6:538–546.
- Horowitz MA, Taylor D. *The Maudsley Deprescribing Guidelines* (Wiley, 2024).
- NICE NG222, Depression in adults (2022), 1.4 stopping antidepressants.
- Beuschlein F et al. ESE/Endocrine Society joint clinical practice guideline: diagnosis and therapy of glucocorticoid-induced adrenal insufficiency. *Eur J Endocrinol* 2024;190(5):G25 ([OUP](https://academic.oup.com/ejendo/article/190/5/G25/7663654), [Endocrine Society](https://www.endocrine.org/clinical-practice-guidelines/glucocorticoid-induced-adrenal-insufficiency)). To be read in full before Phase 5.
- Antidepressant Switch Planner v1.24 completion report and code (`E:\Github\Antidepressant-calculator`).
- jackofallorgans-calculators skill (Medical Calculators plugin v2.1 conventions).
