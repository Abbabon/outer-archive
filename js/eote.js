// Echoes of the Eye mode. The DLC has no Nomai writing, so instead of walls this
// collects slide reels and visions, the places they're found, and the order of events.
import { store } from './fx.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let D, h, cur = null, turn = 0;
const X = {}; // everything in the DLC by id
const link = (id) => `<a class="lk" href="#${id}">${esc(X[id].name)}</a>`;
const shotsOf = (e) => (e.shots || []).map((f) => `img/eote/${e.id.replace(/^eote-/, '')}/${f}`);

export function initEote(lore, helpers) {
  D = lore.eote; h = helpers;
  if (!D) return;
  D.beats.forEach((b, i) => (X['eote-' + b.id] = { ...b, id: 'eote-' + b.id, name: b.label, type: 'beat', n: i, reels: b.reels.map((r) => 'eote-' + r), places: b.places.map((p) => 'eote-' + p) }));
  D.places.forEach((p) => (X['eote-' + p.id] = { ...p, id: 'eote-' + p.id, type: 'place' }));
  D.reels.forEach((r) => (X['eote-' + r.id] = { ...r, id: 'eote-' + r.id, name: r.title, type: 'reel', place: 'eote-' + r.place }));
  buildStory(); buildReels(); buildPlaces();

  for (const id of ['#es', '#p-e-reels', '#p-e-places']) {
    $(id).addEventListener('click', (ev) => { const g = ev.target.closest('[data-id]'); if (g) { ev.preventDefault(); h.go(g.dataset.id); } });
    $(id).addEventListener('keydown', (ev) => { const g = ev.target.closest('[data-id]'); if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); h.go(g.dataset.id); } });
  }
  $('#e-shots').addEventListener('click', (ev) => { const b = ev.target.closest('[data-full]'); if (b) h.openShot(b.dataset.full); });
  $('#ge-yes').onclick = () => { store.set('ol-gate-eote', 1); closeGate(); routeEote(location.hash.slice(1), true); };
  $('#ge-no').onclick = () => { closeGate(); location.hash = 'top'; };
}

/** What search should look through while this mode is open. */
export const eoteIndex = () => Object.values(X).map((e) => ({ id: e.id, name: e.name, kind: e.type === 'beat' ? 'Story' : e.type === 'reel' ? e.kind : e.area }));

/* ---------- the three tabs ---------- */
function buildStory() {
  const n = D.beats.length, x0 = 70, x1 = 1250, mid = 125;
  const yAt = (x) => mid + 14 * Math.sin((x - 30) / 95);
  let river = '';
  for (let x = 30; x <= 1290; x += 6) river += (x === 30 ? 'M' : 'L') + x + ',' + yAt(x).toFixed(1);
  let s = `<path class="river glow" d="${river}"/><path class="river" pathLength="1" d="${river}"/>`;
  D.beats.forEach((b, i) => {
    const x = x0 + ((x1 - x0) * i) / (n - 1), up = i % 2 === 0;
    if (b.id === 'b-prisoner') {
      s += `<g class="cross" data-id="w-unnamed-2" tabindex="0" role="link" aria-label="This is the signal the Nomai heard. Opens the base game side." transform="translate(${x.toFixed(1)},${yAt(x).toFixed(1)})">` +
        `<line y1="14" y2="82"/><rect class="hit" x="-120" y="78" width="240" height="26" fill="transparent"/><text y="96">this is the signal the Nomai heard →</text></g>`;
    }
    s += `<g class="beat" data-id="eote-${b.id}" tabindex="0" role="link" aria-label="${i + 1}. ${esc(b.label)}" transform="translate(${x.toFixed(1)},${yAt(x).toFixed(1)})" style="--d:${(0.3 + i * 0.09).toFixed(2)}s">` +
      `<circle class="hit" r="26"/><circle class="halo" r="13"/><circle class="flame" r="5.5"/><line class="stem" y1="${up ? -12 : 12}" y2="${up ? -30 : 30}"/>` +
      `<text y="${up ? -38 : 48}">${esc(b.label)}</text><text class="num" y="${up ? 26 : -18}">${i + 1}</text></g>`;
  });
  const svg = $('#es');
  svg.setAttribute('viewBox', '0 0 1320 250');
  svg.innerHTML = s;
}

const card = (e, i, top, bottom) => `<a class="ecard" href="#${e.id}" data-id="${e.id}" style="--i:${i}">${top ? `<small>${esc(top)}</small>` : ''}<b>${esc(e.name)}</b><i>${esc(bottom)}</i></a>`;
const count = (e) => { const n = (e.shots || []).length; return n ? `${n} capture${n === 1 ? '' : 's'}` : 'no captures yet'; };

function buildReels() {
  let i = 0;
  $('#p-e-reels').innerHTML = `<h2 class="part">Reels and visions from the Stranger</h2>` + D.areas.map((area) => {
    const rs = Object.values(X).filter((e) => e.type === 'reel' && X[e.place].area === area);
    return rs.length ? `<div class="egroup"><h3>${esc(area)}</h3><div class="cards">${rs.map((r) => card(r, i++, r.kind, `${X[r.place].name} · ${count(r)}`)).join('')}</div></div>` : '';
  }).join('');
}
function buildPlaces() {
  let i = 0;
  $('#p-e-places').innerHTML = `<h2 class="part">The Stranger and the dream world</h2>` + D.areas.map((area) => {
    const ps = Object.values(X).filter((e) => e.type === 'place' && e.area === area);
    return `<div class="egroup"><h3>${esc(area)}</h3><div class="cards">${ps.map((p) => {
      const n = Object.values(X).filter((r) => r.type === 'reel' && r.place === p.id).length;
      return card(p, i++, '', `${n ? `${n} reel${n === 1 ? '' : 's'} or vision${n === 1 ? '' : 's'} · ` : ''}${count(p)}`);
    }).join('')}</div></div>`;
  }).join('');
}

