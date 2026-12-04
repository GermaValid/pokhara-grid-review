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
