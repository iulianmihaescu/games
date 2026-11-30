// Calculul rutelor pe apă: A* pe grila de 0,25° (mări, oceane, fluvii, canale, lacuri, strâmtori).
// Funcționează în browser (window.TSVRouter) și în Node (module.exports) pentru teste.
(function (root) {
  'use strict';

  // Costul relativ al fiecărui tip de apă: pe fluvii vaporul merge mai încet, deci preferă marea când se poate.
  const KIND_COST = { sea: 1, strait: 1, canal: 1.15, lake: 1.2, river: 2.4 };
  const KM_PER_DEG = 111.2;

  function createRouter(water) {
    const W = water.w, H = water.h, RES = water.res;
    const grid = new Uint8Array(W * H);
    let p = 0;
    water.rle.split(';').forEach(function (run) {
      const c = run.indexOf(',');
      const v = parseInt(run.slice(0, c), 36), n = parseInt(run.slice(c + 1), 36);
      grid.fill(v, p, p + n); p += n;
    });
    const ways = water.ways;

    // Multiplicator de cost per celulă (gheața polară e scumpă, ca vapoarele să ocolească Arctica).
    const mult = new Float32Array(W * H);
    const cosRow = new Float32Array(H);
    for (let j = 0; j < H; j++) {
      const lat = 90 - (j + 0.5) * RES;
      cosRow[j] = Math.cos(lat * Math.PI / 180);
      const ice = Math.abs(lat) > 72 ? 4 : lat > 66 ? 2 : lat < -62 ? 2 : 1;
      for (let i = 0; i < W; i++) {
        const v = grid[j * W + i];
        if (!v) continue;
        const kind = v === 1 ? 'sea' : ways[v - 2].k;
        mult[j * W + i] = KIND_COST[kind] * (kind === 'sea' ? ice : 1);
      }
    }

    function colOf(lon) { return Math.floor((((lon + 180) % 360) + 360) % 360 / RES); }
    function rowOf(lat) { return Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / RES))); }
    function lonOf(i) { return -180 + (i + 0.5) * RES; }
    function latOf(j) { return 90 - (j + 0.5) * RES; }
    function isWater(i, j) { if (j < 0 || j >= H) return false; i = ((i % W) + W) % W; return grid[j * W + i] > 0; }
    function cellAt(i, j) { i = ((i % W) + W) % W; return grid[j * W + i]; }

    // Cea mai apropiată celulă de apă de un port (porturile sunt pe țărm sau pe fluviu).
    function snap(lon, lat, maxR) {
      const i0 = colOf(lon), j0 = rowOf(lat);
      maxR = maxR || 6;
      let best = null, bestD = Infinity;
      for (let r = 0; r <= maxR; r++) {
        for (let dj = -r; dj <= r; dj++) {
          for (let di = -r; di <= r; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
            const i = i0 + di, j = j0 + dj;
            if (!isWater(i, j)) continue;
            const dx = (lonOf(((i % W) + W) % W) - lon + 540) % 360 - 180, dy = latOf(j) - lat;
            const d = Math.hypot(dx * Math.cos(lat * Math.PI / 180), dy);
            if (d < bestD) { bestD = d; best = [((i % W) + W) % W, j]; }
          }
        }
        if (best && r >= 1) break;
      }
      return best;
    }

    // Heap binar minimal pe indici de celule
    function Heap(cap) { this.a = new Int32Array(cap); this.f = new Float64Array(cap); this.n = 0; }
    Heap.prototype.push = function (id, f) {
      let k = this.n++;
      while (k > 0) {
        const pk = (k - 1) >> 1;
        if (this.f[pk] <= f) break;
        this.a[k] = this.a[pk]; this.f[k] = this.f[pk]; k = pk;
      }
      this.a[k] = id; this.f[k] = f;
    };
    Heap.prototype.pop = function () {
      const top = this.a[0], n = --this.n;
      const id = this.a[n], f = this.f[n];
      let k = 0;
      while (true) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && this.f[c + 1] < this.f[c]) c++;
        if (this.f[c] >= f) break;
        this.a[k] = this.a[c]; this.f[k] = this.f[c]; k = c;
      }
      this.a[k] = id; this.f[k] = f;
      return top;
    };

    const gScore = new Float64Array(W * H);
    const parent = new Int32Array(W * H);
    const stamp = new Int32Array(W * H);
    const closed = new Int32Array(W * H);
    let runId = 0;
    const heap = new Heap(W * H * 2);
    const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];

    function hKm(i, j, ti, tj) {
      const la1 = latOf(j) * Math.PI / 180, la2 = latOf(tj) * Math.PI / 180;
      const dl = (lonOf(ti) - lonOf(i)) * Math.PI / 180;
      const s = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dl / 2) ** 2;
      return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
    }

    function astar(si, sj, ti, tj) {
      runId++;
      heap.n = 0;
      const s = sj * W + si, t = tj * W + ti;
      gScore[s] = 0; stamp[s] = runId; parent[s] = -1;
      heap.push(s, hKm(si, sj, ti, tj));
      const stepKm = RES * KM_PER_DEG;
      while (heap.n) {
        const cur = heap.pop();
        if (closed[cur] === runId) continue;
        closed[cur] = runId;
        if (cur === t) break;
        const ci = cur % W, cj = (cur - ci) / W;
        const g0 = gScore[cur];
        for (let d = 0; d < 8; d++) {
          const nj = cj + DJ[d];
          if (nj < 0 || nj >= H) continue;
          const ni = (ci + DI[d] + W) % W;
          const nb = nj * W + ni;
          if (!grid[nb] || closed[nb] === runId) continue;
          const dx = DI[d] * cosRow[(cj + nj) >> 1], dy = DJ[d];
          const step = Math.sqrt(dx * dx + dy * dy) * stepKm * mult[nb];
          const g = g0 + step;
          if (stamp[nb] !== runId || g < gScore[nb]) {
            stamp[nb] = runId; gScore[nb] = g; parent[nb] = cur;
            heap.push(nb, g + hKm(ni, nj, ti, tj));
          }
        }
      }
      if (closed[t] !== runId) return null;
      const cells = [];
      for (let c = t; c !== -1; c = parent[c]) cells.push(c);
      cells.reverse();
      return cells;
    }

    // Linie de vedere pe apă între două celule (coordonate „desfăcute” pe longitudine)
    function los(x1, y1, x2, y2, v0) {
      const n = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 3) + 1;
      for (let k = 1; k < n; k++) {
        const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n;
        const v = cellAt(Math.floor(x), Math.floor(y));
        if (!v) return false;
        if ((v === 1) !== (v0 === 1)) return false; // nu scurtăm între mare și fluviu
      }
      return true;
    }

    function wayInfo(v) { return v === 1 ? null : ways[v - 2]; }

    // Ruta completă între două puncte (lon, lat). Întoarce punctele, km și etapele (ape traversate).
    function route(a, b) {
      const s = snap(a.lon, a.lat), t = snap(b.lon, b.lat);
      if (!s || !t) return null;
      const cells = astar(s[0], s[1], t[0], t[1]);
      if (!cells) return null;
      // coordonate continue (fără salt la ±180°)
      const xs = [], ys = [], vs = [];
      let prevI = null, off = 0;
      cells.forEach(function (c) {
        const i = c % W, j = (c - i) / W;
        if (prevI !== null) { if (i - prevI > W / 2) off -= W; else if (prevI - i > W / 2) off += W; }
        prevI = i;
        xs.push(i + off + 0.5); ys.push(j + 0.5); vs.push(grid[c]);
      });
      // netezire „string pulling”
      const keep = [0];
      let k = 0;
      while (k < xs.length - 1) {
        let best = k + 1;
        const lim = Math.min(xs.length - 1, k + 40);
        for (let m = lim; m > k + 1; m--) {
          if (vs[m] === vs[k] && los(xs[k], ys[k], xs[m], ys[m], vs[k])) { best = m; break; }
        }
        keep.push(best); k = best;
      }
      const pts = [];
      keep.forEach(function (q) {
        pts.push({ lon: -180 + xs[q] * RES, lat: 90 - ys[q] * RES, v: vs[q] });
      });
      // capetele: portul propriu-zis
      const first = pts[0], last = pts[pts.length - 1];
      let aLon = a.lon; while (aLon - first.lon > 180) aLon -= 360; while (first.lon - aLon > 180) aLon += 360;
      let bLon = b.lon; while (bLon - last.lon > 180) bLon -= 360; while (last.lon - bLon > 180) bLon += 360;
      pts.unshift({ lon: aLon, lat: a.lat, v: first.v });
      pts.push({ lon: bLon, lat: b.lat, v: last.v });
      // distanță
      let km = 0;
      for (let q = 1; q < pts.length; q++) km += distKm(pts[q - 1], pts[q]);
      return { pts: pts, km: km };
    }

    function distKm(p, q) {
      const la1 = p.lat * Math.PI / 180, la2 = q.lat * Math.PI / 180, dl = (q.lon - p.lon) * Math.PI / 180;
      const s = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dl / 2) ** 2;
      return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
    }

    function waterAt(lon, lat) { return cellAt(colOf(lon), rowOf(lat)); }

    return { route: route, snap: snap, waterAt: waterAt, wayInfo: wayInfo, ways: ways, distKm: distKm, W: W, H: H, RES: RES };
  }

  // Numele mărilor și oceanelor (poligoane simple, primul potrivit câștigă; cele mici sunt primele).
  const SEAS = [
    ['Caspian Sea', [[46, 47.5], [55, 47.5], [55, 36], [46, 36]]],
    ['Sea of Azov', [[34.7, 47.5], [39.5, 47.5], [39.5, 45.3], [34.7, 45.3]]],
    ['Black Sea', [[27, 47], [42, 47], [42, 40.8], [27, 40.8]]],
    ['Sea of Marmara', [[26.5, 41.2], [29.9, 41.2], [29.9, 40.2], [26.5, 40.2]]],
    ['Aegean Sea', [[22.5, 41], [27.5, 41], [28.5, 36.8], [22.5, 35.5]]],
    ['Adriatic Sea', [[12, 45.9], [14, 45.9], [20, 42], [19.5, 40.2], [18.5, 40], [12, 44]]],
    ['Red Sea', [[32, 30], [35.2, 30], [43.6, 12.5], [42.5, 12.3], [32, 28]]],
    ['Gulf of Aden', [[42.6, 12.8], [51.5, 15.5], [51.5, 10.5], [43.3, 10.5]]],
    ['Persian Gulf', [[47.5, 30.6], [56.2, 30.6], [56.4, 26], [56.2, 24], [47.5, 24]]],
    ['Gulf of Oman', [[56.2, 27], [62, 25.5], [62, 22], [57, 22], [56.2, 24]]],
    ['Mediterranean Sea', [[-5.6, 37.5], [-5.6, 35], [2, 34], [10, 30], [36.5, 30], [36.5, 37.5], [28, 41], [22.5, 41], [12, 46], [3, 44], [-1, 41]]],
    ['Baltic Sea', [[9.8, 54], [14, 53.3], [30.5, 59], [30.5, 61], [25, 66], [21, 66], [17, 60], [12.8, 56.2], [10, 55.8]]],
    ['North Sea', [[-4, 61], [9, 62], [10.5, 59], [10.5, 57.5], [9, 53], [3.5, 51], [1.6, 51], [-1, 54.5], [-4, 58]]],
    ['English Channel', [[-5.8, 49], [-5.8, 50.2], [1.6, 51.2], [1.9, 50.9], [1.2, 50], [-2, 48.5]]],
    ['Irish Sea', [[-6.5, 55.2], [-2.8, 55.2], [-2.8, 52], [-6.5, 51.5], [-7, 52.2]]],
    ['Bay of Biscay', [[-10, 48.5], [-1, 48.5], [-1, 43.2], [-9.5, 43]]],
    ['White Sea', [[32, 67.5], [44.5, 67.5], [44.5, 63.5], [32, 63.5]]],
    ['Barents Sea', [[18, 78], [60, 78], [60, 68], [18, 69]]],
    ['Norwegian Sea', [[-12, 72], [18, 72], [18, 62], [5, 61.5], [-12, 64]]],
    ['Pacific Ocean', [[-130, 33], [-117.5, 33], [-105, 22], [-97, 15.8], [-92, 14.6], [-87.6, 13.2], [-85.8, 11.3], [-85.9, 10], [-83, 8.4], [-80.2, 8.9], [-79.5, 9.08], [-78.8, 9.0], [-77.6, 7.6], [-77, 4], [-81.5, -5], [-130, -5]]],
    ['Gulf of Mexico', [[-98, 31], [-81, 31], [-81, 23], [-87, 21.5], [-98, 18]]],
    ['Caribbean Sea', [[-89, 21.5], [-84, 21.8], [-74, 20], [-68, 18.5], [-62, 18.5], [-60.5, 14], [-60.5, 10], [-62, 10], [-75, 8.5], [-82, 8.5], [-84, 9.8], [-89, 15.5]]],
    ['St. Lawrence River', [[-71.4, 46.7], [-70.5, 47.6], [-68.8, 49], [-66.6, 49.4], [-66.6, 48.8], [-69.5, 47.3], [-71, 46.6]]],
    ['Gulf of St. Lawrence', [[-66.5, 51], [-56, 52], [-58.5, 47], [-61.5, 45.5], [-66.5, 48.5]]],
    ['Hudson Bay', [[-96, 66], [-76, 66], [-76, 50], [-96, 50]]],
    ['Río de la Plata', [[-59, -33.5], [-54.5, -34.5], [-56.5, -36.6], [-59, -35]]],
    ['Gulf of Guinea', [[-5, 6.5], [10, 6.5], [10, -2], [-5, 0]]],
    ['Mozambique Channel', [[33.5, -11], [45, -11], [45, -26], [33, -26]]],
    ['Arabian Sea', [[51.5, 25.5], [77, 25.5], [77, 8], [51.5, 8]]],
    ['Laccadive Sea', [[72, 12], [80, 12], [80, 5], [72, 5]]],
    ['Bay of Bengal', [[79.5, 23], [98, 23], [98, 6], [79.5, 6]]],
    ['Andaman Sea', [[92.5, 17], [99, 17], [99, 5], [92.5, 6]]],
    ['Strait of Malacca', [[95.5, 6.5], [100.5, 6.5], [104, 1], [102.5, 0.5]]],
    ['Gulf of Thailand', [[99, 14], [105.5, 14], [105.5, 6], [99, 6]]],
    ['South China Sea', [[105, 23.5], [120.5, 23.5], [121, 18], [120, 13], [117, 7], [118.5, 4], [109.5, 0], [104, 1], [102, 8], [105, 10]]],
    ['Taiwan Strait', [[116.5, 26], [121.5, 26], [121.5, 22], [116.5, 22]]],
    ['East China Sea', [[119, 33], [130, 33], [130, 25], [121.5, 25], [119, 26]]],
    ['Yellow Sea', [[117.5, 41], [127, 41], [127, 33], [119, 33], [117.5, 36]]],
    ['Sea of Japan', [[127.5, 52], [142, 52], [142, 40.5], [140, 37], [132, 34.5], [129, 34.8], [127.5, 38.5]]],
    ['Sea of Okhotsk', [[135, 60], [163, 62], [156, 50.5], [143, 43.5], [141, 46.5], [135, 54]]],
    ['Bering Sea', [[162, 66], [200, 66], [203, 58], [195, 54], [170, 52], [162, 56]]],
    ['Philippine Sea', [[121, 25], [140, 25], [140, 6], [127, 6], [121.5, 18]]],
    ['Java Sea', [[105.5, -3], [119, -3], [119, -8], [105.5, -7]]],
    ['Celebes Sea', [[118.5, 7], [125.5, 7], [125.5, 1], [119, 1]]],
    ['Sulu Sea', [[117, 12], [123, 12], [123, 6], [117, 6.5]]],
    ['Banda Sea', [[119, -2.5], [132, -2.5], [132, -8], [119, -8]]],
    ['Arafura Sea', [[131, -6], [141, -6], [141, -11.5], [131, -11.5]]],
    ['Timor Sea', [[123, -8.5], [131, -8.5], [131, -15], [123, -14]]],
    ['Coral Sea', [[143, -9], [165, -9], [165, -30], [153, -30], [143, -15]]],
    ['Tasman Sea', [[147, -30], [173, -30], [173, -47], [147, -44]]],
    ['Great Australian Bight', [[123, -31], [139, -31], [139, -36], [123, -36]]]
  ];
  function inPoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function seaName(lon, lat) {
    lon = ((lon + 540) % 360) - 180;
    for (let k = 0; k < SEAS.length; k++) {
      const poly = SEAS[k][1];
      if (inPoly(lon, lat, poly) || inPoly(lon + 360, lat, poly) || inPoly(lon - 360, lat, poly)) return SEAS[k][0];
    }
    if (lat > 66) return 'Arctic Ocean';
    if (lat < -60) return 'Southern Ocean';
    if (lon >= 20 && lon < 147 && lat < 31 && !(lon > 100 && lat > -5)) return 'Indian Ocean';
    if (lon > -70 && lon < 20) return 'Atlantic Ocean';
    if (lat > 8 && lon > -100 && lon <= -70) return 'Atlantic Ocean';
    return 'Pacific Ocean';
  }

  const api = { createRouter: createRouter, seaName: seaName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TSVRouter = api;
})(typeof window !== 'undefined' ? window : this);
