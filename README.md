# Medication Tapering Calculator

A web tool that helps prescribers build a tapering schedule: for example a prednisone wean, or a slow hyperbolic taper off an antidepressant. It works out the steps, total quantities to prescribe, a sig, and a dated schedule for the patient.

Live at https://www.jackofallorgans.com/tapering/ (shortcode `[tapering_calculator]`, served by the Medical Calculators WordPress plugin from the folder `tapering-calculator`).

## Repository layout

| Path | What it is |
|---|---|
| `Tapering - Triple/` | **The current calculator (v1.0)**: standard, time-dose pairs and variable-strength modes, with a PDF schedule. Its JavaScript is identical to the live server copy. To be restructured into the repo root in Phase 1. |
| `docs/IMPROVEMENT-PLAN.md` | The plan for v2.0: problems found, design, phases and decisions. |
| `docs/COMPLETION.md` | Progress log, updated after every iteration. |
| `docs/REFERENCE-CASES.md` | v1.0 outputs for a set of reference inputs, used as regression checks. |
| `tools/` | Helper scripts that are not part of the calculator (never uploaded). |
| `archive/` | Superseded versions (Standard, Dual, Dose Time Pairs) and a snapshot of the live server folder taken 15 Dec 2026. Kept for reference only. |

## Updating the live site

The site's calculators are uploaded as a zip through **Calculators → Installed calculators** in the WordPress dashboard. See `docs/IMPROVEMENT-PLAN.md` for the packaging steps that will apply from v1.1.

## Disclaimer

A guide for prescribers, not a substitute for clinical judgement. Check every schedule before prescribing.
