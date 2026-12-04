// Use {symbol} for terms that have a definition. All other characters are displayed as written.
const symbols = {
  nuDl: ["ν", "DL", "Доля символов кадра, доступных для нисходящего канала. В FDD νDL = 1."],
  nuUl: ["ν", "UL", "Доля символов кадра, доступных для восходящего канала. В FDD νUL = 1."],
  nDl: ["N", "DL", "Число OFDM-символов, назначенных для нисходящего канала в рассматриваемом кадре или повторяющемся шаблоне."],
  nUl: ["N", "UL", "Число OFDM-символов, назначенных для восходящего канала в том же шаблоне."],
  nSum: ["N", "Σ", "Общее число OFDM-символов в шаблоне, включая гибкие символы."],
  peakLte: ["R", "пик,LTE", "Пиковая скорость LTE, Мбит/с."],
  peakNr: ["R", "пик,NR", "Оценка пиковой скорости NR для выбранного направления, Мбит/с."],
  layers: ["v", "", "Число пространственных слоёв, передающих данные параллельно."],
  tbs: ["TBS", "", "Размер транспортного блока, бит. Для LTE его выбирают по числу RB и индексу Iₜᵦₛ."],
  subframe: ["T", "пк", "Длительность подкадра LTE, 0,001 с."],
  mega: ["10⁻⁶", "", "Коэффициент перевода из бит/с в Мбит/с."],
  qm: ["Q", "m", "Число бит, отображаемых на один символ модуляции. QPSK — 2, 16‑QAM — 4, 64‑QAM — 6, 256‑QAM — 8."],
  rMax: ["R", "max", "Максимальная нормированная кодовая скорость в оценке пиковой скорости NR, 948/1024."],
  sc: ["12", "", "Число поднесущих в одном ресурсном блоке LTE или NR."],
  nRb: ["N", "RB", "Число ресурсных блоков, выделенных для выбранного направления."],
  ts: ["T", "s", "Средняя длительность OFDM-символа в NR с нормальным циклическим префиксом, 10⁻³/(14·2^μ) с. μ — индекс нумерологии."],
  oh: ["OH", "", "Доля ресурсных элементов, зарезервированных для управления, DM‑RS и других служебных сигналов."],
  one: ["1", "", "Весь ресурс в долях единицы. После вычитания остаётся доступная доля ресурсов."],
  nu: ["ν", "", "Доля времени кадра для выбранного направления. Для FDD равна 1, для TDD берётся из конфигурации кадра."],
  width: ["W", "", "Занятая полоса ресурсных блоков, Гц. Защитные полосы канала сюда не входят."],
  scs: ["Δf", "", "Разнос соседних поднесущих, Гц. В этой работе 15 кГц для LTE и 30 кГц для NR n41."],
  se: ["SE", "", "Спектральная эффективность, необходимая для заданной скорости, бит/(с·Гц)."],
  rate: ["R", "", "Целевая скорость передачи на краю соты для выбранного направления, бит/с."],
  sinr: ["SINR", "тр", "Минимальное отношение мощности полезного сигнала к сумме мощностей помех и шума, дБ."],
  max: ["max", "", "Выбирает большее из двух значений и тем самым ограничивает порог снизу."],
  floor: ["−10", "", "Нижняя граница требуемого SINR, дБ, в принятой расчётной модели."],
  log: ["10 lg", "", "Десять десятичных логарифмов. Переводит отношение мощностей в децибелы."],
  shannon: ["2", "", "Основание степени из обращения формулы Шеннона SE = κ·log₂(1 + SINR), где SINR в линейной шкале."],
  kappa: ["κ", "", "Коэффициент реализации, учитывающий отличие практического радиоканала от предела Шеннона. В расчёте 0,6 для DL и 0,4 для UL."],
  snrOffset: ["1", "", "Слагаемое из выражения log₂(1 + SINR). При обращении формулы его вычитают."],
  noise: ["N", "", "Полная мощность шума в занимаемой полосе приёмника с учётом его шум-фактора, дБм."],
  thermal: ["−174", "", "Спектральная плотность теплового шума при температуре около 290 К, дБм/Гц."],
  nf: ["F", "", "Шум-фактор приёмника, дБ. В принятых бюджетах 7 дБ у терминала (DL) и 5 дБ у базовой станции (UL)."],
  interference: ["M", "I", "Запас на межсотовые помехи, дБ. Для загрузки 50 % он составляет 3,01 дБ, для 40 % — 2,22 дБ."],
  load: ["η", "", "Доля загрузки соседних сот в выбранном направлении, от 0 до 1."],
  eirp: ["ЭИИМ", "", "Эквивалентная изотропно излучаемая мощность, дБм. Включает усиление передающей антенны и потери её тракта."],
  tx: ["P", "t", "Проводимая мощность передатчика, дБм. В DL передаёт сектор БС, в UL — терминал."],
  gt: ["G", "t", "Усиление передающей антенны, дБи, относительно изотропного излучателя."],
  lt: ["L", "t", "Потери в передающем тракте, дБ. Вычитаются из суммы мощности и усиления."],
  rxMin: ["P", "r,min", "Минимальная мощность на входе приёмника с учётом шума, требуемого SINR и расчётного запаса на помехи, дБм."],
  budget: ["B", "ап", "Аппаратный бюджет линии, дБ. Из него вычитают запас на затенение и проникновение, чтобы получить допустимые потери на трассе."],
  gr: ["G", "r", "Усиление приёмной антенны, дБи."],
  lr: ["L", "r", "Потери приёмного тракта, дБ."],
  gBs: ["G", "БС", "Расчётное усиление антенной системы базовой станции, дБи."],
  gUe: ["G", "UE", "Расчётное усиление при приёме на терминале, дБи. Для двух приёмных антенн принято 0 дБи, для четырёх — 3,01 дБи."],
  nRx: ["N", "Rx", "Число приёмных антенн терминала. В данной работе две для LTE и четыре для NR."],
  refRx: ["2", "", "Число приёмных антенн в опорной конфигурации терминала."],
  gElement: ["G", "эл", "Максимальное усиление одного антенного элемента. В методике принято 8 дБи."],
  elements: ["N", "эл", "Число элементов решётки, указанное в варианте задания."],
  polarization: ["2", "", "Число поляризаций. В расчёте усиления берётся число элементов на одну поляризацию."],
  pRef: ["P", "оп", "Опорная мощность сектора в методике: 46 дБм для пассивной панели LTE при 10 МГц, 44 дБм для активного блока NR при 20 МГц."],
  channelBw: ["BW", "", "Номинальная ширина канала, МГц. Для масштабирования мощности её делят на опорную полосу."],
  bwRef: ["BW", "оп", "Опорная ширина: 10 МГц для пассивной панели LTE и 20 МГц для активного блока NR."],
  rbUl: ["N", "RB,UL", "Наименьшее назначение RB в UL, которое удовлетворяет правилу запаса 0,5 дБ."],
  rbCandidate: ["n", "", "Проверяемое целое число ресурсных блоков восходящего канала."],
  rbAllowed: ["𝒩", "UL", "Множество разрешённых выделений RB на рассматриваемом радиослое."],
  min: ["min", "", "Выбирает наименьшее назначение RB среди прошедших условие 0,5 дБ."],
  budgetUlN: ["B", "ап,UL(n)", "Аппаратный бюджет UL при выделении n RB, дБ."],
  budgetUlMax: ["B", "ап,UL,max", "Максимум аппаратного бюджета по всем проверенным выделениям RB в UL, дБ."],
  halfDb: ["0,5", "", "Допустимое отставание от максимального бюджета, дБ."],
  budgetDl: ["B", "ап,DL", "Аппаратный бюджет DL. Зависит от целевой скорости DL через требуемый SINR."],
  rDl: ["R", "DL", "Искомая скорость DL на краю соты при равных допустимых потерях обоих направлений."],
  budgetUl: ["B", "ап,UL", "Аппаратный бюджет UL при выбранном числе ресурсных блоков и заданной скорости UL, дБ."],
  mDl: ["M", "DL", "Суммарный запас DL на затенение и проникновение, дБ."],
  mUl: ["M", "UL", "Суммарный запас UL на затенение и проникновение, дБ."],
  fadeMargin: ["M", "", "Суммарный запас на затенение и проникновение для выбранного класса и направления, дБ."],
  minTbs: ["TBS", "min", "Минимальное число полезных бит, которое нужно передать за подкадр LTE."],
  rc: ["r", "c", "Приближённая кодовая скорость: доля информационных бит среди бит модуляции."],
  nData: ["N", "дан", "Число OFDM-символов данных на ресурсный блок в принятой оценке после вычета служебных символов."],
  g90: ["γ", "90", "SNR, при котором моделирование даёт 90 % максимальной пропускной способности, дБ."],
  g1: ["γ", "1", "Нижняя точка SNR на графике моделирования, дБ."],
  g2: ["γ", "2", "Верхняя соседняя точка SNR на том же графике, дБ."],
  y1: ["Y", "1", "Относительная пропускная способность при γ₁, %."],
  y2: ["Y", "2", "Относительная пропускная способность при γ₂, %."],
  ninety: ["90", "", "Целевая относительная пропускная способность, %."],
  mpModel: ["МДП", "мод", "Максимально допустимые потери с порогом SNR из моделирования, дБ."],
  mpCalc: ["МДП", "расч", "Допустимые потери, первоначально полученные с расчётным SINR, дБ."],
  bcr: ["BCR", "", "Доля площади ячейки, которую занимают проекции зданий. Для процентов долю умножают на 100."],
  footprint: ["S", "зд", "Суммарная площадь проекций зданий в пределах рассматриваемой ячейки."],
  cellArea: ["S", "яч", "Площадь рассматриваемой ячейки после обрезки по границе муниципалитета."],
  far: ["FAR", "", "Отношение оценочной площади всех этажей к площади ячейки."],
  floors: ["n", "", "Средняя этажность зданий, взвешенная по площадям их проекций."],
  pk: ["P", "k", "Оценка числа жителей в классе застройки k."],
  pop: ["P", "общ", "Число жителей муниципалитета по переписи 2021 года, 513 504."],
  sumK: ["Σ", "i∈k", "Сумма по ячейкам, отнесённым к классу застройки k."],
  sumI: ["Σ", "i", "Сумма по всем ячейкам муниципальной сетки."],
  fari: ["FAR", "i", "Коэффициент площади этажей в ячейке с индексом i."],
  si: ["S", "i", "Площадь ячейки i. Умножение на FARᵢ даёт оценочную площадь всех этажей в этой ячейке."]
};

