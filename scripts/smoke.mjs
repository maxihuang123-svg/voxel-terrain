import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_TEST_BINARY,
  args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [],
  requests = [];
try {
  const p = await browser.newPage({ viewport: { width: 1380, height: 875 }, reducedMotion: 'reduce' });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  const url = new URL('../artifacts/voxel-terrain.html', import.meta.url).href;
  const frame = () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = async (n) => {
    await frame();
    await p.screenshot({ path: 'artifacts/' + n + '.png' });
  };
  await p.goto(url);
  await p.waitForSelector('#stage[data-ready=true]');
  await p.waitForSelector('canvas');
  await shot('studio');
  const first = await p.locator('canvas').screenshot();
  await p.locator('canvas').focus();
  await p.keyboard.press('ArrowRight');
  await frame();
  assert.notDeepEqual(await p.locator('canvas').screenshot(), first);
  await p.click('#top');
  await p.waitForSelector('#top[aria-pressed=true]');
  await p.click('#reset');
  await p.waitForSelector('#top[aria-pressed=false]');
  await p.click('[data-land=canyon]');
  await shot('canyon');
  await p.fill('#seed', '42');
  await p.press('#seed', 'Enter');
  await p.locator('#trees').press('Home');
  await frame();
  assert.match(p.url(), /trees=0/);
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }));
  await p.click('#share');
  const link = new URL(await p.inputValue('#url'));
  assert.equal(link.hostname, 'maxihuang123-svg.github.io');
  assert.match(link.hash, /seed=42/);
  await p.keyboard.press('Escape');
  await p.reload();
  await p.waitForSelector('#stage[data-ready=true]');
  assert.equal(await p.inputValue('#trees'), '0');
  assert.equal(await p.inputValue('#seed'), '42');
  for (const format of ['glb', 'png', 'heightmap']) {
    await p.click('#export');
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('[data-type=' + format + ']')]);
    const data = await fs.readFile(await file.path());
    if (format === 'glb') {
      assert.equal(data.subarray(0, 4).toString(), 'glTF');
      assert.equal(data.readUInt32LE(8), data.length);
      const doc = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
      assert.equal(doc.meshes.length, 1);
      assert.ok(doc.meshes[0].primitives[0].attributes.COLOR_0 >= 0);
    } else {
      assert.equal(data.subarray(1, 4).toString(), 'PNG');
      if (format === 'heightmap') assert.equal(data.readUInt32BE(16), 112);
    }
    console.log('Verified', format, data.length);
  }
  await p.click('#new');
  assert.notEqual(await p.innerText('#land-title'), 'Red canyon');
  await p.click('[data-land=islands]');
  await shot('islands');
  await p.click('[data-land=frost]');
  await shot('frost');
  for (const width of [320, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 780 });
    await frame();
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), String(width));
    if (width === 390) await shot('mobile');
  }
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...args) {
      return t.includes('webgl') ? null : orig.call(this, t, ...args);
    };
  });
  await fallback.goto(url);
  await fallback.waitForSelector('#warning:visible');
  await fallback.click('#export');
  assert(await fallback.isDisabled('[data-type=glb]'));
  assert(await fallback.isEnabled('[data-type=heightmap]'));
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log('Offline app, shared settings, orbit, map, responsive layouts and WebGL fallback passed');
} finally {
  await browser.close();
}
