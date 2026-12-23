const $ = id => document.getElementById(id);
const room = $('room'), g = room.getContext('2d');
const FAR = 11;                                     // steps back, in picture widths
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pictures = SAMPLES.map(() => undefined);      // gallery wall, then your own
let pairs = [];                                     // {near, far} for each sample
let mine = null, prepared = null, dirty = 0;
let cam = { x: 0, dist: FAR }, goal = { x: 0, dist: FAR }, moving = 0;

const loadImage = src => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src;
});

async function sample(s) {
  const image = await loadImage(PHOTOS[s.file]), width = image.width, height = image.height;
  const [left, right, mouth] = s.dots.map(([x, y]) => [x * width, y * height]);
  return { image, width, height, name: s.name, dots: { left, right, mouth }, note: 'A sample. Swap in your own.' };
}

function hang(i, prep, options) {
  const c = document.createElement('canvas'); c.width = c.height = Blend.SIZE;
  Blend.render(prep, options, c.getContext('2d'));
  pictures[i] = Room.halves(c);
}

// ---- walking -------------------------------------------------------------
const toDist = t => FAR ** (1 - t), toT = d => 1 - Math.log(d) / Math.log(FAR);

function size() {
  const b = room.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1);
  if (room.width !== Math.round(b.width * k)) room.width = Math.round(b.width * k);
  if (room.height !== Math.round(b.height * k)) room.height = Math.round(b.height * k);
  const bar = $('walk').offsetHeight * k, H = room.height - bar;
  const sign = 62 * k;                               // room for the caption under the frame
  return { k, W: room.width, H: room.height, near: Math.min(room.width * .9, (H - sign) * .9), cy: (H - sign) * .5 / room.height };
}

function paint() {
  const v = size();
  Room.draw(g, v.W, v.H, cam, pictures, v.near, v.cy);
  const t = toT(cam.dist), i = Math.round(goal.x), pair = i < SAMPLES.length ? pairs[i] : mine;
  const label = $('label');
  let words = '';
  if (!pair) words = i === SAMPLES.length ? 'This frame is yours. Tap it.' : '';
  else if (t < .12) words = i < SAMPLES.length ? `From here: ${pair.far.name}.` : 'From here, your far photo.';
  else if (t > .93) words = i < SAMPLES.length ? `Up close: ${pair.near.name}.` : 'Up close, your near photo.';
  if (words) label.textContent = words;
  label.style.opacity = words ? 1 : 0;
  document.querySelector('header').style.opacity = t > .55 ? 0 : 1;
  $('step').textContent = goal.dist < 3 ? 'Step back' : 'Walk closer';
  if (document.activeElement !== $('dist') || moving) $('dist').value = t * 1000;
}

function walk() {
  if (moving) return;
  let last = performance.now();
  const tick = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const a = Math.log(cam.dist), b = Math.log(goal.dist), gap = b - a;
    const pace = still ? Infinity : 1.15 * dt;      // steady walk, easing at the end
    cam.dist = Math.exp(a + Math.sign(gap) * Math.min(Math.abs(gap), pace * Math.min(1, Math.abs(gap) * 3 + .08)));
    cam.x += (goal.x - cam.x) * (still ? 1 : 1 - Math.exp(-dt * 5));
    if (Math.abs(goal.x - cam.x) < .002) cam.x = goal.x;
    if (Math.abs(Math.log(cam.dist) - b) < .002) cam.dist = goal.dist;
    moving = cam.x === goal.x && cam.dist === goal.dist ? 0 : requestAnimationFrame(tick);
    paint();
  };
  moving = requestAnimationFrame(tick);
}

$('dist').oninput = e => { goal.dist = cam.dist = toDist(e.target.value / 1000); paint(); };
$('step').onclick = () => {
  const own = Math.round(goal.x) === SAMPLES.length && !mine;
  if (own) return openMaker();
  goal.dist = goal.dist < 3 ? FAR : 1; walk();
};
room.addEventListener('wheel', e => {
  if (document.body.classList.contains('making')) return;
  e.preventDefault();
  goal.dist = Math.max(1, Math.min(FAR, goal.dist * Math.exp(e.deltaY * .0022))); walk();
}, { passive: false });
let press = null;
room.onpointerdown = e => { press = { x: e.clientX, y: e.clientY, d: goal.dist, moved: false }; room.setPointerCapture(e.pointerId); };
room.onpointermove = e => {
  if (!press) return;
  const dy = e.clientY - press.y;
  if (Math.abs(dy) > 8) press.moved = true;
  if (press.moved) { goal.dist = cam.dist = Math.max(1, Math.min(FAR, press.d * Math.exp(dy * -.008))); paint(); }
};
room.onpointerup = e => {
  const p = press; press = null;
  if (!p || p.moved) return;
  const v = size(), b = room.getBoundingClientRect();
  const i = Room.hit((e.clientX - b.left) * v.k, (e.clientY - b.top) * v.k, v.W, v.H, cam, pictures.length, v.near, v.cy);
  if (i < 0) return;
  if (i === SAMPLES.length && !mine) return openMaker();
  if (i === Math.round(goal.x)) goal.dist = goal.dist < 3 ? FAR : 1; else goal.x = i;
  walk();
};
onkeydown = e => {
  if (e.target.matches('input, .dot') || document.body.classList.contains('making')) return;
  if (e.key === 'ArrowRight') goal.x = Math.min(pictures.length - 1, goal.x + 1);
  else if (e.key === 'ArrowLeft') goal.x = Math.max(0, goal.x - 1);
  else if (e.key === 'ArrowUp') goal.dist = Math.max(1, goal.dist / 1.5);
  else if (e.key === 'ArrowDown') goal.dist = Math.min(FAR, goal.dist * 1.5);
  else return;
  e.preventDefault(); walk();
};
onresize = paint;

