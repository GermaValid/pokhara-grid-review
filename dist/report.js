import { roles, checkedCells, regionalAreas } from "./report-data.js";
import { sources } from "./report-sources.js";
import { formulas, renderFormulas, wireFormulaHelp } from "./formulas.js";
import { chooseRole, currentRole, onRoleChange } from "./role-state.js";

const $ = id => document.getElementById(id);
const roleButtons = [...document.querySelectorAll(".role-button")];
const drawer = $("reference-drawer");
const drawerClose = $("reference-close");
const methodInput = $("method-file");
const methodPick = $("method-pick");
const methodStatus = $("method-file-status");
let sourceTrigger;
let openSource;
let methodPdf;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function table(caption, headings, data, headerColumn = 0) {
  const grid = element("table");
  const title = grid.createCaption();
  title.textContent = caption;
  const header = grid.createTHead().insertRow();
  headings.forEach(label => {
    const th = element("th", label);
    th.scope = "col";
    header.append(th);
  });
  const body = grid.createTBody();
  for (const values of data) {
    const row = body.insertRow();
    values.forEach((value, i) => {
      const cell = element(i === headerColumn ? "th" : "td");
      if (i === headerColumn) cell.scope = "row";
      cell.dataset.label = headings[i] || "";
      if (typeof value === "string" || typeof value === "number") cell.textContent = value;
      else cell.append(value);
      row.append(cell);
    });
  }
  return grid;
}

function sourceButton(key) {
  const button = element("button", sources[key].chip, "report-source");
  button.type = "button";
  button.dataset.source = key;
  button.setAttribute("aria-controls", drawer.id);
  button.setAttribute("aria-expanded", "false");
  return button;
}

function sourceGroup(keys) {
  const group = element("div", undefined, "source-chips");
  keys.forEach(key => group.append(sourceButton(key)));
  return group;
}

function frame(role) {
  const isNr = role === "c";
  const figure = element("figure", undefined, "slot-figure");
  const caption = element("figcaption", isNr ? "DDDSU · специальный слот S32" : "LTE FDD · кадр 10 мс");
  figure.append(caption);
  if (isNr) {
    const line = element("div", undefined, "nr-frame");
    for (const [label, symbols] of [
      ["D", "D".repeat(14)], ["D", "D".repeat(14)], ["D", "D".repeat(14)],
      ["S32", "D".repeat(10) + "FFUU"], ["U", "U".repeat(14)]
    ]) {
      const block = element("div", undefined, "nr-slot");
      const strip = element("div", undefined, "slot-strip");
      strip.setAttribute("aria-hidden", "true");
      for (const symbol of symbols) {
        const color = element("i", undefined, "symbol-" + symbol.toLowerCase());
        color.title = { D: "DL", U: "UL", F: "Гибкий символ" }[symbol];
        strip.append(color);
      }
      block.append(element("span", label), strip);
      line.append(block);
    }
    figure.append(line, element("p", "DL 52/70 = 0,743 · UL 16/70 = 0,229 · 2 гибких символа. Каждый слот содержит 14 OFDM-символов."));
  } else {
    for (const label of ["DL", "UL"]) {
      const row = element("div", undefined, "fdd-line " + label.toLowerCase());
      row.append(element("span", label));
      for (let i = 0; i < 10; i++) row.append(element("i", String(i)));
      figure.append(row);
    }
    figure.append(element("p", "Две частотные полосы, по десять подкадров в каждой. Подкадр — 1 мс, слот — 0,5 мс. νDL = νUL = 1."));
  }
  return figure;
}

