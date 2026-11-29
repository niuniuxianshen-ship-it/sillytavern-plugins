const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const source = name => fs.readFileSync(path.join(root, 'src', name), 'utf8');
let html = source('index.html');
html = html.replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${source('styles.css')}\n</style>`);
for (const name of ['core.js', 'demo.js', 'app.js']) {
  const script = source(name);
  if (/<\/script/i.test(script)) throw new Error(`Unsafe inline script delimiter: ${name}`);
  html = html.replace(`<script src="${name}"></script>`, () => `<script>\n${script}\n</script>`);
}
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'index.html'), html, 'utf8');
console.log(`Built dist/index.html (${Buffer.byteLength(html)} bytes). No runtime dependencies.`);
