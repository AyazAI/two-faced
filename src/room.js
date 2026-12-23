// The gallery. A picture is 1 unit wide; the camera stands `dist` units back.
const Room = (() => {
  const GAP = 1.75, FLOOR = 1.15, DEPTH = 26;

  // Halved copies, so a small picture is averaged down instead of sparkling.
  function halves(canvas) {
    const list = [canvas];
    while (list.at(-1).width > 32) {
      const c = document.createElement('canvas'); c.width = c.height = list.at(-1).width / 2;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(list.at(-1), 0, 0, c.width, c.height); list.push(c);
    }
    return list;
  }

  // cam: {x: which picture (0, 1, 2...), dist}. near: picture size in pixels at dist 1.
  function draw(g, W, H, cam, pictures, near, cy = .46) {
    const X = W / 2, Y = H * cy, s = near / cam.dist, cx = cam.x * GAP;
    const px = x => X + (x - cx) * s, py = y => Y + y * s;
    const toward = (x, y, z) => { const k = near / Math.max(.05, cam.dist - z); return [X + (x - cx) * k, Y + y * k]; };
    g.fillStyle = '#1d4b50'; g.fillRect(0, 0, W, H);

    // floor boards run from the wall to your feet
    const top = py(FLOOR), z = cam.dist - .06, end = Math.min(DEPTH, z);
    if (top < H) {
      g.fillStyle = '#a8743f'; g.fillRect(0, top, W, H - top);
      const half = Math.ceil(W / s / 2) + 6;
      for (let i = Math.floor((cx - half) / .5); i < (cx + half) / .5; i++) {
        const v = Math.abs(Math.sin(i * 91.7)) ;
        g.fillStyle = `rgba(${v > .5 ? '255,214,150' : '70,34,10'},${.05 + .1 * Math.abs(v - .5)})`;
        const a = toward(i * .5, FLOOR, 0), b = toward(i * .5 + .5, FLOOR, 0), c = toward(i * .5 + .5, FLOOR, end), d = toward(i * .5, FLOOR, end);
        g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.fill();
        g.strokeStyle = 'rgba(60,28,8,.35)'; g.lineWidth = Math.max(.5, s * .004);
        g.beginPath(); g.moveTo(...a); g.lineTo(...d); g.stroke();
      }
      const shade = g.createLinearGradient(0, top, 0, Math.min(H, top + s * .7) + 1);
      shade.addColorStop(0, 'rgba(40,18,4,.45)'); shade.addColorStop(1, 'rgba(40,18,4,0)');
      g.fillStyle = shade; g.fillRect(0, top, W, H - top);
      g.fillStyle = '#e9e2d0'; g.fillRect(0, py(FLOOR - .11), W, .11 * s);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, py(FLOOR - .012), W, .012 * s);
    }
    pictures.forEach((p, i) => {
      const x = px(i * GAP), r = s / 2;
      if (x + s < -s || x - s > W + s) return;
      const lamp = g.createRadialGradient(x, Y - r * .5, 0, x, Y - r * .2, s * 1.05);
      lamp.addColorStop(0, 'rgba(255,240,200,.34)'); lamp.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = lamp; g.fillRect(x - s * 1.1, Y - s * 1.3, s * 2.2, s * 2.4);
      const f = .035 * s, o = r + f;
      g.save(); g.shadowColor = 'rgba(0,16,20,.55)'; g.shadowBlur = .07 * s; g.shadowOffsetY = .03 * s;
      g.fillStyle = '#17120e'; g.fillRect(x - o, Y - o, o * 2, o * 2); g.restore();
      g.fillStyle = '#3a2c20'; g.fillRect(x - o, Y - o, o * 2, f * .28);
      if (p) {
        const c = p.filter(c => c.width >= s).at(-1) || p[0];
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.drawImage(c, x - r, Y - r, s, s);
      } else {
        g.fillStyle = '#e9e2d0'; g.fillRect(x - r, Y - r, s, s);
        g.fillStyle = '#1d4b50'; const k = s * .035;
        g.fillRect(x - s * .14, Y - k / 2, s * .28, k); g.fillRect(x - k / 2, Y - s * .14, k, s * .28);
      }
    });
  }

  // Which picture is under a point?
  function hit(mx, my, W, H, cam, count, near, cy = .46) {
    const s = near / cam.dist;
    for (let i = 0; i < count; i++)
      if (Math.abs(mx - W / 2 - (i - cam.x) * GAP * s) < s * .55 && Math.abs(my - H * cy) < s * .55) return i;
    return -1;
  }
  return { draw, hit, halves, GAP };
})();
