const { cpSync, rmSync, mkdirSync, readFileSync, readdirSync, statSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const viewsDir = path.join(root, 'views');
const copies = [
  ['public/img', 'public/img'],
  ['public/vendor', 'public/vendor'],
  ['vistas/imagenes', 'imagenes'],
  ['public/app.css', 'public/app.css'],
  ['public/js', 'public/js']
];

// Vercel publica public/ en la raíz. Los destinos reproducen las URLs de las vistas.
for (const dir of ['assets', 'recursos', 'imagenes', 'public']) {
  rmSync(path.join(publicDir, dir), { recursive: true, force: true });
}
for (const [source, target] of copies) {
  const destination = path.join(publicDir, target);
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(path.join(root, source), destination, { recursive: true });
}

const layout = readFileSync(path.join(viewsDir, 'layouts/main.ejs'), 'utf8');
const screenMap = layout.match(/const screens\s*=\s*\{([^}]*)\}/)?.[1] || '';
const screens = [...screenMap.matchAll(/'\.\.\/pages\/[^']+': '([\w-]+)'/g)].map((match) => match[1]);
require('./vendor').verifyFonts(path.join(publicDir, 'public/vendor'));
if (!screens.length) throw Error('Mapa de pantallas vacío');
const resources = new Set(screens.map((screen) => `/public/js/${screen}.js`));
for (const name of readdirSync(viewsDir, { recursive: true })) {
  if (!name.endsWith('.ejs')) continue;
  const template = readFileSync(path.join(viewsDir, name), 'utf8');
  for (const [, set] of template.matchAll(/\bsrcset="([^"]+)"/g)) {
    for (const candidate of set.split(',')) resources.add(candidate.trim().split(/\s+/)[0]);
  }
  for (const [, url] of template.matchAll(/\b(?:href|src)="(\/(?:assets|public|recursos|imagenes)\/[^"<]+)"/g)) {
    resources.add(url);
  }
}

const css = readFileSync(path.join(publicDir, 'public/app.css'), 'utf8');
for (const [, url] of css.matchAll(/url\(['"]?([^'")]+)/g)) {
  if (!url.startsWith('/public/')) throw Error('URL inesperada: ' + url);
  resources.add(url);
}

for (const url of resources) {
  const file = statSync(path.join(publicDir, url.slice(1)), { throwIfNoEntry: false });
  if (!file?.isFile() || !file.size) throw new Error(`Recurso estático ausente o vacío: ${url}`);
}
console.log(`Build estático listo. ${resources.size} recursos de las vistas verificados.`);
