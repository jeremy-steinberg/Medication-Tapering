// Reports this page's height to the WordPress page that embeds it in an iframe (see
// wordpress-embed.js), so the iframe can grow to fit instead of scrolling. postMessage works
// whether or not the calculator and the WordPress page share an origin. Only the height is sent.
// Load it last on the calculator page. Standalone (not in a frame) it does nothing.
(() => {
  if (window.parent === window) return;
  const root = document.documentElement;
  let last = 0;
  function report(force) {
    // The root element's box includes the last element's bottom margin, which collapses through <body>.
    const height = Math.ceil(root.getBoundingClientRect().height);
    if (!force && height === last) return;
    last = height;
    window.parent.postMessage({ type: "medcalc:height", height }, "*");
  }
  window.addEventListener("message", event => {
    if (event.source === window.parent && event.data?.type === "medcalc:measure") report(true);
  });
  new ResizeObserver(() => report(false)).observe(root);
  window.addEventListener("load", () => report(true));
  report(true);
})();
