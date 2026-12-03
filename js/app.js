import { buildTimeline, markTimeline, markEvents, clearTimeline } from './timeline.js';
import { drawWall } from './spiral.js';
import { glyph, fitGlyphs } from './glyphs.js';
import { renderAdmin } from './admin.js';
import { initEote, routeEote, eoteIndex, eoteCaptures } from './eote.js';
import { startSky, startLoop, startGate, store } from './fx.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uniq = (a) => [...new Set(a)];
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Restart a CSS animation that hangs off a class.
const replay = (el, cls) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

const lore = await (await fetch('data/lore.json')).json();

/* ---------- registry ---------- */
const E = {};
lore.nomai.forEach((n) => (E[n.id] = { ...n, type: 'nomai' }));
lore.places.forEach((p) => (E[p.id] = { ...p, type: 'place' }));
lore.endeavours.forEach((p) => (E[p.id] = { ...p, type: 'project' }));
const W = Object.fromEntries(lore.walls.map((w) => [w.id, w]));
const placeRank = Object.fromEntries(lore.places.map((p, i) => [p.id, i]));
const body = (code) => lore.bodies[code] || lore.bodies.XX;
const pip = (code) => `<i class="pip" style="background:var(--c-${code.toLowerCase()})"></i>`;
const link = (id, label) => `<a class="lk" href="#${id}">${esc(label || E[id]?.name || W[id]?.title)}</a>`;
// A symbol in a glowing ring, in the colour of its world or project.
const framed = (id, color, cls = '') => `<span class="frame ${cls}" style="color:${color}">${glyph(id)}</span>`;
const worldGlyph = (code, cls) => framed(body(code).art || 'elsewhere', `var(--c-${code.toLowerCase()})`, cls);
const projectGlyph = (id, cls) => framed(id, E[id]?.color || 'var(--nomai)', cls);
const speakers = (w) => uniq(w.blocks.map((b) => b.who).filter(Boolean));
const peopleOf = (ws) => uniq(ws.flatMap(speakers));
const have = (w) => w.blocks.filter((b) => b.shots).length;
const whoName = (b) => (b.who ? E[b.who].name : b.label ? b.label[0] + b.label.slice(1).toLowerCase() : 'Unsigned');

function wallsOf(e) {
  let ws;
  if (e.type === 'nomai') ws = lore.walls.filter((w) => w.blocks.some((b) => b.who === e.id));
  else if (e.type === 'place') ws = lore.walls.filter((w) => w.places.includes(e.id));
  else ws = lore.walls.filter((w) => w.endeavours.includes(e.id));
  return ws.sort((a, b) => (placeRank[a.places[0]] ?? 99) - (placeRank[b.places[0]] ?? 99) || b.blocks.length - a.blocks.length);
}

/* ---------- state ---------- */
let cur = null, curWalls = [], wall = null, lines = [], lineAt = 0, showAll = false;
const seen = new Set(store.get('ol-seen', []));
const totalLines = lore.walls.reduce((n, w) => n + (w.places[0] === 'unknown' ? 0 : w.blocks.length), 0);
const key = (w, b) => `${w.id}:${b.id}`;
const wallRead = (w) => w.blocks.some((b) => seen.has(key(w, b)));
const progress = () => ($('#prog').textContent = `${seen.size} of ${totalLines} lines read`);

/* ---------- dossier (left) ---------- */
const CAP = 12; // walls listed before "Show all"
const wallRow = (w, i, cls = '') =>
  `<li class="${cls}" style="--i:${Math.min(i, 14)}"><button type="button" data-w="${w.id}" class="${wallRead(w) ? 'read' : ''}${w === wall ? ' sel' : ''}">${esc(w.title)}` +
  `<small>${cur.type === 'place' ? '' : esc(E[w.places[0]]?.name || '') + ' · '}<b>${have(w)}/${w.blocks.length}</b></small></button></li>`;

