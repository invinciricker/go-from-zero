// Lists every file the app needs in sw.js and gives the lot a new version, so phones fetch it again in one piece.
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), sw = path.join(root, 'sw.js'), dirs = ['css', 'data', 'engine', 'icons', 'js'];
const files = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(d + '/' + e.name) : [d + '/' + e.name]);
const list = ['index.html', 'manifest.webmanifest', ...dirs.flatMap(files)].filter(f => !/^(engine\/nn\.c|icons\/(card|widget|icon-(180|512|mask)).*)$/.test(f)).sort(), h = createHash('sha256');
for (const f of list) h.update(f + '\0').update(fs.readFileSync(path.join(root, f)));
const text = fs.readFileSync(sw, 'utf8').replace(/VERSION = '[^']*'/, `VERSION = '${h.digest('hex').slice(0, 10)}'`).replace(/FILES = \[[^\]]*\]/, 'FILES = ' + JSON.stringify(list.map(f => f === 'index.html' ? './' : f)));
fs.writeFileSync(sw, text); console.log(list.length + ' files, version ' + /VERSION = '(\w+)'/.exec(text)[1]);
