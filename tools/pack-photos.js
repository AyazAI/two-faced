// Writes photos/*.jpg into src/photos.js, so the page works when opened from disk.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const all = {};
for (const f of fs.readdirSync(path.join(root, 'photos')).filter(f => f.endsWith('.jpg')))
  all[f.slice(0, -4)] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'photos', f)).toString('base64');
fs.writeFileSync(path.join(root, 'src/photos.js'), 'const PHOTOS = ' + JSON.stringify(all, null, 1) + ';\n');