function renderDossier() {
  const e = cur, ws = curWalls;
  const ppl = peopleOf(ws).filter((i) => i !== e.id);
  const list = (ids) => (ids.length ? ids.map((i) => link(i)).join(' · ') : '');
  const row = (label, html) => (html ? `<dt>${label}</dt><dd>${html}</dd>` : '');
  let eyebrow, picture = '', rows = '';
  if (e.type === 'nomai') {
    eyebrow = `${pip(e.body)}Nomai · ${e.speaks ? lore.generations[e.gen] : 'only mentioned by others'} · ${esc(body(e.body).name)}`;
    picture = worldGlyph(e.body, 'emblem');
    const bonds = lore.bonds.filter((b) => b.a === e.id || b.b === e.id).map((b) => (b.a === e.id ? `${esc(b.aLabel)} ${link(b.b)}` : `${esc(b.bLabel)} ${link(b.a)}`));
    rows += row('Related to', bonds.join(' · '));
    rows += row('Wrote at', list(uniq(ws.flatMap((w) => w.places)).filter((p) => p !== 'unknown')));
    rows += row('Projects', list(uniq(ws.flatMap((w) => w.endeavours))));
    rows += row('Appears with', list(ppl));
    const named = lore.walls.filter((w) => w.mentions.includes(e.id));
    rows += row('Mentioned in', named.map((w) => link(w.id, w.title)).join(' · '));
  } else if (e.type === 'place') {
    eyebrow = `${pip(e.body)}Place · ${esc(body(e.body).name)}`;
    picture = worldGlyph(e.body, 'emblem');
    rows += row('Who wrote here', list(ppl));
    rows += row('Projects', list(uniq(ws.flatMap((w) => w.endeavours))));
  } else {
    eyebrow = 'Project';
    picture = projectGlyph(e.id, 'emblem');
    rows += row('Who was involved', list(ppl));
    rows += row('Where', list(uniq(ws.flatMap((w) => w.places)).filter((p) => p !== 'unknown')));
  }
  const cap = CAP, shown = showAll ? ws : ws.slice(0, cap);
  $('#dossier').innerHTML = `${picture}<p class="eyebrow">${eyebrow}</p><h2>${esc(e.name)}</h2>` +
    (e.role ? `<p class="role">${esc(e.role)}</p>` : '') + `<p class="blurb">${esc(e.blurb)}</p><dl>${rows}</dl>` +
    (ws.length
      ? `<h3>Walls · ${ws.length}</h3><ul class="tlist">${shown.map((w, i) => wallRow(w, i)).join('')}</ul>` +
        (ws.length > cap && !showAll ? `<button class="more" type="button" id="more">Show all ${ws.length} walls</button>` : '')
      : `<h3>Walls</h3><p class="blurb">${e.type === 'nomai' ? `${esc(e.name)} never writes anything in the game. Other Nomai mention them.` : 'Nothing here yet.'}</p>`);
  fitGlyphs($('#dossier'));
}

/* ---------- wall (right) ---------- */
function renderWall() {
  const box = $('#wall');
  if (!wall) { box.innerHTML = ''; return; }
  const pl = E[wall.places[0]];
  const where = wall.places.map((p) => link(p)).join(' and ');
  box.innerHTML = `<p class="eyebrow">${pip(pl.body)}${where}</p><h3 class="wtitle">${esc(wall.title)}</h3>` +
    `<p class="wsum${wall.summary ? '' : ' none'}">${esc(wall.summary || 'No summary written yet.')}</p>` +
    `<svg id="sp" role="group" aria-label="The lines on this wall"></svg><p id="spcap"></p>` +
    `<div class="line"><div class="line-head"><button type="button" id="prev">Previous</button><span id="lhead"></span><button type="button" id="next">Next</button></div><div id="lbody"></div><p class="line-foot" id="lfoot"></p></div>`;
  lines = drawWall($('#sp'), wall, (b, i) => esc(`Line ${i + 1}, ${whoName(b)}`));
  markEvents($('#tl'), [cur.id, wall.id]);
  const firstWith = lines.findIndex((b) => b.shots);
  showLine(firstWith < 0 ? 0 : firstWith);
}