function renderRole(key) {
  const role = roles[key];
  for (const button of roleButtons) button.setAttribute("aria-pressed", String(button.dataset.role === key));
  const passport = role.passport.map(([label, value, refs]) => [
    label, value, sourceGroup(refs.map(source => key === "b" && source === "lteTbs" ? "lteTbsB7" : source))
  ]);
  $("passport-table").replaceChildren(table("Таблица " + role.passportId + " · " + role.layer, ["Параметр", "Значение", "Источники"], passport));
  $("passport-frame").replaceChildren(frame(key));
  const stats = $("budget-overview");
  const inputs = [
    ["Скорость на краю соты", role.inputs[0] + " / " + role.inputs[1]],
    ["Ресурсные блоки", role.inputs[2] + " / " + role.inputs[3] + " RB"],
    ["Требуемая эффективность", role.inputs[4] + " / " + role.inputs[5] + " бит/(с·Гц)"]
  ];
  stats.replaceChildren(...inputs.map(([name, value]) => {
    const item = element("div");
    item.append(element("span", name), element("strong", value), element("small", "DL / UL"));
    return item;
  }));
  const caption = (key === "c" ? "Таблицы " : "Таблица ") + role.budgetId + " · " + role.layer;
  $("budget-table").replaceChildren(table(caption, ["TR 37.910", "Величина", "DL", "UL"], role.budget, 1));
  $("budget-choice").textContent = role.summary;
  $("role-radius").textContent = role.layer + " · " + role.radius;
  const secondary = $("budget-secondary");
  secondary.replaceChildren();
  if (role.balance.length) {
    secondary.append(table("Таблица " + role.balanceId + " · Балансировка " + role.layer, ["Величина", "По заданию", "После балансировки"], role.balance));
  } else {
    secondary.append(element("p", "Разница аппаратных бюджетов — 19,26 дБ. В расчёте для городской застройки 221 м по UL ограничивают радиус при дальности DL 693 м.", "report-note"));
  }
  if (role.phy.length) {
    secondary.append(table("Таблица " + role.phyId + " · Канальное моделирование " + role.layer, ["Параметр", "DL (PDSCH)", "UL (PUSCH)"], role.phy));
  } else {
    secondary.append(table("Канальное моделирование · 5G NR n41", ["Параметр", "DL", "UL"], [
      ["MCS", "2", "0"], ["Модуляция", "QPSK", "QPSK"], ["Кодовая скорость", "308/1024", "120/1024"],
      ["Выделено ресурсных блоков", "217", "70"], ["Антенны Tx / Rx", "4 / 4", "1 / 8"]
    ]));
  }
  secondary.append(element("p", role.modeling, "report-note"));
  if (openSource) {
    const replacement = [...document.querySelectorAll("[data-source]")].find(button => button.dataset.source === openSource);
    if (replacement) showSource(openSource, replacement, false);
    else closeSource(false);
  }
}

function reviewLink(id) {
  const link = element("a", "№ " + id, "cell-table-link");
  link.href = "#region";
  link.dataset.cellLink = id;
  link.title = "Открыть ячейку на карте";
  return link;
}

function renderShared() {
  const rows = checkedCells.map(([id, ...status]) => [reviewLink(id), ...status]);
  $("cell-corrections-table").append(table("Таблица 3.1 · Пять проверенных ячеек", [
    "Ячейка", "BCR до, %", "FAR до", "Класс до", "BCR после, %", "FAR после", "Класс после"
  ], rows));
  $("region-areas-table").append(table("Таблица 3.2 · Площади классов и оценка населения", [
    "Показатель", "Плотная городская", "Городская", "Пригородная", "Открытая", "Итого"
  ], regionalAreas));
  renderFormulas($("passport-formulas"), formulas.passport);
  renderFormulas($("budget-formulas"), formulas.budget);
  renderFormulas($("budget-check-formulas"), formulas.checks);
  renderFormulas($("region-formulas"), formulas.region);
}

function methodExcerpt(key) {
  if (key === "variant") {
    const grid = table("Таблица 14 · Вариант 9", ["Роль", "Радиослой", "Полоса", "Антенна", "Скорость DL / UL"], [
      ["А", "LTE B8 · FDD", "10 МГц", "4T4R / 32", "3 Мбит/с / 512 кбит/с"],
      ["Б", "LTE B7 · FDD", "15 МГц", "4T4R / 32", "6 Мбит/с / 512 кбит/с"],
      ["В", "NR n41 · TDD", "80 МГц", "64T64R / 128", "25 Мбит/с / 1 Мбит/с"]
    ]);
    grid.tBodies[0].rows[["a","b","c"].indexOf(currentRole())].classList.add("source-row-active");
    return grid;
  }
  if (key === "methodFdd" || key === "methodTdd") return frame(key === "methodTdd" ? "c" : "a");
  if (key === "methodBudget") {
    return table("Связь строк шаблона с расчётом", ["Строки TR 37.910", "Содержание"], [
      ["(3)–(9)", "Мощность передатчика, усиление и потери. Итог — ЭИИМ."],
      ["(11)–(13)", "Антенна, тракт и шум-фактор приёмника."],
      ["(17)–(19)", "Занятая полоса, шум и порог SINR."],
      ["(22)–(23)", "Чувствительность и аппаратный бюджет."],
      ["(24)–(30)", "Запасы, максимально допустимые потери и радиус."]
    ]);
  }
  return undefined;
}