export const formulas = {
  passport: [
    ["1.1", "Распределение символов кадра", ["{nuDl} = {nDl} / {nSum}", "{nuUl} = {nUl} / {nSum}"]],
    ["1.2", "Пиковая скорость LTE", ["{peakLte} = {layers} · {tbs} / {subframe} · {mega}"]],
    ["1.3", "Пиковая скорость NR", ["{peakNr} = {mega} · {layers} · {qm} · {rMax} · ({sc}{nRb} / {ts}) · ({one} − {oh}) · {nu}"]]
  ],
  budget: [
    ["2.1", "Занятая полоса и спектральная эффективность", ["{width} = {sc}{nRb} · {scs}", "{se} = {rate} / [{width}{nu}({one} − {oh})]"]],
    ["2.2", "Требуемый SINR", ["{sinr} = {max}( {floor} ; {log}({shannon}", ["sup", "{se}/{kappa}"], " − {snrOffset}) )"]],
    ["2.3", "Тепловой шум и межсотовые помехи", ["{noise} = {thermal} + {nf} + {log} {width}", "{interference} = −{log}({one} − {load})"]],
    ["2.4", "Излучаемая мощность и чувствительность", ["{eirp} = {tx} + {gt} − {lt}", "{rxMin} = {noise} + {interference} + {sinr}"]],
    ["2.5", "Аппаратный бюджет", ["{budget} = {eirp} − {rxMin} + {gr} − {lr}"]],
    ["Методика", "Мощность сектора и усиления антенн", ["{tx} = {pRef} + {log}({channelBw} / {bwRef})", "{gBs} = {gElement} + {log}({elements} / {polarization})", "{gUe} = {log}({nRx} / {refRx})"]],
    ["Правило 0,5 дБ", "Выбор числа RB в восходящем канале", ["{rbUl} = {min}{ {rbCandidate} ∈ {rbAllowed} : {budgetUlN} ≥ {budgetUlMax} − {halfDb} }"]],
    ["Строка (29)", "Допустимые потери на трассе", ["{mpCalc} = {budget} − {fadeMargin}"]]
  ],
  checks: [
    ["2.6", "Равенство допустимых потерь DL и UL", ["{budgetDl}({rDl}) − {mDl} = {budgetUl} − {mUl}"]],
    ["2.7", "Размер блока и кодовая скорость", ["{minTbs} = {rate} · {subframe}", "{rc} ≈ {tbs} / ({sc}{nRb} · {nData} · {qm})"]],
    ["2.8", "Интерполяция порога SNR", ["{g90} = {g1} + ({g2} − {g1}) · ({ninety} − {y1}) / ({y2} − {y1})"]],
    ["2.9", "МДП после моделирования", ["{mpModel} = {mpCalc} + {sinr} − {g90}"]]
  ],
  region: [
    ["3.1", "Плотность застройки и площадь этажей", ["{bcr} = {footprint} / {cellArea}", "{far} = {bcr} · {floors}"]],
    ["3.2", "Распределение населения по классам", ["{pk} = {pop} · {sumK}({fari} · {si}) / {sumI}({fari} · {si})"]]
  ]
};