function showLine(i) {
  lineAt = i;
  const b = lines[i];
  if (b.shots) { seen.add(key(wall, b)); store.set('ol-seen', [...seen]); progress(); }
  $$('#sp .bl').forEach((g, j) => {
    g.classList.toggle('sel', j === i);
    g.classList.toggle('seen', seen.has(key(wall, lines[j])));
  });
  $('#lhead').innerHTML = `Line ${i + 1} of ${lines.length} · <b>${esc(whoName(b))}</b>`;
  $('#spcap').textContent = lines.length > 1 ? 'Each curl is one line. Replies branch off the line they answer.' : '';
  if (b.shots) {
    $('#lbody').innerHTML = `<button type="button" class="crop" style="background-image:url('img/shots/${b.shots[0]}.jpg')" data-full="img/shots/${b.shots[0]}.jpg" aria-label="Open the full screenshot of this line"></button>`;
    $('#lfoot').textContent = 'This is the line as it appears in the game. Click it for the full screenshot.';
  } else {
    $('#lbody').innerHTML = `<div class="nocrop">No screenshot of this line yet.</div>`;
    $('#lfoot').innerHTML = `It's on the list in <a class="lk" href="#admin">logbook progress</a>.`;
  }
  replay($('#lbody'), 'tune');
  $$('.tlist button').forEach((btn) => { if (btn.dataset.w === wall.id) btn.classList.add('read'); });
}

/* ---------- selection and routing ---------- */
function pickWall(w, scroll) {
  wall = w;
  $$('.tlist button').forEach((b) => b.classList.toggle('sel', b.dataset.w === w.id));
  renderWall();
  replay($('#wall'), 'entering');
  if (scroll && matchMedia('(max-width:900px)').matches) $('#wall').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
}

let turn = 0; // so a slow fade-out can't finish on top of a newer click

// The site has two sides, the base game and Echoes of the Eye. `view` says which is on
// screen: one of them, or 'all' for both together. The logbook page sits outside that.
const isEote = (id) => id === 'eote' || id.startsWith('eote-');
let view = 'base';
function setMode(m) {
  const admin = m === 'admin';
  // Following a link to the other side switches sides, unless both are already showing.
  if (!admin && view !== 'all') view = m;
  const was = document.body.dataset.mode;
  document.body.dataset.mode = view;
  $('#view-main').hidden = admin || view === 'eote';
  $('#view-eote').hidden = admin || view === 'base';
  $('#all-top').hidden = admin || view !== 'all';
  $('#view-admin').hidden = !admin;
  $$('.modes a').forEach((a) => a.setAttribute('aria-current', a.dataset.mode === view ? 'page' : 'false'));
  if (!admin && was !== view) syncTabs();
}
// Each side has its own tabs and the unified page has a third set, all sharing the same
// six panels. When the side changes, show the panels that side's selected tab expects.
function syncTabs() {
  if (view === 'all') return showAllTab($('#all-top [aria-selected=true]'));
  $('#all-link').hidden = true;
  showTab($(`#view-${view === 'base' ? 'main' : 'eote'} .tabs [aria-selected=true]`));
}
function clearBase(first, quiet) {
  const entry = $('#entry'), mine = ++turn;
  cur = null; wall = null; curWalls = [];
  setMode('base');
  if (!entry.hidden && !first && !calm()) {
    entry.classList.add('leaving');
    wait(180).then(() => { if (mine === turn) { entry.hidden = true; entry.classList.remove('leaving'); } });
  } else entry.hidden = true;
  clearTimeline($('#tl'));
  $$('.atlas a').forEach((a) => a.classList.remove('on'));
  if (quiet) return;
  document.title = 'Outer Archive';
  if (!first) scrollTo({ top: 0 });
}

