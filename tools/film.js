// node tools/film.js out.mp4   Films the demo frame by frame (needs playwright and ffmpeg).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const FPS = 30, SECS = 29, WORKERS = 3, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
const only = (process.env.ONLY || '').split(',').filter(Boolean).map(Number);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const todo = only.length ? only.map(t => Math.round(t * FPS)) : [...Array(FPS * SECS).keys()];
  await Promise.all([...Array(WORKERS)].map(async (_, w) => {
    const p = await b.newPage();
    await p.goto('file://' + path.join(__dirname, '../index.html')); await p.waitForSelector('body[data-ready]');
    await p.evaluate(() => {
      const S = 1080, c = document.createElement('canvas'), G = c.getContext('2d'); c.width = c.height = S;
      const ease = t => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
      // time, picture, closeness
      const path = [[0, 0, 0], [2.4, 0, 0], [5.4, 0, 1], [7.4, 0, 1], [9.6, 0, 0], [10.6, 1, 0], [11.4, 1, 0], [13.4, 1, 1], [14.7, 1, 1], [16, 2, .42], [16.4, 2, .3], [17.2, 2, 0], [18, 2, 0], [19.8, 2, 1], [21, 2, 1]];
      const says = [[.3, 2.6, 'From here, a lion.'], [5.2, 7.3, 'Up close, a stone soldier.'], [7.9, 9.9, 'Same picture. Nothing changed but the distance.'], [10.5, 11.6, 'A white tiger.'], [13.2, 14.7, 'A very good dog.'], [17, 18.2, 'An owl.'], [19.6, 21, 'An annoyed cat.'],
        [21.5, 23.6, 'Pick any two photos.'], [23.6, 25.6, 'Eyes land on eyes, mouth on mouth.']];
      const text = (s, y, font, fill) => { G.font = font; G.fillStyle = fill; G.textAlign = 'center'; G.fillText(s, S / 2, y); };
      window.shot = t => {
        if (t < 21.3) {
          let i = 0; while (i < path.length - 2 && path[i + 1][0] < t) i++;
          const [t0, x0, c0] = path[i], [t1, x1, c1] = path[i + 1], k = ease((t - t0) / (t1 - t0));
          Room.draw(G, S, S, { x: mix(x0, x1, k), dist: toDist(mix(c0, c1, k)) }, pictures.slice(0, 4), 850, .45);
        } else if (t < 26) {
          G.fillStyle = '#1d4b50'; G.fillRect(0, 0, S, S);
          const q = pairs[3], f = Blend.frame(q.near, q.far), join = ease((t - 23.6) / 1.1), show = ease((t - 24.6) / .7);
          for (const [ph, m, side] of [[q.near, f.N, -1], [q.far, f.F, 1]]) {
            const enter = ease((t - 21.3) / .5), P = mix(480, 760, join), k = P / 1024;
            const cx = S / 2 + side * mix(265, 0, join) + side * (1 - enter) * 700, cy = mix(500, 470, join);
            G.save(); G.translate(cx - P / 2, cy - P / 2); G.beginPath(); G.rect(0, 0, P, P); G.clip();
            G.fillStyle = '#0f2f33'; G.fillRect(0, 0, P, P);
            G.globalAlpha = side > 0 ? 1 - .5 * join : 1;
            G.save(); G.transform(...m.map(v => v * k)); G.drawImage(ph.image, 0, 0); G.restore(); G.globalAlpha = 1 - show;
            Object.values(ph.dots).forEach((d, i) => {
              const on = ease((t - 22.2 - i * .25) / .2); if (!on) return;
              const x = (m[0] * d[0] + m[2] * d[1] + m[4]) * k, y = (m[1] * d[0] + m[3] * d[1] + m[5]) * k;
              G.beginPath(); G.arc(x, y, 15 * on, 0, 7); G.lineWidth = 11; G.strokeStyle = '#000'; G.stroke(); G.lineWidth = 6; G.strokeStyle = '#f2b33d'; G.stroke();
            });
            G.restore();
          }
          if (show) { G.globalAlpha = show; G.drawImage(pictures[3][0], S / 2 - 380, 90, 760, 760); G.globalAlpha = 1; }
        } else {
          Room.draw(G, S, S, { x: 1.5, dist: toDist(.12) }, pictures.slice(0, 4), 1080, .52);
          text('Two-Faced', 190, '120px Gloock', '#f1ecdf');
          text('Make one from your own two photos.', 262, '600 40px Familjen', '#f1ecdf');
          text('Free, open source, and your photos never leave your device.', 1010, '600 34px Familjen', '#fff');
        }
        const s = says.find(s => t >= s[0] && t < s[1]);
        if (s) {
          G.globalAlpha = Math.min(1, (t - s[0]) / .2, (s[1] - t) / .2); G.font = '600 40px Familjen';
          const w = G.measureText(s[2]).width + 56;
          G.fillStyle = '#f1ecdf'; G.fillRect(S / 2 - w / 2, 972, w, 76); text(s[2], 1023, '600 40px Familjen', '#1a2422'); G.globalAlpha = 1;
        }
        return c.toDataURL('image/jpeg', .94);
      };
      return Promise.all([document.fonts.load('600 40px Familjen'), document.fonts.load('120px Gloock')]);
    });
    for (let i = w; i < todo.length; i += WORKERS) {
      const u = await p.evaluate(t => shot(t), todo[i] / FPS);
      fs.writeFileSync(path.join(dir, String(i).padStart(5, '0') + '.jpg'), Buffer.from(u.split(',')[1], 'base64'));
    }
  }));
  await b.close();
  if (only.length) return console.log(dir);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', FPS, '-i', path.join(dir, '%05d.jpg'), '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', process.argv[2] || 'demo.mp4']);
  fs.rmSync(dir, { recursive: true });
})();
