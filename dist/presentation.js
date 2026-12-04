// The regional map always shows the building grid.
// Keep table-to-map navigation without loading unused coverage or terrain modes.
document.addEventListener("click", event => {
  const link = event.target.closest("[data-cell-link]");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  requestAnimationFrame(() => document.dispatchEvent(new CustomEvent("pokhara:open-cell", {
    detail: Number(link.dataset.cellLink)
  })));
});

const previousMapAnchors = { "#part-7": "#calc-7", "#part-8": "#calc-8" };
const replacement = previousMapAnchors[location.hash];
if (replacement) {
  history.replaceState(null, "", replacement);
  requestAnimationFrame(() => document.querySelector(replacement)?.scrollIntoView());
}


// Hide the sticky navigation while moving down and reveal it when scrolling up.
const masthead = document.querySelector(".masthead");
if (masthead) {
  let lastY = window.scrollY;
  let travel = 0;
  let ticking = false;
  function updateHeader() {
    const currentY = Math.max(0, window.scrollY);
    const delta = currentY - lastY;
    if (currentY <= 80) {
      masthead.classList.remove("masthead-hidden");
      travel = 0;
    } else if (delta !== 0) {
      if (Math.sign(delta) !== Math.sign(travel)) travel = 0;
      travel += delta;
      if (travel > 14) {
        masthead.classList.add("masthead-hidden");
        travel = 0;
      } else if (travel < -12) {
        masthead.classList.remove("masthead-hidden");
        travel = 0;
      }
    }
    lastY = currentY;
    ticking = false;
  }
  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateHeader);
    }
  }, { passive: true });
  masthead.addEventListener("focusin", () => masthead.classList.remove("masthead-hidden"));
}