async function select(id, opts = {}) {
  let w = null, e = E[id];
  if (W[id]) {
    w = W[id];
    e = cur && wallsOf(cur).includes(w) ? cur : E[speakers(w)[0]] || E[w.places[0]];
  }
  if (!e) return;
  const entry = $('#entry'), mine = ++turn;
  setMode('base');
  // Same page, different wall: only the wall changes. Otherwise the old page drops away first.
  const samePage = e === cur && !entry.hidden;
  if (!entry.hidden && !samePage && !calm()) {
    entry.classList.add('leaving');
    await wait(150);
    if (mine !== turn) return;
  }
  entry.classList.remove('leaving');
  entry.hidden = false;
  if (e !== cur) showAll = false;
  cur = e; curWalls = wallsOf(e);
  if (w && curWalls.indexOf(w) >= 12) showAll = true;
  wall = w || curWalls.find((x) => x.blocks.length > 1 && !wallRead(x)) || curWalls[0] || null;
  markTimeline($('#tl'), lore, e, peopleOf(curWalls));
  renderDossier(); renderWall();
  replay(samePage ? $('#wall') : entry, 'entering');
  $$('.atlas a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.id));
  document.title = `${e.name} · Outer Archive`;
  if (opts.scroll) {
    const r = $('#entry').getBoundingClientRect();
    if (r.top > innerHeight * 0.6 || r.top < 0) scrollTo({ top: scrollY + r.top - innerHeight * 0.28, behavior: calm() ? 'auto' : 'smooth' });
  }
}

function route(first) {
  const id = location.hash.slice(1);
  if (id === 'admin') {
    turn++;
    setMode('admin');
    // The expansion's list names its reels, so it only shows once that warning has been accepted.
    renderAdmin($('#view-admin'), lore, { E, body, pip, esc, whoName }, store.get('ol-gate-eote', 0) === 1 ? eoteCaptures(lore) : null);
    document.title = 'Logbook progress · Outer Archive';
    scrollTo(0, 0);
  } else if (id === 'all') {
    // Both sides together, nothing picked on either.
    view = 'all';
    clearBase(first, true);
    routeEote('eote', first);
    document.title = 'The whole story · Outer Archive';
    if (!first) scrollTo({ top: 0 });
  } else if (isEote(id)) {
    if (id === 'eote') view = 'eote';
    if (view === 'all') clearBase(true, true); // one detail panel at a time
    turn++;
    setMode('eote');
    routeEote(id, first);
  } else if (E[id] || W[id]) {
    if (view === 'all') routeEote('eote', true);
    select(id, { scroll: !first });
  } else {
    // Nothing picked yet: show the timeline and keep the detail panel out of the way.
    view = 'base';
    clearBase(first);
  }
}
const go = (id) => { if (location.hash === '#' + id) route(false); else location.hash = id; };
addEventListener('hashchange', () => route(false));

$('#dossier').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-w]');
  if (b) return pickWall(W[b.dataset.w], true);
  if (ev.target.id === 'more') {
    // Add the rest under the ones already showing. Nothing above them moves or redraws.
    showAll = true;
    $('#dossier .tlist').insertAdjacentHTML('beforeend', curWalls.slice(CAP).map((w, i) => wallRow(w, i, 'added')).join(''));
    ev.target.remove();
  }
});
$('#wall').addEventListener('click', (ev) => {
  const g = ev.target.closest('.bl');
  if (g) return showLine(+g.dataset.i);
  if (ev.target.id === 'prev') return showLine((lineAt - 1 + lines.length) % lines.length);
  if (ev.target.id === 'next') return showLine((lineAt + 1) % lines.length);
  const crop = ev.target.closest('.crop');
  if (crop) openShot(crop.dataset.full);
});
$('#wall').addEventListener('keydown', (ev) => {
  const g = ev.target.closest('.bl');
  if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); showLine(+g.dataset.i); }
});
$('#wall').addEventListener('pointerover', (ev) => {
  const g = ev.target.closest('.bl');
  if (g) $('#spcap').textContent = `Line ${+g.dataset.i + 1} · ${whoName(lines[+g.dataset.i])}${lines[+g.dataset.i].shots ? '' : ' · no screenshot yet'}`;
});

/* ---------- lightbox ---------- */
const box = $('#lightbox');
export function openShot(src) { $('img', box).src = src; box.hidden = false; $('button', box).focus(); }
box.addEventListener('click', () => (box.hidden = true));
addEventListener('keydown', (ev) => { if (ev.key === 'Escape') box.hidden = true; });
$('#view-admin').addEventListener('click', (ev) => { const s = ev.target.closest('[data-full]'); if (s) openShot(s.dataset.full); });

/* ---------- atlas ---------- */
function buildAtlas() {
  $('#projects').innerHTML = lore.endeavours.map((p, i) => `<a class="card" href="#${p.id}" style="--i:${i}">${projectGlyph(p.id)}<span>${esc(p.name)}</span></a>`).join('');
  let n = 0;
  $('#places').innerHTML = Object.entries(lore.bodies).map(([code, b]) => {
    const ps = lore.places.filter((p) => p.body === code);
    if (!ps.length) return '';
    return `<div class="world" style="--i:${n++}">${worldGlyph(code)}<div><h3>${pip(code)}${esc(b.name)}</h3><ul>${ps.map((p) => `<li><a href="#${p.id}">${esc(p.name)}</a></li>`).join('')}</ul></div></div>`;
  }).join('');
}

