# Medication Tapering Calculator

A web tool that helps prescribers build a tapering schedule: for example a prednisone wean, a slow hyperbolic taper off an antidepressant, or a gabapentin or pregabalin taper split across the day. It works out the steps, total quantities to prescribe, a sig, and a dated schedule for the patient.

Live at https://www.jackofallorgans.com/tapering/ (shortcode `[tapering_calculator]`, served by the Medical Calculators WordPress plugin from the folder `tapering-calculator`).

## Repository layout

| Path | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js` | The calculator page: form, results, printable handout and clinical note. Runs inside an iframe on the site; no external scripts. |
| `taper-engine.js` | Calculations: pure functions, no page access. |
| `products.js` | Optional NZ product presets by generic name (no brands), each with its source and check date (data only). |
| `generators.js` | "Build a taper": linear, percentage (hyperbolic), chapter 46 SSRI and ESE/ES 2024 steroid generators (pure functions, with Table 46-1); linear and percentage can split each day's dose across set times; all can combine strengths in one dose. |
| `wordpress.html`, `calculator.json`, `frame-height.js`, `wordpress-embed.js` | Website embedding (Medical Calculators plugin, iframe pattern with the frame-height handshake). |
| `tests/test.html`, `tests/app-test.html` | Engine tests and page tests. Open them over http (see below). |
| `docs/IMPROVEMENT-PLAN.md` | The plan for v2.0: problems found, design, phases and decisions. |
| `docs/COMPLETION.md` | Progress log, updated after every iteration. |
| `docs/REFERENCE-CASES.md` | v1.0 outputs for a set of reference inputs, used as regression checks. |
| `tools/` | Helper scripts that are not part of the calculator (never uploaded). |
| `archive/` | Superseded versions, including v1.0 (`Tapering - Triple (v1.0)`), and a snapshot of the live server folder taken 15 Dec 2026. Never uploaded. |

## Running the tests

Serve the repo folder (for example with the jackofallorgans-calculators skill's `preview.ps1`, which uses port 8811) and open `http://localhost:8811/tests/test.html` and `http://localhost:8811/tests/app-test.html`. Both show a pass count at the top.

## Updating the live site

Package with the skill's script, leaving out the archive and docs:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -Command "& '<skill>\scripts\make-zip.ps1' -Source E:\Github\Tapering -Folder tapering-calculator -Exclude @('archive/*','docs/*','README.md')"
```

Then in the WordPress dashboard: **Calculators → Installed calculators**, choose `dist\tapering-calculator.zip`, under **This zip is for** pick **Update** for the existing `tapering-calculator` row, Upload, and clear the page/CDN cache. **Versions → Restore** on that row puts the previous files back.

When releasing, bump the version in: the comment at the top of `index.html`, its `<title>`, the footer, every `?v=` in `index.html`, `wordpress.html`, and the headers of `app.js`, `taper-engine.js`, `products.js`, `generators.js` and `styles.css`.

## Disclaimer

A guide for prescribers, not a substitute for clinical judgement. Check every schedule before prescribing.
