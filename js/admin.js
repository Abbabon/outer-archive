// "Logbook progress": which lines of Nomai writing still need a screenshot.
import { readingOrder } from './spiral.js';

export function renderAdmin(root, lore, { E, body, pip, esc, whoName }, eote) {
  // Echoes of the Eye has no text to read, so its list is screenshots sorted into folders by hand.
  const eoteHtml = eote
    ? `<h2>Echoes of the Eye captures</h2>
    <p class="lede">The expansion tells its story in slide reels and visions, with nothing to translate, so these can't be matched automatically. You have captures for ${eote.filter((c) => c.have).length} of ${eote.length} items. To add some, run the first command once to make the folders, drop screenshots into the folder named in the last column, then run both.</p>
    <pre>powershell -ExecutionPolicy Bypass -File tools\\add-captures.ps1
python tools\\build_data.py</pre>
    <div class="todo"><div><table>${eote.map((c) => `<tr class="${c.have ? 'done' : ''}"><td><a class="lk" href="#eote-${c.id}">${esc(c.what)}</a><br><span class="where">${esc(c.where)}</span></td><td>${c.have || 'none'}</td><td>${esc(c.want)}</td><td><code>captures\\eote\\${esc(c.id)}</code></td></tr>`).join('')}</table></div></div>`
    : `<h2>Echoes of the Eye captures</h2><p class="lede">There's a second list for the expansion. It names things from that story, so it stays hidden until you've opened the <a class="lk" href="#eote">Echoes of the Eye</a> side and accepted its spoiler warning.</p>`;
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
    ${eoteHtml}
    <h2>After you take more base game screenshots</h2>
    <p class="lede">Run these three from the project folder. They read the new screenshots, match them to lines and rebuild the site's data.</p>
    <pre>powershell -ExecutionPolicy Bypass -File tools\\ocr-screenshots.ps1
python tools\\match_shots.py
python tools\\build_data.py</pre>
  </section>`;
  root.querySelectorAll('.strays img').forEach((img) => img.addEventListener('error', () => img.closest('button').remove()));
  root.querySelector('#only').addEventListener('change', (ev) => (root.querySelector('#todo').innerHTML = section(ev.target.checked)));
}
