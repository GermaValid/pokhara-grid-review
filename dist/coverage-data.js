export const MODELS = ["Расчёт MATLAB", "Close-in", "Longley–Rice"];
export const METRICS = {
  signal: { name: "Мощность на RB", range: [-122, -42], unit: "дБм" },
  sinr: { name: "SINR", range: [-10, 25], unit: "дБ" },
  loss: { name: "Потери на трассе", range: [60, 160], unit: "дБ" },
  mask: { name: "Покрытие по порогу SINR" }
};

const angles = Math.PI / 180;
const linear = power => 10 ** (power / 10);
let scenariosTask;

async function load(url, format) {
  const response = await fetch(new URL(url, import.meta.url));
  if (!response.ok) throw new Error("Не загружен " + url);
  return response[format]();
}

export function loadScenarios() {
  if (!scenariosTask) {
    scenariosTask = load("data/coverage.json", "json").then(specs =>
      Promise.all(specs.map(async scenario =>
        decodeScenario(scenario, await load("data/coverage-" + scenario.key + ".bin", "arrayBuffer"))
      ))
    ).catch(error => {
      scenariosTask = undefined;
      throw error;
    });
  }
  return scenariosTask;
}

const wholeNetworkFields = new WeakMap();

export async function fullNetworkAt(key, lat, lon) {
  const scenario = (await loadScenarios()).find(item => item.key === key);
  if (!scenario) return null;
  const col = Math.round((lon - scenario.lon) * 111320 * Math.cos(scenario.lat * angles) / scenario.step + (scenario.size - 1) / 2);
  const row = Math.round((scenario.lat - lat) * 111320 / scenario.step + (scenario.size - 1) / 2);
  if (row < 0 || col < 0 || row >= scenario.size || col >= scenario.size) return null;
  if (!wholeNetworkFields.has(scenario)) {
    const all = new Set(scenario.sites.map(site => site.id));
    wholeNetworkFields.set(scenario, MODELS.map((_, i) => fieldFor(scenario, i, all, "all")));
  }
  const index = row * scenario.size + col;
  return {
    scenario,
    values: wholeNetworkFields.get(scenario).map(field => ({
      signal: field.signal[index],
      sinr: field.sinr[index],
      loss: field.loss[index],
      site: scenario.sites[field.serving[index]].id,
      sector: scenario.azimuths[field.sector[index]]
    }))
  };
}

export function decodeScenario(scenario, buffer) {
  const count = scenario.size ** 2;
  const stride = 3 * count;
  if (buffer.byteLength !== 2 * (stride * scenario.sites.length + count)) {
    throw new Error("Размер слоя не соответствует сетке");
  }
  const bytes = new DataView(buffer);
  const height = idx => bytes.getInt16(2 * (stride * scenario.sites.length + idx), true);
  const sites = scenario.sites.map((site, siteIndex) => {
    const models = MODELS.map(() => ({
      signal: new Float32Array(count),
      power: new Float32Array(count),
      loss: new Float32Array(count),
      sector: new Uint8Array(count)
    }));

    for (let idx = 0; idx < count; idx++) {
      const col = idx % scenario.size;
      const row = Math.floor(idx / scenario.size);
      const east = (col - (scenario.size - 1) / 2) * scenario.step - site.offset[0];
      const south = (row - (scenario.size - 1) / 2) * scenario.step - site.offset[1];
      const distance = Math.hypot(east, south);
      const azimuth = (Math.atan2(east, -south) / angles + 360) % 360;
      const anglesOffAxis = scenario.azimuths.map(direction => ((azimuth - direction + 540) % 360) - 180);
      for (let m = 0; m < models.length; m++) {
        const dHeight = scenario.height - 1.5 + (m === 2 ? site.elevation - height(idx) : 0);
        const downtilt = Math.atan2(dHeight, distance) / angles;
        const vertical = Math.min(30, 12 * ((downtilt - scenario.tilt) / 65) ** 2);
        const loss = bytes.getInt16(2 * (siteIndex * stride + idx * 3 + m), true) / 10;
        let best = -Infinity;
        let total = 0;
        let sector = 0;
        anglesOffAxis.forEach((angle, k) => {
          const reduction = Math.min(30, vertical + 12 * (angle / 65) ** 2);
          const power = scenario.txRbDbm - reduction - loss;
          total += linear(power);
          if (power > best) {
            best = power;
            sector = k;
          }
        });
        models[m].signal[idx] = best;
        models[m].power[idx] = total;
        models[m].loss[idx] = loss;
        models[m].sector[idx] = sector;
      }
    }
    return { ...site, models };
  });
  return { ...scenario, sites };
}

export function fieldFor(scenario, model, selected, interference) {
  const chosen = scenario.sites.filter(site => selected.has(site.id));
  if (!chosen.length) return null;
  const interferers = interference === "all" ? scenario.sites : chosen;
  const count = scenario.size ** 2;
  const noise = linear(scenario.noiseDbm);
  const signal = new Float32Array(count);
  const sinr = new Float32Array(count);
  const loss = new Float32Array(count);
  const serving = new Uint8Array(count);
  const sector = new Uint8Array(count);
  let covered = 0;
  for (let i = 0; i < count; i++) {
    let bestSite = chosen[0];
    for (const site of chosen) {
      if (site.models[model].signal[i] > bestSite.models[model].signal[i]) bestSite = site;
    }
    const best = bestSite.models[model];
    const power = linear(best.signal[i]);
    let total = 0;
    for (const site of interferers) total += site.models[model].power[i];
    const ratio = 10 * Math.log10(power / (noise + 0.5 * Math.max(0, total - power)));
    signal[i] = best.signal[i];
    sinr[i] = ratio;
    loss[i] = best.loss[i];
    serving[i] = scenario.sites.indexOf(bestSite);
    sector[i] = best.sector[i];
    if (ratio >= scenario.threshold) covered++;
  }
  return { signal, sinr, loss, serving, sector, covered };
}