/* ---------- the detail panel ---------- */
function render(e) {
  const row = (label, html) => (html ? `<dt>${label}</dt><dd>${html}</dd>` : '');
  const list = (ids) => ids.map(link).join(' · ');
  let eyebrow, text, rows = '';
  if (e.type === 'beat') {
    eyebrow = `Story · part ${e.n + 1} of ${D.beats.length}`;
    text = e.summary;
    rows += row('Shown in', list(e.reels));
    rows += row('Where', list(e.places));
    const before = D.beats[e.n - 1], after = D.beats[e.n + 1];
    rows += row('Before this', before ? link('eote-' + before.id) : '');
    rows += row('After this', after ? link('eote-' + after.id) : '');
  } else if (e.type === 'reel') {
    eyebrow = e.kind;
    text = e.summary;
    rows += row('Found at', link(e.place));
    rows += row('Part of the story', list(Object.values(X).filter((b) => b.type === 'beat' && b.reels.includes(e.id)).map((b) => b.id)));
  } else {
    eyebrow = `Place · ${e.area}`;
    text = e.blurb;
    rows += row('Found here', list(Object.values(X).filter((r) => r.type === 'reel' && r.place === e.id).map((r) => r.id)));
    rows += row('Part of the story', list(Object.values(X).filter((b) => b.type === 'beat' && b.places.includes(e.id)).map((b) => b.id)));
  }
  $('#e-dossier').innerHTML = `<p class="eyebrow">${esc(eyebrow)}</p><h2>${esc(e.name)}</h2><p class="blurb">${esc(text)}</p><dl>${rows}</dl>`;

  // Right side: screenshots. A story part borrows the captures of its reels.
  const sources = e.type === 'beat' ? e.reels.map((id) => X[id]) : [e];
  const strips = sources.filter((s) => shotsOf(s).length).map((s) =>
    `${e.type === 'beat' ? `<h4>${esc(s.name)}</h4>` : ''}<div class="shots2">${shotsOf(s).map((src) => `<button type="button" data-full="${src}" aria-label="Open this capture"><img src="${src}" alt="${esc(s.name)}" loading="lazy"></button>`).join('')}</div>`);
  $('#e-shots').innerHTML = `<p class="eyebrow">Captures</p>` + (strips.length ? strips.join('')
    : `<div class="nocap"><b>No captures here yet.</b>${e.type === 'beat' ? 'They show up once the reels for this part have screenshots.' : `Wanted: ${esc((e.want || 'a screenshot or two').replace(/^./, (c) => c.toLowerCase()))}.`} The full list is in <a class="lk" href="#admin">logbook progress</a>.</div>`);
}

/* ---------- routing ---------- */
const gate = () => $('#gate-eote');
function openGate() { gate().hidden = false; $('#page').inert = true; document.documentElement.classList.add('gated'); $('#ge-no').focus(); }
function closeGate() { gate().hidden = true; $('#page').inert = false; document.documentElement.classList.remove('gated'); }

export async function routeEote(id, first) {
  if (!D) return;
  if (store.get('ol-gate-eote', 0) !== 1) { $('#view-eote').hidden = true; document.title = 'Echoes of the Eye · Outer Archive'; return openGate(); }
  $('#view-eote').hidden = false;
  const e = X[id], entry = $('#e-entry'), mine = ++turn;
  $$('#es .beat, #view-eote .ecard').forEach((n) => n.classList.toggle('on', !!e && n.dataset.id === id));
  if (!e) {
    cur = null;
    document.title = 'Echoes of the Eye · Outer Archive';
    if (!entry.hidden && !first && !calm()) { entry.classList.add('leaving'); await wait(180); if (mine !== turn) return; }
    entry.hidden = true; entry.classList.remove('leaving');
    if (!first) scrollTo({ top: 0 });
    return;
  }
  if (!entry.hidden && e !== cur && !calm()) { entry.classList.add('leaving'); await wait(150); if (mine !== turn) return; }
  entry.classList.remove('leaving');
  entry.hidden = false;
  cur = e;
  render(e);
  h.replay(entry, 'entering');
  document.title = `${e.name} · Echoes of the Eye · Outer Archive`;
  if (first) h.showTab(e.type === 'beat' ? 'e-story' : e.type === 'reel' ? 'e-reels' : 'e-places');
  else {
    const r = entry.getBoundingClientRect();
    if (r.top > innerHeight * 0.6 || r.top < 0) scrollTo({ top: scrollY + r.top - innerHeight * 0.28, behavior: calm() ? 'auto' : 'smooth' });
  }
}

/** For the logbook page: everything worth a screenshot, with how many there are. */
export function eoteCaptures(lore) {
  const d = lore.eote;
  if (!d) return [];
  const place = Object.fromEntries(d.places.map((p) => [p.id, p]));
  return [
    ...d.reels.map((r) => ({ id: r.id, what: r.title, where: place[r.place].name, want: r.want, have: (r.shots || []).length })),
    ...d.places.map((p) => ({ id: p.id, what: p.name, where: p.area, want: p.want, have: (p.shots || []).length })),
  ];
}
