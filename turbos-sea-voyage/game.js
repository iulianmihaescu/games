// Turbo's Sea Voyage – joc de navigație pentru copii.
// Turbo, o vidră-căpitan, navighează din port în port pe rute reale pe apă: oceane, mări, strâmtori, canale și fluvii.
(function () {
  'use strict';
  const $ = function (id) { return document.getElementById(id); };

  // ---------- Date ----------
  function slug(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  const PORTS = window.TSV_PORTS.map(function (r) {
    return { id: slug(r[0] + '-' + r[2]), iso: r[0], country: r[1], name: r[2], lat: r[3], lon: r[4], region: r[5], kind: r[6] };
  });
  const byId = {};
  PORTS.forEach(function (p) { byId[p.id] = p; });
  const REGIONS = ['Europe', 'Africa', 'Asia', 'Americas', 'Oceania'];
  const START = 'pt-funchal-madeira';
  const COUNTRIES = Array.from(new Set(PORTS.map(function (p) { return p.country; })));
  const ROUTER = window.TSVRouter.createRouter(window.TSV_WATER);
  const seaName = window.TSVRouter.seaName;
  const WAYS = ROUTER.ways;
  const FAMOUS = ['pt-funchal-madeira', 'nl-rotterdam', 'sg-singapore', 'cn-shanghai', 'us-new-york', 'eg-port-said', 'pa-balboa', 'au-sydney',
    'br-santos', 'za-cape-town', 'jp-tokyo', 'gb-london', 'ro-constanta', 'ru-saint-petersburg', 'in-mumbai', 'ae-jebel-ali-dubai', 'ar-buenos-aires',
    'ca-vancouver', 'us-los-angeles', 'at-vienna', 'br-manaus', 'tr-istanbul', 'ke-mombasa', 'nz-auckland', 'cl-valparaiso', 'hk-hong-kong'];

  function km(a, b) { return ROUTER.distKm(a, b); }
  function fmt(n) { return Math.round(n).toLocaleString('en-GB'); }
  function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/gi, '').toLowerCase(); }
  function flagEmoji(iso) {
    return String.fromCodePoint.apply(null, iso.toUpperCase().split('').map(function (ch) { return 0x1f1e6 + ch.charCodeAt(0) - 65; }));
  }
  function flagUrl(iso, w) { return 'https://flagcdn.com/w' + (w || 80) + '/' + iso.toLowerCase() + '.png'; }
  function setFlag(el, iso, w) {
    el.textContent = '';
    const img = new Image();
    img.alt = '';
    img.src = flagUrl(iso, w);
    img.onerror = function () { el.textContent = flagEmoji(iso); };
    el.appendChild(img);
  }
  function flagHtml(iso) {
    return '<span class="flag"><img alt="" src="' + flagUrl(iso, 80) + '" onerror="this.parentNode.textContent=\'' + flagEmoji(iso) + '\'"></span>';
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed || 1; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  // Tipul unei ape după nume (pentru culori și formulări)
  const WAY_KIND = {};
  WAYS.forEach(function (w) { WAY_KIND[w.n] = w.k; });
  function waterKind(name) {
    if (WAY_KIND[name]) return WAY_KIND[name];
    if (/Ocean/.test(name)) return 'ocean';
    if (/River|Río/.test(name)) return 'river';
    return 'sea';
  }
  const KIND_ICON = { ocean: '🌊', sea: '🌊', river: '🏞️', canal: '🚧', strait: '🧭', lake: '💧' };
  function theName(n) { return /^(Lake |Rio |Río |Kola|Puget)/.test(n) ? n : 'the ' + n; }
  function wchip(name, extra) {
    const k = waterKind(name);
    return '<span class="wchip ' + k + (extra ? ' ' + extra : '') + '">' + KIND_ICON[k] + ' ' + esc(name) + '</span>';
  }

  // ---------- Starea jocului ----------
  const STORE_KEY = 'turbos-sea-voyage-v1';
  function freshState() { return { current: START, visited: [START], coins: 0, km: 0, voyages: 0, waters: [] }; }
  let state;
  try { state = JSON.parse(localStorage.getItem(STORE_KEY)) || freshState(); } catch (e) { state = freshState(); }
  if (!byId[state.current]) state = freshState();
  state.visited = state.visited.filter(function (id) { return byId[id]; });
  state.waters = state.waters || [];
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* fără stocare */ } }
  function isVisited(id) { return state.visited.indexOf(id) >= 0; }
  function countriesVisited() { const s = new Set(); state.visited.forEach(function (id) { s.add(byId[id].country); }); return s.size; }

  // ---------- Voce și sunete ----------
  let soundOn = true, voice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const en = speechSynthesis.getVoices().filter(function (v) { return /^en(-|_|$)/i.test(v.lang); });
    voice = en.find(function (v) { return /en[-_]GB/i.test(v.lang); }) || en.find(function (v) { return /en[-_]US/i.test(v.lang); }) || en[0] || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!soundOn || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : 'en-GB'; u.rate = 0.95; u.pitch = 1.1;
      speechSynthesis.speak(u);
    } catch (e) { /* fără voce */ }
  }
  let actx = null;
  function initAudio() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
  }
  function tone(freq, start, dur, type, vol, slideTo) {
    if (!soundOn || !actx) return;
    const t0 = actx.currentTime + start;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol || 0.06, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const sfx = {
    coin: function () { tone(988, 0, 0.07, 'square', 0.05); tone(1319, 0.06, 0.16, 'square', 0.05); },
    fish: function () { tone(660, 0, 0.08, 'triangle', 0.09); tone(880, 0.07, 0.08, 'triangle', 0.09); tone(1100, 0.14, 0.14, 'triangle', 0.08); },
    hit: function () { tone(260, 0, 0.35, 'sawtooth', 0.08, 80); },
    star: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * 0.07, 0.15, 'square', 0.05); }); },
    horn: function () { tone(196, 0, 0.55, 'sawtooth', 0.05); tone(247, 0, 0.55, 'sawtooth', 0.035); },
    turbo: function () { tone(220, 0, 0.5, 'sawtooth', 0.035, 660); },
    banner: function () { tone(523, 0, 0.1, 'triangle', 0.08); tone(784, 0.1, 0.18, 'triangle', 0.08); },
    arrive: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, i * 0.11, i === 5 ? 0.5 : 0.14, 'square', 0.05); }); },
    tap: function () { tone(700, 0, 0.06, 'sine', 0.08); },
    stamp: function () { tone(120, 0, 0.12, 'square', 0.12); tone(90, 0.03, 0.15, 'sine', 0.2); }
  };
  // Muzică de marinari, generată din note
  const SHANTY = [392, 0, 523, 523, 523, 587, 659, 0, 659, 587, 523, 587, 659, 523, 440, 0, 392, 0, 523, 523, 523, 587, 659, 0, 784, 659, 587, 523, 587, 0, 523, 0];
  let music = null, step = 0;
  function startMusic() {
    stopMusic();
    if (!actx) return;
    music = setInterval(function () {
      const f = SHANTY[step % SHANTY.length];
      if (f) tone(f, 0, 0.18, 'triangle', 0.035);
      if (step % 4 === 0) tone([131, 175, 196, 131][(step >> 3) % 4], 0, 0.3, 'sine', 0.05);
      step++;
    }, 190);
  }
  function stopMusic() { if (music) { clearInterval(music); music = null; } }
  function setSound(on) {
    soundOn = on;
    $('sound-btn').textContent = $('voyage-sound').textContent = on ? '🔊' : '🔇';
    if (!on) { stopMusic(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
    else if (voyage) startMusic();
  }
  $('sound-btn').addEventListener('click', function () { initAudio(); setSound(!soundOn); });
  $('voyage-sound').addEventListener('click', function () { initAudio(); setSound(!soundOn); });

  // ---------- Desene: Turbo și vaporașul ----------
  const FUR = '#8b5a3c', FUR_D = '#6b4129', MUZZLE = '#f0d2ae', CAP = '#1f3a6b', SCARF = '#e8432f';
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // Fața lui Turbo (vidra-căpitan). mood: happy | wow | ouch
  function drawOtterHead(ctx, x, y, r, t, mood) {
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.strokeStyle = '#17263f';
    // urechi
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = FUR; ctx.beginPath(); ctx.arc(s * r * 0.78, -r * 0.55, r * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d9a37f'; ctx.beginPath(); ctx.arc(s * r * 0.78, -r * 0.55, r * 0.12, 0, Math.PI * 2); ctx.fill();
    });
    // cap
    ctx.fillStyle = FUR; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // bot
    ctx.fillStyle = MUZZLE; ctx.beginPath(); ctx.ellipse(0, r * 0.32, r * 0.62, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    // ochi
    const blink = (Math.sin(t * 1.7) > 0.985);
    ctx.fillStyle = '#17263f';
    [-1, 1].forEach(function (s) {
      if (mood === 'ouch') {
        ctx.beginPath(); ctx.moveTo(s * r * 0.42 - r * 0.1, -r * 0.18); ctx.lineTo(s * r * 0.42 + r * 0.1, -r * 0.06);
        ctx.moveTo(s * r * 0.42 + r * 0.1, -r * 0.18); ctx.lineTo(s * r * 0.42 - r * 0.1, -r * 0.06); ctx.stroke();
      } else if (blink) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.42 - r * 0.1, -r * 0.1); ctx.lineTo(s * r * 0.42 + r * 0.1, -r * 0.1); ctx.stroke();
      } else {
        const er = mood === 'wow' ? r * 0.15 : r * 0.12;
        ctx.beginPath(); ctx.arc(s * r * 0.42, -r * 0.12, er, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * r * 0.42 + er * 0.35, -r * 0.12 - er * 0.35, er * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#17263f';
      }
    });
    // nas și gură
    ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 0.17, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    if (mood === 'wow') { ctx.ellipse(0, r * 0.46, r * 0.12, r * 0.14, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (mood === 'ouch') { ctx.moveTo(-r * 0.2, r * 0.5); ctx.quadraticCurveTo(0, r * 0.36, r * 0.2, r * 0.5); ctx.stroke(); }
    else { ctx.moveTo(-r * 0.22, r * 0.36); ctx.quadraticCurveTo(0, r * 0.6, r * 0.22, r * 0.36); ctx.stroke(); }
    // mustăți
    ctx.lineWidth = Math.max(1, r * 0.035);
    [-1, 1].forEach(function (s) {
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(s * r * 0.35, r * 0.3 + k * r * 0.07); ctx.lineTo(s * r * 0.95, r * 0.22 + k * r * 0.16); ctx.stroke(); }
    });
    // șapca de căpitan
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -r * 0.7, r * 0.82, r * 0.34, 0, Math.PI, 0); ctx.lineTo(r * 0.82, -r * 0.6); ctx.lineTo(-r * 0.82, -r * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = CAP; roundRect(ctx, -r * 0.86, -r * 0.72, r * 1.72, r * 0.26, r * 0.1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#17263f'; ctx.beginPath(); ctx.ellipse(0, -r * 0.46, r * 0.75, r * 0.13, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffc928'; ctx.beginPath(); ctx.arc(0, -r * 0.86, r * 0.13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // Vaporașul văzut din lateral (ecranul de start), cu Turbo la cârmă
  function drawBoatSide(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.rotate(Math.sin(t * 2) * 0.04);
    ctx.lineWidth = 3; ctx.strokeStyle = '#17263f'; ctx.lineJoin = 'round';
    // fum
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.6 + k / 3) % 1;
      ctx.globalAlpha = 1 - ph; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-38 - ph * 30, -78 - ph * 40, 8 + ph * 10, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // coș
    ctx.fillStyle = '#ffc928'; ctx.fillRect(-48, -78, 20, 34); ctx.strokeRect(-48, -78, 20, 34);
    ctx.fillStyle = '#17263f'; ctx.fillRect(-48, -78, 20, 7);
    // cabina
    ctx.fillStyle = '#fff'; roundRect(ctx, -62, -46, 64, 34, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9ed8ff'; [-48, -24].forEach(function (cx) { ctx.beginPath(); ctx.arc(cx, -29, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    // Turbo
    ctx.fillStyle = SCARF;
    const flap = Math.sin(t * 9) * 4;
    ctx.beginPath(); ctx.moveTo(14, -36); ctx.quadraticCurveTo(-4, -40 + flap, -16, -30 + flap); ctx.lineTo(-12, -24 + flap); ctx.quadraticCurveTo(0, -30, 16, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = FUR; roundRect(ctx, 10, -40, 28, 30, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = MUZZLE; ctx.beginPath(); ctx.ellipse(24, -26, 9, 10, 0, 0, Math.PI * 2); ctx.fill();
    drawOtterHead(ctx, 26, -58, 17, t, 'happy');
    // cârma
    ctx.strokeStyle = '#8b5a3c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(46, -30, 9, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 4; k++) { const a = t * 0.5 + k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(46 + Math.cos(a) * 13, -30 + Math.sin(a) * 13); ctx.lineTo(46 - Math.cos(a) * 13, -30 - Math.sin(a) * 13); ctx.stroke(); }
    ctx.strokeStyle = '#17263f'; ctx.lineWidth = 3;
    // corpul vaporului
    ctx.fillStyle = '#e8432f';
    ctx.beginPath(); ctx.moveTo(-84, -12); ctx.lineTo(86, -12); ctx.quadraticCurveTo(80, 14, 60, 22); ctx.lineTo(-70, 22); ctx.quadraticCurveTo(-82, 10, -84, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(-80, -6, 162, 7);
    ctx.fillStyle = '#17263f'; ctx.font = 'bold 13px "Baloo 2", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('TURBO', 6, 17);
    ctx.restore();
  }
  // Vaporașul văzut de sus (în călătorie): prova în sus
  function drawBoatTop(ctx, s, t, turbo, wobble) {
    ctx.save(); ctx.scale(s, s);
    ctx.rotate(Math.sin(t * 3) * 0.03 + wobble);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#17263f'; ctx.lineJoin = 'round';
    // dâra de spumă
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    const wl = turbo ? 70 : 40;
    ctx.beginPath(); ctx.moveTo(-16, 34); ctx.quadraticCurveTo(-30, 34 + wl * 0.6, -36 - Math.sin(t * 8) * 4, 34 + wl);
    ctx.lineTo(36 + Math.sin(t * 8) * 4, 34 + wl); ctx.quadraticCurveTo(30, 34 + wl * 0.6, 16, 34); ctx.closePath(); ctx.fill();
    if (turbo) { // flăcări turbo
      ['#ffc928', '#ff7a2f'].forEach(function (c, k) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-8 + k * 3, 36); ctx.lineTo(0, 58 - k * 8 + Math.sin(t * 30) * 5); ctx.lineTo(8 - k * 3, 36); ctx.fill();
      });
    }
    // corp
    ctx.fillStyle = '#e8432f';
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.quadraticCurveTo(24, -24, 22, 10); ctx.lineTo(19, 36); ctx.lineTo(-19, 36); ctx.lineTo(-22, 10); ctx.quadraticCurveTo(-24, -24, 0, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f7e7c8';
    ctx.beginPath(); ctx.moveTo(0, -38); ctx.quadraticCurveTo(17, -20, 16, 8); ctx.lineTo(14, 30); ctx.lineTo(-14, 30); ctx.lineTo(-16, 8); ctx.quadraticCurveTo(-17, -20, 0, -38); ctx.closePath(); ctx.fill();
    // colaci de salvare
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff';
    [-1, 1].forEach(function (k) { ctx.beginPath(); ctx.arc(k * 17, 18, 5, 0, Math.PI * 2); ctx.stroke(); });
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#17263f';
    // cabina și coșul
    ctx.fillStyle = '#fff'; roundRect(ctx, -11, 4, 22, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffc928'; ctx.beginPath(); ctx.arc(0, 16, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#17263f'; ctx.beginPath(); ctx.arc(0, 16, 3, 0, Math.PI * 2); ctx.fill();
    // Turbo la cârmă (văzut de sus: șapca, urechile și eșarfa)
    const flap = Math.sin(t * 12) * (turbo ? 6 : 3);
    ctx.fillStyle = SCARF;
    ctx.beginPath(); ctx.moveTo(-3, -6); ctx.quadraticCurveTo(-6 + flap, 6, -2 + flap * 1.4, 14); ctx.lineTo(3 + flap, 12); ctx.quadraticCurveTo(0, 4, 4, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = FUR; [-1, 1].forEach(function (k) { ctx.beginPath(); ctx.arc(k * 8, -16, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    ctx.beginPath(); ctx.arc(0, -13, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -12, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = CAP; ctx.beginPath(); ctx.arc(0, -12, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17263f'; ctx.beginPath(); ctx.ellipse(0, -19, 6, 2.6, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffc928'; ctx.beginPath(); ctx.arc(0, -12, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Desenul de pe ecranul de start
  (function startArt() {
    const c = $('start-art'), ctx = c.getContext('2d');
    const t0 = performance.now();
    function frame(now) {
      if ($('start').hidden) return;
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, c.width, c.height);
      // soare și nori
      ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(330, 40, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      [[60 + (t * 8) % 420 - 40, 34], [220 + (t * 5) % 420 - 120, 22]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 12, 0, Math.PI * 2); ctx.arc(p[0] + 14, p[1] - 6, 14, 0, Math.PI * 2); ctx.arc(p[0] + 30, p[1], 11, 0, Math.PI * 2); ctx.fill();
      });
      drawBoatSide(ctx, 190, 128 + Math.sin(t * 2) * 3, 0.95, t);
      // valuri
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = ['#7fd0f7', '#4fb3ea', '#2f8fe0'][row];
        ctx.beginPath(); ctx.moveTo(0, 190);
        for (let x = 0; x <= 380; x += 10) ctx.lineTo(x, 140 + row * 16 + Math.sin(x / 26 + t * (2 + row) + row) * 5);
        ctx.lineTo(380, 190); ctx.closePath(); ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();

  // ---------- Harta lumii (SVG cu d3) ----------
  const topo = window.TSV_WORLD;
  const countries = topojson.feature(topo, topo.objects.countries).features.filter(function (f) { return f.id !== '010'; });
  const PALETTE = ['#fff1c9', '#ffe2b8', '#f9e8b0', '#e9f5c4', '#ffe9d6', '#f4e4c4', '#eaf2d0', '#fff6cf'];
  function fillFor(f) { const n = parseInt(f.id, 10) || hash(f.properties.name) % 97; return PALETTE[(n * 7) % PALETTE.length]; }
  const svg = d3.select('#map');
  const gRoot = svg.append('g');
  const projection = d3.geoNaturalEarth1();
  const geoPath = d3.geoPath(projection);
  const graticule = gRoot.append('path').attr('class', 'graticule').datum(d3.geoGraticule10());
  const countryLayer = gRoot.append('g');
  const countryPaths = countryLayer.selectAll('path').data(countries).join('path').attr('class', 'country').attr('fill', fillFor);
  const lakeLayer = gRoot.append('g');
  const lakeFeatures = window.TSV_WAYS_GEO.lakes.map(function (l) { return { type: 'Feature', properties: { name: WAYS[l[0]].n }, geometry: { type: 'Polygon', coordinates: l[1].map(function (r) { return r.slice().reverse(); }) } }; });
  const lakePaths = lakeLayer.selectAll('path').data(lakeFeatures).join('path').attr('class', 'lake');
  const wayLayer = gRoot.append('g');
  const wayFeatures = window.TSV_WAYS_GEO.lines.filter(function (l) { return WAYS[l[0]].k === 'river' || WAYS[l[0]].k === 'canal'; })
    .map(function (l) { return { type: 'Feature', properties: { name: WAYS[l[0]].n, k: WAYS[l[0]].k }, geometry: { type: 'LineString', coordinates: l[1] } }; });
  const wayPaths = wayLayer.selectAll('path').data(wayFeatures).join('path').attr('class', function (d) { return 'way ' + d.properties.k; });
  wayPaths.append('title').text(function (d) { return d.properties.name; });
  const routeBg = gRoot.append('path').attr('class', 'route-bg');
  const routeLine = gRoot.append('path').attr('class', 'route');
  const portLayer = gRoot.append('g');
  let transform = d3.zoomIdentity;
  const ui = { selected: null, hover: null, region: 'all', onlyNew: false, onlyRiver: false, query: '', route: null, routeFor: null };

  function layoutMap() {
    const box = $('map-wrap').getBoundingClientRect();
    const w = Math.max(200, box.width), h = Math.max(200, box.height);
    svg.attr('viewBox', '0 0 ' + w + ' ' + h);
    projection.fitExtent([[6, 6], [w - 6, h - 6]], { type: 'Sphere' });
    graticule.attr('d', geoPath);
    countryPaths.attr('d', geoPath);
    lakePaths.attr('d', geoPath);
    wayPaths.attr('d', geoPath);
    PORTS.forEach(function (p) { p.xy = projection([p.lon, p.lat]); });
    drawRoute();
    placePorts();
  }
  const zoom = d3.zoom().scaleExtent([1, 60]).clickDistance(8).on('zoom', function (e) {
    transform = e.transform;
    gRoot.attr('transform', transform);
    placePorts();
  });
  svg.call(zoom);

  const portG = portLayer.selectAll('g.port').data(PORTS, function (d) { return d.id; }).join(function (enter) {
    const g = enter.append('g').attr('class', function (d) { return 'port' + (d.kind !== 's' ? ' river' : ''); });
    g.append('circle').attr('class', 'dot').attr('r', 4.5);
    g.append('text').attr('dy', -9).attr('text-anchor', 'middle').text(function (d) { return d.name; });
    return g;
  });
  // porturile stau în afara transformării, ca să nu crească odată cu zoom-ul
  portLayer.remove();
  svg.append(function () { return portLayer.node(); });
  function placePorts() {
    const k = transform.k;
    portG.attr('transform', function (d) { const p = transform.apply(d.xy); return 'translate(' + p[0] + ',' + p[1] + ')'; })
      .classed('label', function (d) { return k >= 7 || (k >= 2 && FAMOUS.indexOf(d.id) >= 0) || d.id === ui.hover; });
    portG.select('circle').attr('r', k > 6 ? 6 : k > 2.5 ? 5 : 4);
  }
  function paintPorts() {
    portG.classed('visited', function (d) { return isVisited(d.id); })
      .classed('current', function (d) { return d.id === state.current; })
      .classed('selected', function (d) { return d.id === ui.selected; });
    portG.filter(function (d) { return d.id === state.current || d.id === ui.selected; }).raise();
  }
  function paintCountries() {
    const here = byId[state.current].country, there = ui.selected ? byId[ui.selected].country : null;
    countryPaths.classed('here', function (f) { return f.properties.name === here || (here === 'United States' && f.properties.name === 'United States of America'); })
      .classed('there', function (f) { return there && (f.properties.name === there || (there === 'United States' && f.properties.name === 'United States of America')); });
  }
  // ruta ca linie GeoJSON, îndesită (d3 desenează arce mari între puncte)
  function routeGeo(route) {
    const coords = [];
    for (let i = 0; i < route.pts.length; i++) {
      const p = route.pts[i];
      if (i > 0) {
        const q = route.pts[i - 1];
        const n = Math.ceil(Math.max(Math.abs(p.lon - q.lon), Math.abs(p.lat - q.lat)) / 1);
        for (let k = 1; k < n; k++) coords.push([((q.lon + (p.lon - q.lon) * k / n) + 540) % 360 - 180, q.lat + (p.lat - q.lat) * k / n]);
      }
      coords.push([((p.lon + 540) % 360) - 180, p.lat]);
    }
    return { type: 'LineString', coordinates: coords };
  }
  function drawRoute() {
    if (ui.route && ui.routeFor === ui.selected) {
      const g = routeGeo(ui.route);
      routeBg.attr('d', geoPath(g)); routeLine.attr('d', geoPath(g));
    } else { routeBg.attr('d', null); routeLine.attr('d', null); }
  }
  function portAt(e) {
    const pt = d3.pointer(e, svg.node());
    let best = null, bd = 18;
    PORTS.forEach(function (p) {
      const q = transform.apply(p.xy);
      const d = Math.hypot(q[0] - pt[0], q[1] - pt[1]);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  svg.on('click', function (e) {
    const p = portAt(e);
    if (!p || p.id === state.current) return;
    if (ui.selected === p.id && ui.route) startVoyage();
    else select(p.id, false);
  });
  svg.on('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    const p = portAt(e), tip = $('tooltip');
    const id = p ? p.id : null;
    if (id !== ui.hover) { ui.hover = id; placePorts(); }
    if (!p) { tip.hidden = true; return; }
    const pt = d3.pointer(e, $('map-wrap'));
    tip.hidden = false;
    tip.innerHTML = flagEmoji(p.iso) + ' ' + esc(p.name) + ' · ' + esc(p.country) + (isVisited(p.id) ? ' ✓' : '');
    tip.style.left = pt[0] + 'px'; tip.style.top = pt[1] + 'px';
  });
  svg.on('pointerleave', function () { ui.hover = null; $('tooltip').hidden = true; placePorts(); });

  function zoomTo(lonlats, maxK, ms) {
    const pts = lonlats.map(function (c) { return projection(c); });
    const xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    const box = $('map-wrap').getBoundingClientRect();
    const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const k = clamp(0.8 / Math.max((x1 - x0) / box.width, (y1 - y0) / box.height, 1e-3), 1, maxK || 8);
    const tr = d3.zoomIdentity.translate(box.width / 2, box.height / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    svg.transition().duration(ms == null ? 700 : ms).call(zoom.transform, tr);
  }
  function zoomHome(ms) { const c = byId[state.current]; zoomTo([[c.lon - 22, c.lat - 13], [c.lon + 22, c.lat + 13]], 5, ms); }
  $('zoom-in').addEventListener('click', function () { svg.transition().duration(300).call(zoom.scaleBy, 1.8); });
  $('zoom-out').addEventListener('click', function () { svg.transition().duration(300).call(zoom.scaleBy, 1 / 1.8); });
  $('zoom-home').addEventListener('click', function () { svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity); });

  // ---------- Etapele rutei (ce ape traversăm) ----------
  function computeLegs(route) {
    const pts = route.pts, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + km(pts[i - 1], pts[i]));
    const total = cum[cum.length - 1];
    const samples = [];
    const stepKm = Math.max(4, Math.min(25, total / 600));
    let seg = 0, prev = null;
    for (let d = 0; d <= total; d += stepKm) {
      while (seg < pts.length - 2 && cum[seg + 1] < d) seg++;
      const a = pts[seg], b = pts[seg + 1], f = (d - cum[seg]) / Math.max(1e-9, cum[seg + 1] - cum[seg]);
      const lon = lerp(a.lon, b.lon, f), lat = lerp(a.lat, b.lat, f);
      const v = ROUTER.waterAt(lon, lat);
      let name;
      if (v > 1) name = WAYS[v - 2].n;
      else if (v === 1) name = seaName(lon, lat);
      else name = prev || seaName(lon, lat);
      samples.push({ d: d, name: name });
      prev = name;
    }
    // grupăm în etape
    let legs = [];
    samples.forEach(function (s) {
      const last = legs[legs.length - 1];
      if (last && last.name === s.name) last.end = s.d + stepKm;
      else legs.push({ name: s.name, start: s.d, end: s.d + stepKm });
    });
    // etapele de mare foarte scurte se lipesc de vecini (canalele și strâmtorile rămân)
    const minSea = Math.max(40, total * 0.015);
    function isShort(l) { const k = waterKind(l.name), len = l.end - l.start; return (k === 'sea' || k === 'ocean') ? len < minSea : k === 'river' ? len < 15 : len < 2; }
    function mergeSame() {
      const out = [];
      legs.forEach(function (l) { const last = out[out.length - 1]; if (last && last.name === l.name) last.end = l.end; else out.push(l); });
      legs = out;
    }
    mergeSame();
    for (let guard = 0; guard < 500 && legs.length > 1; guard++) {
      let bi = -1, bl = Infinity;
      legs.forEach(function (l, i) { if (isShort(l) && l.end - l.start < bl) { bl = l.end - l.start; bi = i; } });
      if (bi < 0) break;
      const l = legs[bi];
      if (bi > 0) legs[bi - 1].end = l.end; else legs[1].start = l.start;
      legs.splice(bi, 1);
      mergeSame();
    }
    if (legs.length) { legs[0].start = 0; legs[legs.length - 1].end = total; }
    return { legs: legs, cum: cum, total: total };
  }

  // ---------- Panoul ----------
  function renderHere() {
    const c = byId[state.current];
    setFlag($('here-flag'), c.iso, 160);
    $('here-name').textContent = c.name;
    $('here-country').textContent = c.country;
    $('chip-ports').textContent = '⚓ ' + state.visited.length + ' / ' + PORTS.length;
    $('chip-waters').textContent = '🌊 ' + state.waters.length;
    $('chip-coins').textContent = '🪙 ' + state.coins;
  }
  const regionsEl = $('regions');
  ['all'].concat(REGIONS).forEach(function (r) {
    const b = document.createElement('button');
    b.textContent = r === 'all' ? 'All' : r;
    b.dataset.r = r;
    b.addEventListener('click', function () { ui.region = r; sfx.tap(); renderList(); });
    regionsEl.appendChild(b);
  });
  $('search').addEventListener('input', function (e) { ui.query = norm(e.target.value.trim()); renderList(); });
  $('only-new').addEventListener('change', function (e) { ui.onlyNew = e.target.checked; renderList(); });
  $('only-river').addEventListener('change', function (e) { ui.onlyRiver = e.target.checked; renderList(); });
  $('random-btn').addEventListener('click', function () {
    let pool = PORTS.filter(function (p) { return p.id !== state.current && !isVisited(p.id); });
    if (!pool.length) pool = PORTS.filter(function (p) { return p.id !== state.current; });
    initAudio(); sfx.tap();
    select(pool[Math.floor(Math.random() * pool.length)].id, true);
  });
  function renderList() {
    regionsEl.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.r === ui.region); });
    const cur = byId[state.current];
    let items = PORTS.filter(function (p) {
      if (p.id === state.current) return false;
      if (ui.region !== 'all' && p.region !== ui.region) return false;
      if (ui.onlyNew && isVisited(p.id)) return false;
      if (ui.onlyRiver && p.kind === 's') return false;
      if (ui.query && norm(p.name + ' ' + p.country).indexOf(ui.query) < 0) return false;
      return true;
    }).map(function (p) { return { p: p, d: km(cur, p) }; });
    items.sort(function (a, b) { return a.d - b.d; });
    items = items.slice(0, 150);
    const list = $('list');
    if (!items.length) { list.innerHTML = '<li class="empty">No ports here — try another search!</li>'; return; }
    list.innerHTML = items.map(function (it) {
      const p = it.p;
      const tag = p.kind === 'r' ? ' 🏞️' : p.kind === 'l' ? ' 💧' : '';
      return '<li data-id="' + p.id + '" class="' + (p.id === ui.selected ? 'sel' : '') + '">' + flagHtml(p.iso) +
        '<span class="nm"><b>' + esc(p.name) + tag + '</b><span>' + esc(p.country) + '</span></span>' +
        (isVisited(p.id) ? '<span class="ok">✓</span>' : '') + '<span class="km">' + fmt(it.d) + ' km</span></li>';
    }).join('');
  }
  $('list').addEventListener('click', function (e) {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    initAudio(); sfx.tap();
    select(li.dataset.id, true);
  });

  let routeTimer = null;
  function select(id, zoomIt) {
    ui.selected = id;
    ui.route = null; ui.routeFor = null;
    const p = byId[id];
    $('dest').hidden = false;
    setFlag($('dest-flag'), p.iso, 80);
    $('dest-name').textContent = p.name + ', ' + p.country;
    $('dest-km').textContent = 'Charting the route…';
    $('dest-via').innerHTML = '';
    $('sail-btn').disabled = true;
    paintPorts(); paintCountries(); drawRoute(); renderList();
    const c = byId[state.current];
    if (zoomIt) zoomTo([[c.lon, c.lat], [p.lon, p.lat]], 6);
    clearTimeout(routeTimer);
    routeTimer = setTimeout(function () {
      const r = ROUTER.route(c, p);
      if (ui.selected !== id) return;
      if (!r) { $('dest-km').textContent = 'No water route — pick another port.'; return; }
      ui.route = r; ui.routeFor = id;
      ui.legInfo = computeLegs(r);
      $('dest-km').textContent = fmt(r.km) + ' km on the water';
      $('dest-via').innerHTML = ui.legInfo.legs.map(function (l) { return wchip(l.name, state.waters.indexOf(l.name) < 0 ? 'new' : ''); }).join('');
      $('sail-btn').disabled = false;
      drawRoute();
      if (zoomIt) {
        const pts = r.pts.map(function (q) { return [((q.lon + 540) % 360) - 180, q.lat]; });
        const lons = pts.map(function (q) { return q[0]; });
        if (Math.max.apply(null, lons) - Math.min.apply(null, lons) < 180) zoomTo(pts, 6);
        else svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity);
      }
    }, 30);
  }
  $('sail-btn').addEventListener('click', function () { if (ui.route) startVoyage(); });

  // ---------- Călătoria (mini-jocul) ----------
  const canvas = $('sea'), ctx = canvas.getContext('2d');
  let voyage = null, W = 0, H = 0, DPR = 1;
  function resizeCanvas() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  }
  // poligoanele țărilor, „desfăcute” pe longitudine, cu cutie de încadrare
  const POLYS = [];
  countries.concat(topojson.feature(topo, topo.objects.countries).features.filter(function (f) { return f.id === '010'; })).forEach(function (f) {
    const g = f.geometry; if (!g) return;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    polys.forEach(function (rings) {
      const out = rings.map(function (raw) {
        const ring = [[raw[0][0], raw[0][1]]];
        for (let k = 1; k < raw.length; k++) {
          let x = raw[k][0]; const px = ring[k - 1][0];
          while (x - px > 180) x -= 360; while (px - x > 180) x += 360;
          ring.push([x, raw[k][1]]);
        }
        if (Math.abs(ring[ring.length - 1][0] - ring[0][0]) > 180) {
          const pole = ring[0][1] < 0 ? -90 : 90;
          ring.push([ring[ring.length - 1][0], pole], [ring[0][0], pole]);
        }
        return ring;
      });
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      out[0].forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      POLYS.push({ rings: out, x0: x0, x1: x1, y0: y0, y1: y1, fill: fillFor(f) });
    });
  });
  const LAKES = window.TSV_WAYS_GEO.lakes.map(function (l) { return l[1]; });
  const LINES = window.TSV_WAYS_GEO.lines.filter(function (l) { return WAYS[l[0]].k !== 'strait'; }).map(function (l) { return { k: WAYS[l[0]].k, pts: l[1] }; });

  const keys = {};
  window.addEventListener('keydown', function (e) {
    if (!voyage) return;
    keys[e.key] = true;
    if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.key] = false; });
  let touchX = null, turboHeld = false;
  canvas.addEventListener('pointerdown', function (e) { touchX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function (e) { if (touchX !== null) touchX = e.clientX; });
  canvas.addEventListener('pointerup', function () { touchX = null; });
  canvas.addEventListener('pointercancel', function () { touchX = null; });
  const turboBtn = $('turbo-btn');
  turboBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); turboHeld = true; turboBtn.setPointerCapture(e.pointerId); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { turboBtn.addEventListener(ev, function () { turboHeld = false; }); });

  function startVoyage() {
    if (!ui.route || voyage) return;
    initAudio();
    const from = byId[state.current], to = byId[ui.selected];
    const info = ui.legInfo || computeLegs(ui.route);
    const total = info.total;
    const duration = clamp(18 + total / 260, 18, 75);
    const kmPerSec = total / duration;
    const pxPerKm = Math.min(150 / kmPerSec, 9);
    const k = pxPerKm * 111.2; // pixeli pe grad de latitudine
    voyage = {
      from: from, to: to, route: ui.route, legs: info.legs, cum: info.cum, total: total,
      kmPerSec: kmPerSec, k: k, pxPerKm: pxPerKm, s: 0, t: 0, off: 0, offV: 0, heading: null,
      coins: 0, energy: 100, turbo: false, wobble: 0, hitT: 0, starT: 0, legIdx: -1, banner: null, newWaters: [],
      items: [], fx: [], ambient: [], mood: 'happy', moodT: 0, bubble: null, done: false, arriving: false, last: performance.now()
    };
    buildItems(voyage);
    $('voyage').hidden = false;
    $('tooltip').hidden = true;
    resizeCanvas();
    sfx.horn();
    startMusic();
    requestAnimationFrame(tick);
  }
  window.addEventListener('resize', function () { if (voyage) resizeCanvas(); else layoutMap(); });

  // poziția pe rută la distanța d (km)
  function posAt(v, d) {
    const cum = v.cum, pts = v.route.pts;
    d = clamp(d, 0, v.total);
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid; }
    const a = pts[lo], b = pts[Math.min(lo + 1, pts.length - 1)];
    const f = (d - cum[lo]) / Math.max(1e-9, cum[lo + 1] - cum[lo] || 1e-9);
    return { lon: lerp(a.lon, b.lon, clamp(f, 0, 1)), lat: lerp(a.lat, b.lat, clamp(f, 0, 1)), v: (f < 0.5 ? a.v : b.v) };
  }
  // direcția rutei (unghi în plan, 0 = est, în sens trigonometric; y spre nord)
  function dirAt(v, d) {
    const span = Math.max(2, 60 / v.pxPerKm);
    const a = posAt(v, d - span * 0.2), b = posAt(v, d + span);
    const c = Math.cos(a.lat * Math.PI / 180);
    return Math.atan2(b.lat - a.lat, (b.lon - a.lon) * c);
  }
  function kindAt(v, d) {
    for (let i = 0; i < v.legs.length; i++) if (d >= v.legs[i].start && d < v.legs[i].end) return waterKind(v.legs[i].name);
    return 'sea';
  }
  function narrowAt(v, d) { const k = kindAt(v, d); return k === 'river' || k === 'canal'; }
  function bandPx(v) { return clamp(24 * v.pxPerKm, 44, 100); }

  // obiectele de pe drum: monede, pești, stele, obstacole
  function buildItems(v) {
    const R = rng(hash(v.from.id + v.to.id) + state.voyages);
    const pxStep = 90; // un „rând” de obiecte la fiecare ~90 px de drum
    const kmStep = pxStep / v.pxPerKm;
    const startD = 220 / v.pxPerKm, endD = v.total - 160 / v.pxPerKm;
    for (let d = startD; d < endD; d += kmStep * (0.8 + R() * 0.8)) {
      const narrow = narrowAt(v, d);
      const lim = narrow ? bandPx(v) / 2 - 10 : 85;
      const p = posAt(v, d);
      const cold = Math.abs(p.lat) > 52;
      const r = R();
      const o = (R() * 2 - 1) * lim;
      if (r < 0.42) { // șir de monede
        const n = 3 + Math.floor(R() * 3), wave = R() < 0.5;
        for (let i = 0; i < n; i++) v.items.push({ d: d + i * 28 / v.pxPerKm, o: wave ? clamp(o + Math.sin(i) * 30, -lim, lim) : o, type: 'coin' });
        d += n * 28 / v.pxPerKm;
      } else if (r < 0.55) v.items.push({ d: d, o: o, type: 'fish' });
      else if (r < 0.585) v.items.push({ d: d, o: o, type: 'star' });
      else if (r < 0.86) v.items.push({ d: d, o: o, type: narrow ? 'log' : cold ? 'ice' : (R() < 0.5 ? 'rock' : 'whirl'), rot: R() * 6 });
    }
    // fiecare obiect primește poziția geografică
    v.items.forEach(function (it) {
      const p = posAt(v, it.d), a = dirAt(v, it.d);
      const offDeg = it.o / v.k;
      const c = Math.cos(p.lat * Math.PI / 180);
      // normala la dreapta direcției de mers
      it.lon = p.lon + Math.sin(a) * offDeg / c;
      it.lat = p.lat - Math.cos(a) * offDeg;
    });
  }

  function steerInput() {
    let dir = 0;
    if (keys.ArrowLeft || keys.a || keys.A) dir -= 1;
    if (keys.ArrowRight || keys.d || keys.D) dir += 1;
    return dir;
  }

  function tick(now) {
    const v = voyage;
    if (!v) return;
    const dt = Math.min(0.05, (now - v.last) / 1000);
    v.last = now; v.t += dt;
    update(v, dt);
    if (!voyage) return;
    render(v);
    requestAnimationFrame(tick);
  }

  function setMood(v, mood, sec, bubble) { v.mood = mood; v.moodT = sec; if (bubble) v.bubble = { text: bubble, t: 2.2 }; }

  function update(v, dt) {
    // turbo
    const want = (keys[' '] || keys.ArrowUp || keys.w || keys.W || turboHeld) && v.energy > 2 && !v.arriving;
    if (want && !v.turbo) { sfx.turbo(); setMood(v, 'wow', 0.8, 'TURBO!'); }
    v.turbo = want;
    turboBtn.classList.toggle('on', v.turbo);
    v.energy = clamp(v.energy + (v.turbo ? -22 : 5) * dt, 0, 100);
    let speed = v.kmPerSec * (v.turbo ? 1.9 : 1) * (v.starT > 0 ? 1.3 : 1);
    const left = v.total - v.s;
    if (left < 120 / v.pxPerKm) { v.arriving = true; speed = Math.max(v.kmPerSec * 0.35, speed * left / (120 / v.pxPerKm)); }
    v.s = Math.min(v.total, v.s + speed * dt);
    v.hitT = Math.max(0, v.hitT - dt); v.starT = Math.max(0, v.starT - dt);
    v.moodT -= dt; if (v.moodT <= 0) v.mood = 'happy';
    if (v.bubble) { v.bubble.t -= dt; if (v.bubble.t <= 0) v.bubble = null; }
    v.wobble = v.hitT > 0 ? Math.sin(v.t * 40) * 0.25 * v.hitT : 0;

    // cârma
    const narrow = narrowAt(v, v.s);
    const lim = narrow ? bandPx(v) / 2 - 6 : 95;
    let target = null;
    if (touchX !== null) target = clamp((touchX - W / 2) * 0.9, -lim, lim);
    const dir = steerInput();
    if (dir) v.offV = clamp(v.offV + dir * 900 * dt, -260, 260);
    else if (target !== null) v.offV = (target - v.off) * 6;
    else v.offV *= Math.pow(0.02, dt);
    v.off = clamp(v.off + v.offV * dt, -lim, lim);
    if (Math.abs(v.off) >= lim) v.offV = 0;

    // direcția camerei (lină)
    const h = dirAt(v, v.s);
    if (v.heading === null) v.heading = h;
    v.heading += angDiff(v.heading, h) * Math.min(1, dt * 2.2);

    // poziția vaporului
    const p = posAt(v, v.s);
    const c = Math.cos(p.lat * Math.PI / 180);
    v.lon = p.lon + Math.sin(v.heading) * (v.off / v.k) / c;
    v.lat = p.lat - Math.cos(v.heading) * (v.off / v.k);
    v.clon = p.lon; v.clat = p.lat;

    // etapa curentă
    let li = 0;
    while (li < v.legs.length - 1 && v.s >= v.legs[li].end) li++;
    if (li !== v.legIdx) {
      v.legIdx = li;
      const name = v.legs[li].name;
      const isNew = state.waters.indexOf(name) < 0;
      if (isNew) { state.waters.push(name); v.newWaters.push(name); save(); }
      v.banner = { name: name, kind: waterKind(name), t: 3.2, isNew: isNew };
      sfx.banner();
      const kd = waterKind(name);
      const phrase = kd === 'canal' ? 'Entering ' + theName(name) + '!' : kd === 'strait' ? 'Through ' + theName(name) + '!' :
        kd === 'river' ? 'Sailing on ' + theName(name) + '!' : kd === 'lake' ? 'Crossing ' + theName(name) + '!' : 'Welcome to ' + theName(name) + '!';
      if (li > 0 || v.legs.length === 1) speak(phrase); else speak("Let's go! " + phrase);
    }
    if (v.banner) { v.banner.t -= dt; if (v.banner.t <= 0) v.banner = null; }

    // coliziuni (în pixeli, în planul local)
    const bx = 0, by = 0;
    v.items.forEach(function (it) {
      if (it.hit) return;
      if (Math.abs(it.d - v.s) * v.pxPerKm > 200) return;
      const q = toScreenRaw(v, it.lon, it.lat);
      const dx = q[0] - bx, dy = q[1] - by;
      // magnetul stelei
      if (v.starT > 0 && (it.type === 'coin' || it.type === 'fish') && Math.hypot(dx, dy) < 140) {
        it.lon = lerp(it.lon, v.lon, Math.min(1, dt * 8)); it.lat = lerp(it.lat, v.lat, Math.min(1, dt * 8));
      }
      const rad = it.type === 'coin' ? 26 : it.type === 'fish' || it.type === 'star' ? 30 : it.type === 'log' ? 30 : 32;
      if (Math.hypot(dx, dy) < rad) {
        if (it.type === 'coin') { it.hit = true; v.coins++; sfx.coin(); v.fx.push({ lon: it.lon, lat: it.lat, t: 0.6, text: '+1' }); }
        else if (it.type === 'fish') { it.hit = true; v.energy = clamp(v.energy + 35, 0, 100); v.coins += 2; sfx.fish(); setMood(v, 'happy', 1, 'Yum! Fish!'); v.fx.push({ lon: it.lon, lat: it.lat, t: 0.8, text: '+2 ⚡' }); }
        else if (it.type === 'star') { it.hit = true; v.starT = 7; v.coins += 5; sfx.star(); setMood(v, 'wow', 1.5, 'Super star!'); v.fx.push({ lon: it.lon, lat: it.lat, t: 0.9, text: '+5 ⭐' }); }
        else if (v.starT <= 0 && v.hitT <= 0) {
          it.hit = true;
          const lost = Math.min(v.coins, 3);
          v.coins -= lost; v.hitT = 1.1; sfx.hit();
          setMood(v, 'ouch', 1.2, it.type === 'ice' ? 'Brrr, an iceberg!' : it.type === 'log' ? 'Oops, a log!' : it.type === 'whirl' ? 'Whirlpool!' : 'Ouch, rocks!');
          v.fx.push({ lon: it.lon, lat: it.lat, t: 0.9, text: lost ? '-' + lost : 'bump!' });
        } else if (v.starT > 0) { it.hit = true; v.fx.push({ lon: it.lon, lat: it.lat, t: 0.6, text: 'zoom!' }); }
      }
    });
    v.fx.forEach(function (f) { f.t -= dt; });
    v.fx = v.fx.filter(function (f) { return f.t > 0; });

    // animale pe mare (decor)
    if (!narrow && Math.random() < dt * 0.35) {
      const side = Math.random() < 0.5 ? -1 : 1;
      v.ambient.push({ x: side * (120 + Math.random() * Math.min(W, 700) * 0.35), y: -H * 0.25 - Math.random() * H * 0.3, t: 0, type: Math.random() < 0.7 ? 'dolphin' : 'whale', flip: side });
    }
    v.ambient.forEach(function (a) { a.t += dt; a.y += speed * v.pxPerKm * dt; });
    v.ambient = v.ambient.filter(function (a) { return a.t < 2.4; });

    if (v.s >= v.total && !v.done) { v.done = true; setTimeout(function () { finishVoyage(v); }, 350); }
  }

  // plan local: (lon, lat) -> pixeli relativi la vapor, rotit ca prova să fie în sus
  function toScreenRaw(v, lon, lat) {
    while (lon - v.lon > 180) lon -= 360;
    while (v.lon - lon > 180) lon += 360;
    const c = Math.cos(v.lat * Math.PI / 180);
    const x = (lon - v.lon) * c * v.k, y = (lat - v.lat) * v.k; // y spre nord
    const a = Math.PI / 2 - v.heading; // rotim direcția de mers spre „sus”
    const ca = Math.cos(a), sa = Math.sin(a);
    const rx = x * ca - y * sa, ry = x * sa + y * ca;
    return [rx, -ry];
  }

  function render(v) {
    const bx = W / 2, by = H * 0.68;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#7cc8f2'; ctx.fillRect(0, 0, W, H);
    drawWaves(v, bx, by);
    ctx.save();
    ctx.translate(bx, by);
    const a = Math.PI / 2 - v.heading;
    const c = Math.cos(v.lat * Math.PI / 180);
    const ca = Math.cos(a), sa = Math.sin(a);
    ctx.transform(ca, -sa, -sa, -ca, 0, 0); // rotire + inversarea axei y
    ctx.scale(v.k, v.k); // unități: grade de latitudine; longitudinea se înmulțește cu cos(lat)
    const viewR = Math.hypot(W, H) / v.k; // raza vizibilă în grade (aprox.)
    const lon0 = v.lon, lat0 = v.lat;
    const lw = 1 / v.k;

    // uscatul
    ctx.lineJoin = 'round';
    for (let i = 0; i < POLYS.length; i++) {
      const P = POLYS[i];
      if (P.y0 > lat0 + viewR || P.y1 < lat0 - viewR) continue;
      let shift = 0;
      const mid = (P.x0 + P.x1) / 2;
      while (mid + shift - lon0 > 180) shift -= 360;
      while (lon0 - (mid + shift) > 180) shift += 360;
      const vr = viewR / Math.max(0.2, c);
      if (P.x0 + shift > lon0 + vr || P.x1 + shift < lon0 - vr) continue;
      if ((P.x1 - P.x0) * c * v.k < 1.5 && (P.y1 - P.y0) * v.k < 1.5) continue; // insule mai mici de un pixel
      ctx.beginPath();
      P.rings.forEach(function (ring) {
        for (let k = 0; k < ring.length; k++) {
          const x = (ring[k][0] + shift - lon0) * c, y = ring[k][1] - lat0;
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
      });
      ctx.fillStyle = P.fill; ctx.fill('evenodd');
      ctx.strokeStyle = '#a8977a'; ctx.lineWidth = 1.5 * lw; ctx.stroke();
    }
    // lacurile
    ctx.fillStyle = '#7cc8f2';
    LAKES.forEach(function (rings) {
      const r0 = rings[0][0];
      let shift = 0; while (r0[0] + shift - lon0 > 180) shift -= 360; while (lon0 - (r0[0] + shift) > 180) shift += 360;
      if (Math.abs(r0[1] - lat0) > viewR + 10 || Math.abs((r0[0] + shift - lon0) * c) > viewR + 10) return;
      ctx.beginPath();
      rings.forEach(function (ring) { ring.forEach(function (p, k) { const x = (p[0] + shift - lon0) * c, y = p[1] - lat0; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); });
      ctx.fill('evenodd');
    });
    // râurile și canalele
    ctx.lineCap = 'round';
    LINES.forEach(function (L) {
      const p0 = L.pts[0];
      let shift = 0; while (p0[0] + shift - lon0 > 180) shift -= 360; while (lon0 - (p0[0] + shift) > 180) shift += 360;
      if (Math.abs(p0[1] - lat0) > viewR + 25 || Math.abs((p0[0] + shift - lon0) * c) > viewR + 25) return;
      ctx.beginPath();
      L.pts.forEach(function (p, k) { const x = (p[0] + shift - lon0) * c, y = p[1] - lat0; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.strokeStyle = '#7cc8f2'; ctx.lineWidth = Math.max(10, Math.min(30, 3 * v.pxPerKm)) * lw; ctx.stroke();
    });
    // „culoarul” de apă al rutei pe fluvii și canale + linia punctată a drumului
    const pts = v.route.pts;
    ctx.beginPath();
    let inBand = false;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const narrowPt = p.v > 1 && WAYS[p.v - 2].k !== 'strait';
      const x = (p.lon - lon0) * c, y = p.lat - lat0;
      if (narrowPt) { if (inBand) ctx.lineTo(x, y); else { if (i > 0) ctx.moveTo((pts[i - 1].lon - lon0) * c, pts[i - 1].lat - lat0); else ctx.moveTo(x, y); ctx.lineTo(x, y); } inBand = true; }
      else { if (inBand) ctx.lineTo(x, y); inBand = false; }
    }
    const band = bandPx(v);
    ctx.strokeStyle = '#7cc8f2'; ctx.lineWidth = band * lw; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = (band + 4) * lw; ctx.globalCompositeOperation = 'destination-over'; ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) { const x = (pts[i].lon - lon0) * c, y = pts[i].lat - lat0; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.setLineDash([10 * lw, 12 * lw]); ctx.strokeStyle = 'rgba(232,67,47,.55)'; ctx.lineWidth = 3 * lw; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();

    // porturile din jur (în coordonate de ecran, ca textul să stea drept)
    ctx.save(); ctx.translate(bx, by);
    ctx.font = '700 13px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
    PORTS.forEach(function (p) {
      if (Math.abs(p.lat - v.lat) > viewR) return;
      const q = toScreenRaw(v, p.lon, p.lat);
      if (Math.abs(q[0]) > W / 2 + 40 || q[1] < -by - 40 || q[1] > H - by + 40) return;
      const isTo = p.id === v.to.id;
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#17263f';
      ctx.fillStyle = isTo ? '#e8432f' : isVisited(p.id) ? '#3fb950' : '#fff';
      ctx.beginPath(); ctx.arc(q[0], q[1], isTo ? 9 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.fillStyle = '#17263f';
      const label = isTo ? '⚓ ' + p.name : p.name;
      ctx.strokeText(label, q[0], q[1] - 12); ctx.fillText(label, q[0], q[1] - 12);
    });
    // obiectele
    v.items.forEach(function (it) {
      if (it.hit) return;
      if (Math.abs(it.d - v.s) * v.pxPerKm > Math.max(W, H) * 1.2) return;
      const q = toScreenRaw(v, it.lon, it.lat);
      if (Math.abs(q[0]) > W / 2 + 60 || q[1] < -by - 60 || q[1] > H - by + 60) return;
      drawItem(it, q[0], q[1], v.t);
    });
    // animale
    v.ambient.forEach(function (am) { drawAmbient(am, v.t); });
    // vaporașul
    ctx.save(); ctx.translate(0, 0);
    if (v.starT > 0) { ctx.fillStyle = 'rgba(255,214,74,' + (0.25 + 0.15 * Math.sin(v.t * 12)) + ')'; ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill(); }
    if (v.hitT > 0 && Math.floor(v.t * 14) % 2) ctx.globalAlpha = 0.5;
    const vScale = Math.min(1.1, Math.max(0.8, Math.min(W, H) / 560));
    drawBoatTop(ctx, vScale, v.t, v.turbo, v.wobble);
    ctx.restore();
    // efecte text
    ctx.font = '800 20px "Baloo 2", sans-serif';
    v.fx.forEach(function (f) {
      const q = toScreenRaw(v, f.lon, f.lat);
      ctx.globalAlpha = clamp(f.t * 2, 0, 1);
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.fillStyle = f.text.charAt(0) === '-' || f.text === 'bump!' ? '#e8432f' : '#17263f';
      ctx.strokeText(f.text, q[0], q[1] - 30 - (1 - f.t) * 30); ctx.fillText(f.text, q[0], q[1] - 30 - (1 - f.t) * 30);
      ctx.globalAlpha = 1;
    });
    ctx.restore();

    // liniile de viteză (turbo)
    if (v.turbo) {
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const x = (hash('t' + i) % 1000) / 1000 * W, y = ((v.t * 900 + i * 137) % (H + 200)) - 100;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 60); ctx.stroke();
      }
    }
    drawHud(v);
  }

  // valuri ancorate în lume (se mișcă odată cu harta), desenate mereu „drepte” pe ecran
  function drawWaves(v, bx, by) {
    const G = 70 / v.k, c = Math.cos(v.lat * Math.PI / 180);
    const viewR = Math.hypot(W, H) * 0.6 / v.k;
    const X0 = v.lon * c;
    const gx0 = Math.floor((X0 - viewR) / G), gx1 = Math.ceil((X0 + viewR) / G);
    const gy0 = Math.floor((v.lat - viewR) / G), gy1 = Math.ceil((v.lat + viewR) / G);
    if ((gx1 - gx0) * (gy1 - gy0) > 4000) return;
    const a = Math.PI / 2 - v.heading, ca = Math.cos(a), sa = Math.sin(a);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
      const jit = hash(gx + ',' + gy);
      const x = ((gx + (jit % 100) / 100) * G - X0) * v.k, y = ((gy + ((jit >> 8) % 100) / 100) * G - v.lat) * v.k;
      const sx = bx + x * ca - y * sa, sy = by - (x * sa + y * ca);
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const ph = Math.sin(v.t * 2.5 + (jit % 7)) * 2;
      ctx.moveTo(sx - 7, sy + ph); ctx.quadraticCurveTo(sx - 3.5, sy - 4 + ph, sx, sy + ph); ctx.quadraticCurveTo(sx + 3.5, sy - 4 + ph, sx + 7, sy + ph);
    }
    ctx.stroke();
  }

  function drawItem(it, x, y, t) {
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#17263f';
    if (it.type === 'coin') {
      const sx = Math.abs(Math.cos(t * 4 + it.d));
      ctx.scale(Math.max(0.25, sx), 1);
      ctx.fillStyle = '#ffc928'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d9971a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
    } else if (it.type === 'fish') {
      ctx.rotate(Math.sin(t * 6 + it.d) * 0.3);
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(24, -8); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#17263f'; ctx.beginPath(); ctx.arc(-8, -2, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(0, 12, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
    } else if (it.type === 'star') {
      ctx.rotate(t * 2);
      ctx.fillStyle = '#ffd84a';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 17, a = k * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (it.type === 'rock') {
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(0, 6, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8c8f99';
      ctx.beginPath(); ctx.moveTo(-22, 8); ctx.lineTo(-14, -12); ctx.lineTo(-2, -18); ctx.lineTo(12, -10); ctx.lineTo(22, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b5b8c2'; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-2, -14); ctx.lineTo(6, -9); ctx.closePath(); ctx.fill();
    } else if (it.type === 'whirl') {
      ctx.rotate(-t * 4);
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 6; a += 0.2) { const r = 2 + a * 1.4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8); }
      ctx.stroke();
      ctx.strokeStyle = '#2f6fb0'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let a = 0.5; a < Math.PI * 6; a += 0.2) { const r = a * 1.4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8); }
      ctx.stroke();
    } else if (it.type === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(0, 8, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eaf8ff';
      ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(-14, -16); ctx.lineTo(0, -24); ctx.lineTo(10, -12); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b9e4fa'; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(10, -12); ctx.lineTo(24, 8); ctx.lineTo(4, 8); ctx.closePath(); ctx.fill();
    } else if (it.type === 'log') {
      ctx.rotate(it.rot);
      ctx.fillStyle = '#9a6a43'; roundRect(ctx, -24, -7, 48, 14, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c99a6b'; ctx.beginPath(); ctx.ellipse(22, 0, 4, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawAmbient(am, t) {
    const p = clamp(am.t / 2.4, 0, 1);
    ctx.save(); ctx.translate(am.x, am.y); ctx.scale(am.flip, 1);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#17263f';
    if (am.type === 'dolphin') {
      const jump = Math.sin(p * Math.PI);
      ctx.translate(-40 + p * 80, -jump * 30);
      ctx.rotate(-0.9 + p * 1.8);
      ctx.fillStyle = '#8fb7e0';
      ctx.beginPath(); ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(28, 2, 7, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(-10, -18); ctx.lineTo(6, -8); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-34, -8); ctx.lineTo(-34, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#17263f'; ctx.beginPath(); ctx.arc(16, -2, 1.8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#3e5f86';
      ctx.beginPath(); ctx.ellipse(0, 0, 44, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#17263f'; ctx.beginPath(); ctx.arc(26, -3, 2.2, 0, Math.PI * 2); ctx.fill();
      if (p > 0.2 && p < 0.8) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
        for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(10, -14); ctx.quadraticCurveTo(10 + k * 10, -40 - Math.abs(k) * -6, 10 + k * 18, -34); ctx.stroke(); }
      }
    }
    ctx.restore();
  }

  function drawHud(v) {
    const pad = 12;
    // bara de progres
    const narrowScreen = W < 640;
    const bw = narrowScreen ? W - 24 : Math.min(W - 220, 560), bxx = (W - bw) / 2, byy = narrowScreen ? 74 : pad + 6;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = '#17263f'; ctx.lineWidth = 3;
    roundRect(ctx, bxx, byy, bw, 22, 11); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3fb950'; roundRect(ctx, bxx + 3, byy + 3, Math.max(16, (bw - 6) * v.s / v.total), 16, 8); ctx.fill();
    ctx.font = '700 13px "Baloo 2", sans-serif'; ctx.fillStyle = '#17263f';
    if (narrowScreen) {
      ctx.textAlign = 'center';
      ctx.fillText(flagEmoji(v.from.iso) + ' → ' + v.to.name + ' ' + flagEmoji(v.to.iso) + ' · ' + fmt(Math.max(0, v.total - v.s)) + ' km', W / 2, byy + 40);
    } else {
      ctx.textAlign = 'left'; ctx.fillText(flagEmoji(v.from.iso) + ' ' + v.from.name, bxx, byy + 40);
      ctx.textAlign = 'right'; ctx.fillText(v.to.name + ' ' + flagEmoji(v.to.iso), bxx + bw, byy + 40);
      ctx.textAlign = 'center'; ctx.fillText(fmt(Math.max(0, v.total - v.s)) + ' km to go', bxx + bw / 2, byy + 40);
    }
    // portretul lui Turbo + bula
    const px = 52, py = H - 62;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, 42, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#cdeaff'; ctx.fillRect(px - 44, py - 44, 88, 88);
    ctx.fillStyle = SCARF; ctx.fillRect(px - 30, py + 26, 60, 20);
    drawOtterHead(ctx, px, py + 6, 26, v.t, v.mood);
    ctx.restore();
    if (v.bubble) {
      ctx.font = '800 16px "Baloo 2", sans-serif';
      const tw = ctx.measureText(v.bubble.text).width + 22;
      const qx = px + 40, qy = py - 66;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#17263f'; ctx.lineWidth = 3;
      roundRect(ctx, qx, qy, tw, 32, 12); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(qx + 12, qy + 30); ctx.lineTo(qx + 2, qy + 44); ctx.lineTo(qx + 24, qy + 30); ctx.fill();
      ctx.fillStyle = '#17263f'; ctx.textAlign = 'left'; ctx.fillText(v.bubble.text, qx + 11, qy + 22);
    }
    // monede și energie turbo
    ctx.textAlign = 'left';
    ctx.font = '800 20px "Baloo 2", sans-serif';
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#17263f'; ctx.lineWidth = 3;
    roundRect(ctx, pad, pad + 4, 104, 34, 17); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#17263f'; ctx.fillText('🪙 ' + v.coins, pad + 12, pad + 28);
    const ew = 120, ex = pad, ey = pad + 46;
    ctx.fillStyle = '#fff'; roundRect(ctx, ex, ey, ew, 18, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = v.energy > 25 ? '#ffc928' : '#e8432f'; roundRect(ctx, ex + 3, ey + 3, Math.max(8, (ew - 6) * v.energy / 100), 12, 6); ctx.fill();
    ctx.font = '800 11px "Baloo 2", sans-serif'; ctx.fillStyle = '#17263f'; ctx.fillText('TURBO', ex + 8, ey + 13);
    // apa curentă
    const leg = v.legs[v.legIdx];
    if (leg) {
      ctx.font = '800 16px "Baloo 2", sans-serif';
      const txt = KIND_ICON[waterKind(leg.name)] + ' ' + leg.name;
      const tw = ctx.measureText(txt).width + 24;
      const tx = (W - tw) / 2, ty = byy + 50;
      ctx.fillStyle = 'rgba(23,38,63,.82)'; roundRect(ctx, tx, ty, tw, 30, 15); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(txt, W / 2, ty + 21);
    }
    // bannerul pentru apă nouă
    if (v.banner) {
      const b = v.banner, al = clamp(Math.min(b.t, 3.2 - b.t) * 3, 0, 1);
      ctx.globalAlpha = al;
      const kd = b.kind;
      const top = kd === 'canal' ? 'Entering' : kd === 'strait' ? 'Sailing through' : kd === 'river' ? 'Now on' : kd === 'lake' ? 'Crossing' : 'Welcome to';
      ctx.font = '800 ' + Math.min(40, W / 14) + 'px "Baloo 2", sans-serif';
      const tw = Math.max(ctx.measureText(b.name).width, 160) + 50;
      const cx = W / 2, cy = H * 0.3;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#17263f'; ctx.lineWidth = 4;
      roundRect(ctx, cx - tw / 2, cy - 48, tw, 96, 22); ctx.fill(); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#56688a'; ctx.font = '800 16px "Baloo 2", sans-serif';
      ctx.fillText((b.isNew ? '★ NEW! ' : '') + top.toUpperCase(), cx, cy - 18);
      ctx.fillStyle = kd === 'canal' ? '#0f8f83' : kd === 'river' ? '#1f6fc0' : '#2f8fe0';
      ctx.font = '800 ' + Math.min(40, W / 14) + 'px "Baloo 2", sans-serif';
      ctx.fillText(b.name, cx, cy + 26);
      ctx.globalAlpha = 1;
    }
  }

  function finishVoyage(v) {
    if (voyage !== v) return;
    voyage = null;
    stopMusic();
    turboBtn.classList.remove('on');
    $('voyage').hidden = true;
    const first = !isVisited(v.to.id);
    state.current = v.to.id;
    if (first) state.visited.push(v.to.id);
    state.coins += v.coins;
    state.km += Math.round(v.total);
    state.voyages++;
    save();
    ui.selected = null; ui.route = null; ui.routeFor = null; ui.query = '';
    $('search').value = '';
    $('dest').hidden = true;
    showArrival(v, first);
  }
  $('skip-btn').addEventListener('click', function () { if (voyage) { voyage.legs.forEach(function (l) { if (state.waters.indexOf(l.name) < 0) { state.waters.push(l.name); voyage.newWaters.push(l.name); } }); voyage.s = voyage.total; } });

  function showArrival(v, first) {
    setFlag($('arrive-flag'), v.to.iso, 160);
    $('arrive-name').textContent = v.to.name;
    $('arrive-sub').textContent = v.to.country;
    $('arrive-stamp').hidden = !first;
    $('arrive-coins').textContent = v.coins;
    $('arrive-km').textContent = fmt(v.total);
    $('arrive-count').textContent = state.visited.length;
    $('arrive-waters').innerHTML = v.legs.map(function (l) { return wchip(l.name, v.newWaters.indexOf(l.name) >= 0 ? 'new' : ''); }).join('');
    const newCountry = first && state.visited.filter(function (id) { return byId[id].country === v.to.country; }).length === 1;
    let extra = '';
    if (v.newWaters.length) extra = '🌊 ' + v.newWaters.length + ' new water' + (v.newWaters.length > 1 ? 's' : '') + ' in your logbook!';
    if (newCountry) extra = (extra ? extra + ' · ' : '') + '🎉 New country: ' + v.to.country + '!';
    if (state.visited.length === PORTS.length) extra = '🏆 You visited every port in the world! Amazing, captain!';
    $('arrive-extra').textContent = extra;
    $('arrive').hidden = false;
    sfx.arrive();
    if (first) setTimeout(sfx.stamp, 700);
    speak('Welcome to ' + v.to.name + ', ' + v.to.country + '!');
    renderHere(); paintPorts(); paintCountries(); drawRoute(); renderList();
  }
  $('arrive-ok').addEventListener('click', function () { $('arrive').hidden = true; sfx.tap(); zoomHome(800); });

  // ---------- Jurnalul de bord ----------
  function allWaterNames() {
    const seas = ['Atlantic Ocean', 'Pacific Ocean', 'Indian Ocean', 'Arctic Ocean', 'Southern Ocean', 'Mediterranean Sea', 'Black Sea', 'Caribbean Sea',
      'North Sea', 'Baltic Sea', 'Red Sea', 'South China Sea', 'Caspian Sea'];
    return seas.concat(WAYS.map(function (w) { return w.n; }).filter(function (n) { return seas.indexOf(n) < 0 && n !== 'Lake Maracaibo Channel'; }));
  }
  function openLogbook() {
    $('lb-ports').textContent = state.visited.length + ' / ' + PORTS.length;
    $('lb-countries').textContent = countriesVisited() + ' / ' + COUNTRIES.length;
    $('lb-waters').textContent = state.waters.length;
    $('lb-coins').textContent = state.coins;
    $('lb-km').textContent = fmt(state.km);
    $('lb-conts').innerHTML = REGIONS.map(function (r) {
      const all = PORTS.filter(function (p) { return p.region === r; });
      const got = all.filter(function (p) { return isVisited(p.id); }).length;
      return '<div class="cont">' + r + ' · ' + got + ' / ' + all.length + '<div class="bar"><i style="width:' + (100 * got / all.length) + '%"></i></div></div>';
    }).join('');
    const known = allWaterNames();
    $('lb-waters-list').innerHTML = state.waters.map(function (n) { return wchip(n); }).join('') +
      known.filter(function (n) { return state.waters.indexOf(n) < 0; }).map(function (n) { return wchip(n, 'dim'); }).join('');
    const stamps = state.visited.slice().reverse().map(function (id) {
      const p = byId[id];
      return '<div class="stampx">' + flagHtml(p.iso) + esc(p.name) + '<small>' + esc(p.country) + '</small></div>';
    });
    $('lb-stamps').innerHTML = stamps.join('');
    $('logbook').hidden = false;
  }
  $('logbook-btn').addEventListener('click', function () { sfx.tap(); openLogbook(); });
  $('logbook-close').addEventListener('click', function () { $('logbook').hidden = true; });
  $('logbook').addEventListener('click', function (e) { if (e.target === $('logbook')) $('logbook').hidden = true; });

  // ---------- Start ----------
  if (state.visited.length > 1) {
    $('start-btn').textContent = 'Keep sailing! 🚢';
    $('new-btn').hidden = false;
  }
  function begin() {
    initAudio(); sfx.horn();
    $('start').hidden = true;
    layoutMap();
    renderHere(); paintPorts(); paintCountries(); renderList();
    zoomHome(0);
    speak('Ahoy! I am Turbo, the fastest otter on the seven seas! Pick a port and let us sail!');
  }
  $('start-btn').addEventListener('click', begin);
  $('new-btn').addEventListener('click', function () { state = freshState(); save(); begin(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { $('logbook').hidden = true; if (!$('arrive').hidden) $('arrive-ok').click(); }
    if (e.key === 'Enter' && !$('start').hidden) begin();
  });
  layoutMap();
  renderHere(); paintPorts(); paintCountries(); renderList();
  // pentru teste automate: index.html#debug
  if (location.hash === '#debug') window.TSV_DEBUG = { voyage: function () { return voyage; } };
})();
