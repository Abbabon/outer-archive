// "Logbook progress": which lines of Nomai writing still need a screenshot.
import { readingOrder } from './spiral.js';

export function renderAdmin(root, lore, { E, body, pip, esc, whoName }) {
  // Two texts in the game files are developer jokes with no place in the world. Leave them out of the count.
  const real = lore.walls.filter((w) => w.places[0] !== 'unknown');
  const extra = lore.walls.length - real.length;
  const total = real.reduce((n, w) => n + w.blocks.length, 0);
  const got = real.reduce((n, w) => n + w.blocks.filter((b) => b.shots).length, 0);
  const wallsDone = real.filter((w) => w.blocks.every((b) => b.shots)).length;

  const bars = Object.entries(lore.bodies).map(([code, b]) => {
    const ws = real.filter((w) => E[w.places[0]]?.body === code);
    const t = ws.reduce((n, w) => n + w.blocks.length, 0), g = ws.reduce((n, w) => n + w.blocks.filter((x) => x.shots).length, 0);
    return t ? `<div class="bar"><span>${pip(code)} ${esc(b.name)}</span><span class="track"><span class="fill" style="width:${((g / t) * 100).toFixed(1)}%"></span></span><span class="num">${g} / ${t}</span></div>` : '';
  }).join('');

  const section = (onlyMissing) => lore.places.filter((p) => p.id !== 'unknown').map((p) => {
    const ws = real.filter((w) => w.places[0] === p.id && (!onlyMissing || w.blocks.some((b) => !b.shots)));
    if (!ws.length) return '';
    const rows = ws.map((w) => {
      const order = readingOrder(w);
      const missing = order.map((b, i) => (b.shots ? null : `line ${i + 1} (${esc(whoName(b))})`)).filter(Boolean);
      const g = order.length - missing.length;
      return `<tr class="${missing.length ? '' : 'done'}"><td><a class="lk" href="#${w.id}">${esc(w.title)}</a></td><td>${g} / ${order.length}</td><td>${missing.length ? 'Missing ' + missing.join(', ') : 'Complete'}</td></tr>`;
    }).join('');
    return `<div><h3>${pip(p.body)}${esc(p.name)} · ${esc(body(p.body).name)}</h3><table>${rows}</table></div>`;
  }).join('');

  root.innerHTML = `<section class="admin">
    <p><a class="lk" href="#top">Back to the timeline</a></p>
    <h1>Logbook progress</h1>
    <p class="lede">The game has ${total} lines of Nomai writing on ${real.length} walls. You have a screenshot of ${got} of them, and ${wallsDone} walls are complete. Everything still missing is listed below by place, so you know where to fly next.${extra ? ` (${extra} more texts in the game files look like developer jokes and aren't counted.)` : ''}</p>
    <div class="bars">${bars}</div>
    <h2>What's left</h2>
    <label><input type="checkbox" id="only" checked> Only show walls with missing lines</label>
    <div class="todo" id="todo">${section(true)}</div>
    <h2>Screenshots that didn't match a Nomai line</h2>
    <p class="lede">${lore.unmatched.length} screenshots aren't Nomai writing, or the text couldn't be read. Most are scenery, Hearthian dialogue or signs. They aren't published with the site, so the thumbnails only show up when you run it on your own machine.</p>
    <div class="strays">${lore.unmatched.map((f) => `<button type="button" data-full="img/unused/${f}.jpg"><img src="img/unused/${f}.jpg" alt="Unmatched screenshot" loading="lazy"></button>`).join('')}</div>
    <h2>After you take more screenshots</h2>
    <p class="lede">Run these three from the project folder. They read the new screenshots, match them to lines and rebuild the site's data.</p>
    <pre>powershell -ExecutionPolicy Bypass -File tools\\ocr-screenshots.ps1
python tools\\match_shots.py
python tools\\build_data.py</pre>
  </section>`;
  root.querySelectorAll('.strays img').forEach((img) => img.addEventListener('error', () => img.closest('button').remove()));
  root.querySelector('#only').addEventListener('change', (ev) => (root.querySelector('#todo').innerHTML = section(ev.target.checked)));
}
