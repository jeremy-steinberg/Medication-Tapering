// Medication Tapering Calculator v1.2: calculation engine.
// Pure functions only: no DOM, no network, no storage. app.js reads the form, calls these and
// shows the results; tests/test.html checks them directly.
//
// Steps, by mode (numbers, or NaN where a field was left blank):
//   standard          { dose, frequency, duration }            one tablet strength for the whole taper
//   variableStrength  { strength, dose, frequency, duration }  tablet strength chosen per step
//   timeDosePairs     { duration, pairs: [{ dose, time }] }    time = morning | midday | evening | night
// dose is mg per administration; frequency is administrations a day; duration is days.
//
// opts.split: how far a tablet may be divided: 1 (whole tablets only), 2 (halves, the default) or
// 4 (quarters). Every dose must be a whole number of those pieces (v1.2; v1.0 accepted any fraction).
(function (root) {
  "use strict";

  const MODES = ["standard", "timeDosePairs", "variableStrength"];
  const SPLITS = [1, 2, 4];
  const TIMES = ["morning", "midday", "evening", "night"];
  const TIME_PHRASE = { morning: "in the morning", midday: "at midday", evening: "in the evening", night: "at night" };
  const TIME_LABEL = { morning: "Morning", midday: "Midday", evening: "Evening", night: "Night" };
  const SPLIT_WORDS = { 1: "whole tablets only", 2: "halves", 4: "quarters" };
  const EPS = 1e-6;

  const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

  // 1 to 10 as words; anything else as digits.
  function numberToWords(num) {
    return NUMBER_WORDS[num] || String(num);
  }

  // Up to 2 decimals without trailing zeros (1.5, 0.33, 2).
  function formatNumber(x) {
    return parseFloat(x.toFixed(2)).toString();
  }
  const formatTablets = formatNumber; // v1.1 name, kept for callers

  // "40 mg", "7.5 mg", "0.25 mg".
  function formatMg(x) {
    return `${formatNumber(x)} mg`;
  }

  // Tablet counts in quarters as a number with a fraction sign: 2, 1½, ½, ¾, 2¼.
  // Anything that is not a whole number of quarters falls back to 2 decimals.
  function formatPortion(count) {
    const quarters = Math.round(count * 4);
    if (Math.abs(count * 4 - quarters) > EPS) return formatNumber(count);
    const whole = Math.floor(quarters / 4);
    const frac = ["", "¼", "½", "¾"][quarters % 4];
    return whole === 0 ? (frac || "0") : `${whole}${frac}`;
  }

  // "tablet" up to 1, "tablets" above.
  function tabletWord(count) {
    return count > 1 + EPS ? "tablets" : "tablet";
  }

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

  const isNum = x => typeof x === "number" && !Number.isNaN(x) && Number.isFinite(x);
  const isWhole = x => isNum(x) && Math.abs(x - Math.round(x)) < EPS;
  const splitOf = opts => (opts && SPLITS.includes(opts.split) ? opts.split : 2);

  // Strength used by a step (the shared one unless variable strength).
  const strengthOf = (mode, tabletStrength, step) => (mode === "variableStrength" ? step.strength : tabletStrength);

  // Administrations of one step as [{ dose, perDay, time }].
  function doses(mode, step) {
    if (mode === "timeDosePairs") return (step.pairs || []).map(p => ({ dose: p.dose, perDay: 1, time: p.time }));
    return [{ dose: step.dose, perDay: step.frequency, time: null }];
  }

  // Can `dose` be given from `strength` tablets cut into `split` pieces? Returns null when it can,
  // otherwise { count, below, above }: the tablet count and the nearest doses that can be given.
  function undeliverable(dose, strength, split) {
    const pieces = dose / strength * split;
    if (Math.abs(pieces - Math.round(pieces)) < EPS && Math.round(pieces) >= 1) return null;
    const lo = Math.floor(pieces + EPS);
    const hi = Math.ceil(pieces - EPS);
    const r6 = x => Math.round(x * 1e6) / 1e6; // drop floating-point noise (0.33999999999999997)
    return {
      count: r6(dose / strength),
      below: lo >= 1 ? r6(lo / split * strength) : null,
      above: r6(hi / split * strength)
    };
  }

  function deliveryMessage(prefix, dose, strength, split, u) {
    const near = [u.below, u.above].filter(x => x !== null).map(formatMg).join(" or ");
    const options = [];
    if (split < 4) options.push("allow quarter tablets");
    options.push("use another tablet strength (Variable Strength Taper)");
    return `${prefix}: ${formatMg(dose)} is ${formatNumber(u.count)} of a ${formatMg(strength)} tablet, which can't be given with ${SPLIT_WORDS[split]}. Nearest doses that can be given: ${near}. Or ${options.join(", or ")}.`;
  }

  // Problems that stop a calculation. Each is { step, pair, field, message }; step and pair are
  // 0-based indexes into the steps given, or null for the whole form.
  function validate(mode, tabletStrength, steps, opts) {
    const problems = [];
    const add = (step, pair, field, message) => problems.push({ step, pair, field, message });
    const split = splitOf(opts);
    if (!MODES.includes(mode)) {
      add(null, null, "mode", "Choose a calculator type.");
      return problems;
    }
    const sharedOk = mode === "variableStrength" || (isNum(tabletStrength) && tabletStrength > 0);
    if (!sharedOk) add(null, null, "tabletStrength", "Enter a tablet strength greater than 0.");
    if (!steps.length) add(null, null, "steps", "Add at least one taper step.");

    steps.forEach((s, i) => {
      const n = `Step ${i + 1}`;
      let stepOk = true;
      const need = (field, label, ok, rule) => {
        if (!isNum(s[field])) { add(i, null, field, `${n}: enter the ${label}.`); stepOk = false; }
        else if (!ok(s[field])) { add(i, null, field, `${n}: the ${label} ${rule}.`); stepOk = false; }
      };
      if (mode === "variableStrength") need("strength", "tablet strength", x => x > 0, "must be greater than 0");
      if (mode !== "timeDosePairs") {
        need("dose", "dose", x => x > 0, "must be greater than 0");
        need("frequency", "times per day", x => x >= 1 && isWhole(x), "must be a whole number, 1 or more");
      }
      need("duration", "duration", x => x >= 1 && isWhole(x), "must be a whole number of days, 1 or more");

      if (mode === "timeDosePairs") {
        const pairs = s.pairs || [];
        if (!pairs.length) { add(i, null, "pairs", `${n}: add at least one dose-time pair.`); stepOk = false; }
        const seen = {};
        pairs.forEach((p, j) => {
          const pn = `${n}, dose-time pair ${j + 1}`;
          if (!isNum(p.dose)) { add(i, j, "dose", `${pn}: enter the dose.`); stepOk = false; }
          else if (!(p.dose > 0)) { add(i, j, "dose", `${pn}: the dose must be greater than 0.`); stepOk = false; }
          if (seen[p.time] !== undefined) {
            add(i, j, "time", `${n} has two ${p.time} doses: combine them into one.`);
            stepOk = false;
          }
          seen[p.time] = j;
        });
      }

      // Only check tablet pieces once the numbers themselves are sound.
      const strength = strengthOf(mode, tabletStrength, s);
      if (stepOk && (mode === "variableStrength" || sharedOk)) {
        if (mode === "timeDosePairs") {
          (s.pairs || []).forEach((p, j) => {
            const u = undeliverable(p.dose, strength, split);
            if (u) add(i, j, "dose", deliveryMessage(`${n}, ${p.time} dose`, p.dose, strength, split, u));
          });
        } else {
          const u = undeliverable(s.dose, strength, split);
          if (u) add(i, null, "dose", deliveryMessage(n, s.dose, strength, split, u));
        }
      }
    });
    return problems;
  }

  // Things worth a second look that do not stop the calculation (call after validate passes).
  function warnings(mode, tabletStrength, steps) {
    const out = [];
    let prev = null;
    steps.forEach((s, i) => {
      const daily = doses(mode, s).reduce((sum, d) => sum + d.dose * d.perDay, 0);
      if (prev !== null && daily > prev + EPS) {
        out.push(`Step ${i + 1} (${formatMg(daily)} a day) is higher than step ${i} (${formatMg(prev)} a day). Check this is intended.`);
      }
      if (mode !== "timeDosePairs" && s.frequency > 4) out.push(`Step ${i + 1} is ${s.frequency} times a day. Check this is intended.`);
      prev = daily;
    });
    return out;
  }

  function frequencyWords(frequency) {
    if (frequency === 1) return "once a day";
    if (frequency === 2) return "twice a day";
    return `${frequency} times a day`;
  }

  // "2 tablets", "½ tablet" (one strength) or "1 × 20 mg tablet", "½ of a 15 mg tablet" (variable).
  function portionPhrase(count, strength, showStrength) {
    if (!showStrength) return `${formatPortion(count)} ${tabletWord(count)}`;
    if (count < 1 - EPS) return `${formatPortion(count)} of a ${formatMg(strength)} tablet`;
    return `${formatPortion(count)} × ${formatMg(strength)} ${tabletWord(count)}`;
  }

  const dayWords = n => `${n} ${n === 1 ? "day" : "days"}`;

  // Totals and sig for valid steps (call validate first).
  //   tablets        [{ strength, kept, notKept }] by strength, ascending. kept assumes the rest of
  //                  a split tablet is used for a later dose; notKept assumes it is thrown away.
  //   totalText      the "Total Tablets to Prescribe" line
  //   notKeptText    the same if split pieces are not kept, or "" when that makes no difference
  //   totalDuration  days
  //   sig            the instructions, steps joined with ", then "
  function calculate(mode, tabletStrength, steps) {
    const byStrength = new Map();
    let totalDuration = 0;
    const sig = [];
    const showStrength = mode === "variableStrength";

    steps.forEach((s, i) => {
      totalDuration += s.duration;
      const strength = strengthOf(mode, tabletStrength, s);
      const t = byStrength.get(strength) || { exact: 0, notKept: 0 };
      const ds = doses(mode, s);
      for (const d of ds) {
        const count = d.dose / strength;
        t.exact += count * d.perDay * s.duration;
        t.notKept += Math.ceil(count - EPS) * d.perDay * s.duration;
      }
      byStrength.set(strength, t);

      const take = i === 0 ? "Take" : "then";
      if (mode === "timeDosePairs") {
        const parts = ds.slice().sort((a, b) => TIMES.indexOf(a.time) - TIMES.indexOf(b.time))
          .map(d => `${portionPhrase(d.dose / strength, strength, false)} (${formatMg(d.dose)}) ${TIME_PHRASE[d.time] || `in the ${d.time}`}`);
        sig.push(`${take} ${parts.join(" and ")} for ${dayWords(s.duration)}`);
      } else {
        sig.push(`${take} ${portionPhrase(s.dose / strength, strength, showStrength)} (${formatMg(s.dose)}) ${frequencyWords(s.frequency)} for ${dayWords(s.duration)}`);
      }
    });

    const tablets = Array.from(byStrength.entries()).sort((a, b) => a[0] - b[0])
      .map(([strength, t]) => ({ strength, kept: Math.ceil(t.exact - EPS), notKept: t.notKept }));
    const text = key => tablets.map(t => `${t[key]} × ${formatMg(t.strength)} ${t[key] === 1 ? "tablet" : "tablets"}`).join(", ");
    const totalText = text("kept");
    const notKeptText = tablets.some(t => t.notKept !== t.kept) ? text("notKept") : "";

    return { tablets, totalText, notKeptText, totalDuration, sig: sig.join(", ") };
  }

  // One row per day (standard, variableStrength) or per dose per day (timeDosePairs), from startDate.
  // Rows: { date: "DD-MM-YYYY", dosage, frequency } or { date, dosage, timeOfDay }.
  function buildSchedule(mode, tabletStrength, steps, startDate) {
    const rows = [];
    const current = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const describe = (dose, strength) => {
      const count = dose / strength;
      return `${formatMg(dose)} (${formatPortion(count)} × ${formatMg(strength)} ${tabletWord(count)})`;
    };
    for (const s of steps) {
      const strength = strengthOf(mode, tabletStrength, s);
      const ds = doses(mode, s).sort((a, b) => TIMES.indexOf(a.time) - TIMES.indexOf(b.time));
      for (let i = 0; i < s.duration; i++) {
        const date = formatDate(current);
        if (mode === "timeDosePairs") {
          for (const d of ds) rows.push({ date, dosage: describe(d.dose, strength), timeOfDay: TIME_LABEL[d.time] || d.time });
        } else {
          rows.push({ date, dosage: describe(s.dose, strength), frequency: frequencyWords(s.frequency) });
        }
        current.setDate(current.getDate() + 1);
      }
    }
    return rows;
  }

  const api = {
    MODES, SPLITS, TIMES, numberToWords, formatNumber, formatTablets, formatMg, formatPortion, formatDate, parseISODate,
    undeliverable, validate, warnings, calculate, buildSchedule
  };
  root.TaperEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
