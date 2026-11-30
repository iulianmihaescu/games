#!/usr/bin/env node
// Construiește grila de navigație a jocului (data/water.js) și desenele căilor navigabile (data/waterways.js).
//
// Folosire:
//   node tools/build-water.js <ne_10m_rivers_lake_centerlines.geojson> <ne_50m_lakes.geojson>
// Fișierele vin din https://github.com/nvkelso/natural-earth-vector (folderul geojson/, domeniu public).
//
// Grila: 0,25° pe celulă (1440 × 720). Valoare 0 = uscat, 1 = mare/ocean, 2+ = cale navigabilă (index în WAYS + 2).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const RES = 0.25, W = 360 / RES, H = 180 / RES;
const [riversFile, lakesFile] = process.argv.slice(2);
if (!riversFile || !lakesFile) { console.error('usage: build-water.js rivers.geojson lakes.geojson'); process.exit(1); }

// ---------- Harta lumii (Natural Earth 1:50m) ----------
const ctx = { window: {} }; ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor/topojson-client.min.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'data/world-50m.js'), 'utf8'), ctx);
const topo = ctx.window.TSV_WORLD;
const countries = ctx.topojson.feature(topo, topo.objects.countries).features;

const grid = new Uint8Array(W * H).fill(1);
const idx = (i, j) => j * W + i;
const lonOf = i => -180 + (i + 0.5) * RES;
const latOf = j => 90 - (j + 0.5) * RES;
const colOf = lon => Math.floor((((lon + 180) % 360) + 360) % 360 / RES);
const rowOf = lat => Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / RES)));

function ringsOf(geom) {
  if (!geom) return [];
  if (geom.type === 'Polygon') return geom.coordinates;
  if (geom.type === 'MultiPolygon') return [].concat(...geom.coordinates);
  return [];
}
// Umplere par-impar pe rânduri: centrul celulei în poligon => mark(i, j)
// Fiecare inel se „desface” pe longitudine (fără salturi la ±180°) și comută (XOR) celulele din interior.
function rasterize(rings, mark) {
  const tog = new Uint8Array(W * H);
  for (const raw of rings) {
    const ring = [raw[0].slice()];
    for (let k = 1; k < raw.length; k++) {
      let x = raw[k][0];
      const px = ring[k - 1][0];
      while (x - px > 180) x -= 360;
      while (px - x > 180) x += 360;
      ring.push([x, raw[k][1]]);
    }
    const shift = ring[ring.length - 1][0] - ring[0][0];
    if (Math.abs(shift) > 180) { // inel în jurul polului (Antarctica): îl închidem prin pol
      const meanLat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      const pole = meanLat < 0 ? -90 : 90;
      ring.push([ring[ring.length - 1][0], pole], [ring[0][0], pole], ring[0]);
    }
    const rows = new Map();
    for (let k = 0; k < ring.length - 1; k++) {
      const [x1, y1] = ring[k], [x2, y2] = ring[k + 1];
      if (y1 === y2) continue;
      const jA = Math.ceil((90 - Math.max(y1, y2)) / RES - 0.5), jB = Math.floor((90 - Math.min(y1, y2)) / RES - 0.5);
      for (let j = Math.max(0, jA); j <= Math.min(H - 1, jB); j++) {
        const lat = latOf(j);
        if ((lat >= y1) === (lat >= y2)) continue;
        const x = x1 + (lat - y1) * (x2 - x1) / (y2 - y1);
        if (!rows.has(j)) rows.set(j, []);
        rows.get(j).push(x);
      }
    }
    for (const [j, xs] of rows) {
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const iA = Math.ceil((xs[k] + 180) / RES - 0.5), iB = Math.floor((xs[k + 1] + 180) / RES - 0.5);
        for (let i = iA; i <= iB; i++) tog[j * W + (((i % W) + W) % W)] ^= 1;
      }
    }
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (tog[j * W + i]) mark(i, j);
}
let allRings = [];
for (const f of countries) allRings = allRings.concat(ringsOf(f.geometry));
rasterize(allRings, (i, j) => { grid[idx(i, j)] = 0; });

