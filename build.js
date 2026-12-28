// Package a self-contained file that also works on computers without Node.
const fs = require('node:fs');
const path = require('node:path');
const types = {
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
function inlineAsset(file) {
  const data = fs.readFileSync(path.join(__dirname, file));
  return 'data:' + types[path.extname(file)] + ';base64,' + data.toString('base64');
}
const licenses = ['nunito', 'montserrat'].map((name) => read('assets/fonts/' + name + '-LICENSE.txt'));
licenses.push(read('node_modules/peerjs/LICENSE'));
let source = read('index.html');
// Only deployments with a backing service should call the same-origin account function.
if (
  process.env.BAIVUI_CLOUD === '1' ||
  (process.env.VERCEL && (process.env.DATABASE_URL || process.env.POSTGRES_URL))
) {
  source = source.replace('<head>', '<head><meta name="bai-vui-cloud" content="1">');
}
// A static distribution can point players to a separately hosted game server.
if (process.env.BAIVUI_SERVER_URL) {
  const url = new URL(process.env.BAIVUI_SERVER_URL);
  if (url.protocol !== 'https:') throw new Error('BAIVUI_SERVER_URL cần dùng HTTPS.');
  source = source.replace('<head>', () => `<head><meta name="bai-vui-server" content="${url.origin}/">`);
}
const scripts = Array.from(source.matchAll(/<script src="([^"]+)" defer>/g), (m) => m[1]);
scripts.unshift('node_modules/peerjs/dist/peerjs.min.js');
const bundled = source
  .replace(/\s*<link rel="preload"[^>]+>/g, '')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => '<style>' + read(file) + '</style>')
  .replace(/\s*<script src="[^"]+" defer><\/script>/g, '')
  .replace(
    '</body>',
    () =>
      scripts
        .map(
          (file) => '<script>\n' + read(file).replace(/^\/\/# sourceMappingURL=.*$/gm, '') + '</script>\n'
        )
        .join('') + '</body>'
  )
  .replace('</html>', () => '<!-- Licenses\n' + licenses.join('\n') + '\n-->\n</html>');
const out = path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });
// The web entry streams each soundtrack only when its table is entered.
const audioDir = path.join(out, 'assets', 'audio');
fs.mkdirSync(audioDir, { recursive: true });
for (const name of fs.readdirSync(path.join(__dirname, 'assets', 'audio'))) {
  if (name.endsWith('.mp3')) fs.copyFileSync(path.join(__dirname, 'assets', 'audio', name), path.join(audioDir, name));
}
const render = (offline) => bundled.replace(/assets\/[\w/-]+\.(?:woff2|webp|svg|mp3|wav)/g,
  file => !offline && file.endsWith('.mp3') ? file : inlineAsset(file));
// The two offline downloads remain fully self-contained.
for (const file of ['index.html', 'Casino-TechNews.html', 'Bai-Vui.html']) {
  fs.writeFileSync(path.join(out, file), render(file !== 'index.html'));
  console.log('Created dist/' + file);
}