function term(id) {
  const [label, subscript, definition] = symbols[id];
  const token = document.createElement("button");
  token.type = "button";
  token.className = "formula-term";
  token.dataset.definition = definition;
  const text = document.createElement("span");
  text.textContent = label;
  token.append(text);
  if (subscript) {
    const sub = document.createElement("sub");
    sub.textContent = subscript;
    token.append(sub);
  }
  token.setAttribute("aria-label", label + (subscript ? " " + subscript : "") + ". " + definition);
  return token;
}

function appendParts(target, expression) {
  for (const match of expression.split(/(\{\w+\})/)) {
    if (/^\{\w+\}$/.test(match)) target.append(term(match.slice(1, -1)));
    else target.append(match);
  }
}

export function renderFormulas(target, entries) {
  for (const [number, label, expressions] of entries) {
    const article = document.createElement("article");
    article.className = "formula-card";
    const title = document.createElement("h4");
    title.textContent = label;
    const slot = document.createElement("div");
    slot.className = "formula-expressions";
    const special = expressions.some(Array.isArray);
    for (const parts of special ? [expressions] : expressions.map(part => [part])) {
      const row = document.createElement("div");
      row.className = "formula-line";
      for (const part of parts) {
        if (typeof part === "string") appendParts(row, part);
        else {
          const sup = document.createElement(part[0]);
          appendParts(sup, part[1]);
          row.append(sup);
        }
      }
      slot.append(row);
    }
    const labelNumber = document.createElement("p");
    labelNumber.className = "formula-number";
    labelNumber.textContent = /^\d/.test(number) ? "(" + number + ")" : number;
    article.append(title, slot, labelNumber);
    target.append(article);
  }
}

