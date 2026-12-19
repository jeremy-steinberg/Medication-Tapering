// Medication Tapering Calculator v2.3: taper generators (pure functions, no DOM).
// Each generator suggests once-a-day steps from the products entered; the page puts them in the
// taper table, where everything stays editable and is checked again like any hand-made step.
//
//   linear(opts)      fixed mg reduction every N days (e.g. a short prednisone wean)
//   percentage(opts)  reduce by a fixed percentage of the current dose (a hyperbolic taper: the
//                     steps get smaller as the dose falls), optionally after a linear phase
//   ssri(opts)        Aiken, Difficult to Treat Depression (Carlat), chapter 46 and Table 46-1:
//                     linear to the minimum effective dose, one month at the first tapering dose,
//                     then the table's long tail
//   steroid(opts)     prednisone or prednisolone after long-term use: ESE/Endocrine Society 2024
//                     guideline on glucocorticoid-induced adrenal insufficiency, Table 4
//
// Each returns { steps: [{ productId, dose, frequency: 1, duration }], notes: [...], cautions,
// needOther, finalAction, error }. finalAction (v2.2) is "stop", or "review" when a steroid taper
// holds at 5 mg. cautions (v2.1) are what the prescriber must look at and accept before the
// steps are used (cuts larger than asked for, intervals shorter than the method's advice). Every
// generator starts on exactly the current dose or refuses (v2.1), and refuses a taper of more than
// 200 steps (60 before v2.3) rather than cut it short. Every generator takes o.combine (v2.0): with two or more tablet or capsule strengths, a
// dose may then use several of them together (productId "combine", the engine's combineDose):
// prednisone 9 mg is 5 mg + 4 × 1 mg, not 9 × 1 mg. linear and percentage also take o.times (e.g. ["morning", "night"]): the doses are then
// daily totals split across those times, and each step gains pairs: [{ dose, time }] (see divide). needOther lists step indexes that no product entered can give; the page then adds an
// "other" product (liquid or compounded, arranged with a pharmacy) for them.
(function (root) {
  "use strict";
  const EPS = 1e-6;
  // v2.3: 200, up from 60, so a very slow taper of a small dose can be planned (5 mg amitriptyline
  // less 5% at a time to 0.1 mg is about 75 steps). Longer tapers still get the engine's 2-year warning.
  const MAX_STEPS = 200;
  const MAX_UNITS = 10; // never suggest more than 10 tablets or capsules in one dose
  const r6 = x => Math.round(x * 1e6) / 1e6;
  const isNum = x => typeof x === "number" && Number.isFinite(x);
  const fmt = x => parseFloat(x.toFixed(3)).toString(); // as the engine shows doses (v2.2: 0.125, not 0.13)
  const E = root.TaperEngine || (typeof require === "function" ? require("./taper-engine.js") : null);
  const COMBINE = "combine";

  // Table 46-1 (Aiken C. Difficult to Treat Depression: A Carlat Guide, ch. 46): minimum daily dose
  // (about 80% serotonin transporter occupancy), tapering doses in mg/day, and the book's liquid
  // conversion (concentration mg/mL and mL/day) used to check this calculator's rounding.
  const TABLE_46_1 = {
    citalopram:   { name: "Citalopram",   min: 20, tail: [10, 5, 3.4, 2.3, 1.5, 0.8, 0.4], linearStep: 10, liquid: { conc: 2, ml: [5, 2.5, 1.7, 1.2, 0.8, 0.4, 0.2] } },
    escitalopram: { name: "Escitalopram", min: 10, tail: [5, 2.7, 1.7, 1.2, 0.7, 0.4, 0.2], linearStep: 5, liquid: { conc: 1, ml: [5, 2.7, 1.7, 1.2, 0.7, 0.4, 0.2] } },
    fluoxetine:   { name: "Fluoxetine",   min: 20, tail: [8.5, 4.5, 2.7, 1.7, 1.0, 0.6, 0.3], linearStep: 10, liquid: { conc: 4, ml: [2.1, 1.1, 0.7, 0.4, 0.3, 0.2, 0.1] } },
    fluvoxamine:  { name: "Fluvoxamine",  min: 50, tail: [25, 15, 10, 8, 5, 2, 1], linearStep: 50, liquid: null },
    paroxetine:   { name: "Paroxetine",   min: 20, tail: [11.4, 7.4, 5.0, 3.4, 2.2, 1.3, 0.6], linearStep: 10, liquid: { conc: 2, ml: [5.7, 3.7, 2.5, 1.7, 1.1, 0.7, 0.3] } },
    sertraline:   { name: "Sertraline",   min: 50, tail: [25, 14, 9.1, 5.9, 3.8, 2.2, 0.9], linearStep: 25, liquid: { conc: 20, ml: [1.3, 0.7, 0.5, 0.3, 0.2, 0.1, 0.05] } }
  };

  // Smallest amount (mg) each product can give in one dose, or null for "other" (anything).
  function unitOf(p) {
    if (p.type === "combine") return p.unit; // the stand-in for combined strengths
    if (p.type === "tablet") return p.strength / p.split;
    if (p.type === "capsule") return p.strength;
    if (p.type === "liquid") return p.concentration * p.measure;
    return null;
  }
  const usable = products => products.filter(p => p.type !== "other" && isNum(unitOf(p)) && unitOf(p) > 0);
  // Units of a dose, for preferring fewer tablets. A liquid dose counts as one.
  const unitsFor = (dose, p) => (p.type === "liquid" ? 1 : r6(dose / p.strength));

  // lim: { cap (most tablets or capsules in a day's total), slots (doses a day it is split into),
  //        combo (the stand-in for combined strengths, or null) }.
  const ONCE = { cap: MAX_UNITS, slots: 1, combo: null };

  // ---- Combined strengths (o.combine) ----
  const solidsOf = products => usable(products).filter(p => p.type === "tablet" || p.type === "capsule");
  function gcdOf(xs) {
    const g = (a, b) => (b ? g(b, a % b) : a);
    return xs.map(x => Math.round(x * 10000)).reduce(g) / 10000;
  }
  // The stand-in: doses are looked for on a grid (the smallest piece when split across the day, so
  // every share can be made; otherwise the finest step any mix can reach) and checked with
  // combineDose, at most 10 pieces a dose.
  function comboOf(o, slots) {
    const solids = solidsOf(o.products);
    if (!o.combine || solids.length < 2 || !E) return null;
    const unit = Math.min(...solids.map(unitOf));
    return { id: COMBINE, type: "combine", unit, grid: slots > 1 ? unit : gcdOf(solids.map(unitOf)), solids };
  }
  const onceLim = o => ({ cap: MAX_UNITS, slots: 1, combo: comboOf(o, 1) });
  // Pieces for a combined daily dose (split across lim.slots doses), or null if it can't be made.
  function comboPieces(dose, lim, times) {
    const c = lim.combo;
    const shares = lim.slots > 1 ? splitDose(dose, c, times || new Array(lim.slots).fill("x")).map(x => x.dose) : [dose];
    let pieces = 0;
    for (const d of shares) {
      const parts = E.combineDose(d, c.solids, MAX_UNITS);
      if (!parts) return null;
      for (const x of parts) pieces += Math.ceil(x.count - EPS);
    }
    return pieces;
  }
  // The combined doses nearest `target`: the largest at or below it and the smallest above it.
  function comboCandidates(target, lim, below) {
    const c = lim.combo;
    const out = [];
    const add = d => {
      const pieces = comboPieces(d, lim);
      if (pieces === null) return false;
      out.push({ dose: d, productId: COMBINE, units: pieces, pen: splitPenalty(d, c, lim.slots) });
      return true;
    };
    const top = Number.isFinite(below) ? Math.min(target, below - 2 * EPS) : target;
    for (let k = Math.floor(r6(top / c.grid) + EPS), i = 0; k >= 1 && i < 4000; k--, i++) if (add(r6(k * c.grid))) break;
    for (let k = Math.ceil(r6(target / c.grid) - EPS), i = 0; k * c.grid <= target * 1.25 + c.grid && i < 4000; k++, i++) {
      const d = r6(k * c.grid);
      if (d >= target - EPS && add(d)) break;
    }
    return out;
  }
  // How unevenly a daily total splits into `slots` doses of whole units: 0 if evenly, else the gap
  // between the largest and smallest dose as a fraction of an even dose (so 500/500/600 beats
  // 400/400/800); 10 if there are too few units for a dose at every time (one would be dropped).
  function splitPenalty(dose, p, slots) {
    if (slots <= 1) return 0;
    const u = unitOf(p);
    const k = Math.round(r6(dose / u));
    return k < slots ? 10 : k % slots ? u / (dose / slots) : 0;
  }
  const cand = (dose, p, lim) => ({ dose, productId: p.id, units: unitsFor(dose, p), pen: splitPenalty(dose, p, lim.slots) });

  // Candidate doses near `target` from every usable product: [{ dose, productId, units, pen }].
  function candidates(target, products, lim = ONCE) {
    const out = lim.combo ? comboCandidates(target, lim) : [];
    for (const p of usable(products)) {
      if (lim.combo && p.type !== "liquid") continue; // tablets and capsules come in combined
      const u = unitOf(p);
      const k = r6(target / u);
      for (const n of [Math.floor(k + EPS), Math.ceil(k - EPS)]) {
        if (n < 1) continue;
        const dose = r6(n * u);
        if (p.type !== "liquid" && unitsFor(dose, p) > lim.cap + EPS) continue;
        out.push(cand(dose, p, lim));
      }
    }
    return out;
  }

  // Tablets and capsules before liquids: a liquid is for the doses they can't give.
  const SOLID_TOLERANCE = 0.1; // a tablet dose up to 10% above the target beats a liquid dose
  const isSolid = (x, products) => x.productId === COMBINE || products.find(p => p.id === x.productId).type !== "liquid";

  // Best product for an exact dose: tablets or capsules first, then (for split doses) the one that
  // splits most evenly, then fewest units, then list order.
  function exact(dose, products, lim = ONCE) {
    const c = candidates(dose, products, lim).filter(x => Math.abs(x.dose - dose) < EPS);
    c.sort((a, b) => (isSolid(b, products) - isSolid(a, products)) || a.pen - b.pen || a.units - b.units);
    return c[0] || null;
  }

  // The deliverable dose nearest to target that is below `below` (strictly). A tie goes to the
  // larger dose (the smaller cut). null if there is none.
  function nearestBelow(target, below, products, lim = ONCE) {
    const c = candidates(target, products, lim).filter(x => x.dose < below - EPS);
    // also consider the next lower doses when rounding up hit the ceiling
    if (!c.length && Number.isFinite(below)) {
      if (lim.combo) c.push(...comboCandidates(below, lim, below).filter(x => x.dose < below - EPS));
      for (const p of usable(products)) {
        if (lim.combo && p.type !== "liquid") continue;
        const u = unitOf(p);
        const n = Math.ceil(r6(below / u) - EPS) - 1;
        const dose = r6(n * u);
        if (n >= 1 && (p.type === "liquid" || unitsFor(dose, p) <= lim.cap + EPS)) c.push(cand(dose, p, lim));
      }
    }
    if (!c.length) return null;
    // Nearest first; a tablet or capsule dose up to 10% above the target (a gentler cut, never a
    // bigger one) counts as nearer than any liquid dose.
    const score = x => {
      const rel = Math.abs(x.dose - target) / target;
      return isSolid(x, products) && x.dose >= target - EPS && rel <= SOLID_TOLERANCE + EPS ? rel - 1 : rel;
    };
    c.sort((a, b) => score(a) - score(b) || b.dose - a.dose || a.pen - b.pen || a.units - b.units);
    return c[0];
  }

  // The best dose for a step: exactly the target if a product gives it, else the nearest dose
  // below the previous step (never a rise, never more than 10 tablets or capsules).
  const pickBelow = (target, prev, products, lim = ONCE) =>
    (target < prev - EPS && exact(target, products, lim)) || nearestBelow(target, prev, products, lim);
  // The first step may not be above the starting dose.
  const firstPrev = start => r6(start) + 2 * EPS;
  // v2.3: a dose below the smallest one the products give (5 mg with only 10 mg tablets) asks for a
  // smaller strength or a liquid, not a higher strength.
  const cantStart = (start, products) => {
    const units = products ? usable(products).map(unitOf) : [];
    if (units.length && start < Math.min(...units) - EPS) return `${fmt(start)} mg is less than the smallest dose these products give (${fmt(Math.min(...units))} mg). Add a smaller strength, halves, or a liquid (with its concentration and the smallest volume that can be measured).`;
    return `${fmt(start)} mg can't be given with these products in 10 tablets or capsules or fewer a dose. Add a higher strength (or a liquid).`;
  };

  // ---- Doses split across the day (linear and percentage, o.times) ----
  // The generators work on the daily total; a total of n times as many units is allowed, since
  // each of the n doses may have up to 10. divide() then shares each step's units out: as evenly as
  // possible, any extra unit to the night dose first, then the morning, then the middle of the day.
  // When the total is fewer units than doses, a dose is dropped (the middle of the day first, then
  // the morning), so the end of a taper goes to twice a day and then once a day at night.
  const TIME_ORDER = ["morning", "midday", "evening", "night"];
  const timesOf = o => (Array.isArray(o.times) && o.times.length ? o.times.slice().sort((a, b) => TIME_ORDER.indexOf(a) - TIME_ORDER.indexOf(b)) : null);
  const limOf = o => { const n = timesOf(o) ? timesOf(o).length : 1; return { cap: MAX_UNITS * n, slots: n, combo: comboOf(o, n) }; };
  // Extra units go to these slots first: the last time (night), then the first, then the rest.
  const priority = n => (n === 1 ? [0] : [n - 1, 0, ...Array.from({ length: n - 2 }, (_, i) => i + 1)]);

  function splitDose(dose, p, times) {
    if (!p || times.length === 1) return [{ dose, time: times[times.length - 1] }]; // one dose, or an "other" product: once a day, last time
    const u = unitOf(p);
    const k = Math.round(r6(dose / u));
    const n = times.length;
    const counts = new Array(n).fill(Math.floor(k / n));
    for (const i of priority(n).slice(0, k % n)) counts[i]++;
    return times.map((time, i) => ({ dose: r6(counts[i] * u), time })).filter(x => x.dose > EPS);
  }

  function divide(result, o) {
    const times = timesOf(o);
    if (!times || result.error) return result;
    let dropped = false;
    const combo = limOf(o).combo;
    for (const s of result.steps) {
      const p = s.productId === null ? null : s.productId === COMBINE ? combo : o.products.find(x => x.id === s.productId);
      s.pairs = splitDose(s.dose, p, times);
      if (p && s.pairs.length < times.length) dropped = true;
    }
    if (times.length > 1) {
      result.notes.push(`Each dose is the daily total split across ${times.length === 2 ? "two" : times.length === 3 ? "three" : times.length} doses (${times.join(", ")}), as evenly as the products allow; any extra goes to the night dose first.${dropped ? " Once the daily total is too small to split, a dose is dropped (the middle of the day first, then the morning), so the taper ends on one dose at night." : ""}`);
      if (result.steps.some(s => s.productId === null)) (result.cautions = result.cautions || []).push("Doses for the \"Other\" (compounded) product are put once a day at night, not split like the others. Accept this, or change those steps if the dose should be split.");
    }
    return result;
  }

  // The largest fall in the daily dose over any 7 days (v2.2), against o.maxPerWeek mg (e.g. 300 mg
  // gabapentin, bpac 2024). Every reduction inside the 7 days counts, and so does the drop to
  // nothing after the last step when the taper stops (toZero). Returns a caution or null.
  function weeklyCaution(steps, maxPerWeek, toZero) {
    if (!(isNum(maxPerWeek) && maxPerWeek > 0) || !steps.length) return null;
    const daily = [];
    const stepOfDay = [];
    steps.forEach((st, i) => { for (let d = 0; d < st.duration; d++) { daily.push(st.dose); stepOfDay.push(i); } });
    if (toZero) for (let d = 0; d < 7; d++) { daily.push(0); stepOfDay.push(steps.length); }
    let worst = null;
    const over = new Set();
    // daily[t] - daily[t + 7] is every cut made on days t + 1 to t + 7.
    for (let t = 0; t + 7 < daily.length; t++) {
      const cut = r6(daily[t] - daily[t + 7]);
      if (cut <= maxPerWeek + EPS) continue;
      if (!worst || cut > worst.cut + EPS) worst = { cut, from: daily[t], to: daily[t + 7] };
      for (let k = t + 1; k <= t + 7; k++) if (daily[k] < daily[k - 1] - EPS) over.add(stepOfDay[k]);
    }
    if (!worst) return null;
    const idx = [...over].sort((a, b) => a - b);
    const named = idx.filter(i => i < steps.length).map(i => i + 1);
    // "steps 2 to 9, 12"
    const runs = [];
    for (const n of named) { const r = runs[runs.length - 1]; if (r && n === r[1] + 1) r[1] = n; else runs.push([n, n]); }
    const list = runs.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a} to ${b}`)).join(", ");
    const where = [named.length ? `step${named.length > 1 ? "s" : ""} ${list}` : "", idx.includes(steps.length) ? "stopping after the last step" : ""].filter(Boolean).join(" and ");
    return `The dose falls by up to ${fmt(worst.cut)} mg in 7 days (${fmt(worst.from)} to ${fmt(worst.to)} mg a day; ${where}), more than the ${fmt(maxPerWeek)} mg a week set as the largest reduction. Use a smaller reduction or more days at each dose, or accept it.`;
  }
  function weeklyLimit(result, o) {
    if (result.error) return result;
    const c = weeklyCaution(result.steps, o.maxPerWeek, (result.finalAction || "stop") === "stop");
    if (c) (result.cautions = result.cautions || []).push(c);
    return result;
  }

  // Cautions for steps edited by hand after "Build a taper" (v2.2): the same checks the builder
  // makes, against the settings it was built with. steps: [{ dose (mg a day), duration }].
  function checkSteps(steps, o, finalAction) {
    const out = [];
    if (!o || !steps.length) return out;
    const weekly = weeklyCaution(steps, o.maxPerWeek, (finalAction || "stop") === "stop");
    if (weekly) out.push(weekly);
    for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1].dose;
      const b = steps[i].dose;
      if (o.method === "percentage" && isNum(o.percent) && a > EPS && b < a - EPS) {
        const cut = 100 * (a - b) / a;
        if (cut > o.percent * 1.5 + EPS) out.push(`Step ${i + 1}: ${fmt(a)} to ${fmt(b)} mg is a ${Math.round(cut)}% cut, more than 1.5 times the ${fmt(o.percent)}% the taper was built with.`);
      }
    }
    const shortest = o.method === "ssri" ? 14 : o.method === "steroid" ? 7 : 0;
    const last = o.method === "steroid" ? steps.length - 1 : steps.length;
    const short = steps.slice(0, last).map((st, i) => (st.duration < shortest ? i + 1 : 0)).filter(Boolean);
    if (short.length) out.push(`Step${short.length > 1 ? "s" : ""} ${short.join(", ")} ${short.length > 1 ? "last" : "lasts"} less than ${shortest === 14 ? "2 weeks, the shortest chapter 46 advises" : "a week, the shortest the ESE/Endocrine Society 2024 taper uses"}.`);
    return out;
  }

  // ---- Safety checks shared by every generator (v2.1) ----
  // The first step is the current dose, exactly (v2.2: no exceptions); at least one step and at
  // most MAX_STEPS; finalAction is what happens after the last step ("stop" unless set).
  function finish(r, o) {
    r.cautions = r.cautions || [];
    if (r.error) return r;
    if (!r.steps.length) return { ...r, error: "No step could be made from this dose with these products." };
    r.finalAction = r.finalAction || "stop";
    if (r.steps.length >= MAX_STEPS) return { ...r, steps: [], error: `This needs ${MAX_STEPS} steps or more, which is too long to plan in one go. Use a larger reduction, more days at each dose, or a higher dose to stop at.` };
    const first = r.steps[0];
    if (first && Math.abs(first.dose - o.start) > EPS) {
      return { ...r, steps: [], error: `${fmt(o.start)} mg, the current dose, can't be given exactly with these products (the nearest is ${fmt(first.dose)} mg). Check the current dose, or add a product that gives it (another strength, halves or a liquid).` };
    }
    return r;
  }
  // A compounded dose: 2 significant figures below 100 mg (at least 0.1 mg), the nearest 5 mg above.
  const roundOther = x => r6(x >= 100 ? Math.round(x / 5) * 5 : Math.max(0.1, Number(x.toPrecision(2))));

  function checkCommon(o, needed) {
    for (const [k, label] of needed) {
      if (!isNum(o[k]) || o[k] <= 0) return `Enter the ${label}.`;
    }
    if (!usable(o.products).length) return "Enter at least one tablet, capsule or liquid product first (with its strength or concentration).";
    return null;
  }

  // ---- Fixed amount ----
  // o: { products, start, step, every (days), end (lowest dose given before stopping),
  //      times? (doses split across these times of day), maxPerWeek? (note larger weekly cuts) }
  function linear(o) {
    return finish(weeklyLimit(divide(linearDaily(o), o), o), o);
  }
  function linearDaily(o) {
    const lim = limOf(o);
    const err = checkCommon(o, [["start", "starting dose"], ["step", "reduction"], ["every", "days at each dose"], ["end", "last dose"]]);
    if (err) return { steps: [], notes: [], needOther: [], error: err };
    if (o.end > o.start + EPS) return { steps: [], notes: [], needOther: [], error: "The last dose must not be above the starting dose." };
    const steps = [];
    const notes = [];
    const cautions = [];
    let target = o.start;
    let prev = firstPrev(o.start);
    while (target >= o.end - EPS && steps.length < MAX_STEPS) {
      const pick = pickBelow(target, prev, o.products, lim);
      if (!pick) {
        if (!steps.length) return { steps: [], notes: [], needOther: [], error: cantStart(o.start, o.products) };
        break;
      }
      if (steps.length && pick.dose < o.end - EPS) { cautions.push(`${fmt(target)} mg can't be given with these products, and the next dose down (${fmt(pick.dose)} mg) is below the last dose asked for, so the taper ends at ${fmt(prev)} mg, not ${fmt(o.end)} mg.`); break; }
      if (Math.abs(pick.dose - target) > EPS) notes.push(`${fmt(target)} mg can't be given with these products; ${fmt(pick.dose)} mg is used instead.`);
      steps.push({ productId: pick.productId, dose: pick.dose, frequency: 1, duration: o.every });
      prev = pick.dose;
      target = r6(Math.min(target, prev) - o.step); // carry on from the dose given if it was rounded down
    }
    // End on the last dose asked for (v2.1): 40 mg less 10 mg at a time to 5 mg is 40, 30, 20,
    // 10, then 5 mg, not a silent stop at 10 mg.
    if (steps.length && steps.length < MAX_STEPS && prev > o.end + EPS) {
      const last = exact(o.end, o.products, lim);
      if (last) {
        steps.push({ productId: last.productId, dose: last.dose, frequency: 1, duration: o.every });
        notes.push(`The last step is ${fmt(o.end)} mg, the last dose asked for: a smaller cut than ${fmt(o.step)} mg.`);
      } else cautions.push(`${fmt(o.end)} mg, the last dose asked for, can't be given with these products, so the taper ends at ${fmt(prev)} mg.`);
    }
    return { steps, notes, cautions, needOther: [], error: steps.length ? null : "No step could be made with these products." };
  }

  // ---- Percentage of the current dose (hyperbolic) ----
  // o: { products, start, percent (e.g. 10), every (days), stopBelow (stop once the next dose
  //      would be below this), linearTo?, linearStep? (optional linear phase first),
  //      allowOther? (below what the products can give, carry on with doses for an "other",
  //      compounded product, rounded to 2 significant figures, at least 0.1 mg),
  //      times?, maxPerWeek? (as for linear) }
  function percentage(o) {
    return finish(weeklyLimit(divide(percentageDaily(o), o), o), o);
  }
  function percentageDaily(o) {
    const lim = limOf(o);
    const err = checkCommon(o, [["start", "starting dose"], ["percent", "percentage"], ["every", "days at each dose"], ["stopBelow", "dose to stop below"]]);
    if (err) return { steps: [], notes: [], needOther: [], error: err };
    if (o.percent >= 100) return { steps: [], notes: [], needOther: [], error: "The percentage must be less than 100." };
    // v2.3: a current dose already below the dose to stop below made a one-step "taper" (5 mg for
    // 2 weeks, then stop) without a word, e.g. the amitriptyline preset's 10 mg with a 5 mg start.
    if (o.stopBelow > o.start + EPS) return { steps: [], notes: [], needOther: [], error: `The current dose (${fmt(o.start)} mg) is already below the dose to stop below (${fmt(o.stopBelow)} mg), so there is nothing to taper. Lower "Stop once the dose would fall below" (for example to 0.5 mg with a liquid).` };
    const steps = [];
    const notes = [];
    const cautions = [];
    const needOther = [];
    // The largest cut accepted from the products: 1.5 times the percentage asked for (v2.1).
    const maxCut = o.percent * 1.5;
    const cutOf = (from, to) => 100 * (from - to) / from;
    let prev = firstPrev(o.start);
    const push = (target) => {
      let pick = (target < prev - EPS && exact(target, o.products, lim)) || nearestBelow(target, prev, o.products, lim);
      if (o.allowOther && steps.length) {
        // A compounded product takes over below the smallest dose any product can give, and
        // wherever the products would cut more than maxCut (v2.1: 150 mg venlafaxine less 10% is
        // 135 mg compounded, not 112.5 mg).
        let own = roundOther(target);
        // v2.3: with a small percentage, rounding to 2 significant figures can give the previous
        // dose back (0.49 mg less 1% is 0.49 mg); go one rounding unit lower (0.48 mg) rather than
        // fall through to a product dose that cuts far more (0.4 mg).
        if (own >= prev - EPS && prev > 0.1 + EPS) {
          const unit = prev >= 100 ? 5 : Math.pow(10, Math.floor(Math.log10(prev)) - 1);
          own = r6(Math.max(0.1, Math.round((prev - unit) / unit) * unit));
        }
        const smallest = Math.min(...usable(o.products).map(unitOf));
        // v2.3: with a liquid entered, a compounded product only takes over where nothing entered can
        // give a dose at all. A cut the liquid's measuring step makes larger than asked for is a
        // caution instead: a second compounded product beside the liquid only confused the plan
        // (Jeremy, amitriptyline 1 mg/mL liquid from 5 mg).
        const hasLiquid = usable(o.products).some(p => p.type === "liquid");
        const far = !pick || target < smallest - EPS || (!hasLiquid && cutOf(prev, pick.dose) > maxCut + EPS);
        if (far && own < prev - EPS) {
          needOther.push(steps.length);
          steps.push({ productId: null, dose: own, frequency: 1, duration: o.every });
          prev = own;
          return true;
        }
      }
      if (!pick) return false;
      steps.push({ productId: pick.productId, dose: pick.dose, frequency: 1, duration: o.every });
      prev = pick.dose;
      return true;
    };
    let dose = o.start;
    if (!push(dose)) return { steps: [], notes: [], needOther: [], error: cantStart(o.start, o.products) };
    // Optional linear phase.
    if (isNum(o.linearTo) && isNum(o.linearStep) && o.linearStep > 0) {
      while (prev - o.linearStep >= o.linearTo - EPS && steps.length < MAX_STEPS) {
        if (!push(r6(prev - o.linearStep))) break;
      }
    }
    // Percentage phase: each target is the last dose given, less the percentage.
    while (steps.length < MAX_STEPS) {
      const target = prev * (1 - o.percent / 100);
      if (target < o.stopBelow - EPS) break;
      const before = prev;
      if (!push(target)) { notes.push(`No dose below ${fmt(before)} mg can be given with these products, so the taper stops there. Add a smaller tablet or a liquid to go further.`); break; }
      if (prev < o.stopBelow - EPS) { steps.pop(); prev = before; break; } // the nearest dose that can be given is already below it
      const cut = cutOf(before, prev);
      if (cut > maxCut + EPS) cautions.push(`Step ${steps.length}: ${fmt(before)} → ${fmt(prev)} mg is a ${Math.round(cut)}% cut, more than the ${fmt(o.percent)}% asked for, because the products can't give anything closer${usable(o.products).some(p => p.type === "liquid") ? " (a finer measuring step or a weaker liquid gives smaller steps)" : o.allowOther ? "" : " (tick the compounded product to use one instead)"}.`);
    }
    if (needOther.length) notes.push(`The products entered can't give ${needOther.length === 1 ? "one dose" : `${needOther.length} doses`} (rounded to 2 significant figures, or to 5 mg from 100 mg). An "Other" product (a liquid or compounded product arranged with a pharmacy) is used for ${needOther.length === 1 ? "it" : "them"}: describe it (form, strength, how often, and for a modified-release medicine whether it is modified-release) before printing.`);
    return { steps, notes, cautions, needOther, error: null };
  }

  // ---- Chapter 46 SSRI taper ----
  // o: { products, drug, start (current mg/day), linearStep, linearEvery (days), tailEvery (days) }
  // Liquids round each tail dose to their measuring step (as Table 46-1's liquid column does), so
  // the mg given can differ a little from the table; the step's dose is the mg actually given.
  function ssri(o) {
    const t = TABLE_46_1[o.drug];
    return finish(ssriSteps(o, t), o);
  }
  function ssriSteps(o, t) {
    if (!t) return { steps: [], notes: [], needOther: [], error: "Choose a medicine." };
    const err = checkCommon(o, [["start", "current daily dose"], ["linearEvery", "days between linear reductions"], ["tailEvery", "days at each tapering dose"]]);
    if (err && !/product/.test(err)) return { steps: [], notes: [], needOther: [], error: err };
    const products = o.products;
    const lim = onceLim(o);
    const steps = [];
    const notes = [];
    const needOther = [];
    let prev = firstPrev(o.start);

    // 1. Linear reductions to the minimum effective dose (the start dose counts as the first step).
    if (o.start > t.min + EPS) {
      if (!(isNum(o.linearStep) && o.linearStep > 0)) return { steps: [], notes: [], needOther: [], error: "Enter the linear reduction." };
      let target = o.start;
      while (target > t.min + EPS && steps.length < MAX_STEPS) {
        const pick = pickBelow(target, prev, products, lim);
        if (!pick) return { steps: [], notes: [], needOther: [], error: steps.length ? `No dose between ${fmt(t.min)} and ${fmt(prev)} mg can be given with these products.` : cantStart(o.start, o.products) };
        steps.push({ productId: pick.productId, dose: pick.dose, frequency: 1, duration: o.linearEvery });
        prev = pick.dose;
        target = Math.max(t.min, r6(Math.min(target, prev) - o.linearStep));
      }
      notes.push(`Linear reductions of ${fmt(o.linearStep)} mg every ${o.linearEvery} days down to the minimum dose: at this stage the main risk is relapse, not withdrawal (chapter 46). Longer gaps may suit people with past withdrawal problems or long treatment.`);
    } else if (o.start < t.min - EPS) {
      // v2.2: start at the current dose, never at the next table dose down.
      const lowest = t.tail[t.tail.length - 1];
      if (o.start <= lowest + EPS) return { steps: [], notes: [], needOther: [], error: `${fmt(o.start)} mg is at or below the lowest tapering dose in Table 46-1 for ${t.name} (${fmt(lowest)} mg), where the next step is to stop. There is nothing left to taper with this table: enter the steps by hand if another plan is needed.` };
      const pick = exact(o.start, products, lim);
      if (!pick) return { steps: [], notes: [], needOther: [], error: cantStart(o.start, o.products) };
      steps.push({ productId: pick.productId, dose: pick.dose, frequency: 1, duration: o.tailEvery });
      prev = pick.dose;
      notes.push(`The current dose is below the minimum dose in Table 46-1 (${t.min} mg): the taper stays at ${fmt(o.start)} mg for ${o.tailEvery} days, then follows the table's tapering doses below it.`);
    }

    // 2. The minimum dose, then the table's tail.
    const doses = [];
    if (o.start >= t.min - EPS) doses.push(t.min);
    for (const d of t.tail) if (d < Math.min(o.start, t.min) + EPS || o.start >= t.min - EPS) doses.push(d);
    const tail = doses.filter((d, i) => i === 0 || d < doses[i - 1] - EPS);
    const liquid = products.find(p => p.type === "liquid" && isNum(p.concentration) && p.concentration > 0 && isNum(p.measure) && p.measure > 0);
    let firstTail = true;
    for (const target of tail) {
      if (target >= prev - EPS) continue;
      let pick = exact(target, products, lim);
      let note = null;
      if (!pick && liquid) {
        const n = Math.round(r6(target / liquid.concentration / liquid.measure));
        if (n >= 1) {
          const dose = r6(n * liquid.measure * liquid.concentration);
          if (dose < prev - EPS) {
            pick = { dose, productId: liquid.id };
            if (Math.abs(dose - target) > EPS) note = `${fmt(target)} mg is ${fmt(r6(n * liquid.measure))} mL of the ${fmt(liquid.concentration)} mg/mL liquid to the nearest ${liquid.measure} mL, which is ${fmt(dose)} mg.`;
          }
        }
      }
      const isMin = Math.abs(target - t.min) < EPS && o.start >= t.min - EPS;
      const duration = isMin ? o.linearEvery : (firstTail ? 28 : o.tailEvery);
      if (!isMin) firstTail = false;
      if (pick) {
        steps.push({ productId: pick.productId, dose: pick.dose, frequency: 1, duration });
        prev = pick.dose;
        if (note) notes.push(note);
      } else {
        needOther.push(steps.length);
        steps.push({ productId: null, dose: target, frequency: 1, duration });
        prev = target;
      }
    }
    // The minimum dose step was already given by the linear phase if it ended there.
    for (let i = 1; i < steps.length; i++) {
      if (Math.abs(steps[i].dose - steps[i - 1].dose) < EPS) { steps.splice(i, 1); i--; }
    }
    notes.push(`Minimum dose ${t.min} mg, then one month at the first tapering dose and reassess, then ${o.tailEvery} days at each later dose (chapter 46: at least 2 weeks a step, about 4 on average; smaller steps rather than longer gaps if withdrawal symptoms appear). Doses from Table 46-1.`);
    if (needOther.length) notes.push(`The products entered can't give ${needOther.length === 1 ? "one dose" : `${needOther.length} doses`} in the tail. An "Other" product (a liquid or compounded product arranged with a pharmacy) has been added for ${needOther.length === 1 ? "it" : "them"}; or add a liquid product and build again.`);
    // Fix the indexes after removing duplicates.
    const fixed = steps.map((s, i) => (s.productId === null ? i : -1)).filter(i => i >= 0);
    // Chapter 46: at least 2 weeks at each tapering dose (v2.1: a shorter interval needs accepting).
    const cautions = [];
    if (o.tailEvery < 14) cautions.push(`${o.tailEvery} ${o.tailEvery === 1 ? "day" : "days"} at each tapering dose is shorter than chapter 46 advises (at least 2 weeks a step, about 4 on average).`);
    // v2.2: also when the taper starts at the minimum dose (20 mg citalopram for 1 day, then 10 mg).
    if (o.start >= t.min - EPS && o.linearEvery < 14) cautions.push(`${o.linearEvery} ${o.linearEvery === 1 ? "day" : "days"} at each dose ${o.start > t.min + EPS ? "down to and at" : "at"} the minimum dose (${fmt(t.min)} mg) is shorter than the 2 to 4 weeks that suits most people (chapter 46).`);
    return { steps, notes, cautions, needOther: fixed, error: null };
  }

  // ---- Prednisone or prednisolone after long-term use ----
  // Beuschlein F et al, ESE/Endocrine Society guideline on glucocorticoid-induced adrenal
  // insufficiency, Eur J Endocrinol 2024;190(5):G25 and J Clin Endocrinol Metab 2024 (doi
  // 10.1210/clinem/dgae250), Table 4 (suggested taper by
  // current daily prednisone-equivalent dose):
  //   > 40 mg     5-10 mg less        every week
  //   20-40 mg    5 mg less           every week
  //   10-20 mg    2.5 mg less         every 1-4 weeks
  //   5-10 mg     1 mg less           every 1-4 weeks
  //   5 mg        1 mg less           every 4 weeks, without symptoms of adrenal insufficiency
  //                                   (or after a morning cortisol that shows recovery)
  // A band's boundary dose belongs to the band below it (20 mg is in "20-40": the next dose is 15).
  const STEROID_BANDS = [
    { above: 40, step: null, every: 7 },   // step: o.stepAbove40 (5 or 10)
    { above: 20, step: 5, every: 7 },
    { above: 10, step: 2.5, every: null }, // every: o.every10to20
    { above: 5, step: 1, every: null },    // every: o.every5to10
    { above: 0, step: 1, every: 28 }
  ];
  // o: { products, start, stepAbove40 (5-10), every10to20 (7-28 days), every5to10 (7-28 days),
  //      below5: "continue" (1 mg every 4 weeks to stop) or "hold" (stay on 5 mg and assess) }
  function steroid(o) {
    return finish(steroidSteps(o), o);
  }
  function steroidSteps(o) {
    const err = checkCommon(o, [["start", "current daily dose"], ["stepAbove40", "reduction above 40 mg"], ["every10to20", "days at each dose from 20 to 10 mg"], ["every5to10", "days at each dose from 10 to 5 mg"]]);
    if (err) return { steps: [], notes: [], needOther: [], error: err };
    // v2.2: the settings are checked here too, not only by the form.
    const weeks = x => Number.isInteger(x) && x >= 7 && x <= 28;
    if (!weeks(o.every10to20) || !weeks(o.every5to10)) return { steps: [], notes: [], needOther: [], error: "Days at each dose from 20 to 5 mg must be whole days from 7 to 28 (ESE/Endocrine Society 2024, Table 4: every 1 to 4 weeks)." };
    if (!(o.stepAbove40 >= 5 - EPS && o.stepAbove40 <= 10 + EPS)) return { steps: [], notes: [], needOther: [], error: "The reduction above 40 mg must be 5 to 10 mg a week (Table 4)." };
    const HOLD = 5;
    const hold = o.below5 === "hold";
    if (hold && o.start < HOLD - EPS) return { steps: [], notes: [], needOther: [], error: `${fmt(o.start)} mg is below ${HOLD} mg, the dose to hold at. Choose "Carry on" at 5 mg to keep reducing from here, or enter the steps by hand.` };
    const bandOf = d => STEROID_BANDS.find(b => d > b.above + EPS) || STEROID_BANDS[STEROID_BANDS.length - 1];
    const stepOf = b => (b.step === null ? o.stepAbove40 : b.step);
    const everyOf = b => (b.above === 10 ? o.every10to20 : b.above === 5 ? o.every5to10 : b.every);
    const lim = onceLim(o);
    const steps = [];
    const notes = [];
    let prev = firstPrev(o.start);
    let target = o.start;
    while (steps.length < MAX_STEPS) {
      const pick = pickBelow(target, prev, o.products, lim);
      if (!pick) {
        if (!steps.length) return { steps: [], notes: [], needOther: [], error: cantStart(o.start, o.products) };
        notes.push(`No dose below ${fmt(prev)} mg can be given with these products, so the taper stops there. Add a 1 mg tablet or a liquid to go further.`);
        break;
      }
      if (hold && pick.dose < HOLD - EPS) return { steps: [], notes: [], needOther: [], error: `${HOLD} mg, the dose to hold at, can't be given with these products (the nearest dose below ${fmt(prev)} mg is ${fmt(pick.dose)} mg). Add a 5 mg or 1 mg tablet.` };
      if (Math.abs(pick.dose - target) > EPS) notes.push(`${fmt(target)} mg can't be given with these products; ${fmt(pick.dose)} mg is used instead.`);
      const band = bandOf(pick.dose);
      steps.push({ productId: pick.productId, dose: pick.dose, frequency: 1, duration: everyOf(band) });
      prev = pick.dose;
      if (hold && pick.dose <= HOLD + EPS) {
        steps[steps.length - 1].duration = 28;
        notes.push(`Holds at ${HOLD} mg, within the physiological range (4-6 mg prednisone), then review before any further reduction: the sig, note and handout say to keep taking ${HOLD} mg until reviewed. From here the guideline suggests either a further gradual taper with clinical monitoring for adrenal insufficiency, or a morning cortisol (R 2.6, R 2.7).`);
        break;
      }
      let next = band.step === null ? Math.max(40, r6(pick.dose - stepOf(band))) : r6(pick.dose - stepOf(band));
      if (hold) next = Math.max(HOLD, next); // never step past the hold dose (v2.2: 7.5, 6.5, 5.5, then 5 mg)
      if (next < 1 - EPS) break; // after 1 mg, stop
      target = next;
    }
    if (steps.length >= MAX_STEPS) notes.push(`Stopped at ${MAX_STEPS} steps.`);
    notes.push("Taper from the ESE/Endocrine Society 2024 guideline (Table 4): weekly cuts above 20 mg, then 2.5 mg and 1 mg cuts every 1 to 4 weeks, and 1 mg every 4 weeks from 5 mg. Taper only once the underlying condition is controlled (R 2.2); after less than 3 to 4 weeks of treatment the guideline suggests no taper is needed (R 2.1).");
    return { steps, notes, needOther: [], finalAction: hold ? "review" : "stop", error: steps.length ? null : "No step could be made with these products." };
  }

  const api = { TABLE_46_1, STEROID_BANDS, linear, percentage, ssri, steroid, nearestBelow, exact, splitDose, weeklyCaution, checkSteps };
  root.TaperGenerators = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
