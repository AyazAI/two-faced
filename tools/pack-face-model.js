// Repacks MediaPipe into vendor/face-model.js.
// npm i @mediapipe/tasks-vision@0.10.14, download face_landmarker.task (see README), then: node tools/pack-face-model.js face_landmarker.task
const fs = require('fs'), path = require('path'), p = path.dirname(require.resolve('@mediapipe/tasks-vision/package.json')) + '/', b = f => fs.readFileSync(f).toString('base64');
fs.writeFileSync(path.join(__dirname, '../vendor/face-model.js'),`// MediaPipe Tasks Vision 0.10.14 and its Face Landmarker model, by Google, Apache License 2.0.
// Packed into one file by tools/pack-face-model.js so the page also works offline.
window.FACE_MODEL = (() => { const exports = {}, module = { exports };
${fs.readFileSync(p+'vision_bundle.cjs','utf8').replace(/\/\/# sourceMappingURL.*/,'')}
return { vision: Object.keys(exports).length ? exports : module.exports, loader: ${JSON.stringify(fs.readFileSync(p+'wasm/vision_wasm_internal.js','utf8')).replace(/<\//g,'<\\/')},
wasm: "${b(p+'wasm/vision_wasm_internal.wasm')}",
model: "${b(process.argv[2])}" }; })();
`)
