#!/usr/bin/env node
// Afișează grila în jurul unui punct: node tools/peek.js lon lat [raza]
// '#' uscat, '.' mare, litere = căi navigabile, '@' punctul cerut
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'data/water.js'), 'utf8'))(w);
const { createRouter } = require(path.join(ROOT, 'router.js'));
const R = createRouter(w.TSV_WATER);
const [lon, lat, rad] = process.argv.slice(2).map(Number);
const r = rad || 12, res = R.RES;
const used = {};
for (let dj = -r; dj <= r; dj++) {
  let line = '';
  for (let di = -r * 2; di <= r * 2; di++) {
    const x = lon + di * res, y = lat - dj * res;
    const v = R.waterAt(x, y);
    let ch = v === 0 ? '#' : v === 1 ? '.' : String.fromCharCode(97 + ((v - 2) % 26));
    if (v > 1) used[ch] = R.ways[v - 2].n;
    if (di === 0 && dj === 0) ch = '@';
    line += ch;
  }
  console.log(line);
}
console.log(used);