export function wireFormulaHelp(tooltip) {
  let active;
  let pinned = false;
  function place() {
    if (!active) return;
    const rect = active.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      hide();
      return;
    }
    tooltip.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - tooltip.offsetWidth - 8)) + "px";
    const above = rect.top - tooltip.offsetHeight - 9;
    tooltip.style.top = (above > 62 ? above : rect.bottom + 9) + "px";
  }
  function show(button, pin = false) {
    if (pinned && active && active !== button && !pin) return;
    if (active && active !== button) active.removeAttribute("aria-describedby");
    active = button;
    pinned = pin;
    tooltip.textContent = button.dataset.definition;
    tooltip.hidden = false;
    button.setAttribute("aria-describedby", tooltip.id);
    place();
  }
  function hide() {
    active?.removeAttribute("aria-describedby");
    active = undefined;
    pinned = false;
    tooltip.hidden = true;
  }
  const get = event => event.target.closest?.(".formula-term");
  document.addEventListener("pointerover", event => {
    const button = get(event);
    if (button && active !== button && event.pointerType !== "touch") show(button);
  });
  document.addEventListener("pointerout", event => {
    const button = get(event);
    if (active && active === button && !pinned && !button.contains(event.relatedTarget) && button !== document.activeElement) hide();
  });
  document.addEventListener("focusin", event => {
    const button = get(event);
    if (button && active !== button) show(button);
  });
  document.addEventListener("focusout", event => {
    if (active && active === get(event)) hide();
  });
  document.addEventListener("click", event => {
    const button = get(event);
    if (button && pinned && active === button) hide();
    else if (button) show(button, true);
    else if (active) hide();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && active) hide();
  });
  window.addEventListener("resize", place);
  document.addEventListener("scroll", place, { passive: true, capture: true });
}
