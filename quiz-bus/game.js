{
const $ = id => document.getElementById(id), main = $("main"), scene = $("scene");
const ROUND = 10;
const MIX = { id: "mix", no: 100, name: "Mystery Tour", topics: "One question from every subject", color: "#d6202a" };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- saved progress (this browser only) ---------- */
let save = { best: {}, seen: {}, sound: true };
try { save = { ...save, ...JSON.parse(localStorage.getItem("quiz-bus") || "{}") }; } catch {}
const store = () => { try { localStorage.setItem("quiz-bus", JSON.stringify(save)); } catch {} };

/* ---------- sound ---------- */
let audio;
function play(notes) {
  if (!save.sound) return;
  try {
    audio ||= new AudioContext();
    audio.resume();
    notes.forEach(([freq, at, len]) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
      o.type = "triangle"; o.frequency.value = freq;
      g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
    });
  } catch {}
}
const DING = [[880, 0, .25], [1175, .12, .4]], THUD = [[220, 0, .2], [175, .15, .35]], FANFARE = [[523, 0, .2], [659, .15, .2], [784, .3, .2], [1047, .45, .6]];
const soundLabel = () => { $("sound").textContent = save.sound ? "Sound on" : "Sound off"; $("sound").setAttribute("aria-pressed", save.sound); };
$("sound").onclick = () => { save.sound = !save.sound; store(); soundLabel(); play(DING); };

