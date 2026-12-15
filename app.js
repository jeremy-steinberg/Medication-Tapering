// Medication Tapering Calculator v1.2: page logic (form, results, PDF).
// Calculations are in taper-engine.js. Nothing entered leaves the browser.
(function () {
  "use strict";
  const E = window.TaperEngine;
  const $ = sel => document.querySelector(sel);
  let uid = 0;

  const TEMPLATE = { standard: "#tplStandard", timeDosePairs: "#tplTimeDose", variableStrength: "#tplVariable" };

  const mode = () => $("#calculatorType").value;
  const stepsBox = m => document.querySelector(`.tc-steps[data-mode="${m}"]`);
  const stepEls = m => Array.from(stepsBox(m).querySelectorAll(":scope > .taperStep"));
  const num = input => (input && input.value.trim() !== "" ? parseFloat(input.value) : NaN);

  // Gives each label in a cloned template its own input id.
  function linkLabels(el) {
    el.querySelectorAll(".input-group").forEach(g => {
      const label = g.querySelector("label");
      const field = g.querySelector("input, select");
      if (label && field) {
        field.id = `tc-f${++uid}`;
        label.htmlFor = field.id;
      }
    });
  }

  function clone(sel) {
    const el = document.querySelector(sel).content.firstElementChild.cloneNode(true);
    linkLabels(el);
    return el;
  }

  function addStep() {
    stepsBox(mode()).appendChild(clone(TEMPLATE[mode()]));
  }

  function addPair(stepEl) {
    stepEl.querySelector(".doseTimePairs").appendChild(clone("#tplPair"));
  }

  // Each calculator type keeps its own steps; switching only changes which are shown.
  function showMode() {
    const m = mode();
    document.querySelectorAll(".tc-steps").forEach(box => { box.hidden = box.dataset.mode !== m; });
    $("#tabletStrengthContainer").hidden = m === "variableStrength";
    clearMessages();
  }

  function readSteps(m) {
    return stepEls(m).map(el => {
      if (m === "timeDosePairs") {
        return {
          duration: num(el.querySelector(".tc-duration")),
          pairs: Array.from(el.querySelectorAll(".doseTimePair")).map(p => ({
            dose: num(p.querySelector(".tc-dose")),
            time: p.querySelector(".tc-time").value
          }))
        };
      }
      const s = { dose: num(el.querySelector(".tc-dose")), frequency: num(el.querySelector(".tc-frequency")), duration: num(el.querySelector(".tc-duration")) };
      if (m === "variableStrength") s.strength = num(el.querySelector(".tc-strength"));
      return s;
    });
  }

  function readForm() {
    const m = mode();
    return {
      mode: m,
      tabletStrength: m === "variableStrength" ? NaN : num($("#tabletStrength")),
      steps: readSteps(m),
      opts: { split: parseInt($("#splitTablets").value, 10) }
    };
  }

  // ---- Messages beside the form (instead of alert pop-ups) ----

  function clearMessages() {
    document.querySelectorAll(".tc-messages, .tc-warnings").forEach(box => { box.hidden = true; box.textContent = ""; });
    document.querySelectorAll("#taperingCalculator .tc-invalid").forEach(el => {
      el.classList.remove("tc-invalid");
      el.removeAttribute("aria-invalid");
    });
  }

  function fieldFor(m, problem) {
    if (problem.step === null) return problem.field === "tabletStrength" ? $("#tabletStrength") : null;
    const stepEl = stepEls(m)[problem.step];
    if (!stepEl) return null;
    if (problem.pair !== null) {
      const pair = stepEl.querySelectorAll(".doseTimePair")[problem.pair];
      return pair ? pair.querySelector(problem.field === "time" ? ".tc-time" : ".tc-dose") : null;
    }
    if (problem.field === "pairs") return stepEl.querySelector(".tc-add-pair");
    return stepEl.querySelector(`.tc-${problem.field}`);
  }

  function listInto(box, messages) {
    box.textContent = "";
    const list = document.createElement("ul");
    for (const text of messages) {
      const li = document.createElement("li");
      li.textContent = text;
      list.appendChild(li);
    }
    box.appendChild(list);
    box.hidden = false;
  }

  function clearResults() {
    $("#totalTablets").textContent = "";
    $("#totalDuration").textContent = "";
    $("#sigResult").textContent = "";
    $("#quantityNote").hidden = true;
    $("#quantityNote").textContent = "";
  }

  function showMessages(box, messages, m, problems) {
    listInto(box, messages);
    let first = null;
    for (const p of problems || []) {
      const field = fieldFor(m, p);
      if (field) {
        field.classList.add("tc-invalid");
        field.setAttribute("aria-invalid", "true");
        first = first || field;
      }
    }
    if (first) first.focus({ preventScroll: false });
  }

  // ---- Calculate ----

  function calculate() {
    clearMessages();
    const f = readForm();
    const problems = E.validate(f.mode, f.tabletStrength, f.steps, f.opts);
    if (problems.length) {
      clearResults(); // never leave results from earlier inputs beside a problem
      showMessages($("#formMessages"), problems.map(p => p.message), f.mode, problems);
      return;
    }
    const r = E.calculate(f.mode, f.tabletStrength, f.steps);
    $("#totalTablets").textContent = r.totalText;
    $("#totalDuration").textContent = String(r.totalDuration);
    $("#sigResult").textContent = r.sig;
    const note = $("#quantityNote");
    note.textContent = r.notKeptText
      ? `This assumes the rest of a split tablet is kept for a later dose. If it is thrown away: ${r.notKeptText}.`
      : "";
    note.hidden = !r.notKeptText;
    const warn = E.warnings(f.mode, f.tabletStrength, f.steps);
    if (warn.length) listInto($("#formWarnings"), warn);
  }

  // ---- PDF ----

  function downloadPDF() {
    clearMessages();
    const f = readForm();
    const problems = E.validate(f.mode, f.tabletStrength, f.steps, f.opts);
    const startDate = E.parseISODate($("#startDatePicker").value);
    const messages = problems.map(p => p.message);
    if (!startDate) messages.push("Select a valid start date.");
    if (messages.length) {
      showMessages($("#pdfMessages"), messages, f.mode, problems);
      if (!startDate) $("#startDatePicker").classList.add("tc-invalid");
      return;
    }
    if (!window.jspdf) {
      showMessages($("#pdfMessages"), ["The PDF library could not be loaded (it comes from cdnjs.cloudflare.com). Check the internet connection or network filter and reload the page."], f.mode, []);
      return;
    }
    const schedule = E.buildSchedule(f.mode, f.tabletStrength, f.steps, startDate);
    createPDF(schedule, $("#medicationName").value.trim(), f.mode);
  }

  // Same layout as v1.0: Date | Dose | Times per Day or Time of Day, one row per entry.
  function createPDF(schedule, medicationName, m) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const lineHeight = 10;
    const headerHeight = 22;
    let yOffset = 30;
    const dateColX = margin;
    const doseColX = pageWidth / 3;
    const thirdColX = (2 * pageWidth) / 3;
    const thirdHeader = m === "timeDosePairs" ? "Time of Day" : "Times per Day";

    doc.setFont("Helvetica", "");

    const addTitle = () => {
      doc.setFontSize(18);
      const title = "Medication Schedule";
      doc.text(title, margin, headerHeight);
      if (medicationName) {
        const x = margin + doc.getTextWidth(title) + 5;
        const forText = `for ${medicationName}`;
        doc.setFontSize(14);
        while (doc.getTextWidth(forText) + x > pageWidth - margin && doc.getFontSize() > 6) {
          doc.setFontSize(doc.getFontSize() - 1);
        }
        doc.text(forText, x, headerHeight);
      }
      doc.setFontSize(11);
    };

    const addColumnHeaders = () => {
      doc.setFontSize(12);
      doc.text("Date", dateColX, yOffset);
      doc.text("Dose", doseColX, yOffset);
      doc.text(thirdHeader, thirdColX, yOffset);
      yOffset += lineHeight;
      doc.setFontSize(11);
    };

    const addPageNumber = () => {
      doc.setFontSize(10);
      doc.text(`Page ${doc.internal.getNumberOfPages()}`, pageWidth - margin, pageHeight - margin);
      doc.setFontSize(11);
    };

    addTitle();
    addColumnHeaders();

    schedule.forEach((entry, index) => {
      if (index % 2 === 0) {
        doc.setFillColor(240, 240, 240);
        doc.rect(margin, yOffset, pageWidth - 2 * margin, lineHeight, "F");
      }
      doc.text(entry.date, dateColX, yOffset + lineHeight / 2);
      doc.text(entry.dosage, doseColX, yOffset + lineHeight / 2);
      doc.text(m === "timeDosePairs" ? entry.timeOfDay : entry.frequency, thirdColX, yOffset + lineHeight / 2);
      yOffset += lineHeight;
      if (yOffset >= pageHeight - margin) {
        addPageNumber();
        doc.addPage();
        yOffset = margin + headerHeight;
        addColumnHeaders();
      }
    });

    addPageNumber();
    doc.save("tapering_schedule.pdf");
  }

  // ---- Wiring ----

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function init() {
    $("#startDatePicker").value = todayISO();
    $("#calculatorType").addEventListener("change", showMode);
    $("#splitTablets").addEventListener("change", clearMessages);
    $("#addTaperStepButton").addEventListener("click", addStep);
    $("#calculateButton").addEventListener("click", calculate);
    $("#downloadPDFButton").addEventListener("click", downloadPDF);
    $("#taperForm").addEventListener("submit", e => { e.preventDefault(); calculate(); });

    $("#taperScheduleDiv").addEventListener("click", e => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const stepEl = btn.closest(".taperStep");
      if (btn.classList.contains("tc-remove-step")) stepEl.remove();
      else if (btn.classList.contains("tc-add-pair")) addPair(stepEl);
      else if (btn.classList.contains("tc-remove-pair")) btn.closest(".doseTimePair").remove();
    });

    // A corrected field stops being marked as a problem.
    $("#taperingCalculator").addEventListener("input", e => {
      if (e.target.classList.contains("tc-invalid")) {
        e.target.classList.remove("tc-invalid");
        e.target.removeAttribute("aria-invalid");
      }
    });

    $("#infoToggle").addEventListener("click", () => {
      const bar = $("#infoBar");
      bar.hidden = !bar.hidden;
      $("#infoToggle").setAttribute("aria-expanded", String(!bar.hidden));
      $("#infoToggle").classList.toggle("openButton", !bar.hidden);
    });

    showMode();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
