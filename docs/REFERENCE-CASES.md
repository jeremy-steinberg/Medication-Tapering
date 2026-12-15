# Reference cases (v1.0 baseline)

Captured on 15 Dec 2026 from `Tapering - Triple` (identical JavaScript to the live server copy) with `tools/capture-reference-cases.cjs`. Start date 4 Jan 2027. These record what the calculator **does now**, bugs included, so later versions can be checked against them. Cases A–C should keep the same quantities and dates after the restructure (Phase 1); D–F document bugs that Phase 2 must fix.

No `alert()` fired in any case: the current validation accepted all of them.

## A. Standard: prednisone 5 mg tablets, 40 mg reducing by 10 mg every 5 days

**Input:** tablet strength 5 mg; steps [[40, 1, 5], [30, 1, 5], [20, 1, 5], [10, 1, 5], [5, 1, 5]]

| Output | Value |
|---|---|
| Total tablets | 105 |
| Total duration | 25 days |
| Sig | Take 8 tablet(s) once a day for 5 days; then 6 tablet(s) once a day for 5 days; then 4 tablet(s) once a day for 5 days; then 2 tablet(s) once a day for 5 days; then 1 tablet(s) once a day for 5 days |
| Schedule rows | 25 |
| First row | 04-01-2027: 40mg (8 x 5mg tablets), 1 time |
| Last row | 28-01-2027: 5mg (1 x 5mg tablet), 1 time |

Correct. Wording to improve: "tablet(s)", "1 time per day" in the PDF.

## B. Time-dose pairs: 5 mg tablets, morning and night doses

**Input:** tablet strength 5 mg; steps [{"d": 7, "p": [[10, "morning"], [5, "night"]]}, {"d": 7, "p": [[5, "morning"], [2.5, "night"]]}, {"d": 7, "p": [[2.5, "morning"]]}]

| Output | Value |
|---|---|
| Total tablets | 35 |
| Total duration | 21 days |
| Sig | Take 2 tablet(s) in the morning and 1 tablet(s) in the night for 7 days; then 1 tablet(s) in the morning and 0.5 tablet(s) in the night for 7 days; then 0.5 tablet(s) in the morning for 7 days |
| Schedule rows | 35 |
| First row | 04-01-2027: 10mg (2 x 5mg tablets), morning |
| Last row | 24-01-2027: 2.5mg (0.5 x 5mg tablets), morning |

Quantity correct (21 + 10.5 + 3.5 = 35). Wording: "in the night"; the schedule has one row per dose per day (35 rows for 21 days).

## C. Variable strength: 20 mg, then 10 mg, then 5 mg, then 1 mg tablets

**Input:** steps [[20, 20, 1, 14], [10, 10, 1, 14], [5, 5, 1, 14], [1, 2, 1, 14]]

| Output | Value |
|---|---|
| Total tablets | 28 tablet(s) of 1mg; 14 tablet(s) of 5mg; 14 tablet(s) of 10mg; 14 tablet(s) of 20mg |
| Total duration | 56 days |
| Sig | Take 1 20mg tablet(s) once a day for 14 days; then 1 10mg tablet(s) once a day for 14 days; then 1 5mg tablet(s) once a day for 14 days; then 2 1mg tablet(s) once a day for 14 days |
| Schedule rows | 56 |
| First row | 04-01-2027: 20mg (1 x 20mg tablet), 1 time |
| Last row | 28-02-2027: 2mg (2 x 1mg tablets), 1 time |

Correct. Wording: "Take 1 20mg tablet(s)" reads badly.

## D. Bug: dose that cannot be given (3.4 mg from 10 mg tablets)

**Input:** tablet strength 10 mg; steps [[3.4, 1, 14]]

| Output | Value |
|---|---|
| Total tablets | 5 |
| Total duration | 14 days |
| Sig | Take 0.34 tablet(s) once a day for 14 days |
| Schedule rows | 14 |
| First row | 04-01-2027: 3.4mg (0.34 x 10mg tablets), 1 time |
| Last row | 17-01-2027: 3.4mg (0.34 x 10mg tablets), 1 time |

