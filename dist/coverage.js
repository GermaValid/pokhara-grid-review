import * as THREE from "three";
import { OrbitControls } from "./3d/vendor/OrbitControls.js";
import { ReliefCanvas } from "./3d/relief-canvas.js";
import { MODELS, METRICS, fieldFor, loadScenarios } from "./coverage-data.js";
import { chooseRole, currentRole, onRoleChange } from "./role-state.js";

const $ = id => document.getElementById(id);
const rgb = ["#31215a", "#453ba0", "#3572b6", "#35afbf", "#b8e3b2", "#f7e28b"];
const compare = ["#563c96", "#8ba6e3", "#f4f3ef", "#ebba68", "#9d3e2f"];
const siteColors = ["#115da1", "#22a68b", "#da7548", "#a23daf", "#ddb742", "#8263c1", "#e04576"];
const layers = [
  ...MODELS.flatMap((model, index) => Object.entries(METRICS).map(([type, metric]) => (
    { id: index + "-" + type, label: metric.name + " · " + model, model: index, type, ...metric }
  ))),
  { id: "difference-signal", type: "difference", value: "signal", model: 2, label: "Разница мощности · Longley–Rice − Close-in", range: [-40, 40], unit: "дБ" },
  { id: "difference-sinr", type: "difference", value: "sinr", model: 2, label: "Разница SINR · Longley–Rice − Close-in", range: [-20, 20], unit: "дБ" },
  { id: "serving", type: "serving", model: 2, label: "Обслуживающая площадка · Longley–Rice" }
];
const layerMap = new Map(layers.map(layer => [layer.id, layer]));
const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const coord = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 5, maximumFractionDigits: 5 });
const choices = colors => colors.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
const palette = choices(rgb);
const deltaPalette = choices(compare);
const categorical = choices(siteColors);
const thresholdColors = choices(["#92649b", "#37b399"]);
const exaggeration = 1.65;

async function asset(url, type) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Не загружен " + url);
  return response[type]();
}

