// Draws one wall of Nomai writing. Every line is a curl, and a reply buds off
// the line it answers, the way the writing branches in the game.

const SHRINK = 0.1; // how far a curl has wound in by its end, as a share of its radius

export function seeded(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function tree(wall) {
  const byId = new Map(wall.blocks.map((b) => [b.id, b]));
  const kids = new Map();
  const roots = [];
  for (const b of wall.blocks) {
    if (b.parent != null && b.parent !== b.id && byId.has(b.parent)) {
      if (!kids.has(b.parent)) kids.set(b.parent, []);
      kids.get(b.parent).push(b);
    } else roots.push(b);
  }
  return { roots, kids };
}

/** Lines in reading order: each root, then its replies depth-first. */
export function readingOrder(wall) {
  const { roots, kids } = tree(wall);
  const out = [];
  const walk = (b) => { out.push(b); (kids.get(b.id) || []).forEach(walk); };
  roots.forEach(walk);
  return out;
}

const pointOn = (n, t) => {
  const r = n.R * Math.pow(SHRINK, t);
  const a = n.a0 + n.dir * t * n.turns * 2 * Math.PI;
  return { x: n.cx + r * Math.cos(a), y: n.cy + r * Math.sin(a), a };
};

export function layout(wall) {
  const rnd = seeded(hash(wall.id));
  const { roots, kids } = tree(wall);
  const groups = [];

  for (const root of roots) {
    const nodes = [];
    const first = { b: root, cx: 0, cy: 0, R: 40, a0: Math.PI * (0.6 + rnd() * 0.8), dir: rnd() < 0.5 ? 1 : -1, turns: 1.5 + rnd() * 0.3 };
    nodes.push(first);
    const grow = (parent) => {
      for (const child of kids.get(parent.b.id) || []) {
        const R = Math.max(24, parent.R * 0.9);
        let best = null;
        // Try a few spots along the parent's outer sweep and keep the first with room.
        search: for (const t of [0.3, 0.22, 0.38, 0.14, 0.46, 0.08]) {
          for (const lean of [0, 0.45, -0.45]) {
            const p = pointOn(parent, t);
            const cx = p.x + Math.cos(p.a + lean) * R;
            const cy = p.y + Math.sin(p.a + lean) * R;
            let room = Infinity;
            for (const o of nodes) if (o !== parent) room = Math.min(room, Math.hypot(cx - o.cx, cy - o.cy) - (R + o.R));
            if (!best || room > best.room) best = { cx, cy, room, p };
            if (room >= 5) break search;
          }
        }
        const node = { b: child, cx: best.cx, cy: best.cy, R, a0: Math.atan2(best.p.y - best.cy, best.p.x - best.cx), dir: -parent.dir, turns: 1.45 + rnd() * 0.3 };
        nodes.push(node);
        grow(node);
      }
    };
    grow(first);
    groups.push(nodes);
  }

  // Walls with several separate texts: set the groups side by side, wrapping into rows.
  let x = 0, y = 0, rowH = 0;
  const all = [];
  for (const nodes of groups) {
    const minX = Math.min(...nodes.map((n) => n.cx - n.R)), maxX = Math.max(...nodes.map((n) => n.cx + n.R));
    const minY = Math.min(...nodes.map((n) => n.cy - n.R)), maxY = Math.max(...nodes.map((n) => n.cy + n.R));
    const w = maxX - minX, h = maxY - minY;
    if (x > 0 && x + w > 620) { x = 0; y += rowH + 22; rowH = 0; }
    for (const n of nodes) { n.cx += x - minX; n.cy += y - minY; }
    x += w + 22; rowH = Math.max(rowH, h);
    all.push(...nodes);
  }
  let minX = Math.min(...all.map((n) => n.cx - n.R)), maxX = Math.max(...all.map((n) => n.cx + n.R));
  let minY = Math.min(...all.map((n) => n.cy - n.R)), maxY = Math.max(...all.map((n) => n.cy + n.R));
  // A lone sign shouldn't fill the whole panel.
  const padX = Math.max(14, (300 - (maxX - minX)) / 2), padY = Math.max(14, (200 - (maxY - minY)) / 2);
  return { nodes: all, box: [minX - padX, minY - padY, maxX - minX + padX * 2, maxY - minY + padY * 2], rnd };
}

function curl(n, rnd) {
  const steps = Math.max(30, Math.round((n.turns * Math.PI * n.R) / 2.4));
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = n.R * Math.pow(SHRINK, t) + (rnd() - 0.5) * 2.6 * (1 - 0.6 * t);
    const a = n.a0 + n.dir * t * n.turns * 2 * Math.PI;
    d += (i ? 'L' : 'M') + (n.cx + r * Math.cos(a)).toFixed(1) + ',' + (n.cy + r * Math.sin(a)).toFixed(1);
  }
  return d;
}

/** Fills the svg and returns the lines in the order they were drawn. */
export function drawWall(svg, wall, label) {
  const { nodes, box, rnd } = layout(wall);
  svg.setAttribute('viewBox', box.map((v) => v.toFixed(1)).join(' '));
  svg.innerHTML = nodes
    .map((n, i) => {
      const delay = Math.min(1.6, i * 0.12).toFixed(2);
      return `<g class="bl${n.b.shots ? '' : ' miss'}" data-i="${i}" tabindex="0" role="button" aria-label="${label(n.b, i)}">` +
        `<path class="ink" pathLength="1" style="--d:${delay}s" d="${curl(n, rnd)}"/>` +
        `<circle class="hit" cx="${n.cx.toFixed(1)}" cy="${n.cy.toFixed(1)}" r="${(n.R * 0.9).toFixed(1)}"/></g>`;
    })
    .join('');
  return nodes.map((n) => n.b);
}