**Expected after Phase 2:** flagged as not deliverable (0.34 of a 10 mg tablet); nearest deliverable doses offered (2.5 mg as a quarter, 5 mg as a half, or a different formulation). The quantity of 5 tablets assumes fractions that cannot be cut.

## E. Bug: raw fraction in variable-strength sig (5 mg from 15 mg tablets)

**Input:** steps [[15, 5, 1, 7]]

| Output | Value |
|---|---|
| Total tablets | 3 tablet(s) of 15mg |
| Total duration | 7 days |
| Sig | Take 0.3333333333333333 15mg tablet(s) once a day for 7 days |
| Schedule rows | 7 |
| First row | 04-01-2027: 5mg (0.33 x 15mg tablets), 1 time |
| Last row | 10-01-2027: 5mg (0.33 x 15mg tablets), 1 time |

**Expected after Phase 2:** sig formatted, and a third of a tablet flagged as not deliverable. The quantity (3 tablets) assumes thirds can be cut.

## F. Deleted middle step (standard, 5 mg tablets: 10, [removed 7.5], 5 mg twice a day)

**Input:** tablet strength 5 mg; steps [[10, 2, 7], [7.5, 2, 7], [5, 2, 7]]; then step 2 removed

| Output | Value |
|---|---|
| Total tablets | 42 |
| Total duration | 14 days |
| Sig | Take 2 tablet(s) twice a day for 7 days; then 1 tablet(s) twice a day for 7 days |
| Schedule rows | 14 |
| First row | 04-01-2027: 10mg (2 x 5mg tablets), 2 times |
| Last row | 17-01-2027: 5mg (1 x 5mg tablet), 2 times |

Current behaviour is correct (the removed step is skipped). Keep as a regression test for the step-ID handling.

---

# v1.2 results for the same cases (15 Dec 2026)

Tablets may be split into halves (the default). Quantities, durations and dates are unchanged from v1.0 for A, B, C and F; the wording is new. Checked by `tests/test.html` and `tests/app-test.html`.

| Case | v1.2 total | v1.2 sig |
|---|---|---|
| A | 105 × 5 mg tablets | Take 8 tablets (40 mg) once a day for 5 days, then 6 tablets (30 mg) once a day for 5 days, then 4 tablets (20 mg) once a day for 5 days, then 2 tablets (10 mg) once a day for 5 days, then 1 tablet (5 mg) once a day for 5 days |
| B | 35 × 5 mg tablets (42 if the rest of a split tablet is thrown away) | Take 2 tablets (10 mg) in the morning and 1 tablet (5 mg) at night for 7 days, then 1 tablet (5 mg) in the morning and ½ tablet (2.5 mg) at night for 7 days, then ½ tablet (2.5 mg) in the morning for 7 days |
| C | 28 × 1 mg tablets, 14 × 5 mg tablets, 14 × 10 mg tablets, 14 × 20 mg tablets | Take 1 × 20 mg tablet (20 mg) once a day for 14 days, then 1 × 10 mg tablet (10 mg) once a day for 14 days, then 1 × 5 mg tablet (5 mg) once a day for 14 days, then 2 × 1 mg tablets (2 mg) once a day for 14 days |
| D | refused | "Step 1: 3.4 mg is 0.34 of a 10 mg tablet, which can't be given with halves. Nearest doses that can be given: 5 mg. Or allow quarter tablets, or use another tablet strength (Variable Strength Taper)." |
| E | refused | "Step 1: 5 mg is 0.33 of a 15 mg tablet, which can't be given with halves. Nearest doses that can be given: 7.5 mg. …" |
| F | 42 × 5 mg tablets | Take 2 tablets (10 mg) twice a day for 7 days, then 1 tablet (5 mg) twice a day for 7 days |

Schedule rows now read, for example, "40 mg (8 × 5 mg tablets)" with "once a day", and time-dose rows are in day order with capitalised times ("Morning", "Night").

## v1.3 note

From v1.3 the cases are entered as products and a dosing style (A, B, D, F: one tablet product; C: four tablet products; B: set times of day). Results are the same as v1.2, except that case C's totals follow the order of the products list: "14 × 20 mg tablets, 14 × 10 mg tablets, 14 × 5 mg tablets, 28 × 1 mg tablets". D's message now ends "Or allow smaller pieces for this product, or add another product for this step."
