#!/usr/bin/env node
// Verifică datele: fiecare port trebuie să aibă apă lângă el și să fie accesibil pe apă din Funchal (Madeira).
// Folosire: node tools/check-routes.js [port1 port2]   (cu două nume afișează ruta dintre ele)
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const load = f => { const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, f), 'utf8'))(w); return w; };
const PORTS = load('data/ports.js').TSV_PORTS.map(r => ({ iso: r[0], country: r[1], name: r[2], lat: r[3], lon: r[4] }));
const WATER = load('data/water.js').TSV_WATER;
const { createRouter, seaName } = require(path.join(ROOT, 'router.js'));
const R = createRouter(WATER);

function legs(route) {
  const out = [];
  route.pts.forEach(p => {
    const w = R.wayInfo(p.v);
    const n = w ? w.n : seaName(p.lon, p.lat);
    if (out[out.length - 1] !== n) out.push(n);
  });
  return out;
}
const find = q => PORTS.find(p => p.name.toLowerCase().startsWith(q.toLowerCase()));
const args = process.argv.slice(2);
if (args.length === 2) {
  const a = find(args[0]), b = find(args[1]);
  const t = Date.now();
  const r = R.route(a, b);
  console.log(a.name, '->', b.name, r ? Math.round(r.km) + ' km, ' + r.pts.length + ' pts, ' + (Date.now() - t) + ' ms' : 'NO ROUTE');
  if (r) console.log(legs(r).join(' → '));
  process.exit(0);
}

let bad = 0;
const start = PORTS.find(p => p.name.startsWith('Funchal'));
let slow = 0, total = 0;
for (const p of PORTS) {
  const s = R.snap(p.lon, p.lat);
  if (!s) { console.log('NO WATER near', p.name, p.country); bad++; continue; }
  const t = Date.now();
  const r = R.route(start, p);
  const ms = Date.now() - t; total += ms; slow = Math.max(slow, ms);
  if (!r) { console.log('UNREACHABLE', p.name, p.country); bad++; continue; }
  const gc = R.distKm(start, p);
  if (process.env.V) console.log(p.name.padEnd(28), Math.round(r.km).toString().padStart(6), 'km', (r.km / Math.max(gc, 1)).toFixed(2), legs(r).join(' → '));
}
console.log(PORTS.length, 'ports,', new Set(PORTS.map(p => p.country)).size, 'countries,', bad, 'problems; max', slow, 'ms, avg', Math.round(total / PORTS.length), 'ms');
process.exit(bad ? 1 : 0);