function elevationSampler(terrain, bytes) {
  const heights = new DataView(bytes);
  if (heights.byteLength !== terrain.rows * terrain.columns * 2) throw new Error("Повреждён файл высот");
  const elevation = (c, r) => heights.getInt16((r * terrain.columns + c) * 2, true);
  function heightAt(x, z) {
    const col = THREE.MathUtils.clamp((x / terrain.width + .5) * (terrain.columns - 1), 0, terrain.columns - 1);
    const row = THREE.MathUtils.clamp((z / terrain.depth + .5) * (terrain.rows - 1), 0, terrain.rows - 1);
    const c = Math.min(terrain.columns - 2, Math.floor(col));
    const r = Math.min(terrain.rows - 2, Math.floor(row));
    const top = THREE.MathUtils.lerp(elevation(c, r), elevation(c + 1, r), col - c);
    const bottom = THREE.MathUtils.lerp(elevation(c, r + 1), elevation(c + 1, r + 1), col - c);
    return (THREE.MathUtils.lerp(top, bottom, row - r) - terrain.baseElevation) * exaggeration / 1000;
  }
  return heightAt;
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeTexture(terrain) {
  const width = 2048;
  const height = Math.round(width * terrain.depth / terrain.width);
  const base = makeCanvas(width, height);
  const surface = makeCanvas(width, height);
  const context = base.getContext("2d");
  context.fillStyle = "#e7f0f7";
  context.fillRect(0, 0, width, height);
  const x = value => (value / terrain.width + .5) * width;
  const y = value => (value / terrain.depth + .5) * height;
  context.fillStyle = "#c8dce2";
  context.strokeStyle = "#adc3cf";
  context.lineWidth = .55;
  for (const cell of terrain.cells) {
    context.beginPath();
    for (const polygon of cell.polygons) {
      for (const ring of polygon) {
        ring.forEach(([east, south], index) => {
          if (index === 0) context.moveTo(x(east), y(south));
          else context.lineTo(x(east), y(south));
        });
        context.closePath();
      }
    }
    context.fill("evenodd");
    context.stroke();
  }
  const lakes = context.createLinearGradient(0, 0, width, height);
  lakes.addColorStop(0, "#f5fbff08");
  lakes.addColorStop(1, "#75b5d32a");
  context.fillStyle = lakes;
  context.fillRect(0, 0, width, height);
  return { base, surface, x, y };
}

function valueFor(result, layer, point) {
  if (layer.type === "difference") return result.field[layer.value][point] - result.reference[layer.value][point];
  if (layer.type === "mask") return Number(result.field.sinr[point] >= result.scenario.threshold);
  if (layer.type === "serving") return result.field.serving[point];
  return result.field[layer.type][point];
}

function colorFor(value, layer) {
  if (layer.type === "mask") return thresholdColors[value];
  if (layer.type === "serving") return categorical[value];
  const colors = layer.type === "difference" ? deltaPalette : palette;
  const [min, max] = layer.range;
  const level = THREE.MathUtils.clamp((value - min) / (max - min), 0, 1) * (colors.length - 1);
  const lower = Math.min(colors.length - 2, Math.floor(level));
  return colors[lower].map((c, channel) => THREE.MathUtils.lerp(c, colors[lower + 1][channel], level - lower));
}

function paintOverlay(texture, results, layer) {
  const ctx = texture.surface.getContext("2d");
  ctx.drawImage(texture.base, 0, 0);
  ctx.imageSmoothingEnabled = false;
  for (const result of results) {
    const { scenario, field } = result;
    const [x, z] = scenario.center;
    const half = scenario.step * scenario.size / 2000;
    const left = texture.x(x - half), top = texture.y(z - half);
    const width = texture.x(x + half) - left, height = texture.y(z + half) - top;
    if (field) {
      const fieldCanvas = makeCanvas(scenario.size, scenario.size);
      const brush = fieldCanvas.getContext("2d");
      const image = brush.createImageData(scenario.size, scenario.size);
      for (let i = 0; i < scenario.size ** 2; i++) {
        const color = colorFor(valueFor(result, layer, i), layer);
        image.data.set([...color, 255], i * 4);
      }
      brush.putImageData(image, 0, 0);
      ctx.drawImage(fieldCanvas, left, top, width, height);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#244b69";
    ctx.strokeRect(left, top, width, height);
  }
}

function buildLegend(layer) {
  $("legend-title").textContent = layer.label;
  const colors = layer.type === "mask" ? ["#92649b", "#37b399"]
    : layer.type === "serving" ? siteColors : layer.type === "difference" ? compare : rgb;
  $("legend-gradient").style.background = "linear-gradient(to right, " + colors.join(",") + ")";
  const labels = layer.type === "mask" ? ["Ниже порога", "Достигает порога"]
    : layer.type === "serving" ? ["1", "2", "3", "4", "5", "6", "7"]
      : [layer.range[0], (layer.range[0] + layer.range[1]) / 2, layer.range[1]].map(v => number.format(v) + " " + layer.unit);
  $("legend-values").replaceChildren(...labels.map(label => {
    const span = document.createElement("span");
    span.textContent = label;
    return span;
  }));
}

export async function initialiseCoverage() {
  const [terrain, heights, scenarios] = await Promise.all([
    asset("3d/data/terrain.json", "json"), asset("3d/data/heights.bin", "arrayBuffer"),
    loadScenarios()
  ]);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#e8f1f8");
  const map = $("coverage-view");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Трёхмерная карта рельефа и радиопокрытия");
  canvas.setAttribute("role", "img");
  map.prepend(canvas);
  const texture = makeTexture(terrain);
  const heightAt = elevationSampler(terrain, heights);
  paintOverlay(texture, [], layers[0]);
  const mapTexture = new THREE.CanvasTexture(texture.surface);
  mapTexture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(terrain.width, terrain.depth, terrain.columns - 1, terrain.rows - 1);
  geometry.rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: mapTexture, side: THREE.DoubleSide }));
  const sun = new THREE.DirectionalLight(0xfffcf8, 1.3);
  sun.position.set(-18, 30, -22);
  scene.add(mesh, sun, new THREE.AmbientLight(0xffffff, 1.18));
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  const renderer = gl
    ? new THREE.WebGLRenderer({ canvas, context: gl })
    : new ReliefCanvas(canvas, mesh, new THREE.Group(), terrain, mapTexture);
  if (gl) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const camera = new THREE.OrthographicCamera(-16, 16, 12, -12, .1, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI * .45;
  controls.minZoom = .30;
  controls.maxZoom = 100;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  const zoomStart = new THREE.Vector3(10, 28, 17);
  const ray = new THREE.Raycaster();
  const markerBySite = new Map();
  const buttonBySite = new Map();
  const selected = new Set(scenarios.flatMap(scenario => scenario.sites.map(site => site.id)));
  const area = $("coverage-area");
  const layerInput = $("coverage-layer");
  const interference = $("coverage-interference");
  let activeSite;
  let point;
  let renderId;
  let results = [];
  let layer = layerMap.get("2-signal");

  function visibleScenarios() {
    return area.value === "all" ? scenarios : scenarios.filter(scenario => scenario.key === area.value);
  }

  function showPoint() {
    const result = point && results.find(entry => entry.scenario.key === point.key);
    if (!result?.field) {
      $("coverage-point").textContent = "Нажмите на расчётный участок, чтобы увидеть значение в точке.";
      return;
    }
    const idx = point.idx;
    const { scenario, field } = result;
    const value = valueFor(result, layer, idx);
    const site = scenario.sites[field.serving[idx]];
    const description = layer.type === "mask" ? (value ? "Достигает порога" : "Ниже порога")
      : layer.type === "serving" ? site.id : number.format(value) + " " + layer.unit;
    $("coverage-point").textContent = scenario.name + " · " + description +
      " · " + site.id + ", сектор " + scenario.azimuths[field.sector[idx]] + "°";
  }

  function draw() {
    renderId = undefined;
    if (!map.clientWidth || !map.clientHeight) return;
    renderer.render(scene, camera);
    for (const { scenario, site, button } of markerBySite.values()) {
      if (area.value !== "all" && area.value !== scenario.key) {
        button.hidden = true;
        continue;
      }
      const x = scenario.center[0] + site.offset[0] / 1000;
      const z = scenario.center[1] + site.offset[1] / 1000;
      const p = new THREE.Vector3(x, heightAt(x, z) + .065, z).project(camera);
      button.hidden = Math.abs(p.x) > .95 || p.y > .83 || p.y < -.95 || Math.abs(p.z) > 1;
      if (!button.hidden) {
        button.style.left = (p.x + 1) * 50 + "%";
        button.style.top = (1 - p.y) * 50 + "%";
      }
    }
  }

  function requestRender() {
    if (renderId === undefined) renderId = requestAnimationFrame(draw);
  }

  function resize() {
    if (!map.clientWidth || !map.clientHeight) return;
    const aspect = map.clientWidth / map.clientHeight;
    camera.left = -12 * aspect;
    camera.right = 12 * aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(map.clientWidth, map.clientHeight, false);
    requestRender();
  }

  function fit(region = false) {
    const areas = visibleScenarios();
    const points = [];
    if (region) {
      for (const x of terrain.regionBounds.map(value => value[0])) {
        for (const z of terrain.regionBounds.map(value => value[1])) {
          for (const e of terrain.regionHeightRange) points.push(new THREE.Vector3(x, (e - terrain.baseElevation) * exaggeration / 1000, z));
        }
      }
    } else {
      for (const scenario of areas) {
        const half = scenario.size * scenario.step / 2000 * 1.12;
        for (const dx of [-half, half]) for (const dz of [-half, half]) {
          const x = scenario.center[0] + dx, z = scenario.center[1] + dz;
          points.push(new THREE.Vector3(x, heightAt(x,z), z));
        }
      }
    }
    const center = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
    controls.target.copy(center);
    camera.position.copy(center).add(zoomStart);
    camera.zoom = 1;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    let extent = 0;
    for (const p of points) {
      p.project(camera);
      extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
    }
    camera.zoom = THREE.MathUtils.clamp(.82 / extent, controls.minZoom, controls.maxZoom);
    camera.updateProjectionMatrix();
    controls.update();
    requestRender();
  }

  function refresh() {
    layer = layerMap.get(layerInput.value);
    const visible = visibleScenarios();
    results = visible.map(scenario => ({
      scenario,
      field: fieldFor(scenario, layer.model, selected, interference.value),
      reference: layer.type === "difference" ? fieldFor(scenario, 1, selected, interference.value) : null
    }));
    const candidateSites = visible.flatMap(scenario => scenario.sites);
    const total = candidateSites.filter(site => selected.has(site.id)).length;
    $("sites-total").textContent = total + " из " + candidateSites.length;
    $("sites-all").disabled = total === candidateSites.length;
    $("sites-clear").disabled = total === 0;
    $("coverage-summary").textContent = total ? results.filter(result => result.field).map(({ field, scenario }) =>
      scenario.layer + " · " + number.format(100 * field.covered / scenario.size ** 2) +
      " % точек ≥ " + number.format(scenario.threshold) + " дБ"
    ).join("  /  ") : "Выберите площадки, чтобы построить слой.";
    $("site-detail").textContent = activeSite
      ? activeSite.site.id + " · " + coord.format(activeSite.site.coordinates[0]) + ", " + coord.format(activeSite.site.coordinates[1]) +
        " · рельеф " + activeSite.site.elevation + " м · антенна " + activeSite.scenario.height + " м · секторы 30°, 150°, 270°."
      : "";
    for (const [id, marker] of markerBySite) {
      const pressed = String(selected.has(id));
      marker.button.setAttribute("aria-pressed", pressed);
      marker.button.classList.toggle("is-active", activeSite?.site.id === id);
      buttonBySite.get(id).setAttribute("aria-pressed", pressed);
    }
    paintOverlay(texture, results, layer);
    mapTexture.needsUpdate = true;
    if (!gl) renderer.setTexture(texture.surface);
    buildLegend(layer);
    $("coverage-legend").hidden = !total;
    showPoint();
    requestRender();
  }

  function choose(scenario, site, solo) {
    activeSite = { scenario, site };
    if (solo) {
      const visibleSites = visibleScenarios().flatMap(area => area.sites);
      const only = selected.has(site.id) && visibleSites.filter(other => selected.has(other.id)).length === 1;
      for (const other of visibleSites) selected.delete(other.id);
      if (!only) selected.add(site.id);
    } else if (selected.has(site.id)) {
      selected.delete(site.id);
    } else {
      selected.add(site.id);
    }
    refresh();
  }

  const list = $("site-list");
  for (const scenario of scenarios) {
    area.add(new Option(scenario.name + " · " + scenario.layer, scenario.key));
    for (const site of scenario.sites) {
      const marker = document.createElement("button");
      marker.type = "button";
      marker.textContent = site.id;
      marker.title = scenario.name + " · " + site.id + " · Shift для множественного выбора";
      marker.addEventListener("click", event => choose(scenario, site, !(event.shiftKey || event.ctrlKey || event.metaKey)));
      $("site-markers").append(marker);
      markerBySite.set(site.id, { scenario, site, button: marker });
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = site.id;
      button.title = scenario.name + " · " + site.id;
      button.addEventListener("click", () => choose(scenario, site, false));
      buttonBySite.set(site.id, button);
    }
  }
  area.add(new Option("Все участки · 21 площадка", "all"));
  area.value = currentRole();
  const grouped = new Map();
  for (const item of layers) {
    const label = item.type === "difference" || item.type === "serving" ? "Сравнение и обслуживание" : MODELS[item.model];
    if (!grouped.has(label)) {
      const group = document.createElement("optgroup");
      group.label = label;
      grouped.set(label, group);
      layerInput.append(group);
    }
    grouped.get(label).append(new Option(item.label, item.id));
  }
  layerInput.value = layer.id;
  for (const control of [area, layerInput, interference]) control.disabled = false;
  layerInput.addEventListener("change", refresh);
  interference.addEventListener("change", refresh);
  function changeArea() {
    activeSite = undefined;
    point = undefined;
    list.replaceChildren(...visibleScenarios().flatMap(scenario => scenario.sites.map(site => buttonBySite.get(site.id))));
    $("coverage-reset").textContent = area.value === "all" ? "Расчётные участки" : "Расчётный участок";
    fit();
    refresh();
  }
  area.addEventListener("change", () => {
    if (area.value !== "all") chooseRole(area.value);
    changeArea();
  });
  onRoleChange(role => {
    if (role === area.value) return;
    area.value = role;
    changeArea();
  });
  $("sites-all").addEventListener("click", () => {
    for (const scenario of visibleScenarios()) for (const site of scenario.sites) selected.add(site.id);
    refresh();
  });
  $("sites-clear").addEventListener("click", () => {
    for (const scenario of visibleScenarios()) for (const site of scenario.sites) selected.delete(site.id);
    activeSite = undefined;
    refresh();
  });
  $("coverage-region").addEventListener("click", () => fit(true));
  $("coverage-reset").addEventListener("click", () => fit());
  controls.addEventListener("change", requestRender);

  let pointerStart;
  canvas.addEventListener("pointerdown", event => { pointerStart = [event.clientX, event.clientY]; });
  canvas.addEventListener("pointerup", event => {
    if (!pointerStart || event.button !== 0 || Math.hypot(event.clientX - pointerStart[0], event.clientY - pointerStart[1]) > 5) return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2), camera);
    const hit = ray.intersectObject(mesh)[0];
    if (!hit) return;
    for (const scenario of visibleScenarios()) {
      const col = Math.round((hit.point.x - scenario.center[0]) * 1000 / scenario.step + (scenario.size - 1) / 2);
      const row = Math.round((hit.point.z - scenario.center[1]) * 1000 / scenario.step + (scenario.size - 1) / 2);
      if (col >= 0 && col < scenario.size && row >= 0 && row < scenario.size) {
        point = { key: scenario.key, idx: row * scenario.size + col };
        showPoint();
        return;
      }
    }
    point = undefined;
    $("coverage-point").textContent = "Эта точка находится вне расчётных участков.";
  });

  resize();
  changeArea();
  new ResizeObserver(resize).observe(map);
  $("coverage-loading").hidden = true;
}