function showSource(key, trigger, focus = true) {
  const source = sources[key];
  if (!source) return;
  if (sourceTrigger && sourceTrigger !== trigger) sourceTrigger.setAttribute("aria-expanded", "false");
  if (trigger) trigger.setAttribute("aria-expanded", "true");
  sourceTrigger = trigger;
  openSource = key;
  $("reference-title").textContent = source.title;
  $("reference-location").textContent = source.version + " · " + source.location + " · PDF, страница " + source.page;
  const body = $("reference-body");
  body.replaceChildren(element("p", source.note, "reference-note"));
  const url = source.localExcerpt ? (methodPdf && methodPdf + "#page=" + source.page) : source.url;
  if (!url) {
    const excerpt = methodExcerpt(key);
    if (excerpt) {
      const block = element("div", undefined, "reference-excerpt");
      block.append(excerpt);
      body.append(block);
    }
  } else {
    const pdf = element("iframe");
    pdf.src = url;
    pdf.title = source.title + ", " + source.location;
    pdf.referrerPolicy = "no-referrer";
    body.append(pdf);
  }
  const link = $("reference-link");
  link.hidden = !url;
  if (url) link.href = url;
  else link.removeAttribute("href");
  link.textContent = "Открыть эту страницу PDF в новой вкладке";
  methodPick.hidden = !source.localExcerpt;
  methodPick.textContent = methodPdf ? "Заменить PDF методички" : "Выбрать PDF методички";
  methodStatus.hidden = !source.localExcerpt || !!methodPdf;
  methodStatus.textContent = "Файл открывается только в этом браузере.";
  drawer.inert = false;
  drawer.setAttribute("aria-hidden", "false");
  drawer.classList.add("is-open");
  if (focus) drawerClose.focus({ preventScroll: true });
}

function closeSource(restore = true) {
  if (!openSource) return;
  if (restore) {
    const focusTarget = sourceTrigger?.isConnected ? sourceTrigger : roleButtons.find(button => button.dataset.role === currentRole());
    focusTarget?.focus({ preventScroll: true });
  }
  sourceTrigger?.setAttribute("aria-expanded", "false");
  sourceTrigger = undefined;
  openSource = undefined;
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  drawer.inert = true;
  $("reference-body").replaceChildren();
}

for (const button of roleButtons) button.addEventListener("click", () => chooseRole(button.dataset.role));
document.addEventListener("click", event => {
  const button = event.target.closest("[data-source]");
  if (button) showSource(button.dataset.source, button);
});
drawerClose.addEventListener("click", () => closeSource());
methodPick.addEventListener("click", () => methodInput.click());
methodInput.addEventListener("change", () => {
  const file = methodInput.files[0];
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    methodStatus.hidden = false;
    methodStatus.textContent = "Выберите файл методички в формате PDF.";
    return;
  }
  if (methodPdf) URL.revokeObjectURL(methodPdf);
  methodPdf = URL.createObjectURL(file);
  methodInput.value = "";
  if (openSource) showSource(openSource, sourceTrigger, false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && openSource && !document.querySelector(".formula-term[aria-describedby]")) closeSource();
});
onRoleChange(key=>{
  // Preserve the viewport relative to a stable section even if a browser reflows fonts.
  const top=window.scrollY,navBottom=document.querySelector(".masthead").getBoundingClientRect().bottom;
  const section=[...document.querySelectorAll(".report-section")].find(node=>{
    const rect=node.getBoundingClientRect();
    return rect.bottom>navBottom&&rect.top<window.innerHeight;
  });
  const oldTop=section?.getBoundingClientRect().top;
  const ids=["passport-table","passport-frame","budget-overview","budget-table","budget-choice","budget-secondary"];
  const offsets=Object.fromEntries(ids.map(id=>[id,[$(id).scrollTop,$(id).scrollLeft]]));
  renderRole(key);
  for(const id of ids){
    const node=$(id);
    node.scrollTop=offsets[id][0];node.scrollLeft=offsets[id][1];
    // Animate the replacement content, not the enclosing layout.
    node.classList.remove("role-content-enter");void node.offsetWidth;
    node.classList.add("role-content-enter");
  }
  queueMicrotask(()=>{
    if(!section?.isConnected||oldTop===undefined)return;
    const delta=section.getBoundingClientRect().top-oldTop;
    if(Math.abs(delta)>1)window.scrollTo({top:window.scrollY+delta,behavior:"instant"});
    else if(Math.abs(window.scrollY-top)>1)window.scrollTo({top,behavior:"instant"});
  });
});
renderRole(currentRole());
renderShared();
wireFormulaHelp($("formula-tip"));
