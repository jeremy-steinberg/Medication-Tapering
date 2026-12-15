// Medication Tapering Calculator v1.1: calculation engine.
// Pure functions only: no DOM, no network, no storage. app.js reads the form, calls these and
// shows the results; tests/test.html checks them directly.
//
// Steps, by mode (numbers, or NaN where a field was left blank):
//   standard          { dose, frequency, duration }            one tablet strength for the whole taper
//   variableStrength  { strength, dose, frequency, duration }  tablet strength chosen per step
//   timeDosePairs     { duration, pairs: [{ dose, time }] }    time = morning | midday | evening | night
//
// v1.1 reproduces v1.0's results exactly, known faults included (fractions of a tablet that cannot
// be cut are accepted; the variable-strength sig prints unrounded tablet counts). Those are fixed
// in v1.2, with tests that change at the same time. See docs/REFERENCE-CASES.md.
(function (root) {
  "use strict";

  const MODES = ["standard", "timeDosePairs", "variableStrength"];

  const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

  // 1 to 10 as words; anything else as digits.
  function numberToWords(num) {
    return NUMBER_WORDS[num] || String(num);
  }

  // Tablet counts to at most 2 decimals, without trailing zeros (1.5, 0.33, 2).
  function formatTablets(tablets) {
    return parseFloat(tablets.toFixed(2)).toString();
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

  function isNum(x) {
    return typeof x === "number" && !Number.isNaN(x);
  }

  // Problems that stop a calculation. Each is { step, pair, field, message }; step and pair are
  // 0-based indexes into the steps given, or null for the whole form. Same rules as v1.0: a tablet
  // strength above 0 (unless variable strength) and every step field filled in.
  function validate(mode, tabletStrength, steps) {
    const problems = [];
    if (!MODES.includes(mode)) {
      problems.push({ step: null, pair: null, field: "mode", message: "Choose a calculator type." });
      return problems;
    }
    if (mode !== "variableStrength" && !(isNum(tabletStrength) && tabletStrength > 0)) {
      problems.push({ step: null, pair: null, field: "tabletStrength", message: "Enter a tablet strength greater than 0." });
    }
    if (!steps.length) {
      problems.push({ step: null, pair: null, field: "steps", message: "Add at least one taper step." });
    }
    const fields = mode === "variableStrength" ? ["strength", "dose", "frequency", "duration"]
      : mode === "standard" ? ["dose", "frequency", "duration"] : ["duration"];
    const label = { strength: "tablet strength", dose: "dose", frequency: "times per day", duration: "duration" };
    steps.forEach((s, i) => {
      for (const f of fields) {
        if (!isNum(s[f])) problems.push({ step: i, pair: null, field: f, message: `Step ${i + 1}: enter the ${label[f]}.` });
      }
      if (mode === "timeDosePairs") {
        (s.pairs || []).forEach((p, j) => {
          if (!isNum(p.dose)) problems.push({ step: i, pair: j, field: "dose", message: `Step ${i + 1}, dose-time pair ${j + 1}: enter the dose.` });
        });
      }
    });
    return problems;
  }

  function frequencyWords(frequency, mode) {
    if (frequency === 1) return "once a day";
    if (frequency === 2) return "twice a day";
    return `${mode === "variableStrength" ? numberToWords(frequency) : frequency} times a day`;
  }

  // Totals and sig for valid steps (call validate first).
  //   totalTablets   whole tablets to prescribe (standard, timeDosePairs)
  //   perStrength    [{ strength, tablets }] in v1.0's order (variableStrength)
  //   totalText      the "Total Tablets to Prescribe" line
  //   totalDuration  days
  //   sig            the instructions, steps joined with "; "
  function calculate(mode, tabletStrength, steps) {
    const strength = mode === "variableStrength" ? 1 : tabletStrength;
    let totalTablets = 0;
    let totalDuration = 0;
    const perStrength = {};
    const sig = [];
    const take = () => (sig.length === 0 ? "Take" : "then");

    for (const s of steps) {
      totalDuration += s.duration;
      if (mode === "variableStrength") {
        perStrength[s.strength] = (perStrength[s.strength] || 0) + (s.dose * s.frequency / s.strength) * s.duration;
        // v1.0 prints this count unrounded (fixed in v1.2).
        const tabletsPerDose = s.dose / s.strength;
        sig.push(`${take()} ${tabletsPerDose} ${s.strength}mg tablet(s) ${frequencyWords(s.frequency, mode)} for ${s.duration} days`);
      } else if (mode === "timeDosePairs") {
        let stepTablets = 0;
        const parts = [];
        for (const p of s.pairs || []) {
          const tablets = p.dose / strength;
          stepTablets += tablets;
          parts.push(`${formatTablets(tablets)} tablet(s) in the ${p.time}`);
        }
        totalTablets += stepTablets * s.duration;
        sig.push(`${take()} ${parts.join(" and ")} for ${s.duration} days`);
      } else {
        totalTablets += (s.dose * s.frequency / strength) * s.duration;
        sig.push(`${take()} ${formatTablets(s.dose / strength)} tablet(s) ${frequencyWords(s.frequency, mode)} for ${s.duration} days`);
      }
    }

    // Object key order: integer-like strengths ascending, then the rest in insertion order (as v1.0).
    const strengthList = Object.entries(perStrength).map(([k, v]) => ({ strength: k, tablets: Math.ceil(v) }));
    const totalText = mode === "variableStrength"
      ? strengthList.map(x => `${x.tablets} tablet(s) of ${x.strength}mg`).join("; ")
      : String(Math.ceil(totalTablets));

    return {
      totalTablets: mode === "variableStrength" ? null : Math.ceil(totalTablets),
      perStrength: mode === "variableStrength" ? strengthList : null,
      totalText,
      totalDuration,
      sig: sig.join("; ").trim()
    };
  }

  // One row per day (standard, variableStrength) or per dose per day (timeDosePairs), from startDate.
  // Rows: { date: "DD-MM-YYYY", dosage, frequency } or { date, dosage, timeOfDay }.
  function buildSchedule(mode, tabletStrength, steps, startDate) {
    const rows = [];
    const current = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const describe = (dose, strength) => {
      const count = dose / strength;
      return `${dose}mg (${formatTablets(count)} x ${strength}mg ${count !== 1 ? "tablets" : "tablet"})`;
    };
    for (const s of steps) {
      for (let i = 0; i < s.duration; i++) {
        const date = formatDate(current);
        if (mode === "timeDosePairs") {
          for (const p of s.pairs || []) rows.push({ date, dosage: describe(p.dose, tabletStrength), timeOfDay: p.time });
        } else {
          const strength = mode === "variableStrength" ? s.strength : tabletStrength;
          rows.push({ date, dosage: describe(s.dose, strength), frequency: `${s.frequency} ${s.frequency > 1 ? "times" : "time"}` });
        }
        current.setDate(current.getDate() + 1);
      }
    }
    return rows;
  }

  const api = { MODES, numberToWords, formatTablets, formatDate, parseISODate, validate, calculate, buildSchedule };
  root.TaperEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
