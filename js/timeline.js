// The chart at the top: three threads leaving the Vessel, one per escape pod.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const W = 1320, H = 630;

export function buildTimeline(svg, lore, onPick) {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let h = '';
  [135, 440, 900, 1140].forEach((x) => (h += `<line class="div" x1="${x}" y1="106" x2="${x}" y2="${H - 14}"/>`));

  // Key events, in order, on a thin rail under the headings. Labels alternate above and below.
  const evs = lore.events || [];
  if (evs.length) {
    const x0 = 70, x1 = 1213, y = 76;
    h += `<line class="rail" x1="${x0 - 22}" y1="${y}" x2="${x1 + 22}" y2="${y}"/>`;
    evs.forEach((ev, i) => {
      const x = (x0 + ((x1 - x0) * i) / Math.max(1, evs.length - 1)).toFixed(1);
      h += `<g class="ev" data-id="${ev.to}" style="--d:${(0.5 + i * 0.07).toFixed(2)}s" tabindex="0" role="link" aria-label="${esc(ev.label)}. ${esc(ev.note)}" transform="translate(${x},${y})"><title>${esc(ev.note)}</title>` +
        `<rect class="hit" x="-44" y="-26" width="88" height="52"/><path d="M0,-5 l5,5 -5,5 -5,-5z"/><text y="${i % 2 ? 22 : -13}">${esc(ev.label)}</text></g>`;
    });
  }
  [[70, 'The Vessel'], [290, 'The crash survivors'], [690, 'Second generation'], [1010, 'Third generation'], [1213, '280,000 years later']]
    .forEach(([x, l]) => (h += `<text class="era" x="${x}" y="36">${l}</text>`));

  // After the two groups meet, their threads twist around each other.
  let a = '', b = '';
  for (let x = 470; x <= 1094; x += 6) {
    const d = 22 * Math.sin((Math.PI * (x - 470)) / 78);
    a += ` L${x},${(320 - d).toFixed(1)}`;
    b += ` L${x},${(320 + d).toFixed(1)}`;
  }
  h += `<path class="strand" pathLength="1" style="stroke:var(--c-bh)" d="M70,320 C125,320 120,165 190,165 L395,165 C440,165 435,320 470,320${a}"/>`;
  h += `<path class="strand" pathLength="1" style="stroke:var(--c-et)" d="M70,320 C125,320 120,475 190,475 L415,475 C450,475 440,320 470,320${b}"/>`;
  h += `<path class="strand" pathLength="1" style="stroke:var(--c-db)" d="M70,320 C105,320 100,575 170,575 L275,575"/><path class="fade" d="M275,575 L322,575"/>`;
  h += `<path class="fade" d="M327,570 l10,10 m0,-10 l-10,10" style="stroke-dasharray:none"/>`;
  h += `<path class="thread" d="M940,150 C990,92 1135,92 1213,150"/>`;
  h += `<text class="cap" x="190" y="130">Escape Pod 1 · Brittle Hollow</text><text class="cap" x="190" y="524">Escape Pod 2 · Ember Twin</text><text class="cap" x="346" y="579">Escape Pod 3 · lost in Dark Bramble</text>`;
  h += `<path d="M470,313 l7,7 -7,7 -7,-7z" fill="var(--ink)"/>`;
  h += `<text class="cap" x="1213" y="340" text-anchor="middle">other clans</text>`;
  // Dotted lines from the three who flew to the Interloper. They run in the gaps
  // between the rows of names so they don't cross anyone.
  let up = 0, down = 0;
  for (const id of lore.interloperCrew || []) {
    const n = lore.nomai.find((x) => x.id === id);
    if (!n) continue;
    const above = n.y < 320, lane = above ? 268 + 9 * up++ : 372 + 9 * down++;
    h += `<path class="trip" data-who="${id}" d="M${n.x},${n.y} C${n.x + 32},${n.y} ${n.x + 28},${lane} ${n.x + 70},${lane} L1000,${lane} C1045,${lane} 1052,${above ? 312 : 328} 1095,320"><title>${esc(n.name)} flew to the Interloper</title></path>`;
  }
  h += '<g id="arcs"></g>';

  let rays = '';
  for (let i = 0; i < 10; i++) {
    const q = (i * Math.PI) / 5, r1 = 7, r2 = i % 2 ? 13 : 19;
    rays += `<line class="ray" x1="${(r1 * Math.cos(q)).toFixed(1)}" y1="${(r1 * Math.sin(q)).toFixed(1)}" x2="${(r2 * Math.cos(q)).toFixed(1)}" y2="${(r2 * Math.sin(q)).toFixed(1)}"/>`;
  }
  h += `<g class="mark" data-id="interloper" tabindex="0" role="link" aria-label="The Interloper" transform="translate(1095,320)"><circle class="hit" r="26"/><circle class="ring" r="25"/><circle r="3.5" fill="var(--c-in)"/>${rays}<text y="48">The Interloper</text></g>`;
  h += `<g class="mark" data-id="quantum-moon" tabindex="0" role="link" aria-label="Quantum Moon" transform="translate(1213,150)"><circle class="hit" r="22"/><circle class="ring" r="16"/><circle r="8" fill="none" stroke="var(--c-qm)" stroke-width="1.4"/><circle r="2.5" fill="var(--c-qm)"/><text y="34">Sixth location</text></g>`;

  for (const n of lore.nomai) {
    const color = `var(--c-${n.body.toLowerCase()})`;
    h += `<g class="node${n.speaks ? '' : ' quiet'}" data-id="${n.id}" tabindex="0" role="link" aria-label="${esc(n.name)}${n.role ? ', ' + esc(n.role) : ''}" transform="translate(${n.x},${n.y})" style="--d:${(n.x / 620).toFixed(2)}s">` +
      `<circle class="hit" r="17"/><circle class="ring" r="11"/><circle class="dot" r="${n.speaks ? 5.2 : 4.4}" fill="${color}" ${n.speaks ? '' : `stroke="${color}"`}/>` +
      `<text y="${n.lab === 'a' ? -15 : 24}">${esc(n.name)}</text></g>`;
  }
  svg.innerHTML = h;
  // quiet nodes get their outline colour from the attribute, not the shared rule
  svg.querySelectorAll('.node.quiet .dot').forEach((d) => (d.style.stroke = d.getAttribute('stroke')));

  const pick = (ev) => { const g = ev.target.closest('[data-id]'); if (g) onPick(g.dataset.id); return g; };
  svg.addEventListener('click', pick);
  svg.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && pick(ev)) ev.preventDefault(); });
}