// ---- making your own -----------------------------------------------------
const slots = {};
const settings = () => ({ reach: $('reach').value / 100, strength: $('strength').value / 100, colour: $('colour').checked });

// level 2: photos, dots or crop changed. level 1: only the look changed.
function refresh(level) {
  if (!dirty) requestAnimationFrame(() => {
    const l = dirty; dirty = 0;
    if (l > 1) prepared = Blend.prepare(mine.near, mine.far, $('zoom').value / 100);
    hang(SAMPLES.length, prepared, settings()); paint();
  });
  dirty = Math.max(dirty, level);
}

function openMaker() {
  if (!mine) {
    const p = pairs[Math.min(Math.round(goal.x), SAMPLES.length - 1)] || pairs[0];
    mine = { near: { ...p.near, dots: { ...p.near.dots } }, far: { ...p.far, dots: { ...p.far.dots } } };
  }
  $('maker').hidden = false; document.body.classList.add('making');
  goal.x = SAMPLES.length; goal.dist = 1;
  showSlots(); refresh(2); walk();
  $('maker').querySelector('.slot button').focus({ preventScroll: true });
}
$('open').onclick = openMaker;
$('close').onclick = () => { $('maker').hidden = true; document.body.classList.remove('making'); goal.dist = FAR; paint(); walk(); scrollTo(0, 0); $('step').focus(); };
$('swap').onclick = () => { [mine.near, mine.far] = [mine.far, mine.near]; showSlots(); refresh(2); };
$('reach').oninput = $('strength').oninput = $('colour').onchange = () => refresh(1);
$('zoom').oninput = () => refresh(2);

const NAMES = { left: 'Eye on the left', right: 'Eye on the right', mouth: 'Mouth' };
for (const [side, title] of [['near', 'Seen up close'], ['far', 'Seen from across the room']]) {
  const el = document.createElement('section'); el.className = 'slot';
  el.innerHTML = `<h3>${title}</h3><div class="photo"><canvas></canvas></div>
    <div class="row"><button type="button">Choose photo</button><span></span></div><input type="file" accept="image/*" hidden>`;
  const box = el.querySelector('.photo'), file = el.querySelector('input');
  const s = slots[side] = { el, canvas: el.querySelector('canvas'), note: el.querySelector('span'), dots: {} };
  for (const k in NAMES) {
    const d = s.dots[k] = document.createElement('button');
    d.type = 'button'; d.className = 'dot ' + k; d.title = NAMES[k]; d.setAttribute('aria-label', `${NAMES[k]}, ${title.toLowerCase()}. Arrow keys move it.`);
    const move = (x, y) => {
      const p = mine[side]; p.dots[k] = [Math.max(0, Math.min(p.width, x)), Math.max(0, Math.min(p.height, y))];
      place(side); refresh(2);
    };
    d.onpointerdown = e => { d.setPointerCapture(e.pointerId); e.preventDefault(); d.focus(); };
    d.onpointermove = e => {
      if (!d.hasPointerCapture(e.pointerId)) return;
      const b = box.getBoundingClientRect(), p = mine[side];
      move((e.clientX - b.left) / b.width * p.width, (e.clientY - b.top) / b.height * p.height);
    };
    d.onkeydown = e => {
      const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!v) return;
      e.preventDefault();
      const p = mine[side], n = p.width * (e.shiftKey ? .03 : .005);
      move(p.dots[k][0] + v[0] * n, p.dots[k][1] + v[1] * n);
    };
    box.append(d);
  }
  el.querySelector('.row button').onclick = () => file.click();
  file.onchange = () => { if (file.files[0]) take(side, file.files[0]); file.value = ''; };
  el.ondragover = e => { e.preventDefault(); el.classList.add('over'); };
  el.ondragleave = () => el.classList.remove('over');
  el.ondrop = e => { e.preventDefault(); el.classList.remove('over'); if (e.dataTransfer.files[0]) take(side, e.dataTransfer.files[0]); };
  $('slots').append(el);
}

