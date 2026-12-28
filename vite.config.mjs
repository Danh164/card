import { defineConfig } from 'vite';
import { createRequire } from 'node:module';
const rooms = createRequire(import.meta.url)('./server.js');
const { accountFile } = createRequire(import.meta.url)('./accounts.js');

export default defineConfig({
  server: { watch: { ignored: ['**/dist/**'] } },
  plugins: [
    {
      name: 'bai-vui-rooms',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use(rooms.attach(server.httpServer, accountFile()));
      },
      transformIndexHtml(html) {
        return html.replace('<head>', '<head>' + rooms.marker);
      },
    },
  ],
});
