// Optional maintainer check with the same Playwright used by shots.mjs.
// Opens only file:// in a fresh offline context. No server, hub, alc or repository writes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, webkit } from 'playwright';

const root = new URL('../', import.meta.url);
const entry = new URL('gallery/index.html', root);
const ids = fs.readdirSync(new URL('layouts/', root)).filter(f => f.endsWith('.json')).sort().map(f => f.slice(0, -5));
const allowed = new Set(['gallery/index.html', 'gallery/gallery.css', 'gallery/gallery.js',
  ...ids.flatMap(id => ['', '-list', '-phone'].map(s => `previews/${id}${s}.jpg`))].map(f => new URL(f, root).href));
const engine = { chromium, webkit }[process.argv[2] || 'chromium'];
if (!engine) throw new Error('Usage: node scripts/gallery-smoke.mjs [chromium|webkit]');
const browser = await engine.launch();
try {
  const context = await browser.newContext({ offline: true, serviceWorkers: 'block', reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  const problems = [];
  await context.route('**/*', route => {
    if (allowed.has(route.request().url())) return route.continue();
    problems.push(`unexpected request: ${route.request().url()}`);
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('request', r => { if (!allowed.has(r.url())) problems.push(`unexpected request: ${r.url()}`); });
  page.on('websocket', () => problems.push('unexpected socket'));
  await page.goto(entry.href);
  const visible = page.locator('.card:visible');
  const visibleIds = () => visible.evaluateAll(cards => cards.map(card => card.dataset.id));
  assert.deepEqual(await visibleIds(), ids);
  for (const [label, suffix] of [['Desktop', ''], ['Session list', '-list'], ['Mobile', '-phone']]) {
    await page.getByRole('radio', { name: label, exact: true }).check();
    const links = await visible.locator('.frame').evaluateAll(async frames => Promise.all(frames.map(async frame => {
      const img = frame.querySelector('img');
      await img.decode();
      if (!img.naturalWidth || img.currentSrc !== frame.href) throw new Error('Image/link mismatch');
      return frame.href;
    })));
    assert.deepEqual(links, ids.map(id => new URL(`previews/${id}${suffix}.jpg`, root).href));
  }
  // Choose the pair in reverse sheet order, then change the preview with arrow keys.
  const compare = visible.last().getByRole('button', { name: /Compare/ });
  await compare.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'second');
  await page.getByLabel('Second layout').selectOption(ids[0]);
  assert.deepEqual(await visibleIds(), [ids.at(-1), ids[0]]);
  await page.getByRole('radio', { name: 'Mobile' }).focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.getByRole('radio', { name: 'Session list' }).isChecked(), true);
  assert.match(await page.getByRole('status').innerText(), /session list comparison/);
  await visible.first().locator('.frame').click();
  await page.waitForURL(new URL(`previews/${ids.at(-1)}-list.jpg`, root).href);
  await page.goBack();
  assert.deepEqual(await visibleIds(), [ids.at(-1), ids[0]]);
  assert.equal(await page.getByLabel('First layout').inputValue(), ids.at(-1));
  assert.equal(await page.getByLabel('Second layout').inputValue(), ids[0]);
  assert.match(await visible.first().locator('.frame').getAttribute('href'), /-list\.jpg$/);
  assert.equal(await page.getByRole('radio', { name: 'Session list' }).isChecked(), true);
  await page.setViewportSize({ width: 320, height: 650 });
  await visible.first().locator('summary').click();
  assert.equal(await visible.first().locator('pre').innerText(), `alc remote web layout apply ${ids.at(-1)} --enable-mods`);
  await page.getByRole('radio', { name: 'Browse all' }).check();
  assert.deepEqual(await visibleIds(), ids);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  const hrefs = await page.locator('a[href]').evaluateAll(links => links.map(link => link.href));
  for (const href of hrefs) {
    const url = new URL(href);
    assert.ok(url.href.startsWith(root.href) && fs.existsSync(url), `Missing or nonlocal link: ${href}`);
  }
  assert.deepEqual(problems, []);
  console.log(`ok: ${engine.name()} file://, ${ids.length * 3} decoded previews, comparison, keyboard, 320px reflow, local links only`);
} finally {
  await browser.close();
}
