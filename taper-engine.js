// Medication Tapering Calculator v2.2: calculation engine.
// Pure functions only: no DOM, no network, no storage. app.js reads the form, calls these and
// shows the results; tests/test.html checks them directly.
//
// A plan is { style, products, steps, finalAction }:
//   style     "perDay": each step is one dose taken `frequency` times a day
//             "times":  each step lists doses at set times of day
//   products  [{ id, type, strength, concentration, split, measure, label }]
//               type "tablet"  strength mg, split 1 | 2 | 4 (whole, halves, quarters)
//                    "capsule" strength mg (whole capsules only)
//                    "liquid"  concentration mg/mL, measure mL (smallest step a syringe gives, e.g. 0.1)
//                    "other"   compounded or anything else: given in mg "as labelled", not checked
//               label is optional free text (e.g. "Prednisone 5 mg"); otherwise one is made up
//               medicine (v2.1) is the active ingredient: the steps of one plan may use only one
//               medicine (prednisone and prednisolone count as one). The page requires it for every
//               product (v2.2, validate(plan, { requireMedicine: true }))
//   steps     [{ productId, duration, dose, frequency, pairs: [{ dose, time }] }]
//               productId COMBINE ("combine", v2.0) makes each dose from all the tablets and
//               capsules in the list together ("combine:<medicine>", v2.1: only that medicine's;
//               v2.2: never one with no medicine set), with the fewest pieces (combineDose): 9 mg is
//               1 × 5 mg + 4 × 1 mg tablets; 1700 mg is 4 × 400 mg + 1 × 100 mg capsules.
//               dose is mg per administration, duration days; time = morning | midday | evening | night
//               perDay uses dose and frequency; times uses pairs. Both may be present (the page keeps
//               both so switching style loses nothing); only the one for the style is read.
//   finalAction (v2.2, optional) "stop" | "continue" | "review": what follows the last step, added
//               to the sig and the clinical note (finalWords); left out, nothing is added
// Numbers are NaN where a field was left blank.
(function (root) {
  "use strict";

  const STYLES = ["perDay", "times"];
  const TYPES = ["tablet", "capsule", "liquid", "other"];
  const SPLITS = [1, 2, 4];
  const TIMES = ["morning", "midday", "evening", "night"];
  const TIME_PHRASE = { morning: "in the morning", midday: "at midday", evening: "in the evening", night: "at night" };
  const TIME_LABEL = { morning: "Morning", midday: "Midday", evening: "Evening", night: "Night" };
  const SPLIT_WORDS = { 1: "whole tablets only", 2: "halves", 4: "quarters" };
  const SMALL_VOLUME_ML = 0.2; // below this a dose is hard to measure accurately
  const EPS = 1e-6;
  const COMBINE = "combine";
  const MAX_PIECES = 20; // a combined dose of more pieces than this is refused
  const LONG_DAYS = 730; // a taper longer than this gets a warning (v2.1)

  // ---- Formatting ----

  const r6 = x => Math.round(x * 1e6) / 1e6; // drop floating-point noise (0.33999999999999997)

  // Up to 3 decimals without trailing zeros (1.5, 0.125, 2): a quarter of a 0.5 mg tablet is
  // 0.125 mg, not 0.13 mg (v2.1).
  function formatNumber(x) {
    return parseFloat(x.toFixed(3)).toString();
  }
  // mL to 3 decimals so 0.05 mL steps print exactly.
  function formatMl(x) {
    return `${parseFloat(x.toFixed(3))} mL`;
  }
  function formatMg(x) {
    return `${formatNumber(x)} mg`;
  }

  // Counts in quarters as a number with a fraction sign: 2, 1½, ½, ¾, 2¼; otherwise 2 decimals.
  function formatPortion(count) {
    const quarters = Math.round(count * 4);
    if (Math.abs(count * 4 - quarters) > EPS) return formatNumber(count);
    const whole = Math.floor(quarters / 4);
    const frac = ["", "¼", "½", "¾"][quarters % 4];
    return whole === 0 ? (frac || "0") : `${whole}${frac}`;
  }

  const plural = (count, word) => (count > 1 + EPS ? `${word}s` : word);

  // DD-MM-YYYY, as on the v1.0 PDF.
  function formatDate(date) {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${day}-${month}-${date.getFullYear()}`;
  }

  // "2027-01-04" -> local Date, or null when it is not a real date.
  function parseISODate(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
    return d;
  }

  const isNum = x => typeof x === "number" && Number.isFinite(x);
  const isWhole = x => isNum(x) && Math.abs(x - Math.round(x)) < EPS;

  // ---- Products ----

  // "5 mg tablet", "10 mg capsule", "2 mg/mL liquid", "other formulation". A name given is added
  // after it ("20 mg tablet, Apo-Prednisone") unless it already says the strength, so products of
  // one brand in different strengths can still be told apart.
  function describeProduct(p) {
    let base;
    let strengthText = null;
    if (p.type === "tablet" || p.type === "capsule") {
      strengthText = isNum(p.strength) ? formatMg(p.strength) : null;
      base = strengthText ? `${strengthText} ${p.type}` : p.type;
    } else if (p.type === "liquid") {
      strengthText = isNum(p.concentration) ? `${formatNumber(p.concentration)} mg/mL` : null;
      base = strengthText ? `${strengthText} liquid` : "liquid";
    } else base = "other formulation";
    const label = p.label ? p.label.trim() : "";
    if (!label) return base;
    if (p.type === "other") return label;
    // "Prednisone 5 mg" says 5 mg; "Prednisone 25 mg" does not.
    const says = strengthText && new RegExp(`(^|[^\\d.])${strengthText.replace(/\./g, "\\.").replace(/\s+/g, "\\s*")}`, "i").test(label);
    if (says) return label;
    return `${base}, ${label}`;
  }

  // ---- Combined strengths (v2.0) ----

  const isSolid = p => (p.type === "tablet" || p.type === "capsule") && isNum(p.strength) && p.strength > 0;
  const splitOf = p => (p.type === "tablet" ? (SPLITS.includes(p.split) ? p.split : 1) : 1);

  // The fewest pieces of the tablets and capsules in `products` that make `dose` mg:
  // [{ product, count }] (count in tablets, e.g. 1.5), largest strength first; null if it can't
  // be made in maxPieces pieces or fewer. A half or quarter tablet counts as a piece. Ties go to
  // fewer split pieces, then to the larger strengths, then to the product listed first.
  function combineDose(dose, products, maxPieces) {
    const cap = maxPieces || MAX_PIECES;
    const solids = products.filter(isSolid).map((p, order) => ({ p, order, unit: p.strength / splitOf(p), split: splitOf(p) }))
      .sort((a, b) => b.p.strength - a.p.strength || a.order - b.order);
    if (!solids.length || !(dose > 0)) return null;
    let best = null; // { pieces, splits, counts }
    const counts = new Array(solids.length).fill(0);
    (function search(i, rest, pieces, splits) {
      if (best && (pieces > best.pieces || (pieces === best.pieces && splits >= best.splits))) return;
      if (Math.abs(rest) < 1e-6) {
        if (!best || pieces < best.pieces || splits < best.splits) best = { pieces, splits, counts: counts.slice() };
        return;
      }
      if (i >= solids.length || rest < 0) return;
      const x = solids[i];
      const most = Math.min(Math.floor(r6(rest / x.unit) + 1e-9), (cap - pieces) * x.split);
      for (let n = most; n >= 0; n--) {
        const whole = Math.floor(n / x.split);
        const part = n % x.split ? 1 : 0;
        if (pieces + whole + part > cap) continue;
        counts[i] = n;
        search(i + 1, r6(rest - n * x.unit), pieces + whole + part, splits + part);
      }
      counts[i] = 0;
    })(0, r6(dose), 0, 0);
    if (!best) return null;
    return solids.map((x, i) => ({ product: x.p, count: r6(best.counts[i] / x.split) })).filter(x => x.count > EPS);
  }

  // ---- Medicines (v2.1) ----
  // The key of a product's medicine: "" when not set. Prednisone and prednisolone are dosed the
  // same (ESE/ES 2024), so a prednisolone liquid may finish a prednisone taper.
  const ALIASES = { prednisolone: "prednisone" };
  function medicineKey(p) {
    const k = ((p && p.medicine) || "").trim().toLowerCase().replace(/\s+/g, " ");
    return ALIASES[k] || k;
  }
  // What happens after the last step (v2.2): stop, keep the last dose until reviewed, or review
  // before the next reduction (keeping the last dose until then).
  const FINAL_ACTIONS = ["stop", "continue", "review"];
  const isCombine = id => typeof id === "string" && (id === COMBINE || id.startsWith(`${COMBINE}:`));
  const combineKey = id => (id.startsWith(`${COMBINE}:`) ? id.slice(COMBINE.length + 1) : "");

  // The step's product: a real one, or for COMBINE a stand-in that lists the solid products (of
  // one medicine for "combine:<medicine>"; v2.2: never a product with no medicine set).
  function combinedProduct(products, key) {
    const k = key || "";
    return { id: k ? `${COMBINE}:${k}` : COMBINE, type: "combined", medicineKey: k, parts: products.filter(p => isSolid(p) && (!k || medicineKey(p) === k)) };
  }
  function stepProduct(plan, id) {
    if (isCombine(id)) return combinedProduct(plan.products, combineKey(id));
    return plan.products[productIndex(plan, id)];
  }
  // The medicines the steps use, by name as entered ("Prednisone"), one per key.
  function medicinesUsed(plan) {
    const out = new Map();
    for (const id of usedIds(plan)) {
      const p = plan.products[productIndex(plan, id)];
      const k = medicineKey(p);
      if (k && !out.has(k)) out.set(k, p.medicine.trim());
    }
    return out;
  }
  // Products actually used by the steps (a combined step uses every solid product it takes from).
  function usedIds(plan) {
    const ids = new Set();
    for (const st of plan.steps) {
      if (!isCombine(st.productId)) { ids.add(st.productId); continue; }
      const c = combinedProduct(plan.products, combineKey(st.productId));
      for (const d of doses(plan.style, st)) for (const x of (isNum(d.dose) && combineDose(d.dose, c.parts)) || []) ids.add(x.product.id);
    }
    return ids;
  }

  function productProblems(products, requireMedicine) {
    const out = [];
    const add = (index, field, message) => out.push({ product: index, step: null, pair: null, field, message });
    if (!products.length) add(null, "products", "Add at least one product.");
    products.forEach((p, i) => {
      const n = `Product ${i + 1}`;
      if (requireMedicine && !medicineKey(p)) add(i, "medicine", `${n}: enter the medicine (for example citalopram).`);
      if (!TYPES.includes(p.type)) add(i, "type", `${n}: choose a type.`);
      else if (p.type === "tablet" || p.type === "capsule") {
        if (!isNum(p.strength)) add(i, "strength", `${n}: enter the ${p.type} strength.`);
        else if (!(p.strength > 0)) add(i, "strength", `${n}: the strength must be greater than 0.`);
        if (p.type === "tablet" && !SPLITS.includes(p.split)) add(i, "split", `${n}: choose how far the tablets can be split.`);
      } else if (p.type === "liquid") {
        if (!isNum(p.concentration)) add(i, "concentration", `${n}: enter the concentration (mg/mL).`);
        else if (!(p.concentration > 0)) add(i, "concentration", `${n}: the concentration must be greater than 0.`);
        if (!(isNum(p.measure) && p.measure > 0)) add(i, "measure", `${n}: choose the smallest volume that can be measured.`);
      }
    });
    return out;
  }

  // Can `dose` mg be given with product p? null when it can, otherwise
  // { unitsText, below, above }: what the dose comes to and the nearest doses that can be given.
  function undeliverable(dose, p) {
    if (p.type === "other") return null;
    if (p.type === "combined") {
      if (combineDose(dose, p.parts)) return null;
      // Nearest doses that can be made, on the grid of the smallest piece.
      const unit = Math.min(...p.parts.map(x => x.strength / splitOf(x)));
      let below = null;
      let above = null;
      for (let k = Math.floor(r6(dose / unit) + EPS); k >= 1 && below === null && k > dose / unit - 400; k--) if (r6(k * unit) < dose - EPS && combineDose(r6(k * unit), p.parts)) below = r6(k * unit);
      for (let k = Math.ceil(r6(dose / unit) - EPS); k < dose / unit + 400 && above === null; k++) if (r6(k * unit) > dose + EPS && combineDose(r6(k * unit), p.parts)) above = r6(k * unit);
      return { unitsText: null, below, above };
    }
    let unitMg; // mg in the smallest piece that can be given
    let units;
    if (p.type === "tablet") { unitMg = p.strength / p.split; units = `${formatNumber(dose / p.strength)} of a ${formatMg(p.strength)} tablet`; }
    else if (p.type === "capsule") { unitMg = p.strength; units = `${formatNumber(dose / p.strength)} of a ${formatMg(p.strength)} capsule`; }
    else { unitMg = p.concentration * p.measure; units = `${formatMl(r6(dose / p.concentration))} of ${formatNumber(p.concentration)} mg/mL liquid`; }
    const pieces = dose / unitMg;
    if (Math.abs(pieces - Math.round(pieces)) < EPS && Math.round(pieces) >= 1) return null;
    const lo = Math.floor(pieces + EPS);
    const hi = Math.ceil(pieces - EPS);
    return { unitsText: units, below: lo >= 1 ? r6(lo * unitMg) : null, above: r6(hi * unitMg) };
  }

  function deliveryMessage(prefix, dose, p, u) {
    const near = [u.below, u.above].filter(x => x !== null).map(formatMg).join(" or ");
    if (p.type === "combined") {
      return `${prefix}: ${formatMg(dose)} can't be made from the tablets and capsules listed in ${MAX_PIECES} pieces or fewer${near ? `. Nearest doses that can be: ${near}` : ""}. Or allow smaller pieces, or add a strength.`;
    }
    let why;
    const options = [];
    if (p.type === "tablet") {
      why = `which can't be given with ${SPLIT_WORDS[p.split]}`;
      if (p.split < 4) options.push("allow smaller pieces for this product");
    } else if (p.type === "capsule") {
      why = "and capsules can't be divided";
    } else {
      why = `which can't be measured in ${formatMl(p.measure)} steps`;
      options.push("choose a finer measuring step or a weaker liquid");
    }
    options.push("add another product for this step");
    return `${prefix}: ${formatMg(dose)} is ${u.unitsText}, ${why}. Nearest doses that can be given: ${near}. Or ${options.join(", or ")}.`;
  }

  // ---- Steps ----

  // Administrations of one step as [{ dose, perDay, time }].
  function doses(style, step) {
    if (style === "times") return (step.pairs || []).map(p => ({ dose: p.dose, perDay: 1, time: p.time }));
    return [{ dose: step.dose, perDay: step.frequency, time: null }];
  }

  const productIndex = (plan, id) => plan.products.findIndex(p => p.id === id);

  // Problems that stop a calculation: { product, step, pair, field, message } with 0-based indexes
  // (null where they do not apply). o.requireMedicine (v2.2): every product must name its medicine.
  function validate(plan, o) {
    const problems = [];
    const add = (step, pair, field, message) => problems.push({ product: null, step, pair, field, message });
    const { style, products, steps } = plan;
    if (!STYLES.includes(style)) {
      add(null, null, "style", "Choose how the doses are given.");
      return problems;
    }
    const pp = productProblems(products, !!(o && o.requireMedicine));
    if (plan.finalAction !== undefined && !FINAL_ACTIONS.includes(plan.finalAction)) add(null, null, "finalAction", "Choose what happens after the last step.");
    problems.push(...pp);
    const badProduct = new Set(pp.map(x => x.product));
    if (!steps.length) add(null, null, "steps", "Add at least one taper step.");

    steps.forEach((s, i) => {
      const n = `Step ${i + 1}`;
      let stepOk = true;
      const combined = isCombine(s.productId);
      const pi = combined ? -2 : productIndex(plan, s.productId);
      const parts = combined ? combinedProduct(products, combineKey(s.productId)).parts : [];
      if (combined && !parts.length) { add(i, null, "product", `${n}: combined strengths need at least one tablet or capsule product${combineKey(s.productId) ? " of that medicine" : ""}.`); stepOk = false; }
      else if (combined && new Set(parts.map(medicineKey).filter(Boolean)).size > 1) { add(i, null, "product", `${n}: combined strengths would mix medicines (${[...new Set(parts.map(p => (p.medicine || "").trim()).filter(Boolean))].join(" and ")}). Choose the combined strengths of one medicine.`); stepOk = false; }
      else if (pi === -1) { add(i, null, "product", `${n}: choose a product.`); stepOk = false; }
      const need = (field, label, ok, rule) => {
        if (!isNum(s[field])) { add(i, null, field, `${n}: enter the ${label}.`); stepOk = false; }
        else if (!ok(s[field])) { add(i, null, field, `${n}: the ${label} ${rule}.`); stepOk = false; }
      };
      if (style === "perDay") {
        need("dose", "dose", x => x > 0, "must be greater than 0");
        need("frequency", "times per day", x => x >= 1 && isWhole(x), "must be a whole number, 1 or more");
      }
      need("duration", "duration", x => x >= 1 && isWhole(x), "must be a whole number of days, 1 or more");

      if (style === "times") {
        const pairs = s.pairs || [];
        if (!pairs.length) { add(i, null, "pairs", `${n}: add at least one dose-time pair.`); stepOk = false; }
        const seen = new Set();
        pairs.forEach((p, j) => {
          const pn = `${n}, dose-time pair ${j + 1}`;
          if (!isNum(p.dose)) { add(i, j, "dose", `${pn}: enter the dose.`); stepOk = false; }
          else if (!(p.dose > 0)) { add(i, j, "dose", `${pn}: the dose must be greater than 0.`); stepOk = false; }
          if (seen.has(p.time)) { add(i, j, "time", `${n} has two ${p.time} doses: combine them into one.`); stepOk = false; }
          seen.add(p.time);
        });
      }

      // Only check what can be given once the numbers and the product are sound.
      if (!stepOk || badProduct.has(pi)) return;
      if (combined && products.some((p, k) => parts.includes(p) && badProduct.has(k))) return;
      const product = stepProduct(plan, s.productId);
      if (style === "times") {
        (s.pairs || []).forEach((p, j) => {
          const u = undeliverable(p.dose, product);
          if (u) add(i, j, "dose", deliveryMessage(`${n}, ${p.time} dose`, p.dose, product, u));
        });
      } else {
        const u = undeliverable(s.dose, product);
        if (u) add(i, null, "dose", deliveryMessage(n, s.dose, product, u));
      }
    });
    // One medicine per taper (v2.1): never a prednisone tablet in a citalopram taper.
    if (!problems.length) {
      const meds = medicinesUsed(plan);
      if (meds.size > 1) add(null, null, "products", `The steps use more than one medicine (${[...meds.values()].join(" and ")}). A taper is for one medicine: change the product of the steps that use the wrong one, or remove those products.`);
      // v2.2: nor a product with no medicine set beside one that has it.
      else if (meds.size === 1) {
        const unnamed = products.map((p, k) => (usedIds(plan).has(p.id) && !medicineKey(p) ? k + 1 : 0)).filter(Boolean);
        if (unnamed.length) add(null, null, "products", `Product${unnamed.length > 1 ? "s" : ""} ${unnamed.join(", ")} ${unnamed.length > 1 ? "have" : "has"} no medicine set, and the taper is ${[...meds.values()][0]}. Enter the medicine for ${unnamed.length > 1 ? "them" : "it"}.`);
      }
    }
    return problems;
  }

  // Worth a second look but not stopping the calculation (call after validate passes).
  function warnings(plan) {
    const out = [];
    let prev = null;
    let otherNoted = false;
    plan.steps.forEach((s, i) => {
      const ds = doses(plan.style, s);
      const daily = ds.reduce((sum, d) => sum + d.dose * d.perDay, 0);
      if (prev !== null && daily > prev + EPS) {
        out.push(`Step ${i + 1} (${formatMg(daily)} a day) is higher than step ${i} (${formatMg(prev)} a day). Check this is intended.`);
      }
      if (plan.style === "perDay" && s.frequency > 4) out.push(`Step ${i + 1} is ${s.frequency} times a day. Check this is intended.`);
      const p = stepProduct(plan, s.productId);
      if (p && p.type === "liquid") {
        const smallest = Math.min(...ds.map(d => d.dose / p.concentration));
        if (smallest < SMALL_VOLUME_ML - EPS) {
          out.push(`Step ${i + 1}: ${formatMl(r6(smallest))} is hard to measure accurately. Consider a weaker liquid, or a 1 mL oral syringe and a check of the technique.`);
        }
      }
      if (p && p.type === "other" && !otherNoted) {
        otherNoted = true;
        out.push("Other formulation: doses are printed in mg \"as labelled\" and are not checked against a product. Confirm the pharmacy can make them.");
      }
      prev = daily;
    });
    const days = plan.steps.reduce((sum, s) => sum + s.duration, 0);
    if (days > LONG_DAYS) out.push(`The taper lasts ${days} days (over ${Math.round(LONG_DAYS / 365)} years). Check this is intended; a long plan is usually better reviewed and rewritten along the way.`);
    return out;
  }

  // ---- Wording ----

  function frequencyWords(frequency) {
    if (frequency === 1) return "once a day";
    if (frequency === 2) return "twice a day";
    return `${frequency} times a day`;
  }

  const dayWords = n => `${n} ${n === 1 ? "day" : "days"}`;

  // What one dose is, in the product's units. many = more than one product in the plan, so the
  // strength or concentration has to be named.
  // A combined dose names every strength: "1 × 5 mg tablet + 4 × 1 mg tablets".
  function partsPhrase(dose, p) {
    return combineDose(dose, p.parts).map(x => (x.count < 1 - EPS
      ? `${formatPortion(x.count)} of a ${formatMg(x.product.strength)} ${x.product.type}`
      : `${formatPortion(x.count)} × ${formatMg(x.product.strength)} ${plural(x.count, x.product.type)}`)).join(" + ");
  }

  function amountPhrase(dose, p, many) {
    if (p.type === "combined") return partsPhrase(dose, p);
    if (p.type === "tablet" || p.type === "capsule") {
      const count = dose / p.strength;
      if (!many) return `${formatPortion(count)} ${plural(count, p.type)}`;
      if (count < 1 - EPS) return `${formatPortion(count)} of a ${formatMg(p.strength)} ${p.type}`;
      return `${formatPortion(count)} × ${formatMg(p.strength)} ${plural(count, p.type)}`;
    }
    if (p.type === "liquid") {
      const ml = formatMl(r6(dose / p.concentration));
      return many ? `${ml} of the ${formatNumber(p.concentration)} mg/mL liquid` : ml;
    }
    return null; // other: the mg dose is the instruction
  }

  // "1½ tablets (7.5 mg)", "2.5 mL (5 mg)", "3.4 mg (as labelled)". withLabel adds the product's
  // name ("½ of a 20 mg tablet (10 mg, Fluox dispersible)") when the products in use have different names.
  function dosePhrase(dose, p, many, withLabel) {
    const amount = amountPhrase(dose, p, many);
    const label = withLabel && p.label && p.label.trim() ? `, ${p.label.trim()}` : "";
    if (p.type === "combined") return `${amount} (${formatMg(dose)})`;
    if (amount) return `${amount} (${formatMg(dose)}${label})`;
    const name = p.label && p.label.trim() ? `, ${p.label.trim()}` : "";
    return `${formatMg(dose)} (as labelled${name})`;
  }

  // Schedule wording: "7.5 mg (1½ × 5 mg tablets)", "5 mg (2.5 mL of 2 mg/mL liquid)", "3.4 mg (as labelled)".
  function scheduleDosage(dose, p) {
    if (p.type === "combined") return `${formatMg(dose)} (${partsPhrase(dose, p)})`;
    if (p.type === "tablet" || p.type === "capsule") {
      const count = dose / p.strength;
      return `${formatMg(dose)} (${formatPortion(count)} × ${formatMg(p.strength)} ${plural(count, p.type)})`;
    }
    if (p.type === "liquid") return `${formatMg(dose)} (${formatMl(r6(dose / p.concentration))} of ${formatNumber(p.concentration)} mg/mL liquid)`;
    return `${formatMg(dose)} (as labelled)`;
  }

  // ---- Results ----

  // Totals and sig for a valid plan (call validate first).
  //   quantities     [{ productId, text, notKeptText }] in the order of the products list, only for
  //                  products the steps use. notKeptText is set when it differs: the total if the
  //                  rest of a split tablet is thrown away instead of kept for a later dose.
  //   totalText      every quantity joined with ", "
  //   notKeptText    the same with thrown-away pieces, or "" when that makes no difference
  //   totalDuration  days
  //   sig            the instructions, steps joined with ", then "
  function calculate(plan) {
    const { style, products, steps } = plan;
    const used = usedIds(plan);
    const many = used.size > 1 || steps.some(s => isCombine(s.productId));
    const labels = new Set(products.filter(p => used.has(p.id)).map(p => (p.label || "").trim()));
    const withLabel = used.size > 1 && labels.size > 1;
    const sums = new Map(products.map(p => [p.id, { exact: 0, notKept: 0, mg: 0 }]));
    let totalDuration = 0;
    const sig = [];

    steps.forEach((s, i) => {
      totalDuration += s.duration;
      const p = stepProduct(plan, s.productId);
      const ds = doses(style, s);
      for (const d of ds) {
        const n = d.perDay * s.duration;
        if (p.type === "combined") {
          for (const x of combineDose(d.dose, p.parts)) {
            const tx = sums.get(x.product.id);
            tx.mg += x.count * x.product.strength * n;
            tx.exact += x.count * n;
            tx.notKept += Math.ceil(x.count - EPS) * n;
          }
          continue;
        }
        const t = sums.get(p.id);
        t.mg += d.dose * n;
        if (p.type === "tablet" || p.type === "capsule") {
          const count = d.dose / p.strength;
          t.exact += count * n;
          t.notKept += Math.ceil(count - EPS) * n;
        } else if (p.type === "liquid") {
          t.exact += d.dose / p.concentration * n;
        }
      }
      const take = i === 0 ? "Take" : "then";
      if (style === "times") {
        const parts = ds.slice().sort((a, b) => TIMES.indexOf(a.time) - TIMES.indexOf(b.time))
          .map(d => `${dosePhrase(d.dose, p, many, withLabel)} ${TIME_PHRASE[d.time] || `in the ${d.time}`}`);
        sig.push(`${take} ${parts.join(" and ")} for ${dayWords(s.duration)}`);
      } else {
        sig.push(`${take} ${dosePhrase(s.dose, p, many, withLabel)} ${frequencyWords(s.frequency)} for ${dayWords(s.duration)}`);
      }
    });

    const quantities = products.filter(p => used.has(p.id)).map(p => {
      const t = sums.get(p.id);
      const name = p.label && p.label.trim() ? ` (${p.label.trim()})` : "";
      if (p.type === "tablet" || p.type === "capsule") {
        const kept = Math.ceil(t.exact - EPS);
        const unit = `${formatMg(p.strength)} ${p.type}`;
        const text = n => `${n} × ${unit}${n === 1 ? "" : "s"}${name}`;
        return { productId: p.id, text: text(kept), notKeptText: t.notKept !== kept ? text(t.notKept) : "" };
      }
      if (p.type === "liquid") {
        return { productId: p.id, text: `${Math.ceil(t.exact - EPS)} mL of ${formatNumber(p.concentration)} mg/mL liquid${name}`, notKeptText: "" };
      }
      return { productId: p.id, text: `${formatMg(r6(t.mg))} in total of the other formulation${name}`, notKeptText: "" };
    });

    const totalText = quantities.map(q => q.text).join(", ");
    const notKeptText = quantities.some(q => q.notKeptText) ? quantities.map(q => q.notKeptText || q.text).join(", ") : "";
    const fin = finalWords(plan);
    if (fin) sig.push(fin.sig);
    return { quantities, totalText, notKeptText, totalDuration, sig: sig.join(", ") };
  }

  // The words for plan.finalAction (v2.2), or null when it isn't set. mg: the last step's daily dose.
  function finalWords(plan) {
    if (!FINAL_ACTIONS.includes(plan.finalAction) || !plan.steps.length) return null;
    const last = plan.steps[plan.steps.length - 1];
    const mg = r6(doses(plan.style, last).reduce((sum, d) => sum + d.dose * d.perDay, 0));
    const m = formatMg(mg);
    if (plan.finalAction === "stop") return { action: "stop", mg: 0, sig: "then stop", note: "Stop.", patient: "Stop: no more doses." };
    if (plan.finalAction === "continue") return { action: "continue", mg, sig: `then continue the last dose (${m} a day) until reviewed`, note: `Continue ${m} a day until reviewed (the quantity covers the steps only).`, patient: "Keep taking the last dose every day until your prescriber reviews you. Don't stop it." };
    return { action: "review", mg, sig: `then continue the last dose (${m} a day) and review before any further reduction`, note: `Continue ${m} a day and review before any further reduction (the quantity covers the steps only).`, patient: "Keep taking the last dose every day and see your prescriber before reducing any further. Don't stop it." };
  }

  // One row per day ("perDay") or per dose per day ("times"), from startDate.
  // Rows: { date: "DD-MM-YYYY", dosage, frequency } or { date, dosage, timeOfDay }.
  function buildSchedule(plan, startDate) {
    const rows = [];
    const current = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    for (const s of plan.steps) {
      const p = stepProduct(plan, s.productId);
      const ds = doses(plan.style, s).sort((a, b) => TIMES.indexOf(a.time) - TIMES.indexOf(b.time));
      for (let i = 0; i < s.duration; i++) {
        const date = formatDate(current);
        if (plan.style === "times") {
          for (const d of ds) rows.push({ date, dosage: scheduleDosage(d.dose, p), timeOfDay: TIME_LABEL[d.time] || d.time });
        } else {
          rows.push({ date, dosage: scheduleDosage(s.dose, p), frequency: frequencyWords(s.frequency) });
        }
        current.setDate(current.getDate() + 1);
      }
    }
    return rows;
  }

  // One row per step, for the handout and the clinical note (call validate first).
  // Rows: { step (1-based), from, to (DD-MM-YYYY), days, mgPerDay, take }; take is what to take
  // each day without "Take" or the duration: "2 × 20 mg tablets (40 mg) once a day",
  // "1 × 5 mg tablet (5 mg) in the morning and ½ of a 5 mg tablet (2.5 mg) at night".
  // Strengths are always named, so a handout read on its own is clear.
  function buildRanges(plan, startDate) {
    const { style, products, steps } = plan;
    const used = usedIds(plan);
    const labels = new Set(products.filter(p => used.has(p.id)).map(p => (p.label || "").trim()));
    const withLabel = used.size > 1 && labels.size > 1;
    const day = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    return steps.map((s, i) => {
      const p = stepProduct(plan, s.productId);
      const ds = doses(style, s);
      const from = formatDate(day);
      day.setDate(day.getDate() + s.duration - 1);
      const to = formatDate(day);
      day.setDate(day.getDate() + 1);
      let take;
      if (style === "times") {
        take = ds.slice().sort((a, b) => TIMES.indexOf(a.time) - TIMES.indexOf(b.time))
          .map(d => `${dosePhrase(d.dose, p, true, withLabel)} ${TIME_PHRASE[d.time] || `in the ${d.time}`}`).join(" and ");
      } else {
        take = `${dosePhrase(s.dose, p, true, withLabel)} ${frequencyWords(s.frequency)}`;
      }
      const mgPerDay = r6(ds.reduce((sum, d) => sum + d.dose * d.perDay, 0));
      return { step: i + 1, from, to, days: s.duration, mgPerDay, take };
    });
  }

  // Text for the clinical record (call validate first). o: { medication (optional) }.
  // o.extraNotes (v2.1): lines to add to the notes, e.g. what "Build a taper" flagged.
  function clinicalNote(plan, startDate, o) {
    const opts = o || {};
    const r = calculate(plan);
    const ranges = buildRanges(plan, startDate);
    const name = opts.medication && opts.medication.trim() ? opts.medication.trim() : ([...medicinesUsed(plan).values()][0] || "Medication");
    const lines = [];
    lines.push(`${name} taper: ${r.totalDuration} ${r.totalDuration === 1 ? "day" : "days"}, ${ranges[0].from} to ${ranges[ranges.length - 1].to}.`);
    lines.push(`Sig: ${r.sig}.`);
    lines.push(`Dispense: ${r.totalText}.${r.notKeptText ? ` If the rest of a split tablet is thrown away: ${r.notKeptText}.` : ""}`);
    lines.push("Steps:");
    for (const x of ranges) lines.push(`${x.step}. ${x.from} to ${x.to} (${x.days} ${x.days === 1 ? "day" : "days"}), ${formatMg(x.mgPerDay)} a day: ${x.take}`);
    const fin = finalWords(plan);
    if (fin) lines.push(`After ${ranges[ranges.length - 1].to}: ${fin.note}`);
    const warn = warnings(plan).concat(opts.extraNotes || []);
    if (warn.length) {
      lines.push("Notes:");
      for (const w of warn) lines.push(`- ${w}`);
    }
    return lines.join("\n");
  }

  const api = {
    STYLES, TYPES, SPLITS, TIMES, SMALL_VOLUME_ML, COMBINE, MAX_PIECES, LONG_DAYS, FINAL_ACTIONS, finalWords, combineDose, combinedProduct, medicineKey, medicinesUsed, isCombine,
    formatNumber, formatMg, formatMl, formatPortion, formatDate, parseISODate,
    describeProduct, undeliverable, scheduleDosage, validate, warnings, calculate, buildSchedule, buildRanges, clinicalNote
  };
  root.TaperEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
