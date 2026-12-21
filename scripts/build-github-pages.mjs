import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const publicDir = path.join(root, 'public');
const docsDir = path.join(root, 'docs');

fs.rmSync(docsDir, { recursive: true, force: true });
fs.mkdirSync(docsDir, { recursive: true });
fs.cpSync(publicDir, docsDir, { recursive: true, force: true });

for (const name of ['catalog.json', 'prices.json', 'settings.json']) {
  fs.mkdirSync(path.join(docsDir, 'data'), { recursive: true });
  fs.copyFileSync(path.join(root, 'data', name), path.join(docsDir, 'data', name));
}

const indexPath = path.join(docsDir, 'index.html');
let index = fs.readFileSync(indexPath, 'utf8')
  .replace('http://localhost:3000', '')
  .replace('/assets/hero.jpg', '/assets/lazur-logo.svg');
fs.writeFileSync(indexPath, index);
fs.copyFileSync(indexPath, path.join(docsDir, '404.html'));

for (const dir of ['catalog', 'prices', 'booking', 'zapis', 'credits', 'privacy', 'admin']) {
  fs.mkdirSync(path.join(docsDir, dir), { recursive: true });
  fs.copyFileSync(indexPath, path.join(docsDir, dir, 'index.html'));
}

fs.writeFileSync(path.join(docsDir, '.nojekyll'), '');

const storePath = path.join(docsDir, 'js', 'store.js');
let store = fs.readFileSync(storePath, 'utf8');
store = store
  .replaceAll("'/api/catalog'", "'/data/catalog.json'")
  .replaceAll("'/api/prices'", "'/data/prices.json'")
  .replaceAll("'/api/settings'", "'/data/settings.json'")
  .replaceAll('`/api/prices?t=${Date.now()}`', '`/data/prices.json?t=${Date.now()}`')
  .replaceAll('`/api/settings?t=${Date.now()}`', '`/data/settings.json?t=${Date.now()}`')
  .replaceAll("const res = await fetch(path, { headers: { Accept: 'application/json' } });", "const isStaticApi = path.startsWith('/api/');\n  if (isStaticApi) throw Object.assign(new Error('Сервер записи недоступен на статической публикации'), { status: 503 });\n  const res = await fetch(path, { headers: { Accept: 'application/json' } });");
fs.writeFileSync(storePath, store);

const workflowDir = path.join(root, '.github', 'workflows');
fs.mkdirSync(workflowDir, { recursive: true });
const workflowPath = path.join(workflowDir, 'deploy.yml');
if (!fs.existsSync(workflowPath)) {
  fs.writeFileSync(workflowPath, `name: Deploy GitHub Pages\n\non:\n  push:\n    branches: [main]\n  workflow_dispatch:\n\npermissions:\n  contents: read\n  pages: write\n  id-token: write\n\nconcurrency:\n  group: pages\n  cancel-in-progress: true\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 20\n      - run: npm run build:github\n      - uses: actions/upload-pages-artifact@v3\n        with:\n          path: docs\n\n  deploy:\n    needs: build\n    runs-on: ubuntu-latest\n    environment:\n      name: github-pages\n      url: \${{ steps.deployment.outputs.page_url }}\n    steps:\n      - name: Deploy to GitHub Pages\n        id: deployment\n        uses: actions/deploy-pages@v4\n`);
}

console.log(`GitHub Pages build ready: ${docsDir}`);