/* ---------- tabs: three ways in, all opening the same detail panel below ---------- */
function showTab(tab) {
  if (typeof tab === 'string') tab = $('#t-' + tab);
  $$('[role=tab]', tab.parentElement).forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    $('#' + t.getAttribute('aria-controls')).hidden = !on;
  });
  const panel = $('#' + tab.getAttribute('aria-controls'));
  fitGlyphs(panel); // symbols can only be measured once their panel is on screen
  replay(panel, 'entering');
}
// On the unified page each tab shows two panels, the expansion's above the base game's.
const PAIRS = { timeline: ['p-e-story', 'p-timeline'], lists: ['p-e-reels', 'p-projects'], places: ['p-e-places', 'p-places'] };
function showAllTab(tab) {
  $$('[role=tab]', tab.parentElement).forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
  for (const [name, ids] of Object.entries(PAIRS)) {
    for (const id of ids) {
      const p = $('#' + id);
      p.hidden = name !== tab.dataset.pair;
      if (!p.hidden) { fitGlyphs(p); replay(p, 'entering'); }
    }
  }
  $('#all-link').hidden = tab.dataset.pair !== 'timeline';
}
const pickTab = (t) => (t.dataset.pair ? showAllTab(t) : showTab(t));
// Every row of tabs on the site is handled here.
document.addEventListener('click', (ev) => { const t = ev.target.closest('.tabs [role=tab]'); if (t) pickTab(t); });
document.addEventListener('keydown', (ev) => {
  const at = ev.target.closest?.('.tabs [role=tab]');
  if (!at || (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft')) return;
  const tabs = $$('[role=tab]', at.parentElement);
  const next = tabs[(tabs.indexOf(at) + (ev.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
  next.focus();
  pickTab(next);
});

/* ---------- search ---------- */
const q = $('#q'), hits = $('#hits');
const index = [
  ...Object.values(E).map((e) => ({ id: e.id, name: e.name, kind: e.type === 'nomai' ? 'Nomai' : e.type === 'place' ? body(e.body).name : 'Project' })),
  ...lore.walls.map((w) => ({ id: w.id, name: w.title, kind: 'Wall · ' + (E[w.places[0]]?.name || '') })),
];
q.addEventListener('input', () => {
  const v = q.value.trim().toLowerCase();
  if (!v) { hits.hidden = true; return; }
  // Each side only searches itself, so base game visitors never see expansion names.
  const pool = view === 'eote' ? eoteIndex() : view === 'all' ? [...index, ...eoteIndex()] : index;
  const m = pool.filter((x) => x.name.toLowerCase().includes(v)).slice(0, 9);
  hits.innerHTML = m.length ? m.map((x) => `<li><a href="#${x.id}">${esc(x.name)}<small>${esc(x.kind)}</small></a></li>`).join('') : '<li><a>Nothing found</a></li>';
  hits.hidden = false;
});
q.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') { const a = $('a[href]', hits); if (a) { go(a.getAttribute('href').slice(1)); hits.hidden = true; q.value = ''; } }
  if (ev.key === 'Escape') hits.hidden = true;
});
hits.addEventListener('click', () => { hits.hidden = true; q.value = ''; });
document.addEventListener('click', (ev) => { if (!ev.target.closest('.find')) hits.hidden = true; });

/* ---------- boot ---------- */
buildTimeline($('#tl'), lore, go);
buildAtlas();
progress();
startSky($('#sky'));
// When the loop ends you wake up back at the start. What you've read stays read.
startLoop($('#loop'), $('#nova'), () => {
  box.hidden = true;
  const home = view === 'all' ? 'all' : view === 'eote' ? 'eote' : 'top';
  if (view === 'all') showAllTab($('#all-top [data-pair=timeline]'));
  else showTab(home === 'eote' ? 'e-story' : 'timeline');
  if (location.hash.slice(1) !== home && !(home === 'top' && !location.hash)) location.hash = home;
  else route(false);
  scrollTo(0, 0);
});
initEote(lore, { go, openShot, replay, showTab });
startGate();
route(true);
// A direct link to a place or a project opens on its own tab.
if (cur?.type === 'place') showTab('places');
else if (cur?.type === 'project') showTab('projects');
