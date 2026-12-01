// Rebuild just the cards in the offline field guide, or --check without writing.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const json = rel => JSON.parse(read(rel));
const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function slug(id) {
  if (!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id)) throw new Error(`Invalid id: ${id}`);
  return id;
}

const files = fs.readdirSync(path.join(root, 'layouts')).filter(f => f.endsWith('.json')).sort();
function card(file, index) {
  const id = slug(file.slice(0, -5));
  const layout = json(`layouts/${file}`);
  const name = escape(layout.name);
  const mode = escape(json(`themes/${slug(layout.theme)}.json`).mode);
  const mods = layout.mods.map(slug).map(mod => fs.existsSync(path.join(root, 'mods', mod))
    ? `<a href="../mods/${mod}/README.md">${mod}</a>` : `${mod} (in alc)`).join(', ');
  const image = `../previews/${id}`;
  return `        <article class="card" data-id="${id}">
          <header><span class="overline">Plate ${String(index + 1).padStart(2, '0')}</span><span class="tag">${mode} · ${escape(layout.density)}</span></header>
          <h3>${name}</h3>
          <a class="frame" href="${image}.jpg"><img src="${image}.jpg" alt="${name} — desktop session, full size"><span aria-hidden="true">Full size ↗</span></a>
          <p class="other-views">Other previews: <a href="${image}-list.jpg">${name} session list</a> · <a href="${image}-phone.jpg">${name} mobile</a></p>
          <p class="description">${escape(layout.description)}</p>
          <div class="card-tools">
            <button class="compare" type="button" hidden aria-label="Compare ${name} with another layout">Compare…</button>
            <details><summary>Use locally<span class="sr">: ${name}</span></summary>
              <p>Read the <a href="../layouts/${id}.json">${name} manifest</a> and review its mods: ${mods}.</p>
              <p>After <a href="#apply">local installation and review</a>, run in your terminal:</p>
              <pre>alc remote web layout apply ${id} --enable-mods</pre>
            </details>
          </div>
        </article>`;
}

const guide = 'gallery/index.html';
const before = read(guide);
const start = '<!-- BEGIN generated layout cards -->';
const end = '<!-- END generated layout cards -->';
const parts = before.split(start);
const tail = parts[1]?.split(end);
if (parts.length !== 2 || tail?.length !== 2) throw new Error(`Missing or repeated card markers in ${guide}`);
const newline = before.includes('\r\n') ? '\r\n' : '\n';
const block = `\n${files.map(card).join('\n')}\n`.replaceAll('\n', newline);
const after = `${parts[0]}${start}${block}${end}${tail[1]}`;
if (process.argv[2] === '--check') {
  if (before !== after) throw new Error(`Stale ${guide}; run node scripts/gallery.mjs`);
} else if (!process.argv[2]) {
  fs.writeFileSync(path.join(root, guide), after);
} else throw new Error('Usage: node scripts/gallery.mjs [--check]');
console.log(`ok: ${files.length} gallery cards`);
