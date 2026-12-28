import { defineConfig } from 'vite';
import { createRequire } from 'node:module';
const rooms = createRequire(import.meta.url)('./server.js');

export default defineConfig({
  server: { watch: { ignored: ['**/dist/**'] } },
  plugins: [
    {
      name: 'bai-vui-rooms',
      apply: 'serve',
      configureServer(server) {
        rooms.attach(server.httpServer);
      },
      transformIndexHtml(html) {
        return html.replace('<head>', '<head>' + rooms.marker);
      },
    },
  ],
});