/* ---------- picture ---------- */
const KIDS = [["Poppy","#f2c19b","#a8431b"],["Kofi","#7a4a2b","#1f1512"],["Aisha","#c68a5c","#2a1a14"],["Oliver","#f7d3b5","#e6b84a"],["Mei","#f0c9a0","#17131a"],["Dylan","#f4c6a8","#7b4a22"],["Priya","#b0743f","#1c1310"],["Alfie","#f9d9c0","#d9661f"],["Zara","#8c5632","#33201a"],["Leo","#eebb92","#4a2d1a"]];
const SEATS = [...[0,1,2,3,4,5].map(i => [418 + i * 61, 148]), ...[0,1,2,3].map(i => [476 + i * 61, 262])];
const rects = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const tree = (x, s = 1) => `<g transform="translate(${x} 338) scale(${s})"><path d="M-6 0V-50H6V0Z" fill="#7a5230"/><circle cy="-76" r="38" fill="var(--near)"/><circle cx="-14" cy="-88" r="20" fill="var(--mid)"/></g>`;
function drawScene() {
  const seat = ([x, y], i) => `<clipPath id="w${i}"><rect x="${x}" y="${y}" width="52" height="46" rx="6"/></clipPath><rect x="${x}" y="${y}" width="52" height="46" rx="6" fill="var(--glass)"/>
    <g clip-path="url(#w${i})"><g class="kid" id="kid${i}"><path d="M${x + 6} ${y + 50}q20-22 40 0z" fill="${["#1d5fc4","#187a3e","#f0a500"][i % 3]}"/><circle cx="${x + 26}" cy="${y + 20}" r="15" fill="${KIDS[i][2]}"/>${i % 2 ? "" : `<circle cx="${x + 11}" cy="${y + 28}" r="6" fill="${KIDS[i][2]}"/><circle cx="${x + 41}" cy="${y + 28}" r="6" fill="${KIDS[i][2]}"/>`}<circle cx="${x + 26}" cy="${y + 25}" r="12.5" fill="${KIDS[i][1]}"/><circle cx="${x + 22}" cy="${y + 24}" r="1.8"/><circle cx="${x + 31}" cy="${y + 24}" r="1.8"/><path d="M${x + 21} ${y + 29}q5.500 5 11 0" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></g></g>`;
  const wheel = x => `<circle cx="${x}" cy="352" r="31" fill="#17171a"/><g class="wheel"><circle cx="${x}" cy="352" r="17" fill="#c9ced4"/>${rects(5, i => `<circle cx="${x + 10 * Math.cos(i * 1.2566)}" cy="${352 + 10 * Math.sin(i * 1.2566)}" r="2.600" fill="#555"/>`)}</g>`;
  scene.innerHTML = `
  <circle cx="930" cy="70" r="42" fill="var(--sun)"/>
  <g fill="var(--cloud)"><path d="M210 92a26 26 0 0 1 48-16 32 32 0 0 1 58 10 20 20 0 0 1 4 40H214a18 18 0 0 1-4-34z"/><path d="M985 128a20 20 0 0 1 38-12 26 26 0 0 1 46 8 16 16 0 0 1 3 32H988a14 14 0 0 1-3-28z"/></g>
  <g class="far"><path fill="var(--far)" d="M-300 420V235Q-150 190 0 245T330 245T700 225T1040 250T1400 215T1800 250T2200 235V420Z"/></g>
  <g class="land">
    <path fill="var(--mid)" d="M-320 420V290Q-150 275 0 295T420 305T900 300T1400 290T1900 310T2400 290T3500 300V420Z"/>
    <!-- London Eye -->
    <g transform="translate(345 200)" fill="none" stroke="var(--white)"><path d="M0 0L-44 138M0 0L44 138" stroke-width="8"/><circle r="104" stroke-width="7"/><circle r="92" stroke-width="2"/>${rects(8, i => `<path d="M0-104V104" stroke-width="2" transform="rotate(${i * 22.5})"/>`)}<g fill="#d6202a" stroke="none">${rects(16, i => `<circle cy="-112" r="8" transform="rotate(${i * 22.5})"/>`)}</g></g>
    <!-- Elizabeth Tower -->
    <g transform="translate(160 338)"><path d="M-32 0V-226H32V0Z" fill="var(--stone)"/><path d="M10 0V-226H32V0Z" fill="var(--stone2)"/><path d="M-38-168H38V-236H-38Z" fill="var(--stone)"/><path d="M16-168H38V-236H16Z" fill="var(--stone2)"/><path d="M-38-236L-14-276H14L38-236Z" fill="var(--roof)"/><path d="M-14-276H14V-292H-14Z" fill="var(--stone2)"/><path d="M-16-292L0-334L16-292Z" fill="var(--roof)"/><circle cy="-202" r="24" fill="#fffbe8" stroke="#1d1a16" stroke-width="4"/><path d="M0-202V-218M0-202L11-196" stroke="#1d1a16" stroke-width="4" stroke-linecap="round"/>${rects(4, i => `<path d="M-16 ${-20 - i * 36}v-20M0 ${-20 - i * 36}v-20M16 ${-20 - i * 36}v-20" stroke="var(--roof)" stroke-width="5"/>`)}</g>
    <!-- Tower Bridge -->
    <g transform="translate(980 338)"><path d="M-170-60Q-70-70-60-150M240-60Q150-70 130-150" fill="none" stroke="#3f8fc0" stroke-width="7"/><path d="M-170-58H240V-38H-170Z" fill="#3f8fc0"/><path d="M-30-170H100V-152H-30ZM-30-140H100V-130H-30Z" fill="#3f8fc0"/>${[-50, 120].map(x => `<g transform="translate(${x})"><path d="M-28 0V-196H28V0Z" fill="var(--stone)"/><path d="M8 0V-196H28V0Z" fill="var(--stone2)"/><path d="M-32-196L0-262L32-196Z" fill="var(--roof)"/><path d="M-12-64V-90a12 12 0 0 1 24 0V-64Z" fill="var(--roof)"/><path d="M-10-112v-22M8-112v-22M-10-150v-22M8-150v-22" stroke="var(--roof)" stroke-width="7"/></g>`).join("")}</g>
    ${tree(-230)}${tree(-165, .75)}${tree(20, .9)}${tree(560, .9)}${tree(1290)}${tree(1345, .75)}
    <!-- Stonehenge -->
    <g transform="translate(1530 338)" fill="var(--stone2)"><path d="M-130 0l6-92h30l5 92zM-62 0l4-94h32l4 94z"/><path d="M-134-90l4-22h112l2 22z" fill="var(--stone)"/><path d="M20 0l6-104h34l4 104zM96 0l5-102h32l6 102z"/><path d="M14-102l4-24h124l3 24z" fill="var(--stone)"/><path d="M176 0l6-66 30-6 8 72z"/></g>
    <!-- Castle on a crag -->
    <g transform="translate(1990 338)"><path d="M-190 0L-130-76L-70-96H110L150-50L210 0Z" fill="var(--roof)"/><path d="M-100-92V-170H-84V-158H-68V-170H-52V-158H-36V-170H-20V-130H40V-200H56V-188H72V-200H88V-188H104V-200H120V-92Z" fill="var(--stone)"/><path d="M88-92V-188H104V-200H120V-92Z" fill="var(--stone2)"/><path d="M-4-92V-108a14 14 0 0 1 28 0V-92ZM-66-122v-20h10v20zM74-140v-24h10v24z" fill="var(--roof)"/><path d="M80-200V-250" stroke="#1d1a16" stroke-width="4"/><path d="M82-250h50v30H82z" fill="#1d5fc4"/><path d="M82-250l50 30m0-30l-50 30" stroke="#fff" stroke-width="5"/></g>
    ${tree(1740, .8)}${tree(2260)}
    <!-- Seaside -->
    <path d="M2380 420V318H3500V420Z" fill="#3f9fc8"/><path d="M2330 420Q2420 300 2560 310T2760 345V420Z" fill="var(--stone)"/>
    <g transform="translate(2530 320)"><path d="M-28 0L-18-170H18L28 0Z" fill="var(--white)"/><path d="M-26-36L-23-80H23L26-36ZM-20.500-124L-18-164H18L20.500-124Z" fill="#d6202a"/><path d="M-24-170H24V-178H-24Z" fill="#1d1a16"/><path d="M-14-178V-206H14V-178Z" fill="#ffe45c"/><path d="M-20-206L0-230L20-206Z" fill="#d6202a"/></g>
    <g transform="translate(2900 322)"><path d="M-60 0H60L44 22H-46Z" fill="#8a4b12"/><path d="M0-4V-110L52-4Z" fill="var(--white)"/><path d="M-6-4V-86L-42-4Z" fill="#d6202a"/></g>
  </g>
  <path d="M-300 338H1500V420H-300Z" fill="var(--road)"/><path d="M-300 334H1500V344H-300Z" fill="var(--stone2)"/>
  <g class="land"><path d="M-320 402H3500" stroke="#fff" stroke-width="6" stroke-dasharray="56 44"/></g>
  <ellipse cx="596" cy="382" rx="215" ry="9" fill="#000" opacity=".35"/>
  <g id="bus">
    <path d="M398 354V150Q398 126 422 126H760Q786 126 790 150L802 250V354Z" fill="#d6202a"/>
    <path d="M398 354V330H802V354Z" fill="#a31019"/><path d="M402 136Q410 126 422 126H760Q774 126 782 134Z" fill="#ef5a55"/>
    <path d="M398 204H796L798 218H398Z" fill="#fff4dc"/>
    ${SEATS.map(seat).join("")}
    <rect x="410" y="256" width="52" height="86" rx="4" fill="var(--glass)" stroke="#a31019" stroke-width="4"/><path d="M436 256V342" stroke="#a31019" stroke-width="4"/>
    <path d="M732 262H785L791 312H732Z" fill="var(--glass)"/>
    <g id="driver"><path d="M739 312q20-16 40 0z" fill="#1d3a6b"/><path d="M744 284l3-20 12 12zM775 284l-3-20-12 12z" fill="#c66a1e"/><circle cx="759" cy="289" r="15" fill="#e88a33"/><path d="M748 295q11-16 22 0q-5 10-11 10t-11-10z" fill="#fff"/><circle cx="753" cy="287" r="2"/><circle cx="765" cy="287" r="2"/><ellipse cx="759" cy="294" rx="3.500" ry="2.500"/><path d="M745 278q14-16 28 0z" fill="#1d3a6b"/></g>
    <rect x="476" y="222" width="235" height="32" rx="5" fill="#17171a"/><text id="blind" x="593" y="245" text-anchor="middle" font-family="Lexend,Verdana,sans-serif" font-weight="600" font-size="20" fill="#ffe45c"></text>
    <circle cx="793" cy="332" r="7" fill="#fff3b0"/><path d="M392 318h8v18h-8z" fill="#ffb020"/>
    ${wheel(482)}${wheel(722)}
  </g>`;
}
const setBus = (step, log, blind) => {
  scene.style.setProperty("--p", step);
  let n = 0; log.forEach(ok => n += ok);
  KIDS.forEach((_, i) => $("kid" + i).classList.toggle("in", i < n));
  $("blind").textContent = blind;
};

