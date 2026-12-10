const { cpSync, mkdirSync, readFileSync, readdirSync, statSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const viewsDir = path.join(root, 'views');
const copies = [
  ['node_modules/admin-lte/dist', 'assets/adminlte'],
  ['node_modules/bootstrap/dist', 'assets/bootstrap'],
  ['node_modules/jquery/dist', 'assets/jquery'],
  ['vistas/recursos/dist', 'recursos/dist'],
  ['vistas/recursos/bower_components/font-awesome', 'recursos/bower_components/font-awesome'],
  ['vistas/recursos/bower_components/Ionicons', 'recursos/bower_components/Ionicons'],
  ['vistas/imagenes', 'imagenes'],
  ['public/app.css', 'public/app.css'],
  ['public/js', 'public/js']
];

// Vercel publica public/ en la raíz. Los destinos reproducen las URLs de las vistas.
for (const [source, target] of copies) {
  const destination = path.join(publicDir, target);
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(path.join(root, source), destination, { recursive: true });
}

const layout = readFileSync(path.join(viewsDir, 'layouts/main.ejs'), 'utf8');
const screens = [...layout.matchAll(/'\.\.\/pages\/[^']+': '([\w-]+)'/g)].map((match) => match[1]);
const resources = new Set(screens.map((screen) => `/public/js/${screen}.js`));
for (const name of readdirSync(viewsDir, { recursive: true })) {
  if (!name.endsWith('.ejs')) continue;
  const template = readFileSync(path.join(viewsDir, name), 'utf8');
  for (const [, url] of template.matchAll(/\b(?:href|src)="(\/(?:assets|public|recursos|imagenes)\/[^"<]+)"/g)) {
    resources.add(url);
  }
}

for (const url of resources) {
  const file = statSync(path.join(publicDir, url.slice(1)), { throwIfNoEntry: false });
  if (!file?.isFile() || !file.size) throw new Error(`Recurso estático ausente o vacío: ${url}`);
}
console.log(`Build estático listo. ${resources.size} recursos de las vistas verificados.`);
