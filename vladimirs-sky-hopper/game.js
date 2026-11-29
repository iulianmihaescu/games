/* Vladimir's Sky Hopper — zbori cu avionul din capitală în capitală, prin toată lumea. */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const CAPS = window.SH_CAPITALS.map(function (r) {
    return { id: r[0], iso: r[0], country: r[1], name: r[2], lat: r[3], lon: r[4], region: r[5] };
  });
  const byId = {};
  CAPS.forEach(function (c) { byId[c.id] = c; });
  const REGIONS = ['Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania'];
  const REGION_EMOJI = { Europe: '🏰', Asia: '🏯', Africa: '🦁', 'North America': '🗽', 'South America': '🦜', Oceania: '🦘' };
  const START = 'PT';
  const STORE_KEY = 'vsh-state';
  const TOTAL = CAPS.length;

  // ---------------------------------------------------------------------------
  // Utilitare
  // ---------------------------------------------------------------------------
  function km(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(h)));
  }
  function fmt(n) { return n.toLocaleString('en-GB'); }
  function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/gi, '').toLowerCase(); }
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function flagEmoji(iso) {
    return String.fromCodePoint.apply(null, iso.toUpperCase().split('').map(function (ch) { return 0x1f1e6 + ch.charCodeAt(0) - 65; }));
  }
  function flagUrl(iso, w) { return 'https://flagcdn.com/w' + (w || 80) + '/' + iso.toLowerCase() + '.png'; }
  function setFlag(el, iso, w) {
    el.textContent = '';
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.src = flagUrl(iso, w);
    img.onerror = function () { el.textContent = flagEmoji(iso); };
    el.appendChild(img);
  }
  function flagHtml(iso) {
    return '<span class="flag"><img alt="" loading="lazy" src="' + flagUrl(iso, 40) + '" onerror="this.parentNode.textContent=\'' + flagEmoji(iso) + '\'"></span>';
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed || 1; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  // ---------------------------------------------------------------------------
  // Starea (se păstrează în browser)
  // ---------------------------------------------------------------------------
  function freshState() { return { current: START, visited: [START], coins: 0, km: 0, flights: 0 }; }
  let state = freshState();
  let hadSave = false;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && byId[saved.current]) { state = Object.assign(freshState(), saved); hadSave = state.flights > 0; }
  } catch (e) { /* fără stocare */ }
  state.visited = state.visited.filter(function (id) { return byId[id]; });
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* fără stocare */ } }
  function isVisited(id) { return state.visited.indexOf(id) >= 0; }
  const ui = { selected: null, hover: null, region: 'all', query: '', onlyNew: false, busy: false };

  // ---------------------------------------------------------------------------
  // Voce, sunete și muzică
  // ---------------------------------------------------------------------------
  let voice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const en = speechSynthesis.getVoices().filter(function (v) { return /^en(-|_|$)/i.test(v.lang); });
    voice = en.find(function (v) { return /en[-_]GB/i.test(v.lang); }) || en.find(function (v) { return /en[-_]US/i.test(v.lang); }) || en[0] || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  let soundOn = true;
  function speak(text) {
    if (!soundOn || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'en-GB';
    if (voice) u.voice = voice;
    u.rate = 0.92; u.pitch = 1.15;
    speechSynthesis.speak(u);
  }
  let audio = null;
  function initAudio() {
    if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
  }
  function tone(freq, start, dur, type, vol, slideTo) {
    if (!soundOn || !audio) return;
    const t0 = audio.currentTime + start;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(audio.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  const sfx = {
    coin: function () { tone(988, 0, 0.07, 'square', 0.06); tone(1319, 0.06, 0.18, 'square', 0.06); },
    block: function () { tone(523, 0, 0.08, 'square', 0.07); tone(784, 0.07, 0.08, 'square', 0.07); tone(1047, 0.14, 0.2, 'square', 0.07); },
    hit: function () { tone(300, 0, 0.35, 'sawtooth', 0.08, 90); },
    star: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * 0.07, 0.15, 'square', 0.06); }); },
    takeoff: function () { tone(180, 0, 0.9, 'sawtooth', 0.04, 420); },
    land: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, i * 0.11, i === 5 ? 0.5 : 0.14, 'square', 0.06); }); },
    tap: function () { tone(700, 0, 0.06, 'sine', 0.08); },
    stamp: function () { tone(120, 0, 0.12, 'square', 0.12); tone(90, 0.03, 0.15, 'sine', 0.2); }
  };
  // O melodie veselă, compusă pentru joc, care se repetă în timpul zborului.
  const MELODY = [
    [72, 1], [76, 1], [79, 1], [76, 1], [77, 1], [81, 1], [79, 2],
    [76, 1], [79, 1], [84, 1], [83, 1], [81, 1], [79, 1], [77, 2],
    [74, 1], [77, 1], [81, 1], [77, 1], [79, 1], [83, 1], [81, 2],
    [79, 1], [76, 1], [74, 1], [71, 1], [72, 4]
  ];
  const BASS = [48, 48, 53, 53, 55, 55, 48, 48];
  let music = null;
  function startMusic() {
    stopMusic();
    if (!audio) return;
    const beat = 0.2;
    let next = audio.currentTime + 0.1, mi = 0, step = 0;
    music = setInterval(function () {
      if (!soundOn) { next = audio.currentTime + 0.1; return; }
      while (next < audio.currentTime + 0.3) {
        const n = MELODY[mi];
        const f = 440 * Math.pow(2, (n[0] - 69) / 12);
        tone(f, next - audio.currentTime, n[1] * beat * 0.9, 'square', 0.035);
        if (step % 2 === 0) {
          const b = BASS[(step / 2) % BASS.length];
          tone(440 * Math.pow(2, (b - 69) / 12), next - audio.currentTime, beat * 1.6, 'triangle', 0.07);
        }
        next += n[1] * beat; step += n[1]; mi = (mi + 1) % MELODY.length;
      }
    }, 80);
  }
  function stopMusic() { if (music) { clearInterval(music); music = null; } }
  function setSound(on) {
    soundOn = on;
    $('sound-btn').textContent = $('flight-sound').textContent = on ? '🔊' : '🔇';
    if (!on && 'speechSynthesis' in window) speechSynthesis.cancel();
  }
  $('sound-btn').addEventListener('click', function () { initAudio(); setSound(!soundOn); });
  $('flight-sound').addEventListener('click', function () { initAudio(); setSound(!soundOn); });

  // ---------------------------------------------------------------------------
  // Desenele: avionul lui Vladimir (un personaj original)
  // ---------------------------------------------------------------------------
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawPlane(ctx, x, y, tilt, t, opts) {
    opts = opts || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.lineWidth = 3; ctx.strokeStyle = '#1d2340'; ctx.lineJoin = 'round';
    // eșarfa care flutură în vânt
    ctx.fillStyle = '#e8432f';
    ctx.beginPath();
    ctx.moveTo(-2, -20);
    for (let i = 0; i <= 6; i++) ctx.lineTo(-8 - i * 7, -24 + Math.sin(t * 14 + i) * (2 + i * 0.8));
    for (let i = 6; i >= 0; i--) ctx.lineTo(-8 - i * 7, -16 + Math.sin(t * 14 + i + 0.6) * (2 + i * 0.8));
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // coada
    ctx.fillStyle = opts.star ? 'hsl(' + ((t * 600) % 360) + ',90%,60%)' : '#2f7de1';
    ctx.beginPath(); ctx.moveTo(-34, -4); ctx.lineTo(-52, -30); ctx.lineTo(-40, -30); ctx.lineTo(-20, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    // pilotul: Vladimir, cu cască de aviator și ochelari
    ctx.fillStyle = '#ffd3ad';
    ctx.beginPath(); ctx.arc(6, -22, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath(); ctx.arc(6, -24, 12.5, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-4, -19, 3.5, 6, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9fe3ff';
    ctx.beginPath(); ctx.arc(4, -31, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(12, -31, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d2340';
    ctx.beginPath(); ctx.arc(12, -21, 2, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(11, -17, 4, 0.1 * Math.PI, 0.8 * Math.PI); ctx.stroke(); ctx.lineWidth = 3;
    // corpul avionului
    ctx.fillStyle = opts.blink ? '#ffffff' : '#ffc928';
    ctx.beginPath();
    ctx.moveTo(-44, -6); ctx.quadraticCurveTo(-20, -14, 28, -12); ctx.quadraticCurveTo(46, -10, 46, 2);
    ctx.quadraticCurveTo(46, 14, 26, 14); ctx.lineTo(-20, 12); ctx.quadraticCurveTo(-40, 8, -44, -6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8432f';
    ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(30, 7); ctx.lineTo(-28, 7); ctx.closePath(); ctx.fill();
    // litera V de pe coadă
    ctx.fillStyle = '#fff'; ctx.font = '800 13px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('V', -40, -14);
    // aripa
    ctx.fillStyle = '#e8432f';
    roundRect(ctx, -14, 4, 34, 12, 6); ctx.fill(); ctx.stroke();
    // roata
    ctx.fillStyle = '#1d2340';
    ctx.beginPath(); ctx.moveTo(4, 14); ctx.lineTo(8, 24); ctx.stroke();
    ctx.beginPath(); ctx.arc(8, 25, 5, 0, Math.PI * 2); ctx.fill();
    // elicea
    ctx.fillStyle = '#9aa3c0';
    ctx.beginPath(); ctx.ellipse(50, 1, 4, 16 * Math.abs(Math.sin(t * 40)) + 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d2340';
    ctx.beginPath(); ctx.arc(47, 1, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawCloud(ctx, x, y, s, color) {
    ctx.fillStyle = color || '#fff';
    ctx.beginPath();
    ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
    ctx.arc(x + 26 * s, y - 12 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 54 * s, y, 22 * s, 0, Math.PI * 2);
    ctx.rect(x, y - 4 * s, 54 * s, 26 * s);
    ctx.fill();
  }

  // Desenul de pe ecranul de start
  (function startArt() {
    const c = $('start-art'), ctx = c.getContext('2d');
    let t0 = performance.now();
    function frame(now) {
      if ($('start').hidden) return;
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, c.width, c.height);
      drawCloud(ctx, ((40 - t * 30) % 460 + 460) % 460 - 80, 50, 0.8, '#e3f4ff');
      drawCloud(ctx, ((260 - t * 45) % 460 + 460) % 460 - 80, 120, 1, '#e3f4ff');
      for (let i = 0; i < 5; i++) {
        const cx = 60 + i * 60, cy = 30 + Math.sin(t * 3 + i) * 6;
        ctx.fillStyle = '#ffc928'; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx, cy, 8 * Math.abs(Math.cos(t * 4 + i)) + 1.5, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      drawPlane(ctx, 180, 100 + Math.sin(t * 2) * 8, Math.sin(t * 2 + 1) * 0.06, t);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();

  // ---------------------------------------------------------------------------
  // Harta
  // ---------------------------------------------------------------------------
  const svg = d3.select('#map');
  const wrap = $('map-wrap');
  const topo = window.VWG_WORLD;
  const countries = topojson.feature(topo, topo.objects.countries).features.filter(function (f) { return f.id !== '010'; });
  const MAPID = window.SH_MAPID || {};
  const WORLD = { type: 'MultiPoint', coordinates: [[-170, -56], [-170, 78], [180, 78], [180, -56], [0, -56], [0, 78]] };
  const projection = d3.geoNaturalEarth1();
  const path = d3.geoPath(projection);
  const zoomLayer = svg.append('g');
  const countryLayer = zoomLayer.append('g');
  const grat = zoomLayer.append('path').attr('class', 'graticule');
  const route = zoomLayer.append('path').attr('class', 'route');
  const capLayer = svg.append('g');
  let W = 0, H = 0, transform = d3.zoomIdentity;
  const PALETTE = ['#fff1c9', '#e2f3cf', '#fde0d3', '#e3e9fb', '#f6e2f1', '#d9f2e6', '#fdeacb', '#ebe4f7'];
  function fillFor(f) { const n = parseInt(f.id, 10) || 7; return PALETTE[(n * 7) % PALETTE.length]; }

  function layoutMap() {
    const r = wrap.getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(160, r.height);
    svg.attr('viewBox', '0 0 ' + W + ' ' + H);
    projection.fitExtent([[8, 8], [W - 8, H - 8]], WORLD);
    countryLayer.selectAll('path').data(countries).join('path').attr('class', 'country').attr('d', path).attr('fill', fillFor);
    grat.attr('d', path(d3.geoGraticule10()));
    CAPS.forEach(function (c) { c.xy = projection([c.lon, c.lat]); });
    drawRoute();
    placeCaps();
    paintCountries();
  }
  const zoom = d3.zoom().scaleExtent([1, 40]).clickDistance(8).on('zoom', function (e) {
    transform = e.transform;
    zoomLayer.attr('transform', transform);
    placeCaps();
  });
  svg.call(zoom).on('dblclick.zoom', null);

  const capG = capLayer.selectAll('g.cap').data(CAPS, function (d) { return d.id; }).join(function (enter) {
    const g = enter.append('g').attr('class', 'cap');
    g.append('circle').attr('class', 'dot').attr('r', 5);
    g.append('text').attr('dy', -9).attr('text-anchor', 'middle').text(function (d) { return d.name; });
    return g;
  });
  const FAMOUS = ['GB', 'FR', 'ES', 'IT', 'DE', 'PT', 'RU', 'RO', 'US', 'CA', 'MX', 'BR', 'AR', 'PE', 'EG', 'KE', 'ZA', 'NG', 'CN', 'JP', 'IN', 'TH', 'AU', 'NZ', 'SA', 'TR'];
  function placeCaps() {
    const k = transform.k;
    capG.attr('transform', function (d) { const p = transform.apply(d.xy); return 'translate(' + p[0] + ',' + p[1] + ')'; })
      .classed('label', function (d) { return k >= 4.5 || (k >= 1.6 && FAMOUS.indexOf(d.id) >= 0) || d.id === ui.hover; })
      .select('circle').attr('r', k >= 3 ? 6 : 4.5);
  }
  function paintCaps() {
    capG.classed('visited', function (d) { return isVisited(d.id); })
      .classed('current', function (d) { return d.id === state.current; })
      .classed('selected', function (d) { return d.id === ui.selected; });
    capG.filter(function (d) { return d.id === state.current || d.id === ui.selected; }).raise();
  }
  function paintCountries() {
    const here = MAPID[state.current], there = ui.selected && MAPID[ui.selected];
    countryLayer.selectAll('path').classed('here', function (f) { return f.id === here; }).classed('there', function (f) { return there && f.id === there; });
  }
  function drawRoute() {
    if (!ui.selected) { route.attr('d', null); return; }
    const a = byId[state.current], b = byId[ui.selected];
    route.attr('d', path({ type: 'LineString', coordinates: [[a.lon, a.lat], [b.lon, b.lat]] }));
  }
  function capAt(e) {
    const pt = d3.pointer(e, svg.node());
    let best = null, bd = 18;
    CAPS.forEach(function (c) {
      const p = transform.apply(c.xy);
      const d = Math.hypot(p[0] - pt[0], p[1] - pt[1]);
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }
  svg.on('click', function (e) {
    const d = capAt(e);
    if (!d || ui.busy || d.id === state.current) return;
    initAudio(); sfx.tap();
    if (ui.selected === d.id) startFlight(d.id); else select(d.id, true);
  });
  svg.on('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    const d = capAt(e);
    const tip = $('tooltip');
    ui.hover = d ? d.id : null;
    placeCaps();
    if (!d) { tip.hidden = true; svg.style('cursor', null); return; }
    const p = transform.apply(d.xy);
    tip.hidden = false;
    tip.style.left = p[0] + 'px'; tip.style.top = p[1] + 'px';
    tip.textContent = flagEmoji(d.iso) + ' ' + d.name + ', ' + cap1(d.country) + (isVisited(d.id) ? ' ✓' : '');
    svg.style('cursor', 'pointer');
  });
  svg.on('pointerleave', function () { ui.hover = null; $('tooltip').hidden = true; placeCaps(); });

  function zoomTo(lonlats, maxK, ms) {
    const pts = lonlats.map(function (c) { return projection(c); });
    const xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const k = Math.max(1, Math.min(maxK || 6, 0.75 / Math.max((x1 - x0) / W, (y1 - y0) / H, 0.01)));
    const t = d3.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    svg.transition().duration(ms == null ? 700 : ms).call(zoom.transform, t);
  }
  function zoomHome(ms) { const c = byId[state.current]; zoomTo([[c.lon - 25, c.lat - 15], [c.lon + 25, c.lat + 15]], 4, ms); }
  $('zoom-in').addEventListener('click', function () { svg.transition().duration(300).call(zoom.scaleBy, 1.8); });
  $('zoom-out').addEventListener('click', function () { svg.transition().duration(300).call(zoom.scaleBy, 1 / 1.8); });
  $('zoom-home').addEventListener('click', function () { svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity); });

  // ---------------------------------------------------------------------------
  // Panoul: unde sunt, următoarea oprire, lista capitalelor
  // ---------------------------------------------------------------------------
  const regionsEl = $('regions');
  ['all'].concat(REGIONS).forEach(function (r) {
    const b = document.createElement('button');
    b.dataset.r = r;
    b.textContent = r === 'all' ? '🌍 All' : REGION_EMOJI[r] + ' ' + r;
    b.addEventListener('click', function () { ui.region = r; renderList(); });
    regionsEl.appendChild(b);
  });
  $('search').addEventListener('input', function (e) { ui.query = e.target.value; renderList(); });
  $('search').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { const first = filtered()[0]; if (first) { if (ui.selected === first.id) startFlight(first.id); else select(first.id, true); } }
  });
  $('only-new').addEventListener('change', function (e) { ui.onlyNew = e.target.checked; renderList(); });
  $('random-btn').addEventListener('click', function () {
    initAudio();
    let pool = CAPS.filter(function (c) { return !isVisited(c.id) && c.id !== state.current && (ui.region === 'all' || c.region === ui.region); });
    if (!pool.length) pool = CAPS.filter(function (c) { return c.id !== state.current; });
    select(pool[Math.floor(Math.random() * pool.length)].id, true);
    sfx.tap();
  });
  $('fly-btn').addEventListener('click', function () { if (ui.selected) startFlight(ui.selected); });

  function filtered() {
    const here = byId[state.current];
    const q = norm(ui.query.trim());
    return CAPS.filter(function (c) {
      if (c.id === state.current) return false;
      if (ui.region !== 'all' && c.region !== ui.region) return false;
      if (ui.onlyNew && isVisited(c.id)) return false;
      if (q && norm(c.name).indexOf(q) < 0 && norm(c.country).replace(/^the /, '').indexOf(q) < 0) return false;
      return true;
    }).map(function (c) { c.d = km(here, c); return c; }).sort(function (a, b) { return a.d - b.d; });
  }
  function renderList() {
    Array.prototype.forEach.call(regionsEl.children, function (b) { b.classList.toggle('on', b.dataset.r === ui.region); });
    const list = filtered();
    const ul = $('list');
    if (!list.length) { ul.innerHTML = '<li class="empty">No capital found. Try another name!</li>'; return; }
    ul.innerHTML = list.map(function (c) {
      return '<li data-id="' + c.id + '"' + (c.id === ui.selected ? ' class="sel"' : '') + '>' + flagHtml(c.iso) +
        '<div class="nm"><b>' + esc(c.name) + (isVisited(c.id) ? ' <span class="ok">✓</span>' : '') + '</b><span>' + esc(cap1(c.country)) + '</span></div>' +
        '<span class="km">' + fmt(c.d) + ' km</span></li>';
    }).join('');
  }
  $('list').addEventListener('click', function (e) {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    initAudio(); sfx.tap();
    if (ui.selected === li.dataset.id) startFlight(li.dataset.id); else select(li.dataset.id, true);
  });
  $('list').addEventListener('dblclick', function (e) { const li = e.target.closest('li[data-id]'); if (li) startFlight(li.dataset.id); });

  function select(id, zoomIt) {
    ui.selected = id;
    const c = byId[id], here = byId[state.current];
    $('dest').hidden = false;
    setFlag($('dest-flag'), c.iso);
    $('dest-name').textContent = c.name;
    $('dest-km').textContent = cap1(c.country) + ' · ' + fmt(km(here, c)) + ' km';
    paintCaps(); paintCountries(); drawRoute(); renderList();
    const li = $('list').querySelector('li.sel');
    if (li) li.scrollIntoView({ block: 'nearest' });
    if (zoomIt) {
      let lo = c.lon;
      if (Math.abs(lo - here.lon) > 180) lo += lo < here.lon ? 360 : -360;
      zoomTo([[here.lon, here.lat], [lo, c.lat]], 5);
    }
  }
  function renderHere() {
    const c = byId[state.current];
    setFlag($('here-flag'), c.iso);
    $('here-name').textContent = c.name;
    $('here-country').textContent = 'the capital of ' + c.country;
    $('chip-caps').textContent = '🏛️ ' + state.visited.length + ' / ' + TOTAL;
    $('chip-coins').textContent = '🪙 ' + fmt(state.coins);
  }
  function renderAll() {
    renderHere(); paintCaps(); paintCountries(); drawRoute(); renderList();
    $('dest').hidden = !ui.selected;
  }

  // ---------------------------------------------------------------------------
  // Zborul: mini-jocul
  // ---------------------------------------------------------------------------
  const sky = $('sky'), ctx = sky.getContext('2d');
  const LH = 540, GROUND = 470, TOP = 120, PLANE_S = 1.25, PX_FRAC = 0.24, SPEED = 300, LAND_T = 4.2;
  let G = null, LW = 960, S = 1, OY = 0, raf = 0;
  const THEMES = {
    Europe: { sky: ['#5ab8ff', '#cdeeff'], far: '#a5d98f', near: '#62b85a', ground: '#4c9a45', shape: 'hills' },
    Asia: { sky: ['#ff9f7a', '#ffe2b8'], far: '#b9a7d6', near: '#7d74b8', ground: '#5f9a54', shape: 'mountains' },
    Africa: { sky: ['#ffb54d', '#fff0c2'], far: '#f2cf83', near: '#e0a955', ground: '#c98d3e', shape: 'dunes' },
    'North America': { sky: ['#4fb0ff', '#d4f0ff'], far: '#9cc6a0', near: '#4f9e63', ground: '#3f8a4f', shape: 'mountains' },
    'South America': { sky: ['#5fd0e8', '#e2fff6'], far: '#7fd08a', near: '#2f9b4b', ground: '#257d3c', shape: 'hills' },
    Oceania: { sky: ['#44c2ff', '#d9f6ff'], far: '#8fdcc0', near: '#2aa3d8', ground: '#1f88c4', shape: 'sea' }
  };
  const keys = {};
  window.addEventListener('keydown', function (e) {
    if (!G) return;
    if (['ArrowUp', 'ArrowDown', 'w', 's', 'W', 'S', ' '].indexOf(e.key) >= 0) { keys[e.key.toLowerCase()] = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
  function logicalY(e) { const r = sky.getBoundingClientRect(); return (e.clientY - r.top) / r.height * (LH + OY) - OY; }
  sky.addEventListener('pointerdown', function (e) { if (!G) return; initAudio(); G.pointer = logicalY(e) - 20; sky.setPointerCapture(e.pointerId); });
  sky.addEventListener('pointermove', function (e) { if (G && G.pointer != null) G.pointer = logicalY(e) - 20; });
  ['pointerup', 'pointercancel'].forEach(function (n) { sky.addEventListener(n, function () { if (G) G.pointer = null; }); });
  $('skip-btn').addEventListener('click', function () { if (G && G.phase === 'cruise') beginLanding(); });

  function resizeSky() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    sky.width = Math.round(innerWidth * dpr); sky.height = Math.round(innerHeight * dpr);
    // pe ecranele înguste (telefon ținut vertical) arătăm mai mult cer deasupra, nu un drum mai scurt
    S = Math.min(sky.height / LH, sky.width / 760); LW = sky.width / S; OY = sky.height / S - LH;
  }

  function startFlight(id) {
    if (ui.busy || id === state.current) return;
    initAudio();
    ui.busy = true;
    const from = byId[state.current], to = byId[id];
    const dist = km(from, to);
    const flag = new Image();
    flag.src = flagUrl(to.iso, 160);
    G = {
      from: from, to: to, dist: dist, theme: THEMES[to.region], rand: rng(hash(to.id) + state.flights),
      t: 0, dur: Math.max(20, Math.min(60, 18 + dist / 400)), scroll: 0, speed: SPEED, phase: 'cruise',
      y: 280, vy: 0, tilt: 0, pointer: null, coins: 0, hits: 0, inv: 0, star: 0,
      items: [], parts: [], texts: [], deco: [], nextSpawn: 1.2, flag: flag, landT: 0, doneT: 0
    };
    for (let i = 0; i < 7; i++) G.deco.push({ x: G.rand() * 1600, y: 40 + G.rand() * 260, s: 0.6 + G.rand() * 0.8, f: 0.25 + G.rand() * 0.35 });
    $('flight').hidden = false;
    resizeSky();
    sfx.takeoff();
    startMusic();
    speak('Next stop: ' + to.name + ', the capital of ' + to.country + '!');
    let last = performance.now();
    function loop(now) {
      if (!G) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      update(dt);
      if (!G) return;
      draw();
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
  }

  function spawn() {
    const r = G.rand, x = G.scroll + LW + 80;
    const hazard = 0.32 + Math.min(0.18, state.flights * 0.01);
    const roll = r();
    if (G.t > 2.5 && roll < hazard) {
      if (r() < 0.6) G.items.push({ k: 'bird', x: x, y: TOP + r() * 290, r: 20, ph: r() * 6, vy: 0 });
      else G.items.push({ k: 'storm', x: x + 40, y: TOP + r() * 240, r: 40 });
      G.nextSpawn = 0.9 + r() * 0.6;
    } else if (roll < hazard + 0.12) {
      G.items.push({ k: 'block', x: x, y: TOP + 10 + r() * 270, r: 24 });
      G.nextSpawn = 0.8;
    } else if (roll < hazard + 0.15 && G.t > 6) {
      G.items.push({ k: 'star', x: x, y: TOP + 10 + r() * 260, r: 20, ph: 0 });
      G.nextSpawn = 0.8;
    } else {
      const n = 5 + Math.floor(r() * 4), y0 = TOP + 20 + r() * 260, kind = Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        let y = y0;
        if (kind === 1) y = y0 + Math.sin(i / (n - 1) * Math.PI * 2) * 50;
        if (kind === 2) y = y0 - Math.sin(i / (n - 1) * Math.PI) * 70;
        G.items.push({ k: 'coin', x: x + i * 44, y: Math.max(TOP - 10, Math.min(420, y)), r: 13, ph: i * 0.5 });
      }
      G.nextSpawn = 0.5 + n * 0.15 + r() * 0.4;
    }
  }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 220;
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.7, c: color });
    }
  }
  function floatText(x, y, s, c) { G.texts.push({ x: x, y: y, s: s, c: c || '#fff', life: 1 }); }

  function beginLanding() {
    G.phase = 'landing';
    G.landT = 0;
    G.items = G.items.filter(function (it) { return it.k === 'coin'; });
    G.landY0 = G.y;
    // pista e pusă astfel încât avionul să se oprească pe ea
    const travel = G.speed * LAND_T / 2;
    G.runway = G.scroll + LW * PX_FRAC + travel - 260;
    const r = rng(hash(G.to.id) * 7);
    G.city = [];
    let bx = G.runway + 180;
    const cols = ['#f6a96b', '#f7d486', '#9fc4f2', '#c6a8e8', '#f3a3b5', '#9fe0c6', '#e6e1d3'];
    while (bx < G.runway + 1500) {
      const w = 46 + r() * 50, h = 90 + r() * 170;
      G.city.push({ x: bx, w: w, h: h, c: cols[Math.floor(r() * cols.length)], dome: r() < 0.22, spire: r() < 0.2 });
      bx += w + 4 + r() * 14;
    }
  }

  function update(dt) {
    G.t += dt;
    G.inv = Math.max(0, G.inv - dt);
    G.star = Math.max(0, G.star - dt);
    if (G.phase === 'cruise') {
      if (G.t >= G.dur) beginLanding();
      // controlul avionului
      const up = keys.arrowup || keys.w || keys[' '], down = keys.arrowdown || keys.s;
      if (G.pointer != null) {
        const ny = G.y + (G.pointer - G.y) * Math.min(1, dt * 7);
        G.vy = (ny - G.y) / dt; G.y = ny;
      } else {
        if (up) G.vy -= 1700 * dt;
        if (down) G.vy += 1700 * dt;
        G.vy *= Math.pow(0.02, dt);
        G.vy = Math.max(-420, Math.min(420, G.vy));
        G.y += G.vy * dt;
      }
      G.y = Math.max(TOP, Math.min(420, G.y));
      G.nextSpawn -= dt;
      if (G.nextSpawn <= 0) spawn();
    } else if (G.phase === 'landing') {
      G.landT += dt;
      const p = Math.min(1, G.landT / LAND_T);
      G.speed = SPEED * (1 - p);
      const e = p < 0.75 ? p / 0.75 : 1;
      const ny = G.landY0 + (GROUND - 38 - G.landY0) * (1 - Math.pow(1 - e, 2.2));
      G.vy = (ny - G.y) / dt; G.y = ny;
      if (p >= 1) { G.phase = 'done'; G.doneT = 0; G.vy = 0; stopMusic(); sfx.land(); }
    } else {
      G.doneT += dt;
      if (G.doneT > 2.4) { finishFlight(); return; }
    }
    G.tilt += (Math.max(-0.35, Math.min(0.35, G.vy / 900)) - G.tilt) * Math.min(1, dt * 8);
    G.scroll += G.speed * dt;

    // obiectele din aer
    const px = G.scroll + LW * PX_FRAC, py = G.y;
    G.items.forEach(function (it) {
      it.ph = (it.ph || 0) + dt;
      if (it.k === 'bird') { it.x -= 110 * dt; it.y += Math.sin(it.ph * 3) * 40 * dt; }
      const dx = it.x - px, dy = it.y - py;
      const hitR = it.r + (it.k === 'coin' || it.k === 'star' ? 40 : 30);
      if (G.phase !== 'done' && !it.dead && dx * dx + dy * dy * 1.6 < hitR * hitR) {
        const sx = it.x - G.scroll;
        if (it.k === 'coin') {
          it.dead = true; G.coins++; sfx.coin(); burst(sx, it.y, '#ffd84a', 5);
        } else if (it.k === 'block') {
          it.dead = true; G.coins += 5; sfx.block(); burst(sx, it.y, '#ffd84a', 14); burst(sx, it.y, '#e0752f', 8); floatText(sx, it.y - 30, '+5 🪙', '#ffd84a');
        } else if (it.k === 'star') {
          it.dead = true; G.star = 6; sfx.star(); burst(sx, it.y, '#fff27a', 18); floatText(sx, it.y - 30, 'SUPER STAR!', '#fff27a');
        } else if (G.phase === 'cruise') {
          if (G.star > 0) {
            it.dead = true; G.coins += 2; sfx.block(); burst(sx, it.y, it.k === 'bird' ? '#a8714a' : '#8d93a8', 14); floatText(sx, it.y - 30, '+2 🪙', '#ffd84a');
          } else if (G.inv <= 0) {
            G.inv = 1.6; G.hits++; sfx.hit();
            const lost = Math.min(3, G.coins);
            G.coins -= lost;
            for (let i = 0; i < lost; i++) G.parts.push({ x: LW * PX_FRAC, y: py, vx: -60 + Math.random() * 120, vy: -200 - Math.random() * 100, life: 1.2, c: '#ffd84a', coin: true });
            floatText(LW * PX_FRAC, py - 50, it.k === 'bird' ? 'Oops, a bird!' : 'Bumpy cloud!', '#ffffff');
            G.vy = it.y > py ? -300 : 300;
            G.y += it.y > py ? -10 : 10;
          }
        }
      }
    });
    G.items = G.items.filter(function (it) { return !it.dead && it.x - G.scroll > -120; });
    G.parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.life -= dt; });
    G.parts = G.parts.filter(function (p) { return p.life > 0; });
    G.texts.forEach(function (t) { t.y -= 40 * dt; t.life -= dt * 0.8; });
    G.texts = G.texts.filter(function (t) { return t.life > 0; });
  }

  function terrainY(x, shape, base, amp) {
    if (shape === 'mountains') {
      const a = Math.abs(((x / 260) % 2 + 2) % 2 - 1), b = Math.abs(((x / 170 + 0.3) % 2 + 2) % 2 - 1);
      return base - amp * (1 - a) * 1.4 - amp * 0.5 * (1 - b);
    }
    if (shape === 'dunes') return base - amp * (0.6 + 0.4 * Math.sin(x / 210)) * Math.abs(Math.sin(x / 300));
    return base - amp * (0.55 + 0.3 * Math.sin(x / 180) + 0.15 * Math.sin(x / 67));
  }
  function drawLayer(offset, shape, base, amp, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, LH);
    for (let x = 0; x <= LW + 20; x += 12) ctx.lineTo(x, terrainY(x + offset, shape, base, amp));
    ctx.lineTo(LW + 20, LH); ctx.closePath(); ctx.fill();
  }
  function drawCoin(x, y, r, ph) {
    const w = Math.max(2, r * Math.abs(Math.cos(ph * 4)));
    ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (w > 6) { ctx.strokeStyle = '#fff3a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, w * 0.45, r * 0.55, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  function starPath(x, y, R, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function drawItem(it) {
    const x = it.x - G.scroll, y = it.y;
    ctx.lineJoin = 'round';
    if (it.k === 'coin') drawCoin(x, y, it.r, it.ph);
    else if (it.k === 'block') {
      const bob = Math.sin(G.t * 4 + it.x) * 3;
      ctx.fillStyle = '#e8832f'; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 3;
      roundRect(ctx, x - 24, y - 24 + bob, 48, 48, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#b55a1a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 22, y + bob); ctx.lineTo(x + 22, y + bob); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1d2340';
      starPath(x, y + bob, 15, 6.5); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    } else if (it.k === 'star') {
      const s = 1 + Math.sin(G.t * 10) * 0.1;
      ctx.fillStyle = 'hsl(' + ((G.t * 400) % 360) + ',95%,62%)'; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 3;
      starPath(x, y, 22 * s, 10 * s); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d2340'; ctx.fillRect(x - 6, y - 4, 3, 7); ctx.fillRect(x + 3, y - 4, 3, 7);
    } else if (it.k === 'bird') {
      const flap = Math.sin(G.t * 16 + it.ph * 5) * 12;
      ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 3;
      ctx.fillStyle = '#8a5a3a';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y - 6 - flap); ctx.lineTo(x + 22, y - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, 18, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath(); ctx.moveTo(x - 17, y - 3); ctx.lineTo(x - 28, y + 1); ctx.lineTo(x - 17, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 8, y - 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1d2340'; ctx.beginPath(); ctx.arc(x - 9, y - 4, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a3a';
      ctx.beginPath(); ctx.moveTo(x - 2, y - 2); ctx.lineTo(x + 6, y - 18 + flap); ctx.lineTo(x + 18, y - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (it.k === 'storm') {
      drawCloud(ctx, x - 50, y, 1.25, '#6f7590');
      drawCloud(ctx, x - 44, y - 4, 1.1, '#8a90a8');
      ctx.fillStyle = '#1d2340';
      ctx.beginPath(); ctx.arc(x - 14, y + 2, 3, 0, Math.PI * 2); ctx.arc(x + 12, y + 2, 3, 0, Math.PI * 2); ctx.fill();
      if (Math.sin(G.t * 9 + it.x) > 0.2) {
        ctx.fillStyle = '#fff04a'; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y + 22); ctx.lineTo(x - 10, y + 46); ctx.lineTo(x - 1, y + 46); ctx.lineTo(x - 8, y + 68);
        ctx.lineTo(x + 12, y + 38); ctx.lineTo(x + 3, y + 38); ctx.lineTo(x + 10, y + 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }
  function drawCity() {
    if (!G.city) return;
    const off = G.scroll;
    // clădirile
    G.city.forEach(function (b) {
      const x = b.x - off * 1 + 0, top = GROUND - b.h;
      if (x > LW + 50 || x + b.w < -50) return;
      ctx.fillStyle = b.c; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 3;
      ctx.fillRect(x, top, b.w, b.h); ctx.strokeRect(x, top, b.w, b.h);
      if (b.dome) { ctx.beginPath(); ctx.arc(x + b.w / 2, top, b.w / 2.4, Math.PI, 0); ctx.fill(); ctx.stroke(); }
      if (b.spire) { ctx.beginPath(); ctx.moveTo(x + b.w / 2 - 8, top); ctx.lineTo(x + b.w / 2, top - 40); ctx.lineTo(x + b.w / 2 + 8, top); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      for (let wy = top + 12; wy < GROUND - 18; wy += 24) for (let wx = x + 8; wx < x + b.w - 12; wx += 16) ctx.fillRect(wx, wy, 8, 12);
    });
    // pista
    const rx = G.runway - off;
    ctx.fillStyle = '#5b6070';
    ctx.fillRect(rx, GROUND - 6, 900, 18);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 900; i += 60) ctx.fillRect(rx + i + 10, GROUND + 1, 30, 4);
    // panoul cu bun venit și steagul
    const bx = rx + 300;
    ctx.fillStyle = '#7a4a26'; ctx.fillRect(bx + 100, GROUND - 190, 8, 190);
    if (G.flag.complete && G.flag.naturalWidth) {
      const fw = 90, fh = fw * G.flag.naturalHeight / G.flag.naturalWidth;
      ctx.save(); ctx.translate(bx + 108, GROUND - 190);
      ctx.drawImage(G.flag, 0, 0, fw, fh);
      ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, fw, fh); ctx.restore();
    }
    const label = 'Welcome to ' + G.to.name + '!';
    ctx.font = '800 26px "Baloo 2", sans-serif';
    const tw = ctx.measureText(label).width + 36;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 4;
    roundRect(ctx, bx - tw / 2 + 20, GROUND - 120, tw, 44, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8432f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + 20, GROUND - 97);
    ctx.textBaseline = 'alphabetic';
  }
  function draw() {
    const th = G.theme;
    ctx.setTransform(S, 0, 0, S, 0, OY * S);
    const grad = ctx.createLinearGradient(0, -OY, 0, LH);
    grad.addColorStop(0, th.sky[0]); grad.addColorStop(1, th.sky[1]);
    ctx.fillStyle = grad; ctx.fillRect(0, -OY, LW, LH + OY);
    // soarele
    ctx.fillStyle = 'rgba(255,246,190,.9)'; ctx.beginPath(); ctx.arc(LW - 140, 110, 46, 0, Math.PI * 2); ctx.fill();
    // norii decorativi
    G.deco.forEach(function (d) {
      const span = LW + 300;
      const x = ((d.x - G.scroll * d.f) % span + span) % span - 150;
      drawCloud(ctx, x, d.y, d.s, 'rgba(255,255,255,.85)');
    });
    drawLayer(G.scroll * 0.2, th.shape === 'sea' ? 'hills' : th.shape, GROUND - 30, 120, th.far);
    if (th.shape === 'sea') {
      ctx.fillStyle = th.near; ctx.fillRect(0, GROUND - 40, LW, LH);
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        for (let x = 0; x <= LW; x += 10) ctx.lineTo(x, GROUND - 25 + i * 22 + Math.sin((x + G.scroll * (0.6 + i * 0.2)) / 30) * 4);
        ctx.stroke();
      }
    } else {
      drawLayer(G.scroll * 0.5, th.shape === 'mountains' ? 'hills' : th.shape, GROUND + 5, 60, th.near);
    }
    drawCity();
    ctx.fillStyle = th.ground; ctx.fillRect(0, GROUND + 12, LW, LH - GROUND);
    ctx.fillStyle = 'rgba(0,0,0,.08)';
    for (let x = -((G.scroll) % 40); x < LW; x += 40) ctx.fillRect(x, GROUND + 22, 20, 8);
    G.items.forEach(drawItem);
    // avionul
    const px = LW * PX_FRAC;
    if (G.star > 0) {
      for (let i = 1; i <= 5; i++) {
        ctx.fillStyle = 'hsla(' + ((G.t * 500 + i * 50) % 360) + ',95%,60%,' + (0.5 - i * 0.08) + ')';
        ctx.beginPath(); ctx.arc(px - 50 - i * 20, G.y + Math.sin(G.t * 10 - i) * 4, 12 - i, 0, Math.PI * 2); ctx.fill();
      }
    }
    const hidden = G.inv > 0 && Math.floor(G.t * 14) % 2 === 0;
    if (!hidden) { ctx.save(); ctx.translate(px, G.y); ctx.scale(PLANE_S, PLANE_S); drawPlane(ctx, 0, 0, G.tilt, G.t, { star: G.star > 0, blink: G.inv > 1.3 }); ctx.restore(); }
    // particule și texte
    G.parts.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      if (p.coin) drawCoin(p.x, p.y, 10, G.t + p.x);
      else { ctx.fillStyle = p.c; ctx.fillRect(p.x - 4, p.y - 4, 8, 8); }
    });
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = '800 26px "Baloo 2", sans-serif';
    G.texts.forEach(function (t) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.lineWidth = 5; ctx.strokeStyle = '#1d2340'; ctx.strokeText(t.s, t.x, t.y);
      ctx.fillStyle = t.c; ctx.fillText(t.s, t.x, t.y);
    });
    ctx.globalAlpha = 1;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    drawHud();
  }
  function drawHud() {
    // monedele
    drawCoin(36, 38, 15, G.t * 0.5);
    ctx.font = '800 30px "Baloo 2", sans-serif'; ctx.textAlign = 'left';
    ctx.lineWidth = 5; ctx.strokeStyle = '#1d2340'; ctx.strokeText('× ' + G.coins, 58, 49);
    ctx.fillStyle = '#fff'; ctx.fillText('× ' + G.coins, 58, 49);
    // bara de progres
    const bw = Math.min(520, LW - 300), bx = (LW - bw) / 2, by = 22;
    const p = G.phase === 'cruise' ? G.t / G.dur : 1;
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 3;
    roundRect(ctx, bx, by, bw, 18, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3fb950';
    if (p > 0.02) { roundRect(ctx, bx + 2, by + 2, (bw - 4) * p, 14, 7); ctx.fill(); }
    ctx.font = '700 16px "Baloo 2", sans-serif';
    ctx.lineWidth = 4;
    ctx.textAlign = 'left'; ctx.strokeText(G.from.name, bx, by + 40); ctx.fillStyle = '#fff'; ctx.fillText(G.from.name, bx, by + 40);
    ctx.textAlign = 'right'; ctx.strokeText(G.to.name, bx + bw, by + 40); ctx.fillText(G.to.name, bx + bw, by + 40);
    const left = Math.round(G.dist * (1 - p));
    ctx.textAlign = 'center';
    const mid = left > 0 ? fmt(left) + ' km to go' : 'Landing!';
    ctx.strokeText(mid, bx + bw / 2, by + 40); ctx.fillText(mid, bx + bw / 2, by + 40);
    ctx.save(); ctx.translate(bx + bw * p, by + 9); ctx.scale(0.32, 0.32); drawPlane(ctx, 0, 6, 0, G.t); ctx.restore();
    if (G.t < 3 && G.phase === 'cruise') {
      ctx.font = '800 22px "Baloo 2", sans-serif'; ctx.lineWidth = 5;
      const msg = 'Fly up and down: ↑ ↓ keys, or touch and slide!';
      ctx.globalAlpha = Math.min(1, 3 - G.t);
      ctx.strokeText(msg, LW / 2, LH + OY - 30); ctx.fillStyle = '#fff'; ctx.fillText(msg, LW / 2, LH + OY - 30);
      ctx.globalAlpha = 1;
    }
  }

  function finishFlight() {
    cancelAnimationFrame(raf);
    const g = G; G = null;
    stopMusic();
    $('flight').hidden = true;
    const to = g.to, isNew = !isVisited(to.id);
    state.current = to.id;
    if (isNew) state.visited.push(to.id);
    state.coins += g.coins; state.km += g.dist; state.flights++;
    save();
    ui.selected = null;
    $('search').value = ''; ui.query = '';
    renderAll();
    zoomHome(0);
    // cardul de sosire
    setFlag($('arrive-flag'), to.iso, 160);
    $('arrive-stamp').hidden = !isNew;
    $('arrive-eyebrow').textContent = isNew ? 'Welcome to' : 'Welcome back to';
    $('arrive-name').textContent = to.name + '!';
    $('arrive-sub').textContent = to.name + ' is the capital of ' + to.country + '.';
    $('arrive-coins').textContent = g.coins;
    $('arrive-km').textContent = fmt(g.dist);
    $('arrive-count').textContent = state.visited.length + ' / ' + TOTAL;
    let extra = '';
    const inRegion = CAPS.filter(function (c) { return c.region === to.region; });
    const doneRegion = inRegion.filter(function (c) { return isVisited(c.id); }).length;
    if (isNew && doneRegion === inRegion.length) extra = '🏆 Wow! You visited all ' + inRegion.length + ' capitals of ' + to.region + '!';
    else if (isNew && state.visited.length === TOTAL) extra = '🌍🏆 You visited ALL the capitals of the world! Super pilot!';
    else if (isNew && state.visited.length % 10 === 0) extra = '⭐ ' + state.visited.length + ' capitals! You are a super pilot!';
    else if (g.hits === 0 && g.coins > 0) extra = '✨ Perfect flight: no bumps at all!';
    else extra = REGION_EMOJI[to.region] + ' ' + to.region + ': ' + doneRegion + ' of ' + inRegion.length + ' capitals visited';
    $('arrive-extra').textContent = extra;
    $('arrive').hidden = false;
    if (isNew) setTimeout(sfx.stamp, 350);
    speak((isNew ? 'Welcome to ' : 'Welcome back to ') + to.name + '! ' + to.name + ' is the capital of ' + to.country + '. You caught ' + g.coins + (g.coins === 1 ? ' coin!' : ' coins!'));
  }
  $('arrive-ok').addEventListener('click', function () { $('arrive').hidden = true; ui.busy = false; zoomHome(); });

  // ---------------------------------------------------------------------------
  // Pașaportul
  // ---------------------------------------------------------------------------
  function openPassport() {
    $('pp-caps').textContent = state.visited.length + ' / ' + TOTAL;
    $('pp-coins').textContent = fmt(state.coins);
    $('pp-km').textContent = fmt(state.km);
    $('pp-flights').textContent = state.flights;
    $('pp-conts').innerHTML = REGIONS.map(function (r) {
      const all = CAPS.filter(function (c) { return c.region === r; });
      const done = all.filter(function (c) { return isVisited(c.id); }).length;
      return '<div class="cont">' + REGION_EMOJI[r] + ' ' + r + ' · ' + done + ' / ' + all.length + (done === all.length ? ' 🏆' : '') +
        '<div class="bar"><i style="width:' + (done / all.length * 100) + '%"></i></div></div>';
    }).join('');
    const stamps = state.visited.slice().reverse().map(function (id) {
      const c = byId[id];
      return '<div class="stampx">' + flagHtml(c.iso) + esc(c.name) + '</div>';
    });
    $('pp-stamps').innerHTML = stamps.join('');
    $('passport').hidden = false;
  }
  $('passport-btn').addEventListener('click', openPassport);
  $('passport-close').addEventListener('click', function () { $('passport').hidden = true; });
  $('passport').addEventListener('click', function (e) { if (e.target === $('passport')) $('passport').hidden = true; });

  // ---------------------------------------------------------------------------
  // Pornirea
  // ---------------------------------------------------------------------------
  if (hadSave) {
    $('start-btn').textContent = 'Keep flying from ' + byId[state.current].name + ' 🛩️';
    $('new-btn').hidden = false;
  }
  function begin() {
    initAudio();
    $('start').hidden = true;
    layoutMap(); renderAll(); zoomHome(0);
    speak(hadSave ? 'Welcome back, pilot! Where do we fly today?' : 'Hello pilot! We start in Lisbon, the capital of Portugal. Pick a capital and let\'s fly!');
  }
  $('start-btn').addEventListener('click', begin);
  $('new-btn').addEventListener('click', function () {
    if (!confirm('Start a new trip from Lisbon? Your stamps and coins will be cleared.')) return;
    state = freshState(); hadSave = false; save(); begin();
  });
  let resizeT = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () { if (G) resizeSky(); if ($('start').hidden) { layoutMap(); zoomHome(0); } }, 120);
  });
  layoutMap(); renderAll();
})();