/* ---------- game ---------- */
let S = null; // {id, qs:[[subjectIndex, questionIndex, [option order]]], i, log:[bool], picked:null|n, hid:[], halfUsed, over}
const routeOf = id => SUBJECTS.find(s => s.id === id) || MIX;
const starsFor = n => n >= 9 ? 3 : n >= 7 ? 2 : n >= 5 ? 1 : 0;
const stars = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${i < n ? "on" : ""}" d="M12 2l3 6.600 7.200.8-5.400 4.800 1.500 7.100L12 17.700 5.700 21.300l1.500-7.100L1.800 9.400 9 8.600z"/></svg>`).join("")}</span>`;

// Picks n questions of one level. Questions this child has not seen yet come first;
// once a level is used up, it starts again.
function pick(si, level, n) {
  const sub = SUBJECTS[si], all = sub.questions.map((_, i) => i).filter(i => sub.levels[i] === level);
  let seen = save.seen[sub.id] || [];
  let got = shuffle(all.filter(i => !seen.includes(i))).slice(0, n);
  if (got.length < n) { got = got.concat(shuffle(all.filter(i => !got.includes(i))).slice(0, n - got.length)); seen = seen.filter(i => !all.includes(i)); }
  save.seen[sub.id] = [...new Set([...seen, ...got])];
  return got.map(q => [si, q, shuffle([0, 1, 2, 3])]);
}
const LEVELS = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2]; // each round goes from easy to hard
function start(id) {
  const si = SUBJECTS.findIndex(s => s.id === id);
  const mixed = shuffle(SUBJECTS.map((_, i) => i));
  const qs = LEVELS.flatMap((level, i) => pick(si < 0 ? mixed[i] : si, level, 1));
  store();
  S = { id, qs, i: 0, log: [], picked: null, hid: [], halfUsed: false, over: false };
  render(); scrollTo(0, 0);
}
function render() {
  const playing = !!S;
  document.body.classList.toggle("playing", playing);
  $("title").hidden = playing; $("bar").hidden = !playing;
  if (!S) return home();
  S.over ? end() : question();
}
function home() {
  setBus(0, KIDS.map((_, i) => i < 3), "All aboard!");
  main.innerHTML = `<div id="routes">${[MIX, ...SUBJECTS].map(s => {
    const b = save.best[s.id];
    return `<button type="button" class="route ${s === MIX ? "mix" : ""}" data-id="${s.id}" style="--c:${s.color}"><i>${s.no}</i><b>${esc(s.name)}</b><span>${esc(s.topics)}</span><em>${b == null ? "Not tried yet" : `${stars(starsFor(b))} ${b}/10`}</em></button>`;
  }).join("")}</div>`;
}
const current = () => { const [si, qi, order] = S.qs[S.i]; return { sub: SUBJECTS[si], q: SUBJECTS[si].questions[qi], order }; };
function question() {
  const { sub, q, order } = current(), r = routeOf(S.id), done = S.picked !== null;
  const score = S.log.filter(Boolean).length;
  setBus(S.i + (done ? 1 : 0), S.log, `${r.no}  ${r.name}`);
  $("count").textContent = `Question ${S.i + 1} of ${ROUND} · ${score} on board`;
  const good = done && S.picked === 0;
  main.innerHTML = `<section id="play" style="--c:${sub.color}">
    <h2 id="q" tabindex="-1"><small>${esc(sub.name)}</small>${esc(q[0])}</h2>
    <div id="answers">${order.map((o, n) => {
      const cls = done ? (o === 0 ? "right" : o === S.picked ? "wrong" : "dim") : S.hid.includes(o) ? "dim" : "";
      return `<button type="button" class="ans ${cls}" data-o="${o}" ${done || S.hid.includes(o) ? "disabled" : ""}><i>${done && o === 0 ? "✓" : done && o === S.picked ? "✕" : "ABCD"[n]}</i><span>${esc(q[o + 1])}</span></button>`;
    }).join("")}</div>
    <div id="foot"><p id="say" role="status">${done ? `<b>${good ? `Correct! ${KIDS[score - 1][0]} gets on the bus.` : `Not quite. The answer is: ${esc(q[1])}`}</b>${esc(q[5])}` : ""}</p>
    ${done ? `<button type="button" class="go" id="next">${S.i + 1 < ROUND ? "Next stop" : "See my score"}</button>` : `<button type="button" id="half" ${S.halfUsed ? "disabled" : ""}>${S.halfUsed ? "Help used" : "Help: remove 2 wrong answers"}</button>`}</div>
  </section>`;
  (done ? $("next") : $("q")).focus({ preventScroll: !done });
}
function answer(o) {
  if (!S || S.over || S.picked !== null || S.hid.includes(o)) return;
  S.picked = o; S.log.push(o === 0);
  play(o === 0 ? DING : THUD);
  question();
}
function next() {
  if (S.i + 1 < ROUND) { S.i++; S.picked = null; S.hid = []; }
  else {
    S.over = true;
    const n = S.log.filter(Boolean).length;
    save.best[S.id] = Math.max(save.best[S.id] ?? 0, n); store();
    play(FANFARE);
  }
  render(); scrollTo(0, 0);
}
function end() {
  const n = S.log.filter(Boolean).length, r = routeOf(S.id), st = starsFor(n);
  setBus(ROUND, S.log, `${r.no}  ${r.name}`);
  $("count").textContent = r.name;
  const missed = S.qs.filter((_, i) => !S.log[i]).map(([si, qi]) => SUBJECTS[si].questions[qi]);
  main.innerHTML = `<section id="end"><h2 tabindex="-1">${n} out of ${ROUND} on board</h2>${stars(st)}
    <p>${["Good try. Read the answers below, then have another go.", "Good start. Get 7 right for two stars.", "Great driving! Get 9 right for three stars.", n === 10 ? "A full bus! You got every question right." : "Brilliant! That is three stars."][st]}</p>
    <div id="acts"><button type="button" class="go" id="again">Play this route again</button><button type="button" id="pickroute">Choose another route</button></div>
    ${missed.length ? `<h3>Answers to remember</h3><ul>${missed.map(q => `<li>${esc(q[0])}<b>${esc(q[1])}</b>${esc(q[5])}</li>`).join("")}</ul>` : ""}</section>`;
  main.querySelector("h2").focus({ preventScroll: true });
}
const goHome = () => { S = null; render(); scrollTo(0, 0); };
$("quit").onclick = goHome;
main.onclick = e => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  if (b.dataset.id) start(b.dataset.id);
  else if (b.dataset.o) answer(+b.dataset.o);
  else if (b.id === "next") next();
  else if (b.id === "again") start(S.id);
  else if (b.id === "pickroute") goHome();
  else if (b.id === "half") { S.halfUsed = true; S.hid = shuffle([1, 2, 3]).slice(0, 2); question(); }
};
addEventListener("keydown", e => {
  if (!S || S.over || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = "1234".includes(e.key) ? +e.key - 1 : "abcd".indexOf(e.key.toLowerCase());
  if (n >= 0 && n < 4) answer(current().order[n]);
});

drawScene(); soundLabel();
// Keep a round in progress if the hosted page is updated while someone is playing.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ S }));
const boot = d => { S = d?.S ?? null; render(); };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