/** Light up the selected entry, the people it shares walls with, and draw its bonds. */
export function markTimeline(svg, lore, entity, people) {
  svg.classList.add('has-sel');
  svg.querySelectorAll('.node,.mark,.ev,.trip').forEach((n) => n.classList.remove('on', 'rel', 'co'));
  tripLegend(svg);
  const node = (id) => svg.querySelector(`.node[data-id="${id}"]`);
  let arcs = '';
  if (entity.type === 'nomai') {
    node(entity.id)?.classList.add('on');
    people.forEach((id) => id !== entity.id && node(id)?.classList.add('co'));
    for (const bond of lore.bonds) {
      if (bond.a !== entity.id && bond.b !== entity.id) continue;
      const o = lore.nomai.find((n) => n.id === (bond.a === entity.id ? bond.b : bond.a));
      if (!o) continue;
      node(o.id)?.classList.add('rel');
      const dx = o.x - entity.x, dy = o.y - entity.y, len = Math.hypot(dx, dy) || 1, k = Math.min(70, len * 0.28), sgn = dx * dy > 0 ? -1 : 1;
      const mx = (entity.x + o.x) / 2 - (dy / len) * k * sgn, my = (entity.y + o.y) / 2 + (dx / len) * k * sgn;
      arcs += `<path class="arc" pathLength="1" d="M${entity.x},${entity.y} Q${mx.toFixed(1)},${my.toFixed(1)} ${o.x},${o.y}"/>` +
        `<text class="arc-l" x="${((entity.x + o.x) / 4 + mx / 2).toFixed(1)}" y="${((entity.y + o.y) / 4 + my / 2 + 4).toFixed(1)}">${esc(bond.short || '')}</text>`;
    }
  } else {
    people.forEach((id) => node(id)?.classList.add('rel'));
    svg.querySelector(`.mark[data-id="${entity.id}"]`)?.classList.add('on');
  }
  svg.querySelector('#arcs').innerHTML = arcs;
}

/** Highlight the event whose page or wall is open. */
export function markEvents(svg, ids) {
  svg.querySelectorAll('.ev').forEach((g) => g.classList.toggle('on', ids.includes(g.dataset.id)));
  const all = ids.includes('interloper') || ids.includes('interloper-trip');
  svg.querySelectorAll('.trip').forEach((t) => t.classList.toggle('on', all || ids.includes(t.dataset.who)));
  tripLegend(svg);
}

/** Back to the resting chart: nothing selected, nothing dimmed. */
export function clearTimeline(svg) {
  svg.classList.remove('has-sel');
  svg.querySelectorAll('.node,.mark,.ev,.trip').forEach((n) => n.classList.remove('on', 'rel', 'co'));
  svg.querySelector('#arcs').innerHTML = '';
  tripLegend(svg);
}

// The Interloper lines only show for the three who went, or the comet itself,
// and their legend entry comes and goes with them.
function tripLegend(svg) {
  const legend = svg.closest('.chart')?.querySelector('.trip-legend');
  if (legend) legend.hidden = !svg.querySelector('.trip.on');
}
