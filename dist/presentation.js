const $ = id => document.getElementById(id);
const panels = { grid: $("grid-panel"), coverage: $("part-7"), relief: $("relief-panel") };
const hints = {
  grid: "Нажмите на ячейку, чтобы открыть её параметры.",
  coverage: "Перетаскивайте рельеф, меняйте масштаб колесом и выбирайте площадки.",
  relief: "Поверните рельеф и нажмите на ячейку."
};
let coverageTask;

function showMode(mode) {
  for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== mode;
  for (const button of document.querySelectorAll("[data-map-mode]")) {
    button.setAttribute("aria-pressed", String(button.dataset.mapMode === mode));
  }
  $("map-hint").textContent = hints[mode];
  if (mode === "grid") {
    requestAnimationFrame(() => document.dispatchEvent(new Event("pokhara:grid-shown")));
  }
  if (mode === "relief") {
    const frame = panels.relief.querySelector("iframe");
    if (!frame.hasAttribute("src")) frame.src = frame.dataset.src;
  }
  if (mode === "coverage" && !coverageTask) {
    coverageTask = import("./coverage.js").then(({ initialiseCoverage }) => initialiseCoverage()).catch(error => {
      $("coverage-loading").textContent = "Не удалось открыть 3D-карту. " + error.message;
      coverageTask = undefined;
    });
  }
}

for (const button of document.querySelectorAll("[data-map-mode]")) {
  button.addEventListener("click", () => {
    const mode = button.dataset.mapMode;
    if (location.hash === "#part-7" && mode !== "coverage") history.replaceState(null, "", "#region");
    showMode(mode);
  });
}
for (const link of document.querySelectorAll("[data-mode-link]")) {
  link.addEventListener("click", () => showMode(link.dataset.modeLink));
}
document.addEventListener("click", event => {
  const link = event.target.closest("[data-cell-link]");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  showMode("grid");
  requestAnimationFrame(() => document.dispatchEvent(new CustomEvent("pokhara:open-cell", {
    detail: Number(link.dataset.cellLink)
  })));
});
window.addEventListener("hashchange", () => {
  if (location.hash === "#part-7") showMode("coverage");
});
if (location.hash === "#part-7") showMode("coverage");
