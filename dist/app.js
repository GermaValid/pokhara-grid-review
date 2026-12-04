"use strict";

const CLASS_NAMES = ["", "Плотная городская", "Городская", "Пригородная", "Открытая"];
const CLASS_COLORS = ["", "#ba3657", "#a551b8", "#d57729", "#458275"];
const AUDIT = new Map([
  [905, { areaAdded: 1290, cls: 3 }],
  [906, { areaAdded: 1270, cls: 1 }],
  [941, { areaAdded: 1570, cls: 3 }],
  [1097, { areaAdded: 2380, cls: 3 }],
  [1439, { areaAdded: 1350, cls: 3 }]
]);
const CLASS_BUDGET = [null,
  [28.43, 130.05, 116.53, 987, 456, 683.95],
  [25.68, 132.80, 119.28, 1161, 536, 804.18],
  [26.42, 132.06, 118.54, 1862, 853, 1279],
  [21.09, 137.39, 123.87, 3274, 1494, 2241.5]
];

function reviewed(id, p) {
  const audit = AUDIT.get(id);
  if (!audit) return p;
  const bcr = p.bcr + audit.areaAdded / (p.area_km2 * 1e6);
  return { ...p, bcr, far: bcr * p.floors, cls: audit.cls };
}

document.addEventListener("DOMContentLoaded", () => {
  const byId = id => document.getElementById(id);
  const status = byId("map-status");
  const mapStatus = value => { status.textContent = value; status.hidden = !value; };
  const L = window.L;
  const grid = window.PokharaGrid;
  const meta = window.PokharaMeta;
  if (!L || !grid || !meta) {
    mapStatus("Не удалось загрузить данные карты. Обнови страницу.");
    return;
  }

  const fmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
  const fmtCoord = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 6, minimumFractionDigits: 6 });
  const fmtCount = new Intl.NumberFormat("ru-RU");
  const fmtArea = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 4 });
  const populationWeight = grid.features.reduce((total, feature) => {
    const p = reviewed(feature.id, feature.properties);
    return total + p.far * p.area_km2;
  }, 0);
  const features = new Map(grid.features.map(feature => [feature.id, feature]));
  const drawer = byId("cell-drawer");
  const network = byId("cell-network");
  const networkSource = byId("cell-network-source");
  let networkPoint;
  const map = L.map("map", { zoomControl: false, maxZoom: 20, minZoom: 8, zoomSnap: .25, keyboard: true });
  L.control.zoom({ position: "bottomleft", zoomInTitle: "Приблизить", zoomOutTitle: "Отдалить" }).addTo(map);
  L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright">Данные © OpenStreetMap</a>');

  const tileOptions = { maxZoom: 20, maxNativeZoom: 19, updateWhenIdle: true };
  const tiles = {
    street: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { ...tileOptions }),
    satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      ...tileOptions,
      attribution: '<a href="https://doc.arcgis.com/en/data-appliance/latest/imagery-elevation/world-imagery.htm">© Esri, Maxar, Earthstar Geographics и GIS User Community</a>'
    })
  };
  let layerKey = "street";
  let countErrors = 0;
  let colorClasses = true;
  let showBuildings = true;
  let active = null;
  let buildingTicket = 0;
  const cellPaths = new Map();
  const gridRenderer = L.canvas({ padding: .32 });
  map.createPane("buildings");
  map.getPane("buildings").style.zIndex = "435";
  // Let clicks between building outlines reach the grid canvas underneath.
  const buildingRenderer = L.svg({ pane: "buildings", padding: .25 });
  const buildingsOnMap = L.layerGroup().addTo(map);

  function cellStyle(id) {
    const color = CLASS_COLORS[reviewed(id, features.get(id).properties).cls];
    const sat = layerKey === "satellite";
    return {
      color: id === active ? (sat ? "#c9fff0" : "#145e55") : sat ? "#e2f9ef" : "#668e84",
      opacity: id === active ? 1 : sat ? .62 : .52,
      fillColor: color,
      fillOpacity: colorClasses ? (sat ? .13 : .24) : 0,
      weight: id === active ? 2.8 : 1,
    };
  }

  function refreshCell(id) {
    if (id === null) return;
    const path = cellPaths.get(id);
    path?.setStyle(cellStyle(id));
    if (active === id) path?.bringToFront();
  }

  function refreshGrid() {
    for (const id of cellPaths.keys()) refreshCell(id);
    refreshCell(active);
  }

  for (const [key, layer] of Object.entries(tiles)) {
    layer.on("loading", () => { if (key === layerKey) countErrors = 0; });
    layer.on("tileerror", () => {
      if (key === layerKey && ++countErrors >= 3) mapStatus("Подложка недоступна. Попробуй переключить карту или проверь подключение.");
    });
    layer.on("load", () => { if (key === layerKey && !countErrors) mapStatus(""); });
  }

  function setTiles(key) {
    if (map.hasLayer(tiles[layerKey])) map.removeLayer(tiles[layerKey]);
    layerKey = key;
    countErrors = 0;
    tiles[key].addTo(map);
    for (const name of Object.keys(tiles)) byId(name).setAttribute("aria-pressed", String(name === key));
    mapStatus("");
    refreshGrid();
    if (active !== null) loadBuildings();
  }

  const polygons = L.geoJSON(grid, {
    renderer: gridRenderer,
    style: feature => cellStyle(feature.id),
    onEachFeature(feature, layer) {
      cellPaths.set(feature.id, layer);
      layer.bindTooltip("Ячейка " + feature.id, { sticky: true, className: "cell-tip" });
      layer.on("click", () => selectCell(active === feature.id ? null : feature.id));
    }
  }).addTo(map);
  setTiles("street");
  const overview = () => map.fitBounds(polygons.getBounds(), { padding: [16, 16], animate: false });
  overview();
  document.addEventListener("pokhara:grid-shown", () => map.invalidateSize());
  document.addEventListener("pokhara:open-cell", event => {
    if (features.has(event.detail)) selectCell(event.detail, true);
  });
  byId("overview").addEventListener("click", overview);
  byId("close-drawer").addEventListener("click", () => {
    selectCell(null);
    toggleDrawer(false);
    map.getContainer().focus({ preventScroll: true });
  });
  drawer.addEventListener("keydown", event => {
    if (event.key === "Escape") byId("close-drawer").click();
  });
  byId("street").addEventListener("click", () => setTiles("street"));
  byId("satellite").addEventListener("click", () => setTiles("satellite"));
  byId("classes").addEventListener("click", () => {
    colorClasses = !colorClasses;
    byId("classes").setAttribute("aria-pressed", String(colorClasses));
    refreshGrid();
  });
  byId("outlines").addEventListener("click", () => {
    showBuildings = !showBuildings;
    byId("outlines").setAttribute("aria-pressed", String(showBuildings));
    loadBuildings();
  });

  function zoomCell(id) {
    map.fitBounds(cellPaths.get(id).getBounds(), { padding: [38, 54], maxZoom: 17.75 });
  }

  function toggleDrawer(open) {
    if (!open && drawer.contains(document.activeElement)) map.getContainer().focus({ preventScroll: true });
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    drawer.inert = !open;
  }

  function renderMetrics(target, rows) {
    byId(target).replaceChildren(...rows.map(([label, value]) => {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      return row;
    }));
  }

  network.addEventListener("toggle", async () => {
    if (!network.open || !networkPoint) return;
    const point = networkPoint;
    networkSource.textContent = "Загружаем расчёт ближайшей точки…";
    try {
      const { fullNetworkAt } = await import("./coverage-data.js");
      const result = await fullNetworkAt(point.key, point.lat, point.lon);
      if (networkPoint !== point) return;
      if (!result) {
        networkSource.textContent = "Центр ячейки вне доступной сетки покрытия.";
        return;
      }
      const { scenario, values } = result;
      networkSource.textContent = scenario.layer + " · ближайшая точка сетки " + scenario.step +
        " м · все площадки. Показаны мощность, SINR, потери трассы и обслуживающий сектор.";
      renderMetrics("cell-network-values", values.map((value, i) => [
        [scenario.analytic, "Close-in", "Longley–Rice"][i],
        fmt.format(value.signal) + " дБм · " + fmt.format(value.sinr) + " дБ · " +
        fmt.format(value.loss) + " дБ · " + value.site + " / " + value.sector + "°"
      ]));
    } catch {
      if (networkPoint === point) networkSource.textContent = "Данные покрытия не загрузились.";
    }
  });

  function fillMetrics(id, raw, p) {
    const surface = p.area_km2 * 1e6;
    renderMetrics("cell-derived", [
      ["Площадь ячейки", fmtArea.format(p.area_km2) + " км²"],
      ["Под зданиями", fmtCount.format(Math.round(p.bcr * surface)) + " м²"],
      ["Площадь этажей", fmtCount.format(Math.round(p.far * surface)) + " м²"],
      ["Оценка населения", "≈ " + fmtCount.format(Math.round(513504 * p.far * p.area_km2 / populationWeight))],
      ["Здания OSM", fmtCount.format(p.buildings)],
      ["С этажностью в OSM", fmtCount.format(p.measured)]
    ]);
    const [margin, maxDl, maxUl, rangeDl, rangeUl, isd] = CLASS_BUDGET[p.cls];
    renderMetrics("cell-radio", [
      ["Суммарный запас", fmt.format(margin) + " дБ"],
      ["МДП (DL / UL)", fmt.format(maxDl) + " / " + fmt.format(maxUl) + " дБ"],
      ["Дальность (DL / UL)", fmtCount.format(rangeDl) + " / " + fmtCount.format(rangeUl) + " м"],
      ["Радиус соты", fmtCount.format(Math.min(rangeDl, rangeUl)) + " м"],
      ["Расстояние между сайтами", fmt.format(isd) + " м"]
    ]);
    const note = byId("cell-audit");
    note.hidden = !AUDIT.has(id);
    note.textContent = AUDIT.has(id)
      ? "После сверки со спутником. Исходные OSM: BCR " + fmt.format(raw.bcr * 100) +
        " %, FAR " + fmtArea.format(raw.far) + ", класс «" + CLASS_NAMES[raw.cls] + "»."
      : "";
    const coverage = byId("cell-coverage-link");
    const area = [["a", 28.212660, 83.984149, 1005], ["b", 28.163850, 83.947168, 1525], ["c", 28.19240, 83.97174, 1000]]
      .find(([, lat, lon, extent]) => Math.abs(p.lat - lat) * 111320 < extent &&
        Math.abs(p.lon - lon) * 111320 * Math.cos(lat * Math.PI / 180) <= extent);
    networkPoint = area && { key: area[0], lat: p.lat, lon: p.lon };
    network.open = false;
    network.hidden = coverage.hidden = !networkPoint;
    networkSource.textContent = "";
    renderMetrics("cell-network-values", []);
  }

  function selectCell(id, zoom = false) {
    const old = active;
    active = id;
    refreshCell(old);
    refreshCell(id);
    byId("empty-cell").hidden = id !== null;
    byId("cell-info").hidden = id === null;
    const name = byId("cell-class");
    name.hidden = id === null;
    if (id !== null) {
      const raw = features.get(id).properties;
      const p = reviewed(id, raw);
      name.textContent = CLASS_NAMES[p.cls];
      byId("cell-id").textContent = "Ячейка " + id;
      byId("cell-coordinates").textContent = fmtCoord.format(p.lat) + " · " + fmtCoord.format(p.lon);
      byId("bcr").textContent = fmt.format(p.bcr * 100) + " %";
      byId("floors").textContent = fmt.format(p.floors);
      byId("far").textContent = fmtArea.format(p.far);
      fillMetrics(id, raw, p);
      toggleDrawer(true);
      drawer.scrollTop = 0;
    } else if (old !== null) {
      toggleDrawer(false);
    }
    loadBuildings();
    if (zoom && id !== null) zoomCell(id);
  }

  const blocks = new Map();
  const pending = new Map();
  const available = new Set(meta.blocks);
  window.PokharaBlocks = { register: (key, data) => blocks.set(key, data) };

  function getBlock(key) {
    if (blocks.has(key)) return Promise.resolve(blocks.get(key));
    if (pending.has(key)) return pending.get(key);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.async = true;
      script.src = "data/buildings-" + key + ".js";
      script.onload = () => {
        script.remove();
        if (blocks.has(key)) resolve(blocks.get(key));
        else reject(Error("Block missing"));
      };
      script.onerror = () => { script.remove(); reject(Error("Block download failed")); };
      document.head.append(script);
    }).finally(() => pending.delete(key));
    pending.set(key, promise);
    return promise;
  }

  function buildingStyle(data, focused = false) {
    const measured = data[3] === "osm";
    return { color: focused ? "#f2b82d" : measured ? "#27a89f" : "#587c94",
      fillColor: measured ? "#5de5d3" : "#b0cce1",
      dashArray: !measured && !focused ? "4 3" : null,
      opacity: 1, fillOpacity: focused ? .48 : .13, weight: focused ? 2.7 : 1.35 };
  }

  async function loadBuildings() {
    const ticket = ++buildingTicket;
    buildingsOnMap.clearLayers();
    if (active === null || !showBuildings) return;
    const id = active;
    const p = features.get(id).properties;
    if (!p.buildings) return;
    const key = Math.floor((id - 1) / meta.blockSize);
    if (!available.has(key)) return;
    try {
      const block = await getBlock(key);
      if (ticket !== buildingTicket) return;
      for (const data of block[id] ?? []) {
        const layer = L.geoJSON({ type: data[5], coordinates: data[6] }, {
          pane: "buildings", renderer: buildingRenderer, bubblingMouseEvents: false, style: buildingStyle(data)
        });
        layer.eachLayer(path => {
          path.bindTooltip("Этажность в расчёте " + fmt.format(data[2]) + " · " +
            (data[3] === "osm" ? "OSM" : "оценка"), { sticky: true, className: "cell-tip" });
        });
        layer.addTo(buildingsOnMap);
      }
    } catch {
      if (ticket === buildingTicket) mapStatus("Не удалось загрузить контуры зданий для выбранной ячейки.");
    }
  }
});
