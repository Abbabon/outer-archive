// Background stars, the 22-minute loop, and the spoiler warning.

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window: carry on without it */ } },
};

export function startSky(canvas) {
  const x = canvas.getContext('2d'), still = calm();
  const tint = ['#ffffff', '#cfd3ff', '#ffd9b0', '#bfeeff'];
  let W, H, stars = [], raf;
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.width = innerWidth * d; H = canvas.height = innerHeight * d;
    const n = Math.round((innerWidth * innerHeight) / 5200);
    stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() ** 3 * 1.5 + 0.35) * d, p: Math.random() * 6.28, s: 0.4 + Math.random() * 1.4, v: (0.02 + Math.random() * 0.06) * d, c: tint[(Math.random() * 4) | 0] }));
    draw(0);
  }
  function draw(t) {
    x.clearRect(0, 0, W, H);
    for (const s of stars) {
      if (!still) { s.x -= s.v; if (s.x < -2) s.x = W + 2; }
      x.globalAlpha = still ? 0.7 : 0.45 + 0.45 * Math.sin(s.p + t * 0.001 * s.s);
      x.fillStyle = s.c; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 6.28); x.fill();
    }
    if (!still) raf = requestAnimationFrame(draw);
  }
  addEventListener('resize', () => { cancelAnimationFrame(raf); size(); });
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden && !still) raf = requestAnimationFrame(draw); });
  size();
}

export function startLoop(button, nova, onReset = () => {}) {
  let n = 1, left = 22 * 60, busy = false;
  const show = () => (button.textContent = `Loop ${n} · ${String((left / 60) | 0).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`);
  function end() {
    if (busy) return;
    busy = true;
    const done = () => { nova.classList.remove('go'); n++; left = 22 * 60; busy = false; show(); };
    if (calm()) { onReset(); return done(); }
    nova.classList.add('go');
    setTimeout(onReset, 2200); // put everything back while the flash covers the page
    nova.addEventListener('animationend', done, { once: true });
  }
  setInterval(() => { if (busy) return; left--; if (left <= 0) end(); else show(); }, 1000);
  button.onclick = end;
  show();
}

export function startGate() {
  const $ = (s) => document.querySelector(s);
  const gate = $('#gate'), page = $('#page');
  const open = () => { gate.hidden = false; $('#gate-ask').hidden = false; $('#gate-wait').hidden = true; page.inert = true; document.documentElement.classList.add('gated'); $('#gate-yes').focus(); };
  const close = () => { gate.hidden = true; page.inert = false; document.documentElement.classList.remove('gated'); };
  $('#gate-yes').onclick = () => {
    store.set('ol-gate', 1);
    if (calm()) return close();
    gate.classList.add('closing');
    setTimeout(() => { gate.classList.remove('closing'); close(); }, 420);
  };
  $('#gate-no').onclick = () => { $('#gate-ask').hidden = true; $('#gate-wait').hidden = false; $('#gate-back').focus(); };
  $('#gate-back').onclick = open;
  $('#regate').onclick = () => { store.set('ol-gate', 0); open(); };
  if (store.get('ol-gate', 0) === 1) close(); else open();
}