// ---------- Căile navigabile ----------
// kind: river | canal | lake | strait. Râurile și lacurile sapă doar prin uscat; canalele și strâmtorile și prin mare (pentru nume).
const WAYS = [];
const WAY_GEO = []; // [wayIndex, [[lon,lat],...]] pentru desen
const LAKE_GEO = [];
function addWay(name, kind) {
  let k = WAYS.findIndex(w => w.n === name);
  if (k < 0) { WAYS.push({ n: name, k: kind }); k = WAYS.length - 1; }
  return k;
}
function setCell(i, j, wi, kind) {
  i = ((i % W) + W) % W;
  if (j < 0 || j >= H) return;
  const v = grid[idx(i, j)];
  if (kind === 'river' || kind === 'lake') { if (v === 0) grid[idx(i, j)] = wi + 2; }
  else if (kind === 'canal') { if (v === 0 || v === 1 || (WAYS[v - 2] && WAYS[v - 2].k === 'river')) grid[idx(i, j)] = wi + 2; }
  else grid[idx(i, j)] = wi + 2; // strait
}
function carveLine(pts, wi, kind, r) {
  r = r || 0;
  let pi = null, pj = null;
  for (let k = 0; k < pts.length - 1; k++) {
    const [x1, y1] = pts[k], [x2, y2] = pts[k + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 0.04));
    for (let s = 0; s <= n; s++) {
      const lon = x1 + (x2 - x1) * s / n, lat = y1 + (y2 - y1) * s / n;
      const i = colOf(lon), j = rowOf(lat);
      if (pi !== null && i !== pi && j !== pj) { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) setCell(i + a, pj + b, wi, kind); }
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) setCell(i + a, j + b, wi, kind);
      pi = i; pj = j;
    }
  }
}
function inBox(p, b) { return !b || (p[0] >= b[0] && p[1] >= b[1] && p[0] <= b[2] && p[1] <= b[3]); }
function clipLines(lines, box) {
  const out = [];
  for (const line of lines) {
    let cur = [];
    for (const p of line) {
      if (inBox(p, box)) cur.push(p);
      else { if (cur.length > 1) out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur);
  }
  return out;
}

const rivers = JSON.parse(fs.readFileSync(riversFile, 'utf8')).features;
const lakes = JSON.parse(fs.readFileSync(lakesFile, 'utf8')).features;

// Râuri din Natural Earth: [nume afișat, nume name_en din NE, bbox opțional [V, S, E, N]]
const NE_RIVERS = [
  ['Danube River', ['Danube'], [8.5, 43, 29.8, 49.1]],
  ['Rhine River', ['Rhine', 'Rhein'], [3.5, 47.5, 9, 52.2]],
  ['Main River', ['Main'], [8.2, 49.7, 11.0, 50.3]],
  ['Moselle River', ['Mosel'], [6.3, 49.4, 7.7, 50.5]],
  ['Elbe River', ['Elbe'], [8.5, 50.7, 14.3, 54]],
  ['Weser River', ['Weser'], [8.2, 53.0, 9, 53.9]],
  ['Seine River', ['Seine'], [-0.2, 48.8, 2.45, 49.6]],
  ['Thames River', ['Thames'], [-0.2, 51.3, 1.6, 51.7]],
  ['Guadalquivir River', ['Guadalquivir'], [-6.5, 36.7, -5.9, 37.5]],
  ['Garonne River', ['Garonne'], [-1.3, 44.8, -0.5, 45.7]],
  ['Volga River', ['Volga'], [36.5, 45.3, 50.5, 58.3]],
  ['Don River', ['Don'], [38.8, 46.9, 44, 49.0]],
  ['Neva River', ['Neva'], [29.8, 59.7, 31.2, 60.1]],
  ['Svir River', ['Svir'], [32.5, 60.3, 35.7, 61.2]],
  ['Sheksna River', ['Sheksna'], [37.4, 58.9, 38.4, 60.3]],
  ['Northern Dvina River', ['Severnaya Dvina'], [40, 64.3, 41, 65]],
  ['Mississippi River', ['Mississippi'], [-92, 28.8, -89, 39.0]],
  ['Illinois River', ['Illinois'], [-90.8, 38.8, -88.0, 41.6]],
  ['St. Lawrence River', ['St. Lawrence'], [-76.5, 43.9, -64, 50]],
  ['Amazon River', ['Amazonas'], [-74, -5, -49, 1.5]],
  ['Rio Negro', ['Negro'], [-60.6, -3.4, -59.7, -2.9]],
  ['Paraná River', ['Paraná'], [-61, -34.5, -57.5, -27.0]],
  ['Orinoco River', ['Orinoco'], [-64, 7.5, -60, 9.5]],
  ['Yangtze River', ['Yangtze'], [106, 29, 122.5, 32.5]],
  ['Mekong River', ['Mekong'], [104, 9, 107, 12]],
  ['Nile River', ['Nile'], [30.9, 29.9, 32.2, 31.7]],
  ['Shatt al-Arab', ['Shatt al Arab'], [47, 29.8, 49, 31.2]],
  ['Chao Phraya River', ['Chao Phraya'], [100, 13.3, 101, 14]]
];
for (const [name, neNames, box] of NE_RIVERS) {
  const wi = addWay(name, 'river');
  let lines = [];
  for (const f of rivers) {
    const p = f.properties;
    if (neNames.indexOf(p.name_en) < 0 && neNames.indexOf(p.name) < 0) continue;
    const g = f.geometry;
    lines = lines.concat(g.type === 'LineString' ? [g.coordinates] : g.coordinates);
  }
  lines = clipLines(lines, box);
  if (!lines.length) console.warn('!! no geometry for', name);
  for (const l of lines) { carveLine(l, wi, 'river'); WAY_GEO.push([wi, l]); }
}

// Lacuri (Natural Earth 1:50m)
const NE_LAKES = [
  ['Lake Superior'], ['Lake Michigan'], ['Lake Huron'], ['Lake Erie'], ['Lake Ontario'], ['Lake Saint Clair', 'Lake St. Clair'],
  ['Lake Ladoga'], ['Lake Onega'], ['Rybinsk Reservoir'], ['Lake Beloye'], ['Lago Gatun', 'Gatun Lake'],
  ['Kaliningradskiy Zaliv', 'Vistula Lagoon (Kaliningrad)']
];
for (const [neName, shown] of NE_LAKES) {
  const fs_ = lakes.filter(f => f.properties.name === neName);
  if (!fs_.length) { console.warn('!! lake not found', neName); continue; }
  const wi = addWay(shown || neName, 'lake');
  for (const f of fs_) {
    const rings = ringsOf(f.geometry);
    rasterize(rings, (i, j) => setCell(i, j, wi, 'lake'));
    for (const ring of rings) carveLine(ring, wi, 'lake'); // lacurile înguste rămân legate
    LAKE_GEO.push([wi, ringsOf(f.geometry)]);
  }
}

// Căi desenate de mână (canale, strâmtori, guri de fluviu): [nume, tip, puncte [lon, lat], rază în celule]
const MANUAL = [
  ['Suez Canal', 'canal', [[32.30, 31.40], [32.31, 31.25], [32.33, 30.90], [32.29, 30.58], [32.38, 30.35], [32.55, 30.05], [32.56, 29.93], [32.55, 29.80]]],
  ['Panama Canal', 'canal', [[-79.92, 9.42], [-79.92, 9.27], [-79.80, 9.15], [-79.69, 9.12], [-79.65, 9.05], [-79.59, 9.00], [-79.56, 8.93], [-79.53, 8.82]]],
  ['Kiel Canal', 'canal', [[9.00, 53.88], [9.14, 53.89], [9.50, 54.05], [9.68, 54.30], [10.15, 54.37], [10.20, 54.45]]],
  ['Corinth Canal', 'canal', [[22.90, 37.96], [23.00, 37.92], [23.08, 37.88]]],
  ['North Sea Canal', 'canal', [[4.45, 52.47], [4.60, 52.46], [4.75, 52.42], [4.90, 52.38]]],
  ['Danube–Black Sea Canal', 'canal', [[28.03, 44.34], [28.30, 44.22], [28.50, 44.13], [28.66, 44.08], [28.75, 44.08]]],
  ['Main–Danube Canal', 'canal', [[10.89, 49.89], [10.95, 49.60], [11.05, 49.45], [11.30, 49.20], [11.45, 49.10], [11.58, 49.03], [11.88, 48.92]]],
  ['Volga–Don Canal', 'canal', [[44.55, 48.52], [44.20, 48.58], [43.85, 48.62], [43.50, 48.69]]],
  ['Moscow Canal', 'canal', [[37.17, 56.74], [37.40, 56.55], [37.52, 56.35], [37.50, 56.10], [37.45, 55.88], [37.47, 55.85]]],
  ['Volga–Baltic Waterway', 'canal', [[36.45, 61.00], [36.80, 60.70], [37.20, 60.45], [37.60, 60.20], [37.80, 60.05], [37.85, 59.60], [37.90, 59.13], [38.30, 58.80]]],
  ['Welland Canal', 'canal', [[-79.22, 43.26], [-79.21, 43.05], [-79.25, 42.86]]],
  ['Chicago Ship Canal', 'canal', [[-87.60, 41.88], [-87.65, 41.84], [-87.80, 41.80], [-88.00, 41.62], [-88.08, 41.52], [-88.25, 41.39]]],
  ['Houston Ship Channel', 'canal', [[-94.70, 29.30], [-94.85, 29.40], [-95.00, 29.55], [-95.15, 29.70], [-95.27, 29.73]]],
  ['Detroit River', 'river', [[-83.15, 41.95], [-83.12, 42.10], [-83.05, 42.30], [-82.90, 42.37]]],
  ['St. Clair River', 'river', [[-82.65, 42.55], [-82.48, 42.80], [-82.42, 43.00], [-82.40, 43.15]]],
  ['St. Marys River', 'river', [[-83.70, 45.98], [-84.00, 46.10], [-84.15, 46.30], [-84.35, 46.50], [-84.65, 46.52]]],
  ['Sulina Channel', 'river', [[28.70, 45.20], [28.80, 45.18], [29.10, 45.20], [29.40, 45.18], [29.66, 45.16], [29.85, 45.15]]],
  ['Danube River', 'river', [[27.95, 44.69], [27.95, 45.00], [27.97, 45.27], [28.05, 45.42], [28.20, 45.47], [28.30, 45.45], [28.46, 45.27], [28.70, 45.20]]],
  ['Scheldt River', 'river', [[3.45, 51.45], [3.60, 51.43], [3.85, 51.38], [4.05, 51.38], [4.25, 51.35], [4.40, 51.23]]],
  ['Gironde Estuary', 'river', [[-1.25, 45.68], [-1.00, 45.50], [-0.75, 45.15], [-0.55, 44.86]]],
  ['Paraguay River', 'river', [[-58.55, -27.30], [-58.30, -26.86], [-57.95, -26.20], [-57.64, -25.28], [-57.55, -24.50], [-57.43, -23.41], [-57.80, -22.30], [-57.88, -21.70], [-57.85, -20.80], [-57.70, -20.00], [-57.62, -19.40], [-57.73, -18.97]]],
  ['Hooghly River', 'river', [[88.05, 21.55], [88.10, 21.85], [88.08, 22.03], [88.17, 22.25], [88.22, 22.45], [88.32, 22.55]]],
  ['Saigon River', 'river', [[107.00, 10.30], [106.90, 10.50], [106.80, 10.65], [106.71, 10.77]]],
  ['Yangon River', 'river', [[96.30, 16.25], [96.30, 16.50], [96.22, 16.70], [96.17, 16.77]]],
  ['Guayas River', 'river', [[-80.25, -3.10], [-80.05, -2.70], [-79.95, -2.45], [-79.91, -2.27]]],
  ['Congo River', 'river', [[12.20, -6.05], [12.60, -6.00], [13.05, -5.85], [13.45, -5.82]]],
  ['Bonny River', 'river', [[7.15, 4.30], [7.12, 4.50], [7.05, 4.65], [7.01, 4.77]]],
  ['Orinoco River', 'river', [[-60.40, 8.65], [-61.00, 8.62], [-61.60, 8.60], [-62.20, 8.45], [-62.65, 8.30]]],
  ['Paraná River', 'river', [[-58.30, -34.40], [-58.60, -34.25], [-59.03, -34.10], [-59.60, -33.70], [-60.20, -33.33], [-60.63, -32.95]]],
  ['Elbe River', 'river', [[8.55, 53.95], [8.85, 53.88], [9.14, 53.89], [9.42, 53.78], [9.70, 53.60], [9.97, 53.54], [10.20, 53.45]]],
  ['Thames River', 'river', [[1.30, 51.50], [0.90, 51.49], [0.55, 51.47], [0.30, 51.46], [0.00, 51.50]]],
  ['Nile River', 'river', [[31.85, 31.55], [31.82, 31.42], [31.60, 31.20], [31.38, 31.04], [31.18, 30.47], [31.23, 30.10], [31.23, 30.03]]],
  ['Gulf of Aqaba', 'strait', [[34.98, 29.52], [34.80, 29.00], [34.60, 28.40], [34.45, 27.95], [34.35, 27.75]]],
  ['Yangtze River', 'river', [[119.61, 32.20], [119.90, 32.03], [120.30, 31.95], [120.90, 31.98], [121.30, 31.75], [121.70, 31.45], [122.10, 31.30]]],
  ['Mekong River', 'river', [[105.60, 10.30], [105.78, 10.03], [106.10, 9.85], [106.40, 9.65], [106.75, 9.45]]],
  ['Amazon River', 'river', [[-52.71, -1.58], [-52.20, -1.50], [-51.60, -1.30], [-51.20, -0.60], [-51.00, 0.00], [-50.40, 0.30], [-49.70, 0.60]]],
  ['St. Lawrence River', 'river', [[-74.71, 45.00], [-74.30, 45.20], [-73.90, 45.38], [-73.55, 45.50], [-73.20, 45.85], [-73.05, 46.05], [-72.80, 46.20], [-72.54, 46.34], [-72.00, 46.55], [-71.50, 46.70], [-71.20, 46.81], [-70.90, 46.95]]],
  ['Pearl River', 'river', [[113.80, 22.15], [113.72, 22.45], [113.65, 22.75], [113.55, 22.95], [113.45, 23.09]]],
  ['Rhine River', 'river', [[3.95, 51.99], [4.15, 51.97], [4.30, 51.90], [4.48, 51.90], [4.67, 51.81], [5.00, 51.83], [5.40, 51.86], [5.85, 51.85], [6.10, 51.85]]],
  ['Kola Bay', 'strait', [[33.07, 68.97], [33.20, 69.15], [33.45, 69.30], [33.60, 69.45]]],
  ['Strait of Juan de Fuca', 'strait', [[-124.70, 48.45], [-123.50, 48.25], [-122.75, 48.15]]],
  ['Puget Sound', 'strait', [[-122.75, 48.15], [-122.50, 47.85], [-122.38, 47.60]]],
  ['Strait of Magellan', 'strait', [[-68.30, -52.35], [-69.50, -52.50], [-70.10, -52.70], [-70.60, -52.95], [-70.90, -53.15], [-71.25, -53.70], [-71.30, -53.88], [-72.00, -53.70], [-72.80, -53.40], [-73.50, -53.00], [-74.30, -52.75], [-74.90, -52.65]]],
  ['Lake Maracaibo Channel', 'strait', [[-71.55, 11.30], [-71.58, 11.00], [-71.60, 10.80], [-71.60, 10.65]]],
  ['Strait of Gibraltar', 'strait', [[-6.20, 35.95], [-5.75, 35.96], [-5.30, 36.02], [-5.00, 36.10]]],
  ['Bosphorus', 'strait', [[29.13, 41.30], [29.07, 41.12], [29.03, 41.05], [28.99, 41.00], [28.98, 40.90]]],
  ['Dardanelles', 'strait', [[26.75, 40.45], [26.68, 40.41], [26.40, 40.15], [26.20, 40.03], [26.05, 40.00]]],
  ['Kerch Strait', 'strait', [[36.55, 45.45], [36.60, 45.30], [36.55, 45.15], [36.45, 45.00]]],
  ['Øresund', 'strait', [[12.55, 56.25], [12.62, 56.04], [12.68, 55.85], [12.70, 55.60], [12.85, 55.40]]],
  ['Strait of Hormuz', 'strait', [[55.90, 26.35], [56.35, 26.55], [56.75, 26.35], [57.00, 25.90]]],
  ['Bab-el-Mandeb', 'strait', [[43.10, 13.10], [43.35, 12.65], [43.55, 12.40]]],
  ['Strait of Messina', 'strait', [[15.60, 38.35], [15.63, 38.20], [15.60, 38.00]]],
  ['Singapore Strait', 'strait', [[103.40, 1.20], [103.85, 1.20], [104.30, 1.25]]],
  ['Strait of Dover', 'strait', [[1.20, 50.95], [1.45, 51.05], [1.75, 51.15]]]
];
for (const [name, kind, pts, r] of MANUAL) {
  const wi = addWay(name, kind);
  carveLine(pts, wi, kind, r);
  WAY_GEO.push([wi, pts]);
}

// ---------- Ieșire ----------
// RLE: perechi "valoare,lungime" în base36, separate prin ';'
const runs = [];
for (let k = 0; k < grid.length;) {
  const v = grid[k]; let n = 1;
  while (k + n < grid.length && grid[k + n] === v) n++;
  runs.push(v.toString(36) + ',' + n.toString(36));
  k += n;
}
const r2 = x => Math.round(x * 100) / 100;
function simplify(pts, tol) { // Douglas-Peucker
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let best = -1, bi = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-9;
    for (let k = a + 1; k < b; k++) { const d = Math.abs(dy * pts[k][0] - dx * pts[k][1] + x2 * y1 - y2 * x1) / L; if (d > best) { best = d; bi = k; } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((p, k) => keep[k]);
}
const header = '// Generat de tools/build-water.js din Natural Earth (domeniu public). Nu edita de mână.\n';
fs.writeFileSync(path.join(ROOT, 'data/water.js'), header +
  'window.TSV_WATER = ' + JSON.stringify({ w: W, h: H, res: RES, ways: WAYS, rle: runs.join(';') }) + ';\n');
const geo = {
  lines: WAY_GEO.map(([wi, pts]) => [wi, simplify(pts, 0.015).map(p => [r2(p[0]), r2(p[1])])]),
  lakes: LAKE_GEO.map(([wi, rings]) => [wi, rings.map(r => simplify(r, 0.02).map(p => [r2(p[0]), r2(p[1])]))])
};
fs.writeFileSync(path.join(ROOT, 'data/waterways.js'), header + 'window.TSV_WAYS_GEO = ' + JSON.stringify(geo) + ';\n');
console.log('ways:', WAYS.length, 'runs:', runs.length,
  'water.js', fs.statSync(path.join(ROOT, 'data/water.js')).size, 'waterways.js', fs.statSync(path.join(ROOT, 'data/waterways.js')).size);
