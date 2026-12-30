import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Copies data/*.json into dist/data/ during build and serves them in dev
 * so the clickable "JSON" source pill works alongside bundled imports,
 * keeping data/*.json as the single source of truth.
 */
function copyDataJsonPlugin(): Plugin {
  const dataDir = path.resolve(process.cwd(), 'data');

  return {
    name: 'copy-data-json',
    configureServer(server) {
      server.middlewares.use('/data', (req, res, next) => {
        const rawUrl = req.url ?? '';
        // Let Vite transform ES module imports (?import, ?raw, ?url)
        if (/[?&](import|raw|url)\b/.test(rawUrl)) return next();
        const clean = rawUrl.split('?')[0] ?? '';
        const fileName = path.basename(clean);
        if (!fileName.endsWith('.json')) return next();
        const filePath = path.join(dataDir, fileName);
        if (!fs.existsSync(filePath)) return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    generateBundle() {
      if (!fs.existsSync(dataDir)) return;
      for (const file of fs.readdirSync(dataDir)) {
        if (!file.endsWith('.json')) continue;
        this.emitFile({
          type: 'asset',
          fileName: `data/${file}`,
          source: fs.readFileSync(path.join(dataDir, file), 'utf8'),
        });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyDataJsonPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
  },
});