function place(side) {
  const p = mine[side], s = slots[side];
  for (const k in s.dots) { s.dots[k].style.left = p.dots[k][0] / p.width * 100 + '%'; s.dots[k].style.top = p.dots[k][1] / p.height * 100 + '%'; }
}
function showSlots() {
  for (const side in slots) {
    const p = mine[side], s = slots[side], c = s.canvas;
    c.width = 720; c.height = Math.round(720 * p.height / p.width);
    c.getContext('2d').drawImage(p.image, 0, 0, c.width, c.height);
    s.note.textContent = p.note; place(side);
  }
}

async function take(side, blob) {
  let bmp;
  const url = URL.createObjectURL(blob);
  try { bmp = await loadImage(url); } catch { slots[side].note.textContent = "This browser can't open that file. Try a JPG or PNG."; return; }
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), image = document.createElement('canvas');
  image.width = Math.round(bmp.width * k); image.height = Math.round(bmp.height * k);
  image.getContext('2d').drawImage(bmp, 0, 0, image.width, image.height); URL.revokeObjectURL(url);
  const w = image.width, h = image.height;
  const photo = mine[side] = { image, width: w, height: h, note: 'Looking for the face…',
    dots: { left: [w * .37, h * .42], right: [w * .63, h * .42], mouth: [w * .5, h * .66] } };
  showSlots(); refresh(2);
  await new Promise(r => setTimeout(r, 60));        // let the page show that first
  const before = JSON.stringify(photo.dots);
  try {
    const found = await Face.find(photo);
    const touched = JSON.stringify(photo.dots) !== before;
    if (found && !touched) photo.dots = found;
    photo.note = found ? 'Found the face. Drag a dot if it is off.' : 'No face found by itself. Drag the dots to the eyes and mouth.';
  } catch (e) { console.warn(e); photo.note = "The face finder didn't start. Drag the dots to the eyes and mouth."; }
  if (mine.near === photo || mine.far === photo) { showSlots(); refresh(2); }
}

// ---- saving --------------------------------------------------------------
function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
$('png').onclick = () => pictures[SAMPLES.length][0].toBlob(b => { save(b, 'two-faced.png'); $('note').textContent = 'Saved. Look at it small, then big.'; });
$('print').onclick = async () => { $('paper').src = pictures[SAMPLES.length][0].toDataURL('image/png'); await $('paper').decode(); print(); };
$('video').onclick = async () => {
  const c = document.createElement('canvas'); c.width = c.height = 1080;
  const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t));
  if (!type || !c.captureStream) { $('note').textContent = "This browser can't record video. Saving the picture still works."; return; }
  const G = c.getContext('2d'), wall = [pictures[SAMPLES.length]], secs = 9, ease = t => t * t * (3 - 2 * t);
  const frame = t => {                              // far, walk in, look, walk out
    const u = t < 1.5 ? 0 : t < 4.2 ? ease((t - 1.5) / 2.7) : t < 5.8 ? 1 : ease(Math.max(0, 1 - (t - 5.8) / 2.7));
    Room.draw(G, 1080, 1080, { x: 0, dist: toDist(u) }, wall, 1000, .5);
  };
  $('video').disabled = true; $('note').textContent = `Recording. This takes ${secs} seconds.`;
  frame(0);
  const parts = [], rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 12e6 });
  rec.ondataavailable = e => parts.push(e.data);
  rec.onstop = () => { save(new Blob(parts, { type }), 'two-faced.' + (type.includes('mp4') ? 'mp4' : 'webm')); $('video').disabled = false; $('note').textContent = 'Video saved.'; };
  rec.start(); const t0 = performance.now();
  const tick = now => { const t = (now - t0) / 1000; frame(Math.min(secs, t)); if (t < secs) requestAnimationFrame(tick); else rec.stop(); };
  requestAnimationFrame(tick);
};

// ---- start ---------------------------------------------------------------
$('credits').innerHTML = 'Photos, blended here from the originals, all <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>: ' +
  SAMPLES.flatMap(s => [s.near, s.far]).map(p => `<a href="${p.url}">${p.file} by ${p.by}</a>`).join(', ') + '.';
(async () => {
  pictures.push(undefined); paint();
  for (let i = 0; i < SAMPLES.length; i++) {
    pairs[i] = { near: await sample(SAMPLES[i].near), far: await sample(SAMPLES[i].far) };
    hang(i, Blend.prepare(pairs[i].near, pairs[i].far)); paint();
    await new Promise(r => setTimeout(r));
  }
  document.body.dataset.ready = 1;
})();
