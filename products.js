// Medication Tapering Calculator v2.3: optional NZ product presets (data only).
// Choosing a preset fills in product rows; everything stays editable and free entry is always
// available. Products are named by medicine, not brand: brands and funding change often, so the
// presets carry only strengths, forms and splitting, and each note says to check the product
// actually dispensed.
//
// Sources (the data sheets of the NZ products on the market when read)
//   Prednisone tablets and prednisolone oral liquid: Medsafe data sheets, read 15 Dec 2026.
//   Antidepressants: the NZ product data of the Antidepressant Switch Planner v1.24 (Medsafe data
//   sheets section 3, read 12 Dec 2026).
//   Gabapentin, pregabalin, amitriptyline, nortriptyline: Medsafe data sheets and Pharmac notices,
//   read 15 Dec 2026 (named in each preset's source).
// Product fields are those of taper-engine.js: type, strength, split, concentration, measure, label.
// medicine is the active ingredient: every product the preset adds carries it, and a taper may use
// only one medicine (prednisone and prednisolone count as one; taper-engine.js).
// builder (optional) sets "Build a taper" for the medicine: method, percent, every (days),
// stopBelow (mg), allowOther, times (doses a day: "once", "night", "bd" or "tds"), maxPerWeek (mg).
// SSRIs in Table 46-1 use the chapter 46 method instead (app.js).
(function (root) {
  "use strict";

  const CHECK = "Strengths and splitting are from the NZ data sheets read in Dec 2026; brands change, so check the product dispensed.";
  const NO_LIQUID = "No NZ oral liquid on file: for the small final doses use \"Other\" (a compounded or section 29 product) after checking with a pharmacy, or let \"Build a taper\" add it.";
  const AD_SOURCE = "Antidepressant Switch Planner NZ product data (Medsafe data sheets, read 12 Dec 2026)";

  const PRESETS = [
    {
      id: "prednisone",
      medicine: "Prednisone",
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
      medicine: "Prednisolone",
      name: "Prednisolone oral liquid 5 mg/mL",
      products: [
        { type: "liquid", concentration: 5, measure: 0.1, label: "Prednisolone" }
      ],
      note: `Prednisolone oral solution 5 mg/mL. ${CHECK}`,
      source: "Medsafe prednisolone 5 mg/mL oral solution data sheet (revised 19 Oct 2022), read 15 Dec 2026"
    },
    {
      id: "citalopram",
      medicine: "Citalopram",
      name: "Citalopram",
      products: [
        { type: "tablet", strength: 20, split: 2, label: "Citalopram" }
      ],
      note: `20 mg tablet with a break-line; the data sheet says it can be divided into equal doses. ${NO_LIQUID} ${CHECK}`,
      source: AD_SOURCE
    },
    {
      id: "escitalopram",
      medicine: "Escitalopram",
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
      medicine: "Fluoxetine",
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
      medicine: "Paroxetine",
      name: "Paroxetine",
      products: [
        { type: "tablet", strength: 20, split: 2, label: "Paroxetine" }
      ],
      note: `20 mg tablet with a score line; may be halved (data sheet). ${NO_LIQUID} ${CHECK}`,
      source: AD_SOURCE
    },
    {
      id: "sertraline",
      medicine: "Sertraline",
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
      medicine: "Venlafaxine",
      name: "Venlafaxine (modified-release)",
      products: [
        { type: "capsule", strength: 150, label: "Venlafaxine XR" },
        { type: "capsule", strength: 75, label: "Venlafaxine XR" },
        { type: "capsule", strength: 37.5, label: "Venlafaxine XR" }
      ],
      note: `37.5, 75 and 150 mg modified-release capsules, swallowed whole (do not split). Venlafaxine is not in Table 46-1, so use the proportional taper or "Same amount each time" in "Build a taper". Below 37.5 mg a compounded product arranged with a pharmacy is needed ("Other"); "Build a taper" can add it. Venlafaxine is known for withdrawal symptoms, so small late steps are worth planning. ${CHECK}`,
      source: AD_SOURCE,
      builder: { method: "percentage" }
    },
    {
      id: "amitriptyline",
      medicine: "Amitriptyline",
      name: "Amitriptyline",
      products: [
        { type: "tablet", strength: 50, split: 1, label: "Amitriptyline" },
        { type: "tablet", strength: 25, split: 1, label: "Amitriptyline" },
        { type: "tablet", strength: 10, split: 1, label: "Amitriptyline" }
      ],
      note: `10, 25 and 50 mg film-coated tablets, not scored, so set to whole tablets. Not in Table 46-1: "Build a taper" is set to 25% of the current dose every 2 weeks, once a day at night, stopping after 10 mg (the NHS Specialist Pharmacy Service suggests 25 to 50% steps for people at low risk of withdrawal, 10 to 20% for intermediate risk and 5 to 10% for high risk, every 2 to 4 weeks). For someone at higher risk (long use, past withdrawal symptoms, older or frail), use 10% and tick the compounded product for doses below 10 mg. For a slow liquid taper (for example from 5 mg), add a liquid product (a compounded oral liquid: its concentration, such as 1 mg/mL, and the smallest volume that can be measured), set the current dose, and lower "Stop once the dose would fall below" from 10 mg (for example to 0.5 or 0.1 mg). ${CHECK}`,
      source: "Medsafe amitriptyline tablet data sheet (revised 17 Mar 2025), read 15 Dec 2026",
      builder: { method: "percentage", percent: 25, every: 14, stopBelow: 10, allowOther: false, times: "night" }
    },
    {
      id: "nortriptyline",
      medicine: "Nortriptyline",
      name: "Nortriptyline",
      products: [
        { type: "tablet", strength: 25, split: 1, label: "Nortriptyline" },
        { type: "tablet", strength: 10, split: 1, label: "Nortriptyline" }
      ],
      note: `10 and 25 mg film-coated tablets. Set to whole tablets: the 10 mg tablet is plain and the 25 mg tablet's score line "is not intended for breaking the tablet" (data sheet). Not in Table 46-1: "Build a taper" is set as for amitriptyline (25% every 2 weeks, once a day at night, stopping after 10 mg); use 10% and the compounded product for someone at higher risk of withdrawal. For a slow liquid taper, add a liquid product and lower "Stop once the dose would fall below" from 10 mg, as for amitriptyline. ${CHECK}`,
      source: "Medsafe nortriptyline 10 and 25 mg tablet data sheet (revised 10 Aug 2026) and Pharmac nortriptyline brand-change notice, read 15 Dec 2026",
      builder: { method: "percentage", percent: 25, every: 14, stopBelow: 10, allowOther: false, times: "night" }
    },
    {
      id: "gabapentin",
      medicine: "Gabapentin",
      name: "Gabapentin",
      products: [
        { type: "capsule", strength: 400, label: "Gabapentin" },
        { type: "capsule", strength: 300, label: "Gabapentin" },
        { type: "capsule", strength: 100, label: "Gabapentin" }
      ],
      note: `100, 300 and 400 mg capsules (whole capsules). Taken three times a day, no more than 12 hours apart (data sheet). "Build a taper" is set to 10% of the daily dose every 2 weeks, split morning, midday and night, flagging any step that cuts more than 300 mg a week (bpac 2024: 5 to 10% every 2 to 6 weeks, up to 25% if tolerated, usually no more than 300 mg a week). With "Combine strengths" ticked, a dose can mix capsule strengths. No NZ oral liquid on file, so the taper ends at 100 mg. ${CHECK}`,
      source: "Medsafe gabapentin 100, 300 and 400 mg capsule data sheet (revised 13 Jun 2024) and bpac \"Deprescribing gabapentinoids\" (Sep 2024), read 15 Dec 2026",
      builder: { method: "percentage", percent: 10, every: 14, stopBelow: 100, allowOther: false, times: "tds", maxPerWeek: 300 }
    },
    {
      id: "pregabalin",
      medicine: "Pregabalin",
      name: "Pregabalin",
      products: [
        { type: "capsule", strength: 300, label: "Pregabalin" },
        { type: "capsule", strength: 150, label: "Pregabalin" },
        { type: "capsule", strength: 75, label: "Pregabalin" },
        { type: "capsule", strength: 25, label: "Pregabalin" }
      ],
      note: `25, 75, 150 and 300 mg capsules (the strengths on Pharmac's notice; others are registered). Taken twice a day. "Build a taper" is set to 10% of the daily dose every 2 weeks, split morning and night, flagging any step that cuts more than 50 mg a week (bpac 2024: 5 to 10% every 2 to 6 weeks, usually no more than 50 to 100 mg a week). With "Combine strengths" ticked, a dose can mix capsule strengths. A 20 mg/mL oral solution is registered in NZ: if one is available, add it as a liquid for smaller steps. ${CHECK}`,
      source: "Medsafe pregabalin capsule data sheet (revised 3 Jun 2026), Pharmac pregabalin brand notice and pregabalin 20 mg/mL oral solution data sheet, and bpac \"Deprescribing gabapentinoids\" (Sep 2024), read 15 Dec 2026",
      builder: { method: "percentage", percent: 10, every: 14, stopBelow: 25, allowOther: false, times: "bd", maxPerWeek: 50 }
    }
  ];

  const api = { PRESETS };
  root.TaperProducts = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
