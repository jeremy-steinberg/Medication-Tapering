// Sizes each calculator iframe (class "medcalc-frame") to the calculator's full height, so the page
// scrolls instead of the frame. The calculator (frame-height.js) posts its height. This works
// across origins, and whether this script runs before or after the shortcode's markup.
(() => {
  const frames = () => document.querySelectorAll("iframe.medcalc-frame");
  window.addEventListener("message", event => {
    const { type, height } = event.data || {};
    if (type !== "medcalc:height" || !Number.isFinite(height) || height <= 0) return;
    for (const frame of frames()) {
      if (frame.contentWindow === event.source) frame.style.height = Math.ceil(height) + "px";
    }
  });
  function measure(frame) {
    frame.contentWindow?.postMessage({ type: "medcalc:measure" }, "*");
  }
  function start() {
    for (const frame of frames()) {
      frame.addEventListener("load", () => measure(frame));
      measure(frame);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
