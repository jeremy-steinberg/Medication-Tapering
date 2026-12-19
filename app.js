// Medication Tapering Calculator v2.3: page logic (products, steps, results, handout, clinical note).
// Calculations are in taper-engine.js. Nothing entered leaves the browser.
(function () {
  "use strict";
  const E = window.TaperEngine;
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  let uid = 0;
  let productSeq = 0;

  const num = input => (input && input.value.trim() !== "" ? parseFloat(input.value) : NaN);
  const style = () => $("#dosingStyle").value;
  const productEls = () => $$("#productList > .tc-product");
  const stepEls = () => $$("#stepList > .taperStep");

  // Gives each label in a cloned template its own field id.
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

  // ---- Reading the form ----

  function readProduct(el) {
    return {
      id: el.dataset.id,
      type: el.querySelector(".tc-type").value,
      strength: num(el.querySelector(".tc-strength")),
      split: parseInt(el.querySelector(".tc-split").value, 10),
      concentration: num(el.querySelector(".tc-concentration")),
      measure: parseFloat(el.querySelector(".tc-measure").value),
      label: el.querySelector(".tc-label").value,
      medicine: el.querySelector(".tc-medicine").value // v2.2: a field on every product (required); one medicine per taper
    };
  }

  function readStep(el) {
    return {
      productId: el.querySelector(".tc-product-select").value,
      dose: num(el.querySelector(":scope > .tc-perday .tc-dose")),
      frequency: num(el.querySelector(".tc-frequency")),
      duration: num(el.querySelector(".tc-duration")),
      pairs: Array.from(el.querySelectorAll(".doseTimePair")).map(p => ({
        dose: num(p.querySelector(".tc-dose")),
        time: p.querySelector(".tc-time").value
      }))
    };
  }

  function readPlan() {
    return { style: style(), products: productEls().map(readProduct), steps: stepEls().map(readStep), finalAction: $("#finalAction").value };
  }

  // ---- Products ----

  const productName = (el, i) => `Product ${i + 1}: ${E.describeProduct(readProduct(el))}`;

  // Shows the fields for each product's type, renames products and refreshes every step's product list.
  function refreshProducts() {
    const els = productEls();
    els.forEach((el, i) => {
      const type = el.querySelector(".tc-type").value;
      el.querySelectorAll(".tc-for-strength").forEach(x => { x.hidden = !(type === "tablet" || type === "capsule"); });
      el.querySelectorAll(".tc-for-split").forEach(x => { x.hidden = type !== "tablet"; });
      el.querySelectorAll(".tc-for-liquid").forEach(x => { x.hidden = type !== "liquid"; });
      el.querySelector(".tc-strength").previousElementSibling.textContent = type === "capsule" ? "Capsule strength (mg):" : "Tablet strength (mg):";
      el.querySelector(".tc-product-name").textContent = productName(el, i);
      el.querySelector(".tc-remove-product").hidden = els.length < 2;
      el.querySelector(".tc-remove-product").setAttribute("aria-label", `Remove product ${i + 1}`);
      const msg = el.querySelector(".tc-product-msg");
      if (msg) msg.hidden = true; // the "can't be removed yet" message (v2.3) goes once anything changes
    });
    const options = els.map((el, i) => ({ id: el.dataset.id, text: productName(el, i) }));
    // Two or more tablet or capsule strengths can be combined in one dose (v2.0), within one
    // medicine (v2.1): "Combined strengths: Prednisone, fewest tablets or capsules".
    const all = els.map(readProduct);
    const meds = productMedicines(all);
    if (!meds.size) {
      if (E.combinedProduct(all).parts.length > 1) options.push({ id: E.COMBINE, text: "Combined strengths: fewest tablets or capsules" });
    } else {
      for (const [key, name] of meds) {
        if (E.combinedProduct(all, key).parts.length > 1) options.push({ id: `${E.COMBINE}:${key}`, text: `Combined strengths: ${name}, fewest tablets or capsules` });
      }
    }
    refreshMedicineChoice(meds);
    syncMedicine(meds);
    for (const sel of $$(".tc-product-select")) {
      const keep = sel.value;
      sel.textContent = "";
      for (const o of options) sel.add(new Option(o.text, o.id));
      sel.value = options.some(o => o.id === keep) ? keep : options[0].id;
    }
    $("#taperScheduleDiv").dataset.many = String(els.length > 1);
    showPresetNotes();
  }

  // ---- Medicines (v2.1) ----

  // The medicines of the products, in list order: Map key -> name ("prednisone" -> "Prednisone").
  function productMedicines(products) {
    const m = new Map();
    for (const p of products) {
      const k = E.medicineKey(p);
      if (k && !m.has(k)) m.set(k, p.medicine.trim());
    }
    return m;
  }

  // v2.2: the handout's medicine name follows the products' medicine until it is typed over, and
  // steroid sick-day advice goes as soon as no product is prednisone or prednisolone.
  function syncMedicine(meds) {
    const box = $("#medicationName");
    if (meds.size === 1) {
      const name = [...meds.values()][0];
      if (!box.value.trim() || box.value === box.dataset.auto) { box.value = name; box.dataset.auto = name; }
    }
    if (meds.size && !meds.has("prednisone")) $("#includeSickDay").checked = false;
  }

  // Whole words only (v2.2): "escitalopram" does not contain the word "citalopram".
  const words = t => ` ${String(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  const hasWord = (text, word) => words(word).trim() !== "" && words(text).includes(words(word));
  // Every medicine the calculator knows by name, to catch a heading that names another one.
  const KNOWN_MEDICINES = () => [...new Set(PRESETS.map(p => p.medicine).filter(Boolean).concat(Object.values(G.TABLE_46_1).map(t => t.name)))];
  // A problem with the handout's medicine name, or null. The name must name the products'
  // medicine as a word, and no other medicine the calculator knows.
  function nameProblem(name, plan, key, medName) {
    const mine = [...new Set([medName, ...plan.products.filter(p => E.medicineKey(p) === key).map(p => p.medicine.trim())].filter(Boolean))];
    if (!mine.some(m => hasWord(name, m))) return `The medicine name "${name}" doesn't name the products' medicine (${mine.join(" or ")}). Correct it before printing or copying.`;
    const others = KNOWN_MEDICINES().filter(k => !mine.some(m => words(m) === words(k)) && hasWord(name, k));
    if (others.length) return `The medicine name "${name}" names ${others.join(" and ")}, but the products are ${medName}. Correct it before printing or copying.`;
    return null;
  }
  // Steroid sick-day advice only for a prednisone or prednisolone taper (v2.2).
  const sickDayAllowed = plan => { const meds = E.medicinesUsed(plan); return meds.size === 1 && meds.has("prednisone"); };

  // "Medicine" in the builder: shown when the products are of more than one medicine.
  function refreshMedicineChoice(meds) {
    const sel = $("#genMedicine");
    if (!sel) return;
    const keep = sel.value;
    sel.textContent = "";
    for (const [key, name] of meds) sel.add(new Option(name, key));
    if ([...meds.keys()].includes(keep)) sel.value = keep;
    sel.closest(".input-group").hidden = meds.size < 2;
  }

  // The products "Build a taper" may use: those of the chosen medicine when there is more than
  // one (never a prednisone tablet in a citalopram taper); all of them otherwise.
  function builderProducts(products) {
    const meds = productMedicines(products);
    if (meds.size < 2) return { key: meds.size ? [...meds.keys()][0] : "", name: meds.size ? [...meds.values()][0] : "", products, left: [] };
    const key = $("#genMedicine").value;
    const mine = products.filter(p => E.medicineKey(p) === key);
    return { key, name: meds.get(key), products: mine, left: products.filter(p => !mine.includes(p)) };
  }

  // ---- NZ product presets (products.js) ----

  const PRESETS = (window.TaperProducts && window.TaperProducts.PRESETS) || [];

  // Notes for the presets whose products are still in the list.
  function showPresetNotes() {
    const box = $("#presetNotes");
    if (!box) return;
    const ids = new Set(productEls().map(el => el.dataset.preset).filter(Boolean));
    box.textContent = "";
    for (const p of PRESETS.filter(x => ids.has(x.id))) {
      const div = document.createElement("div");
      div.className = "tc-preset-note";
      const strong = document.createElement("strong");
      strong.textContent = `${p.name}: `;
      div.appendChild(strong);
      div.appendChild(document.createTextNode(`${p.note} Source: ${p.source}.`));
      box.appendChild(div);
    }
    box.hidden = !ids.size;
  }

  // A product row nobody has filled in yet (the one the page starts with).
  function isBlankProduct(el) {
    const p = readProduct(el);
    return !Number.isFinite(p.strength) && !Number.isFinite(p.concentration) && !p.label.trim() && !el.dataset.preset;
  }

  function addPreset(id) {
    const preset = PRESETS.find(p => p.id === id);
    if (!preset) return;
    const before = productEls();
    const blank = before.length === 1 && isBlankProduct(before[0]) ? before[0] : null;
    const added = preset.products.map(v => {
      const el = addProduct(Object.assign({}, v, { medicine: preset.medicine }));
      el.dataset.preset = preset.id;
      return el;
    });
    if (blank) {
      // Steps that pointed at the blank row move to the first preset product.
      for (const sel of $$(".tc-product-select")) if (sel.value === blank.dataset.id) sel.value = added[0].dataset.id;
      blank.parentNode.removeChild(blank);
    }
    refreshProducts();
    if (preset.medicine) {
      const key = E.medicineKey({ medicine: preset.medicine });
      if ([...$("#genMedicine").options].some(o => o.value === key)) $("#genMedicine").value = key;
    }
    if (G && G.TABLE_46_1[preset.id]) { $("#genMethod").value = "ssri"; showMethod(); $("#genDrug").value = preset.id; showDrug(); }
    else if (preset.builder) setBuilder(preset.builder);
    else if (preset.id === "prednisone" || preset.id === "prednisolone-liquid") { $("#genMethod").value = "steroid"; showMethod(); $("#includeSickDay").checked = true; }
    openGuidance(preset.id);
  }

  // values: { type, strength, split, concentration, measure, label, medicine } (any may be left out).
  function addProduct(values) {
    const el = clone("#tplProduct");
    el.dataset.id = `p${++productSeq}`;
    const v = values || {};
    const set = (cls, x) => { if (x !== undefined) el.querySelector(cls).value = String(x); };
    set(".tc-type", v.type); set(".tc-strength", v.strength); set(".tc-split", v.split);
    set(".tc-concentration", v.concentration); set(".tc-measure", v.measure); set(".tc-label", v.label); set(".tc-medicine", v.medicine);
    $("#productList").appendChild(el);
    refreshProducts();
    return el;
  }

  function removeProduct(el) {
    const id = el.dataset.id;
    const users = stepEls().map((s, i) => (s.querySelector(".tc-product-select").value === id ? i + 1 : 0)).filter(Boolean);
    if (users.length) {
      const index = productEls().indexOf(el) + 1;
      // v2.3: said beside the product, not only in the form messages far down the page (where it
      // went unseen, so Remove seemed to do nothing).
      const text = `Product ${index} can't be removed yet: step${users.length > 1 ? "s" : ""} ${users.join(", ")} use${users.length > 1 ? "" : "s"} it. Choose another product for ${users.length > 1 ? "those steps" : "that step"} in the taper schedule first, or build the taper again without it.`;
      let msg = el.querySelector(".tc-product-msg");
      if (!msg) {
        msg = document.createElement("div");
        msg.className = "tc-messages tc-product-msg";
        msg.setAttribute("role", "alert");
        el.querySelector(".tc-product-head").after(msg);
      }
      listInto(msg, [text]);
      msg.hidden = false;
      listInto($("#formMessages"), [text]);
      return;
    }
    el.remove();
    refreshProducts();
  }

  // ---- Steps ----

  function renumberSteps() {
    stepEls().forEach((el, i) => {
      el.querySelector(".tc-step-name").textContent = `Step ${i + 1}`;
      el.querySelector(".tc-remove-step").setAttribute("aria-label", `Remove step ${i + 1}`);
    });
  }

  function addStep() {
    const el = clone("#tplStep");
    const last = stepEls().pop();
    $("#stepList").appendChild(el);
    refreshProducts();
    // A new step uses the product of the step before it.
    if (last) el.querySelector(".tc-product-select").value = last.querySelector(".tc-product-select").value;
    if (style() === "times") addPair(el);
    renumberSteps();
    return el;
  }

  function addPair(stepEl) {
    const el = clone("#tplPair");
    stepEl.querySelector(".doseTimePairs").appendChild(el);
    return el;
  }

  // Both kinds of dose fields stay in every step; the style only decides which are shown and read.
  function showStyle() {
    $("#taperScheduleDiv").dataset.style = style();
    if (style() === "times") {
      for (const s of stepEls()) if (!s.querySelector(".doseTimePair")) addPair(s);
    }
    clearMessages();
  }

  // ---- Build a taper (generators.js) ----

  // "When taken" in the builder: the times of day the daily total is split across.
  const TIMES = { once: null, night: ["night"], bd: ["morning", "night"], tds: ["morning", "midday", "night"] };
  const TIME_NAMES = { morning: "Morning", midday: "Midday", evening: "Evening", night: "Night" };
  // A preset's builder settings (products.js), over the page's defaults so nothing is left over
  // from the medicine chosen before.
  const BUILDER_DEFAULTS = { percent: 10, every: "", stopBelow: "", allowOther: true, times: "once", maxPerWeek: "" };
  function setBuilder(b) {
    $("#genMethod").value = b.method;
    showMethod();
    const v = Object.assign({}, BUILDER_DEFAULTS, b);
    $("#genPercent").value = String(v.percent);
    $("#genEvery").value = String(v.every);
    $("#genStopBelow").value = String(v.stopBelow);
    $("#genAllowOther").checked = !!v.allowOther;
    $("#genTimes").value = v.times;
    $("#genMaxPerWeek").value = String(v.maxPerWeek);
  }

  const G = window.TaperGenerators;
  let built = null; // the last preview: { result, products } or null
  // Cautions accepted when "Build a taper" filled the steps: shown with the warnings and in the
  // clinical note until the steps are changed by hand (v2.1).
  let appliedNotes = [];
  // v2.2: the settings the steps were built with; once the steps are edited by hand, the
  // builder's checks run again on them (G.checkSteps) in place of the accepted cautions.
  let builtWith = null;
  let handEdited = false;

  const EVIDENCE = {
    ssri: "Aiken, Difficult to Treat Depression (Carlat), chapter 46: linear reductions to the minimum effective dose, where relapse is the main risk, then hyperbolic steps from Table 46-1 (based on serotonin transporter occupancy, after Horowitz and Taylor, Lancet Psychiatry 2019) for withdrawal. One month at the first tapering dose, then at least 2 weeks at each dose; if withdrawal symptoms appear, go back to the last comfortable dose and use smaller steps.",
    percentage: "Proportional taper: each cut is a percentage of the current dose, so the steps get smaller as the dose falls. It is a practical approximation of a hyperbolic taper, not an exact match to receptor occupancy (Horowitz and Taylor, Lancet Psychiatry 2019; Maudsley Deprescribing Guidelines 2024). For antidepressants, around 10% of the current dose every 2 to 4 weeks is a common starting point, adjusted to how the person feels; for gabapentin and pregabalin, 5 to 10% every 2 to 6 weeks (bpac 2024). \"When taken\" splits each day's total across the day.",
    linear: "The same reduction each time. Check the guidance for the medicine about the rate, particularly near the end of the taper.",
    steroid: "ESE/Endocrine Society 2024 guideline on glucocorticoid-induced adrenal insufficiency, Table 4: faster, larger cuts at high doses, slower and smaller as the dose nears the physiological range (4 to 6 mg prednisone), where adrenal insufficiency becomes possible. Taper only once the underlying condition is controlled; after less than 3 to 4 weeks of treatment no taper is needed. Prednisone and prednisolone are dosed the same. See \"Steroids: adrenal insufficiency and sick days\" below."
  };

  function showMethod() {
    const method = $("#genMethod").value;
    $(".tc-builder-fields").dataset.method = method;
    $("#genEvidence").textContent = EVIDENCE[method];
    hidePreview();
  }

  function hidePreview() {
    built = null;
    if ($("#genCautions")) $("#genCautions").hidden = true;
    $("#genPreview").hidden = true;
    $("#genMessages").hidden = true;
    $("#genMessages").textContent = "";
  }

  // The SSRI linear step starts from the table's usual reduction for the medicine.
  function showDrug() {
    const t = G.TABLE_46_1[$("#genDrug").value];
    if (t) $("#genLinearStep").value = String(t.linearStep);
    hidePreview();
  }

  const genNum = id => num($(id));

  function buildOptions(products) {
    const method = $("#genMethod").value;
    if (method === "ssri") {
      return { method, products, drug: $("#genDrug").value, start: genNum("#genStart"), linearStep: genNum("#genLinearStep"),
        linearEvery: genNum("#genLinearEvery"), tailEvery: genNum("#genTailEvery"), combine: $("#genCombine").checked };
    }
    const times = TIMES[$("#genTimes").value] || null;
    const maxPerWeek = genNum("#genMaxPerWeek");
    const combine = $("#genCombine").checked;
    if (method === "percentage") {
      return { method, products, start: genNum("#genStart"), percent: genNum("#genPercent"), every: genNum("#genEvery"), stopBelow: genNum("#genStopBelow"), allowOther: $("#genAllowOther").checked, times, maxPerWeek, combine };
    }
    if (method === "steroid") {
      return { method, products, start: genNum("#genStart"), stepAbove40: genNum("#genStepAbove40"), every10to20: genNum("#genEvery10to20"),
        every5to10: genNum("#genEvery5to10"), below5: $("#genBelow5").value, combine };
    }
    return { method, products, start: genNum("#genStart"), step: genNum("#genStep"), every: genNum("#genEvery"), end: genNum("#genEnd"), times, maxPerWeek, combine };
  }

  const OTHER_LABEL = "Liquid or compounded product from a pharmacy";

  function previewTaper() {
    hidePreview();
    const plan = readPlan();
    // Product problems first: the generators need real strengths.
    const productProblems = E.validate({ style: "perDay", products: plan.products, steps: [] }, { requireMedicine: true }).filter(p => p.product !== null && p.product !== undefined);
    if (productProblems.length) {
      showMessages($("#genMessages"), productProblems.map(p => p.message), productProblems);
      return;
    }
    const med = builderProducts(plan.products);
    const o = buildOptions(med.products);
    const days = [o.every, o.linearEvery, o.tailEvery, o.every10to20, o.every5to10].filter(x => x !== undefined);
    let result;
    const tableName = o.method === "ssri" && G.TABLE_46_1[o.drug] ? G.TABLE_46_1[o.drug].name : "";
    if (days.some(d => Number.isFinite(d) && (d < 1 || !Number.isInteger(d)))) result = { error: "Enter whole days (1 or more)." };
    else if (o.method === "ssri" && med.key && med.key !== o.drug) result = { error: `The products are ${med.name}, but the SSRI taper is set to ${tableName}. ${G.TABLE_46_1[med.key] ? `Choose ${med.name} as the medicine.` : `${med.name} is not in Table 46-1: use the proportional taper.`}` };
    else if (o.method === "steroid" && med.key && med.key !== "prednisone") result = { error: `The steroid taper is for prednisone or prednisolone, and the products are ${med.name}.` };
    else result = G[o.method](o);
    if (result.error) { showMessages($("#genMessages"), [result.error], []); return; }
    if (med.left.length) result.notes.push(`Only the ${med.name} products are used; the others are left out (a taper is for one medicine).`);
    result.medicine = med;
    result.options = Object.assign({}, o, { products: undefined });

    const names = {};
    productEls().forEach((el, i) => { names[el.dataset.id] = `Product ${i + 1}: ${E.describeProduct(readProduct(el))}`; });
    names[E.COMBINE] = "Combined: ";
    const body = $("#genPreview tbody");
    body.textContent = "";
    result.steps.forEach((s, i) => {
      const tr = document.createElement("tr");
      const p = s.productId === E.COMBINE ? E.combinedProduct(med.products) : plan.products.find(x => x.id === s.productId);
      // "Product 2: 1½ × 50 mg tablets", "Combined: 1 × 5 mg tablet + 4 × 1 mg tablets" (the mg are in their own column)
      const amountOf = d => (p ? (E.scheduleDosage(d, p).match(/\((.*)\)$/) || [])[1] : null) || "as labelled";
      // Split doses: "Product 3: morning 2 × 100 mg capsules (200 mg), night ..."
      const amount = s.pairs ? s.pairs.map(x => `${TIME_NAMES[x.time].toLowerCase()} ${amountOf(x.dose)}${p ? ` (${E.formatNumber(x.dose)} mg)` : ` ${E.formatNumber(x.dose)} mg`}`).join(", ") : amountOf(s.dose);
      const what = p ? `${names[s.productId].split(":")[0]}: ${amount}` : `Other: ${OTHER_LABEL.toLowerCase()} (added when used)${s.pairs ? `, ${amount}` : ""}`;
      for (const text of [String(i + 1), E.formatNumber(s.dose), what, String(s.duration)]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.appendChild(td);
      }
      body.appendChild(tr);
    });
    const notes = $("#genNotes");
    notes.textContent = "";
    for (const text of result.notes) {
      const div = document.createElement("div");
      div.className = "tc-preset-note";
      div.textContent = text;
      notes.appendChild(div);
    }
    notes.hidden = !result.notes.length;
    // Cautions (v2.1): larger cuts than asked for, short intervals, weekly limit. They must be
    // accepted before the steps can be used, and they stay with the plan (warnings, clinical note).
    const cautions = $("#genCautions");
    const list = $("#genCautionList");
    list.textContent = "";
    for (const text of result.cautions || []) list.appendChild(el("li", text));
    cautions.hidden = !(result.cautions || []).length;
    $("#genAccept").checked = false;
    $("#genApplyButton").disabled = !cautions.hidden;
    built = result;
    $("#genPreview").hidden = false;
  }

  // Puts the previewed steps in the taper schedule: the same-dose style, once a day, or the
  // set-times style when the doses are split across the day.
  function applyTaper() {
    if (!built) return;
    if ((built.cautions || []).length && !$("#genAccept").checked) return;
    const med = built.medicine || { key: "", name: "" };
    let otherId = null;
    if (built.steps.some(s => s.productId === null)) {
      const existing = productEls().find(e => { const p = readProduct(e); return p.type === "other" && p.label === OTHER_LABEL && E.medicineKey(p) === med.key; });
      const other = existing || addProduct({ type: "other", label: OTHER_LABEL, medicine: med.name });
      otherId = other.dataset.id;
      refreshProducts();
    }
    const combineId = med.key ? `${E.COMBINE}:${med.key}` : E.COMBINE;
    const split = built.steps.some(s => s.pairs);
    $("#dosingStyle").value = split ? "times" : "perDay";
    showStyle();
    for (const el of stepEls()) el.remove();
    for (const s of built.steps) {
      const el = addStep();
      el.querySelector(".tc-product-select").value = s.productId === null ? otherId : s.productId === E.COMBINE ? combineId : s.productId;
      el.querySelector(":scope > .tc-perday .tc-dose").value = String(s.dose);
      el.querySelector(".tc-frequency").value = "1";
      el.querySelector(".tc-duration").value = String(s.duration);
      if (split) {
        for (const pair of el.querySelectorAll(".doseTimePair")) pair.remove();
        for (const x of s.pairs || [{ dose: s.dose, time: "night" }]) {
          const pair = addPair(el);
          pair.querySelector(".tc-dose").value = String(x.dose);
          pair.querySelector(".tc-time").value = x.time;
        }
      }
    }
    renumberSteps();
    $("#finalAction").value = built.finalAction || "stop";
    appliedNotes = (built.cautions || []).map(c => `Accepted when the taper was built: ${c}`);
    builtWith = built.options;
    handEdited = false;
    hidePreview();
    calculate();
    $("#taperScheduleDiv").scrollIntoView({ block: "start" });
  }

  // ---- Clinical guidance ----

  // Opens the guidance that fits the medicine just chosen (and the panel around it).
  function openGuidance(presetId) {
    const id = /pred/.test(presetId) ? "#guideSteroid" : /gabapentin|pregabalin/.test(presetId) ? "#guideGabapentinoid" : presetId ? "#guideAntidepressant" : null;
    if (!id) return;
    $("#guidance").open = true;
    $(id).open = true;
  }

  // ---- Messages beside the form (no alert pop-ups) ----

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

  function clearMessages() {
    $$(".tc-messages, .tc-warnings").forEach(box => { box.hidden = true; box.textContent = ""; });
    $$("#taperingCalculator .tc-invalid").forEach(el => {
      el.classList.remove("tc-invalid");
      el.removeAttribute("aria-invalid");
    });
  }

  function clearResults() {
    $("#totalTablets").textContent = "";
    $("#totalDuration").textContent = "";
    $("#sigResult").textContent = "";
    $("#quantityNote").hidden = true;
    $("#quantityNote").textContent = "";
  }

  function fieldFor(problem) {
    if (problem.product !== null && problem.product !== undefined) {
      const el = productEls()[problem.product];
      return el ? el.querySelector(`.tc-${problem.field}`) : null;
    }
    if (problem.step === null) return problem.field === "products" ? $("#addProductButton") : null;
    const stepEl = stepEls()[problem.step];
    if (!stepEl) return null;
    if (problem.pair !== null) {
      const pair = stepEl.querySelectorAll(".doseTimePair")[problem.pair];
      return pair ? pair.querySelector(problem.field === "time" ? ".tc-time" : ".tc-dose") : null;
    }
    if (problem.field === "pairs") return stepEl.querySelector(".tc-add-pair");
    if (problem.field === "product") return stepEl.querySelector(".tc-product-select");
    if (problem.field === "dose") return stepEl.querySelector(":scope > .tc-perday .tc-dose");
    return stepEl.querySelector(`.tc-${problem.field}`);
  }

  function showMessages(box, messages, problems) {
    listInto(box, messages);
    let first = null;
    for (const p of problems || []) {
      const field = fieldFor(p);
      if (field) {
        field.classList.add("tc-invalid");
        field.setAttribute("aria-invalid", "true");
        first = first || field;
      }
    }
    if (first) first.focus();
  }

  // ---- Calculate ----

  function calculate() {
    clearMessages();
    const plan = readPlan();
    const problems = E.validate(plan, { requireMedicine: true });
    if (problems.length) {
      clearResults(); // never leave results from earlier inputs beside a problem
      showMessages($("#formMessages"), problems.map(p => p.message), problems);
      return;
    }
    const r = E.calculate(plan);
    $("#totalTablets").textContent = r.totalText;
    $("#totalDuration").textContent = String(r.totalDuration);
    $("#sigResult").textContent = r.sig;
    const note = $("#quantityNote");
    note.textContent = r.notKeptText
      ? `This assumes the rest of a split tablet is kept for a later dose. If it is thrown away: ${r.notKeptText}.`
      : "";
    note.hidden = !r.notKeptText;
    if (handEdited && builtWith) {
      const daily = plan.steps.map(st => ({ dose: (plan.style === "times" ? st.pairs.reduce((sum, x) => sum + x.dose, 0) : st.dose * st.frequency), duration: st.duration }));
      appliedNotes = G.checkSteps(daily, builtWith, plan.finalAction).map(c => `Check (steps edited by hand after the taper was built): ${c}`);
    }
    const warn = E.warnings(plan).concat(appliedNotes);
    if (warn.length) listInto($("#formWarnings"), warn);
    return plan;
  }

  // ---- Handout and clinical note ----

  const VERSION = (document.title.match(/\(v([\d.]+)\)/) || [])[1] || "";

  const SICK_DAY = [
    "If you are unwell with a fever, need antibiotics or have to stay in bed, and your dose is under 10 mg a day: take 10 mg a day (as one dose, or split into two) for 2 to 5 days until you are well, then go back to your schedule. Tell your doctor.",
    "If you cannot keep your steroid medicine down because of vomiting, or you have severe or persistent diarrhoea, seek urgent medical attention immediately. You may need a steroid injection.",
    "If you feel faint, become confused, are severely weak or collapse, call 111.",
    "For some months after finishing, the same can apply: if you are unwell, contact your doctor, who may give you steroid for a few days.",
    "Carry your steroid card, and tell any doctor, dentist or nurse treating you that you take, or recently took, steroids."
  ];

  const RELEASE = /modified|extended|immediate|controlled|sustained|slow|release|\b(mr|xr|er|ir|sr|cr)\b/i;

  // Checks the plan and the start date; shows problems beside the buttons. Returns the plan or null.
  // v2.1: results and warnings are worked out again first (never left cleared), the medicine is
  // named and matches the products, a compounded product is described, and the tick list fits.
  function readyPlan() {
    calculate();
    $("#pdfMessages").hidden = true;
    $("#pdfMessages").textContent = "";
    $("#copyStatus").hidden = true;
    const plan = readPlan();
    const problems = E.validate(plan, { requireMedicine: true });
    const startDate = E.parseISODate($("#startDatePicker").value);
    const messages = problems.map(p => p.message);
    if (!startDate) messages.push("Select a valid start date.");
    if (!problems.length) {
      const meds = E.medicinesUsed(plan);
      const nameBox = $("#medicationName");
      if (!nameBox.value.trim() && meds.size === 1) nameBox.value = [...meds.values()][0];
      const name = nameBox.value.trim();
      if (!name) { messages.push("Enter the medicine name: it is printed on every page of the handout."); nameBox.classList.add("tc-invalid"); }
      else if (meds.size === 1) {
        const [key, medName] = [...meds.entries()][0];
        const bad = nameProblem(name, plan, key, medName);
        if (bad) { messages.push(bad); nameBox.classList.add("tc-invalid"); }
      }
      // v2.2: sick-day advice only for prednisone or prednisolone, checked again at every print.
      if ($("#includeSickDay").checked && !sickDayAllowed(plan)) messages.push(`Steroid sick-day advice is ticked, but this taper is ${meds.size ? [...meds.values()].join(" and ") : "not for prednisone or prednisolone"}. The advice is only for prednisone or prednisolone: untick it.`);
      // v2.2: every compounded or other product the steps use is described, with its strength.
      const used = new Set(plan.steps.map(s => s.productId));
      plan.products.forEach((p, i) => {
        if (p.type !== "other" || !used.has(p.id)) return;
        const label = p.label.trim();
        if (!label || label === OTHER_LABEL || !/\d/.test(label) || label.replace(/[^a-z]/gi, "").length < 4) messages.push(`Product ${i + 1} is a compounded or other product. In its Name box, replace "${OTHER_LABEL}" with what the pharmacy will make: the medicine, form and strength (for example "citalopram 2 mg/mL oral liquid") before printing or copying.`);
        else if (E.medicineKey(p) === "venlafaxine" && !RELEASE.test(label)) messages.push(`Product ${i + 1}: say whether the venlafaxine product is modified-release or immediate-release (for example "venlafaxine 10 mg modified-release capsules, compounded") before printing or copying.`);
      });
      const days = plan.steps.reduce((sum, st) => sum + st.duration, 0);
      if ($("#includeTickList").checked && days > 366) messages.push(`The daily tick list is limited to a year and this taper is ${days} days: untick it, or print a shorter plan.`);
    }
    if (messages.length) {
      showMessages($("#pdfMessages"), messages, problems);
      if (!startDate) $("#startDatePicker").classList.add("tc-invalid");
      return null;
    }
    return { plan, startDate };
  }

  const el = (tag, text, cls) => {
    const x = document.createElement(tag);
    if (text !== undefined) x.textContent = text;
    if (cls) x.className = cls;
    return x;
  };

  function table(headers, rows, cls) {
    const t = el("table", undefined, cls);
    const head = t.createTHead().insertRow();
    for (const h of headers) { const th = el("th", h); th.scope = "col"; head.appendChild(th); }
    const body = t.createTBody();
    for (const r of rows) {
      const tr = body.insertRow();
      for (const c of r) tr.appendChild(el("td", c));
    }
    return t;
  }

  // The medicine's name as the first header row: a table's header repeats on every printed page,
  // so every page names the medicine (v2.1).
  function named(t, name) {
    const th = el("th", name, "tc-h-name");
    th.colSpan = t.tHead.rows[0].cells.length;
    th.scope = "colgroup";
    t.tHead.insertRow(0).appendChild(th);
    return t;
  }

  // Fills #handout (shown only when printing).
  function buildHandout(plan, startDate) {
    const box = $("#handout");
    box.textContent = "";
    const name = $("#medicationName").value.trim();
    const ranges = E.buildRanges(plan, startDate);
    const r = E.calculate(plan);
    box.appendChild(el("h1", `${name}: your reducing schedule`));
    // v2.2: what happens after the last step is said in words and as the table's last row.
    const fin = E.finalWords(plan) || E.finalWords(Object.assign({}, plan, { finalAction: "stop" }));
    const last = ranges[ranges.length - 1];
    const after = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + r.totalDuration);
    const span = `${r.totalDuration} ${r.totalDuration === 1 ? "day" : "days"}`;
    box.appendChild(el("p", fin.action === "stop" ? `Starts ${ranges[0].from}, finishes ${last.to} (${span}), then stop.`
      : `Starts ${ranges[0].from}. The last change of dose is on ${last.from}; after ${last.to} keep taking ${E.formatMg(fin.mg)} a day until your prescriber reviews you.`, "tc-h-meta"));
    const rows = ranges.map(x => [`${x.from} to ${x.to}\n(${x.days} ${x.days === 1 ? "day" : "days"})`, x.take, E.formatMg(x.mgPerDay)]);
    rows.push([`From ${E.formatDate(after)}`, fin.action === "stop" ? fin.patient : `${last.take}. ${fin.patient}`, fin.action === "stop" ? "None" : E.formatMg(fin.mg)]);
    box.appendChild(named(table(["Dates", "Each day, take", "Total a day"], rows, "tc-h-table"), name));

    const notes = $("#patientNotes").value.trim();
    const advice = el("div", undefined, "tc-h-advice");
    advice.appendChild(el("h2", "Please note"));
    const ul = el("ul");
    if (notes) for (const line of notes.split(/\n+/)) ul.appendChild(el("li", line));
    ul.appendChild(el("li", "Follow the dates above. Don't stop suddenly or change the doses without talking to your prescriber."));
    ul.appendChild(el("li", "This schedule is a guide. If withdrawal symptoms occur, or you feel unwell or have new or worse symptoms while reducing, contact your prescriber before reducing the dose further. The schedule may need to be adjusted: it can be slowed down or paused."));
    advice.appendChild(ul);
    box.appendChild(advice);

    if ($("#includeSickDay").checked && sickDayAllowed(plan)) {
      const sick = el("div", undefined, "tc-h-advice");
      sick.appendChild(el("h2", "Steroids: if you are unwell (sick-day rules)"));
      const list = el("ul");
      for (const t of SICK_DAY) list.appendChild(el("li", t));
      sick.appendChild(list);
      box.appendChild(sick);
    }

    if ($("#includeTickList").checked) {
      const ticks = el("div", undefined, "tc-h-ticks");
      ticks.appendChild(el("h2", "Daily tick list"));
      const rows = [];
      const day = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
      for (const x of ranges) {
        for (let i = 0; i < x.days; i++) {
          rows.push([E.formatDate(day), x.take, "\u2610"]);
          day.setDate(day.getDate() + 1);
        }
      }
      ticks.appendChild(named(table(["Date", "Take", "Done"], rows, "tc-h-table tc-h-ticktable"), name));
      box.appendChild(ticks);
    }
    box.appendChild(el("p", `Prepared ${E.formatDate(new Date())} with the Medication Tapering Calculator v${VERSION} (jackofallorgans.com). A guide only: follow your prescriber's instructions.`, "tc-h-foot"));
  }

  function printHandout() {
    const ready = readyPlan();
    if (!ready) return;
    buildHandout(ready.plan, ready.startDate);
    window.print();
  }

  function showNote() {
    const ready = readyPlan();
    if (!ready) return null;
    const text = E.clinicalNote(ready.plan, ready.startDate, { medication: $("#medicationName").value, extraNotes: appliedNotes });
    $("#clinicalNote").value = text;
    $("#noteBox").hidden = false;
    return text;
  }

  // Copies the note; if the browser blocks the clipboard (it can inside a frame), the note stays
  // selected in the box below the buttons for a manual copy.
  function copyNote() {
    const text = showNote();
    if (text === null) return;
    const status = $("#copyStatus");
    const manual = () => {
      const box = $("#clinicalNote");
      box.focus();
      box.select();
      let copied = false;
      try { copied = document.execCommand("copy"); } catch (e) { copied = false; } // older route, still allowed in most frames
      status.textContent = copied ? "Clinical note copied. It is also shown below."
        : "Couldn't copy automatically: the note is selected below, press Ctrl+C (or Cmd+C).";
      status.hidden = false;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        status.textContent = "Clinical note copied. It is also shown below.";
        status.hidden = false;
      }, manual);
    } else manual();
  }

  // ---- Wiring ----

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function init() {
    $("#startDatePicker").value = todayISO();
    addProduct({ type: "tablet" });
    for (const p of PRESETS) $("#presetSelect").add(new Option(p.name, p.id));
    $("#addPresetButton").addEventListener("click", () => {
      addPreset($("#presetSelect").value);
      $("#presetSelect").value = "";
    });

    for (const [id, t] of Object.entries(G.TABLE_46_1)) $("#genDrug").add(new Option(t.name, id));
    for (const m of KNOWN_MEDICINES()) $("#medicineList").appendChild(new Option(m.toLowerCase()));
    $("#genMethod").addEventListener("change", showMethod);
    $("#genMethod").addEventListener("change", () => {
      const m = $("#genMethod").value;
      if (m === "steroid") { openGuidance("prednisone"); $("#includeSickDay").checked = true; }
      else if (m === "ssri") openGuidance("ssri");
    });
    $("#genDrug").addEventListener("change", showDrug);
    $("#genPreviewButton").addEventListener("click", previewTaper);
    $("#genApplyButton").addEventListener("click", applyTaper);
    // A changed setting or product means the preview no longer matches.
    $(".tc-builder-fields").addEventListener("input", () => { if (built) hidePreview(); });
    $(".tc-builder-fields").addEventListener("change", () => { if (built) hidePreview(); });
    $("#productList").addEventListener("input", () => { if (built) hidePreview(); });
    showMethod();
    showDrug();

    $("#dosingStyle").addEventListener("change", showStyle);
    $("#addProductButton").addEventListener("click", () => addProduct({ type: "tablet" }));
    $("#addTaperStepButton").addEventListener("click", addStep);
    $("#calculateButton").addEventListener("click", calculate);
    $("#printHandoutButton").addEventListener("click", printHandout);
    $("#copyNoteButton").addEventListener("click", copyNote);
    $("#taperForm").addEventListener("submit", e => { e.preventDefault(); calculate(); });

    $("#productList").addEventListener("click", e => {
      const btn = e.target.closest(".tc-remove-product");
      if (btn) removeProduct(btn.closest(".tc-product"));
    });
    // Product names in the step lists follow what is typed.
    $("#productList").addEventListener("input", refreshProducts);
    $("#productList").addEventListener("change", refreshProducts);

    $("#stepList").addEventListener("click", e => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const stepEl = btn.closest(".taperStep");
      if (btn.classList.contains("tc-remove-step")) { stepEl.remove(); renumberSteps(); }
      else if (btn.classList.contains("tc-add-pair")) addPair(stepEl);
      else if (btn.classList.contains("tc-remove-pair")) btn.closest(".doseTimePair").remove();
    });

    // A corrected field stops being marked as a problem.
    // A shown clinical note goes stale as soon as anything else changes.
    const staleNote = e => {
      if (e.target.id === "clinicalNote" || $("#noteBox").hidden) return;
      $("#noteBox").hidden = true;
      $("#copyStatus").hidden = true;
    };
    // Results go as soon as a product, a step or the dosing style changes (v2.1); notes accepted
    // when the taper was built go when the steps are changed by hand.
    const staleResults = e => {
      if (e.target.closest("#stepList, .tc-remove-step, #addTaperStepButton, #finalAction")) { handEdited = true; if (!builtWith) appliedNotes = []; }
      clearResults();
      $("#formWarnings").hidden = true;
      $("#formWarnings").textContent = "";
    };
    for (const id of ["#productList", "#stepList", "#dosingStyle", "#finalAction"]) {
      $(id).addEventListener("input", staleResults);
      $(id).addEventListener("change", staleResults);
    }
    $("#taperingCalculator").addEventListener("click", e => { if (e.target.closest(".tc-remove-step, .tc-remove-product, .tc-remove-pair, .tc-add-pair, #addTaperStepButton, #addProductButton, #addPresetButton")) staleResults(e); });
    $("#genAccept").addEventListener("change", () => { $("#genApplyButton").disabled = !$("#genAccept").checked; });
    $("#taperingCalculator").addEventListener("input", staleNote);
    $("#taperingCalculator").addEventListener("change", staleNote);
    $("#taperingCalculator").addEventListener("click", e => { if (e.target.closest(".tc-remove-step, .tc-remove-product, .tc-remove-pair, #addTaperStepButton, #genApplyButton")) staleNote(e); });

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

    showStyle();
  }

  // For the page tests and later phases (generators fill the form through these).
  window.TaperApp = { addProduct, addPreset, addStep, addPair, readPlan, calculate, refreshProducts, previewTaper, applyTaper, buildHandout, showNote };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
