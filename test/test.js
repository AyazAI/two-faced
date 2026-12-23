// node test/test.js   (npm i playwright first; needs Chrome or Chromium)
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME }), p = await b.newPage();
  const net = [], errors = [];
  p.on('request', r => /^(https?|wss?):/.test(r.url()) && net.push(r.url()));
  p.on('pageerror', e => errors.push(e.message));
  await p.goto('file://' + path.join(__dirname, '../index.html'));
  await p.waitForSelector('body[data-ready]');

  // Each blend should look like the far photo when small and the near one in its fine lines.
  const rows = await p.evaluate(() => {
    const N = 256, corr = (a, b) => {
      const m = v => v.reduce((x, y) => x + y) / v.length, A = m(a), B = m(b);
      let s = 0, t = 0, u = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - A) * (b[i] - B); t += (a[i] - A) ** 2; u += (b[i] - B) ** 2; }
      return s / Math.sqrt(t * u);
    };
    const grey = (draw, n) => {
      const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; draw(x, n);
      const d = x.getImageData(0, 0, n, n).data; return Array.from({ length: n * n }, (_, i) => .3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2]);
    };
    const fine = v => v.map((q, i) => q - (v[i - 2] + v[i + 2] + v[i - 2 * N] + v[i + 2 * N]) / 4).filter((q, i) => i > 2 * N && i < N * N - 2 * N);
    return pairs.map((q, i) => {
      const f = Blend.frame(q.near, q.far), put = (t, ph) => (x, n) => { const k = n / Blend.SIZE; x.setTransform(...t.map(v => v * k)); x.drawImage(ph.image, 0, 0); };
      const mix = (x, n) => x.drawImage(pictures[i][0], 0, 0, n, n), S = 24;
      const land = Object.keys(q.far.dots).map(k => { const at = (t, d) => [t[0] * d[0] + t[2] * d[1] + t[4], t[1] * d[0] + t[3] * d[1] + t[5]];
        const a = at(f.N, q.near.dots[k]), c = at(f.F, q.far.dots[k]); return Math.hypot(a[0] - c[0], a[1] - c[1]) / Blend.SIZE; });
      return { small: [corr(grey(mix, S), grey(put(f.F, q.far), S)), corr(grey(mix, S), grey(put(f.N, q.near), S))],
        fine: [corr(fine(grey(mix, N)), fine(grey(put(f.F, q.far), N))), corr(fine(grey(mix, N)), fine(grey(put(f.N, q.near), N)))], land };
    });
  });
  for (const r of rows) {
    console.log('small: far %s near %s | fine lines: far %s near %s | dots off by %s%%', ...[...r.small, ...r.fine].map(v => v.toFixed(2)), r.land.map(v => (v * 100).toFixed(1)).join('/'));
    assert(r.small[0] > .8 && r.small[0] > r.small[1] + .2, 'small size should match the far photo');
    assert(r.fine[1] > .6 && r.fine[1] > r.fine[0] + .3, 'fine lines should match the near photo');
    assert(r.land[0] < .001 && r.land[1] < .001 && r.land[2] < .08, 'eyes and mouth should line up');
  }

  // Your own photos: found on this device, dots drag, nothing sent anywhere.
  await p.click('#open');
  const file = p.locator('input[type=file]'), said = i => p.locator('.slot .row span').nth(i).textContent();
  await file.nth(0).setInputFiles(path.join(__dirname, '../photos/soldier.jpg'));
  await p.waitForFunction(() => /ound/.test(document.querySelector('.slot .row span').textContent), null, { timeout: 60000 });
  assert.match(await said(0), /^Found the face/);
  const off = await p.evaluate(() => Math.hypot(mine.near.dots.left[0] / mine.near.width - .435, mine.near.dots.left[1] / mine.near.height - .36));
  assert(off < .02, 'eye found in the right place');
  await file.nth(1).setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await p.waitForFunction(() => /can't open/.test(document.querySelectorAll('.slot .row span')[1].textContent));
  const before = await p.evaluate(() => mine.near.dots.mouth[0]);
  await p.locator('.dot.mouth').first().press('ArrowRight');
  assert(await p.evaluate(() => mine.near.dots.mouth[0]) > before, 'arrow keys move a dot');
  await p.click('#swap'); await p.click('#colour');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#png')]);
  assert.equal(d.suggestedFilename(), 'two-faced.png');
  const [v] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), p.click('#video')]);
  assert.match(v.suggestedFilename(), /^two-faced\.(mp4|webm)$/); if (process.env.KEEP) await v.saveAs(process.env.KEEP + v.suggestedFilename());
  assert.deepEqual(net, []); assert.deepEqual(errors, []);
  assert.match(await p.evaluate(() => fetch('https://example.com').then(() => 'sent', () => 'blocked')), /blocked/);
  console.log('all good, no network requests'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
