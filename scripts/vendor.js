const { cpSync, readFileSync, rmSync, statSync } = require('node:fs');
const path = require('node:path');
const packages = path.resolve(__dirname, '../node_modules/@tabler');
const vendor = path.resolve(__dirname, '../public/vendor');

function fonts(dir) {
  const css = readFileSync(path.join(dir, 'tabler-icons.min.css'), 'utf8');
  const files = new Set();
  for (const [, url] of css.matchAll(/url\(\s*["']?([^"')\s]+)/g)) {
    const file = url.split(/[?#]/)[0];
    if (!/^(?:\.\/)?fonts\/[\w.-]+\.woff2?$/.test(file)) throw Error('Fuente inesperada: ' + file);
    files.add(file);
  }
  if (!files.size) throw Error('CSS sin fuentes');
  return files;
}

function verifyFonts(dir) {
  const files = fonts(dir);
  for (const file of files) {
    const info = statSync(path.join(dir, file));
    if (!info.isFile() || !info.size) throw Error('Fuente inválida: ' + file);
  }
  console.log(files.size + ' fuentes verificadas en ' + dir);
}

if (require.main === module) {
  rmSync(vendor, { recursive: true, force: true });
  for (const ext of ['css', 'js']) {
    const file = 'tabler.min.' + ext;
    cpSync(path.join(packages, 'core/dist', ext, file), path.join(vendor, file));
  }
  const icons = path.join(packages, 'icons-webfont/dist');
  for (const file of ['tabler-icons.min.css', ...fonts(icons)]) {
    cpSync(path.join(icons, file), path.join(vendor, file));
  }
  verifyFonts(vendor);
}
module.exports = { verifyFonts };
