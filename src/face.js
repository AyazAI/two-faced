// Finds the eyes and mouth with MediaPipe Face Landmarker, on this device.
// It was made for people. To get statues and some animals too, it looks at the
// photo at several sizes, stretched and mirrored, and only trusts an answer
// that it gives more than once.
const Face = (() => {
  let ready;
  const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

  function load() {
    return ready ||= new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'vendor/face-model.js'; s.onload = ok; s.onerror = () => no(new Error('missing vendor/face-model.js'));
      document.head.append(s);
    }).then(async () => {
      const M = window.FACE_MODEL, url = (d, type) => URL.createObjectURL(new Blob([d], { type }));
      const lm = await M.vision.FaceLandmarker.createFromOptions(
        { wasmLoaderPath: url(M.loader, 'text/javascript'), wasmBinaryPath: url(bytes(M.wasm), 'application/wasm') },
        { baseOptions: { modelAssetBuffer: bytes(M.model), delegate: 'CPU' }, runningMode: 'IMAGE', minFaceDetectionConfidence: .1, minFacePresenceConfidence: .1 });
      M.wasm = M.model = null;
      return lm;
    }).catch(e => { ready = null; throw e; });
  }

  async function find(photo) {
    const lm = await load(), N = 384, c = document.createElement('canvas'), seen = [];
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    for (const pad of [1, .75, .55, .4, 1.5]) for (const tall of [1, 1.35]) for (const flip of [1, -1]) {
      const q = N * pad / Math.max(photo.width, photo.height * (pad > 1 ? 1 : tall)), w = photo.width * q, h = photo.height * q * tall;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#777'; g.fillRect(0, 0, N, N);
      g.setTransform(flip, 0, 0, 1, N / 2, N / 2); g.drawImage(photo.image, -w / 2, -h / 2, w, h);
      const f = lm.detect(c).faceLandmarks[0];
      if (!f) continue;
      const at = j => [((f[j].x * N - N / 2) * flip + w / 2) / w * photo.width, ((f[j].y * N - N / 2) + h / 2) / h * photo.height];
      const eyes = [at(468), at(473)].sort((a, b) => a[0] - b[0]), lip = at(13), lip2 = at(14);
      seen.push({ left: eyes[0], right: eyes[1], mouth: [(lip[0] + lip2[0]) / 2, (lip[1] + lip2[1]) / 2] });
    }
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let best = null, votes = 1;
    for (const a of seen) {
      const e = d(a.left, a.right);
      const n = seen.filter(b => d(a.left, b.left) < e * .13 && d(a.right, b.right) < e * .13 && d(a.mouth, b.mouth) < e * .25).length;
      if (n > votes) { votes = n; best = a; }
    }
    return best;
  }
  return { find };
})();
