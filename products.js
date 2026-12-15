// Medication Tapering Calculator v1.7: optional NZ product presets (data only).
// Choosing a preset fills in product rows; everything stays editable and free entry is always
// available. Products are named by medicine, not brand: brands and funding change often, so the
// presets carry only strengths, forms and splitting, and each note says to check the product
// actually dispensed.
//
// Sources (the data sheets of the NZ products on the market when read)
//   Prednisone tablets and prednisolone oral liquid: Medsafe data sheets, read 15 Dec 2026.
//   Antidepressants: the NZ product data of the Antidepressant Switch Planner v1.24 (Medsafe data
//   sheets section 3, read 12 Dec 2026).
// Product fields are those of taper-engine.js: type, strength, split, concentration, measure, label.
(function (root) {
  "use strict";

  const CHECK = "Strengths and splitting are from the NZ data sheets read in Dec 2026; brands change, so check the product dispensed.";
  const NO_LIQUID = "No NZ oral liquid on file: for the small final doses use \"Other\" (a compounded or section 29 product) after checking with a pharmacy, or let \"Build a taper\" add it.";
  const AD_SOURCE = "Antidepressant Switch Planner NZ product data (Medsafe data sheets, read 12 Dec 2026)";

  const PRESETS = [
    {
      id: "prednisone",
      name: "Prednisone tablets",
      products: [
        { type: "tablet", strength: 20, split: 1, label: "Prednisone" },
        { type: "tablet", strength: 5, split: 1, label: "Prednisone" },
        { type: "tablet", strength: 2.5, split: 1, label: "Prednisone" },
        { type: "tablet", strength: 1, split: 1, label: "Prednisone" }
      ],
      note: `1, 2.5, 5 and 20 mg tablets. Set to whole tablets: only the 20 mg tablet has a score line, and its data sheet says it is "only to facilitate breaking for ease of swallowing and not to divide into equal doses". Remove the strengths you don't need. ${CHECK}`,
      source: "Medsafe prednisone tablet data sheet (revised 17 Jul 2026), read 15 Dec 2026"
    },
    {
      id: "prednisolone-liquid",
      name: "Prednisolone oral liquid 5 mg/mL",
      products: [
        { type: "liquid", concentration: 5, measure: 0.1, label: "Prednisolone" }
      ],
      note: `Prednisolone oral solution 5 mg/mL. ${CHECK}`,
      source: "Medsafe prednisolone 5 mg/mL oral solution data sheet (revised 19 Oct 2022), read 15 Dec 2026"
    },
    {
      id: "citalopram",
      name: "Citalopram",
      products: [
        { type: "tablet", strength: 20, split: 2, label: "Citalopram" }
      ],
      note: `20 mg tablet with a break-line; the data sheet says it can be divided into equal doses. ${NO_LIQUID} ${CHECK}`,
      source: AD_SOURCE
    },
    {
      id: "escitalopram",
      name: "Escitalopram",
      products: [
        { type: "tablet", strength: 20, split: 1, label: "Escitalopram" },
        { type: "tablet", strength: 10, split: 1, label: "Escitalopram" },
        { type: "tablet", strength: 5, split: 1, label: "Escitalopram" }
      ],
      note: `5, 10 and 20 mg tablets (check the 5 mg is available and funded). The 10 and 20 mg tablets have a break-line but the data sheet does not say the halves are equal, so they are set to whole tablets: change to halves if you accept that. ${NO_LIQUID} ${CHECK}`,
      source: AD_SOURCE
    },
    {
      id: "fluoxetine",
      name: "Fluoxetine",
      products: [
        { type: "capsule", strength: 20, label: "Fluoxetine" },
        { type: "tablet", strength: 20, split: 2, label: "Fluoxetine dispersible" }
      ],
      note: `20 mg capsules cannot be split. 20 mg dispersible tablets have a break-line and can be divided into equal doses (data sheet); check funding, which has needed an endorsement. ${NO_LIQUID} ${CHECK}`,
      source: AD_SOURCE
    },
    {
      id: "paroxetine",
      name: "Paroxetine",
      products: [
        { type: "tablet", strength: 20, split: 2, label: "Paroxetine" }
      ],
      note: `20 mg tablet with a score line; may be halved (data sheet). ${NO_LIQUID} ${CHECK}`,
      source: AD_SOURCE
    },
    {
      id: "sertraline",
      name: "Sertraline",
      products: [
        { type: "tablet", strength: 100, split: 1, label: "Sertraline" },
        { type: "tablet", strength: 50, split: 2, label: "Sertraline" }
      ],
      note: `50 and 100 mg tablets with a break-line. The 50 mg tablet is set to halves (25 mg is half a 50 mg tablet, as in the switch planner) and the 100 mg tablet to whole tablets. ${NO_LIQUID} ${CHECK}`,
      source: AD_SOURCE
    },
    {
      id: "venlafaxine",
      name: "Venlafaxine (modified-release)",
      products: [
        { type: "capsule", strength: 150, label: "Venlafaxine XR" },
        { type: "capsule", strength: 75, label: "Venlafaxine XR" },
        { type: "capsule", strength: 37.5, label: "Venlafaxine XR" }
      ],
      note: `37.5, 75 and 150 mg modified-release capsules, swallowed whole (do not split). Venlafaxine is not in Table 46-1, so use "Percentage of the current dose" or "Same amount each time" in "Build a taper". Below 37.5 mg a compounded product arranged with a pharmacy is needed ("Other"); "Build a taper" can add it. Venlafaxine is known for withdrawal symptoms, so small late steps are worth planning. ${CHECK}`,
      source: AD_SOURCE
    }
  ];

  const api = { PRESETS };
  root.TaperProducts = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
