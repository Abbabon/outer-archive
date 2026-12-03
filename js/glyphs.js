// Small line symbols for worlds and projects, drawn in code.
// They're meant to read like the planet symbols on Nomai instruments: a few strokes each.

const dot = (x, y, r = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const ring = (x, y, r, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${extra}/>`;
const p = (d, extra = '') => `<path d="${d}" ${extra}/>`;
const polar = (r, deg, cx = 24, cy = 24) => [(cx + r * Math.cos((deg * Math.PI) / 180)).toFixed(1), (cy + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)];

function rays(n, r1, r2, offset = 0, alt = null) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (360 / n) * i;
    d += `M${polar(r1, a).join(' ')} L${polar(alt && i % 2 ? alt : r2, a).join(' ')} `;
  }
  return d;
}
function spiral(cx, cy, r0, r1, turns) {
  let d = '';
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, [x, y] = polar(r0 + (r1 - r0) * t, 360 * turns * t, cx, cy);
    d += (i ? 'L' : 'M') + x + ' ' + y + ' ';
  }
  return d;
}
function thorns() {
  let d = rays(6, 8, 19, 15, 14);
  for (let i = 0; i < 6; i++) {
    const a = 15 + 60 * i, [x, y] = polar(12, a), [bx, by] = polar(15.5, a + (i % 2 ? 20 : -20));
    d += `M${x} ${y} L${bx} ${by} `;
  }
  return d;
}

const G = {
  // worlds
  'dark-bramble': () => ring(24, 24, 4.5) + p(thorns()),
  'brittle-hollow': () => ring(24, 24, 17, 'stroke-dasharray="19.7 7"') + ring(24, 24, 5.5) + dot(24, 24, 1.8) + ring(41.5, 8.5, 2.6),
  'ember-twin': () => ring(16, 28, 10) + p('M7 26 Q16 32 25 26') + ring(36, 14, 6, 'opacity=".45"') + p('M24.5 22 L31 17.5', 'stroke-dasharray="1 3.4"'),
  'ash-twin': () => ring(32, 28, 10) + p('M27 18.6 v-4 M32 18 v-5 M37 18.6 v-4') + ring(12, 14, 6, 'opacity=".45"') + p('M17 17.5 L23.5 22', 'stroke-dasharray="1 3.4"'),
  'sun-station': () => ring(19, 29, 12) + p('M12 26 Q19 21 26 26', 'opacity=".6"') + p('M31 7 h5 v5 h-5 z M39 13 h5 v5 h-5 z M36 12 l3 3'),
  'timber-hearth': () => ring(22, 28, 13) + p('M22 5 l-4.5 8 h9 z M22 13 v2') + ring(40.5, 11, 3),
  'giants-deep': () => ring(24, 24, 17) + p(spiral(24, 24, 1.5, 11, 1.9)),
  'white-hole': () => ring(24, 24, 4) + p(rays(8, 8, 15)) + [0, 90, 180, 270].map((a) => dot(...polar(19.5, a + 45), 1.4)).join(''),
  interloper: () => ring(14, 33, 5.5) + p('M19 28.5 L41 8 M20.5 33 L38 18 M15 26.5 L32 8'),
  'quantum-moon': () => ring(20, 26, 12) + ring(28, 21, 12, 'stroke-dasharray="2 4.2" opacity=".75"'),
  elsewhere: () => ring(24, 24, 3) + ring(24, 24, 12, 'stroke-dasharray="2 5"'),

  // projects
  'the-eye': () => p('M5 24 Q24 6 43 24 Q24 42 5 24 Z') + ring(24, 24, 7) + dot(24, 24, 2.2),
  'the-crash': () => p('M8 8 L27 16 L15 22 Z') + p('M29 29 l5 5 M39 29 l-5 5 M34 27 v-0.1 M34 41 v-0.1') + dot(39, 13, 1.8) + dot(43, 21, 1.8) + dot(32, 8, 1.8),
  settling: () => p('M5 10 H43') + p('M10 10 v13 h6 v-13 M21 10 v22 h6 v-22 M32 10 v9 h6 v-9') + dot(13, 18, 1.2) + dot(24, 26, 1.2),
  'eye-locators': () => `<ellipse cx="27" cy="17" rx="13" ry="6" transform="rotate(-25 27 17)"/>` + dot(27, 17, 1.6) + p('M22 23 L18 41 M10 41 H27'),
  'quantum-moon-pilgrimage': () => p('M19 42 L21 19 H27 L29 42 M12 42 H36') + ring(24, 9, 5) + p('M24 16.5 v0.1'),
  warp: () => dot(11, 31, 5) + ring(37, 31, 5) + p('M11 23 Q24 3 37 23 M32.5 21.5 L37 23 L38.2 18.2'),
  'ash-twin-project': () => p('M24 9 A15 15 0 1 1 11 16.5 M11 16.5 l-5.2 3 M11 16.5 v6') + dot(24, 24, 2.6),
  'sun-station-plan': () => ring(28, 28, 11) + p('M6 6 h5 v5 h-5 z M12 12 L19.5 19.5') + p('M43 28 h2 M28 43 v2 M38.6 38.6 l1.5 1.5'),
  'probe-cannon': () => [10, 18, 26].map((x) => `<ellipse cx="${x}" cy="29" rx="3" ry="8"/>`).join('') + p('M10 21 H26 M10 37 H26') + p('M31 24 L37 18', 'stroke-dasharray="1 3.4"') + dot(40, 15, 2.2),
  'memory-statues': () => p('M12 10 Q24 4 36 10 L34 30 Q24 44 14 30 Z') + dot(19, 21) + dot(29, 21) + dot(24, 13.5),
  'interloper-trip': () => ring(13, 34, 5.5) + p('M18 30 L30 18 M19 35 L28 28') + p('M34 9 l8 3 -5 4 z') + p('M33 14 L24 23', 'stroke-dasharray="1 3.4"'),
  'anglerfish-game': () => `<ellipse cx="22" cy="29" rx="12" ry="8"/>` + p('M34 29 l8 -6 v12 z') + p('M15 22.5 Q10 8 22 9') + dot(23.5, 9.2, 2.2) + dot(15.5, 26.5, 1.3) + p('M10.5 31 l2 2 2 -2 2 2 2 -2'),
};

/** Inline SVG for a world or project symbol. `color` is any CSS colour. */
export function glyph(id, color, cls = 'glyph') {
  const draw = G[id] || G.elsewhere;
  return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"${color ? ` style="color:${color}"` : ''}><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${draw()}</g></svg>`;
}

/**
 * Centre every symbol under `root` on what was actually drawn, and scale it to fill
 * its box. Without this a symbol whose shapes sit to one side looks off-centre in its ring.
 */
export function fitGlyphs(root = document) {
  root.querySelectorAll('svg.glyph:not([data-fit])').forEach((svg) => {
    let b;
    try { b = svg.firstElementChild.getBBox(); } catch (e) { return; }
    if (!b.width || !b.height) return; // not on screen yet
    const size = Math.max(b.width, b.height) + 7;
    svg.setAttribute('viewBox', `${(b.x + b.width / 2 - size / 2).toFixed(2)} ${(b.y + b.height / 2 - size / 2).toFixed(2)} ${size.toFixed(2)} ${size.toFixed(2)}`);
    svg.dataset.fit = '1';
  });
}
