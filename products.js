// Medication Tapering Calculator v1.4: optional NZ product presets (data only).
// Choosing a preset fills in product rows; everything stays editable and free entry is always
// available. Each preset says where its facts come from and when they were read.
//
// Sources
//   Medsafe data sheets, read 15 Dec 2026 (Apo-Prednisone, revised 17 Jul 2026; Redipred, revised
//   19 Oct 2022).
//   Antidepressant products, splitting and funding: the NZ product data of the Antidepressant Switch
//   Planner v1.24 (Medsafe data sheets section 3, read 12 Dec 2026; Pharmac Community Schedule,
//   Dec 2026, checked on the live schedule).
// Product fields are those of taper-engine.js: type, strength, split, concentration, measure, label.
(function (root) {
  "use strict";

  const PRESETS = [
    {
      id: "prednisone",
      name: "Prednisone tablets",
      products: [
        { type: "tablet", strength: 20, split: 1, label: "Apo-Prednisone" },
        { type: "tablet", strength: 5, split: 1, label: "Apo-Prednisone" },
        { type: "tablet", strength: 2.5, split: 1, label: "Apo-Prednisone" },
        { type: "tablet", strength: 1, split: 1, label: "Apo-Prednisone" }
      ],
      note: "Apo-Prednisone 1, 2.5, 5 and 20 mg tablets (Medsafe data sheet, revised 17 Jul 2026). Set to whole tablets: only the 20 mg tablet has a score line, and the data sheet says it is \"only to facilitate breaking for ease of swallowing and not to divide into equal doses\". Pharmac funding not checked in this version. Remove the strengths you don't need.",
      source: "Apo-Prednisone data sheet (Medsafe), revised 17 Jul 2026, read 15 Dec 2026"
    },
    {
      id: "prednisolone-liquid",
      name: "Prednisolone oral liquid 5 mg/mL",
      products: [
        { type: "liquid", concentration: 5, measure: 0.1, label: "Redipred" }
      ],
      note: "Redipred oral solution, prednisolone 5 mg/mL, 30 mL or 100 mL bottles (Medsafe data sheet, revised 19 Oct 2022). Pharmac funding not checked in this version.",
      source: "Redipred data sheet (Medsafe), revised 19 Oct 2022, read 15 Dec 2026"
    },
    {
      id: "citalopram",
      name: "Citalopram",
      products: [
        { type: "tablet", strength: 20, split: 2, label: "Celapram" }
      ],
      note: "Celapram 20 mg tablet: break-line, can be divided into equal doses (data sheet). Pharmac-funded (Dec 2026). No NZ oral liquid on file: for the small final doses use \"Other\" (a compounded or section 29 product) after checking with a pharmacy.",
      source: "Antidepressant Switch Planner NZ product data (data sheets read 12 Dec 2026; Pharmac Dec 2026)"
    },
    {
      id: "escitalopram",
      name: "Escitalopram",
      products: [
        { type: "tablet", strength: 20, split: 1, label: "Ipca-Escitalopram" },
        { type: "tablet", strength: 10, split: 1, label: "Ipca-Escitalopram" },
        { type: "tablet", strength: 5, split: 1, label: "Ipca-Escitalopram 5 mg, not funded" }
      ],
      note: "Ipca-Escitalopram 10 and 20 mg tablets are Pharmac-funded (Dec 2026); the 5 mg tablet is approved but not funded. The 10 and 20 mg tablets have a break-line but the data sheet does not say the halves are equal, so they are set to whole tablets: change to halves if you accept that. No NZ oral liquid on file: for the small final doses use \"Other\" after checking with a pharmacy.",
      source: "Antidepressant Switch Planner NZ product data (data sheets read 12 Dec 2026; Pharmac Dec 2026)"
    },
    {
      id: "fluoxetine",
      name: "Fluoxetine",
      products: [
        { type: "capsule", strength: 20, label: "Arrow-Fluoxetine" },
        { type: "tablet", strength: 20, split: 2, label: "Fluox dispersible" }
      ],
      note: "Arrow-Fluoxetine 20 mg capsules cannot be split. Fluox 20 mg dispersible tablets have a break-line and can be divided into equal doses (data sheet); they are Pharmac-funded by endorsement, deemed endorsed when the daily dose is not a multiple of 20 mg (Dec 2026). No NZ oral liquid on file.",
      source: "Antidepressant Switch Planner NZ product data (data sheets read 12 Dec 2026; Pharmac Dec 2026)"
    },
    {
      id: "paroxetine",
      name: "Paroxetine",
      products: [
        { type: "tablet", strength: 20, split: 2, label: "Loxamine" }
      ],
      note: "Loxamine 20 mg tablet: score line, may be halved (data sheet). Pharmac-funded (Dec 2026). No NZ oral liquid on file.",
      source: "Antidepressant Switch Planner NZ product data (data sheets read 12 Dec 2026; Pharmac Dec 2026)"
    },
    {
      id: "sertraline",
      name: "Sertraline",
      products: [
        { type: "tablet", strength: 100, split: 1, label: "Setrona" },
        { type: "tablet", strength: 50, split: 2, label: "Setrona" }
      ],
      note: "Setrona 50 and 100 mg tablets have a break-line (data sheet). The 50 mg tablet is set to halves (25 mg is half a 50 mg tablet, as in the switch planner) and the 100 mg tablet to whole tablets. Pharmac-funded (Dec 2026). No NZ oral liquid on file.",
      source: "Antidepressant Switch Planner NZ product data (data sheets read 12 Dec 2026; Pharmac Dec 2026)"
    }
  ];

  const api = { PRESETS };
  root.TaperProducts = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
