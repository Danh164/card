// Package a self-contained file that also works on computers without Node.
const fs = require('node:fs');
const path = require('node:path');
const types = { '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
function inlineAsset(file) {
  const data = fs.readFileSync(path.join(__dirname, file));
  return 'data:' + types[path.extname(file)] + ';base64,' + data.toString('base64');
}
const licenses = ['nunito', 'montserrat'].map((name) => read('assets/fonts/' + name + '-LICENSE.txt'));
const html = read('index.html')
  .replace(/\s*<link rel="preload"[^>]+>/g, '')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => '<style>' + read(file) + '</style>')
  .replace(/\s*<script src="[^"]+" defer><\/script>/g, '')
  .replace(
    '</body>',
    () => ['games.js', 'app.js'].map((file) => '<script>\n' + read(file) + '</script>\n').join('') + '</body>'
  )
  .replace(/assets\/[\w/-]+\.(?:woff2|webp|svg)/g, inlineAsset)
  .replace('</html>', () => '<!-- Font licenses\n' + licenses.join('\n') + '\n-->\n</html>');
const out = path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });
// Static hosts serve index.html at /. Keep the original offline download URL too.
for (const file of ['index.html', 'Bai-Vui.html']) {
  fs.writeFileSync(path.join(out, file), html);
  console.log('Created dist/' + file);
}
