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
  .replace('<head>', '<head>\n  <base href="./">')
  .replace('/assets/hero.jpg', './assets/lazur-logo.svg')
  .replace('href="/assets/favicon.svg"', 'href="./assets/favicon.svg"')
  .replace('href="/css/styles.css"', 'href="./css/styles.css"')
  .replace('href="/css/premium-effects.css"', 'href="./css/premium-effects.css"')
  .replace('href="/css/swiss-redesign.css"', 'href="./css/swiss-redesign.css"')
  .replace('href="/css/graphite.css"', 'href="./css/graphite.css"')
  .replace('href="/css/studio-chrome.css"', 'href="./css/studio-chrome.css"')
  .replace('src="/js/app.js"', 'src="./js/app.js"');
fs.writeFileSync(indexPath, index);
fs.copyFileSync(indexPath, path.join(docsDir, '404.html'));

function writeRouteHtml(relDir, depth) {
  const dir = path.join(docsDir, ...relDir.split('/'));
  fs.mkdirSync(dir, { recursive: true });
  const html = index.replace('<base href="./">', `<base href="${'../'.repeat(depth)}">`);
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

for (const dir of ['catalog', 'prices', 'booking', 'zapis', 'credits', 'privacy', 'admin', 'carsharing']) {
  writeRouteHtml(dir, 1);
}

{
  const catalogData = JSON.parse(fs.readFileSync(path.join(root, 'data', 'catalog.json'), 'utf8'));
  for (const brand of catalogData.brands || []) {
    if (!/^[a-z0-9-]+$/i.test(brand.id || '')) continue;
    writeRouteHtml(`catalog/${brand.id}`, 2);
    for (const model of brand.models || []) {
      if (!/^[a-z0-9-]+$/i.test(model.id || '')) continue;
      writeRouteHtml(`catalog/${brand.id}/${model.id}`, 3);
      for (const gen of model.generations || []) {
        if (!/^[a-z0-9-]+$/i.test(gen.id || '')) continue;
        writeRouteHtml(`catalog/${brand.id}/${model.id}/${gen.id}`, 4);
      }
    }
  }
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
store = store
  .replace("return `/${s.replace(/^\\//, '')}`;", "return `./${s.replace(/^\\//, '')}`;")
  .replaceAll("'/data/catalog.json'", "'./data/catalog.json'")
  .replaceAll("'/data/prices.json'", "'./data/prices.json'")
  .replaceAll("'/data/settings.json'", "'./data/settings.json'")
  .replaceAll('`/data/prices.json?t=${Date.now()}`', '`./data/prices.json?t=${Date.now()}`')
  .replaceAll('`/data/settings.json?t=${Date.now()}`', '`./data/settings.json?t=${Date.now()}`')
  .replace('export async function loadCore(force = false) {', `function readStaticOverride(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

export async function loadCore(force = false) {`)
  .replace("export async function apiSend(method, path, body, token = '') {", "export async function apiSend(method, path, body, token = '') {\n  if (path.startsWith('/api/')) throw Object.assign(new Error('API недоступен в статическом демо-режиме'), { status: 503 });")
  .replace('state.prices = prices;\n  state.settings = settings;', "state.catalog = readStaticOverride('lazur_static_catalog', catalog);\n  state.prices = readStaticOverride('lazur_static_prices', prices);\n  state.settings = readStaticOverride('lazur_static_settings', settings);")
  .replace('state.prices = await apiGet(`./data/prices.json?t=${Date.now()}`);', "state.prices = readStaticOverride('lazur_static_prices', null) || await apiGet(`./data/prices.json?t=${Date.now()}`);")
  .replace('state.settings = await apiGet(`./data/settings.json?t=${Date.now()}`);', "state.settings = readStaticOverride('lazur_static_settings', null) || await apiGet(`./data/settings.json?t=${Date.now()}`);");
fs.writeFileSync(storePath, store);

const routerPath = path.join(docsDir, 'js', 'router.js');
fs.writeFileSync(routerPath, `export function navigate(to, options = {}) {
  const clean = String(to || '/').replace(/^\\/?/, '/');
  const url = '#' + clean;
  if (options.replace) location.replace(url); else location.hash = clean;
}

function pathRoutePath() {
  let p = location.pathname || '/';
  try { p = decodeURI(p); } catch {}
  p = p.replace(/\\/index\\.html$/i, '').replace(/\\/+$/, '');
  const m = p.match(/^(.*)\\/(catalog|prices|booking|zapis|credits|privacy|admin|carsharing)(?:\\/(.*))?$/);
  if (!m) return '/';
  const rest = (m[3] || '').replace(/\\/+$/, '');
  return '/' + m[2] + (rest ? '/' + rest : '');
}

export function currentLocation() {
  const hash = location.hash || '';
  if (hash.startsWith('#locations') || hash.startsWith('#faq') || hash.startsWith('#before-after') || hash.startsWith('#gallery')) {
    const id = hash.slice(1).split('?')[0];
    return { pathname: '/', search: '', hash: '#' + id };
  }
  if (hash.startsWith('#/')) {
    const raw = hash.slice(1);
    const split = raw.indexOf('?');
    const pathname = split >= 0 ? raw.slice(0, split) : raw;
    const search = split >= 0 ? raw.slice(split) : '';
    return { pathname, search, hash: '' };
  }
  const path = pathRoutePath();
  if (path !== '/') return { pathname: path, search: location.search || '', hash: '' };
  return { pathname: '/', search: '', hash: '' };
}

export function initRouter() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    if (link.target === '_blank' || link.hasAttribute('download') || link.dataset.external !== undefined) return;
    const href = link.getAttribute('href') || '';
    if (href.startsWith('tel:') || href.startsWith('mailto:') || /^https?:/i.test(href)) return;
    if (href.startsWith('#')) {
      if (href.startsWith('#/')) return;
      event.preventDefault();
      const id = href.slice(1).split('?')[0];
      const targetHash = '#/?anchor=' + encodeURIComponent(id);
      if (location.hash !== targetHash) {
        location.hash = targetHash;
        return;
      }
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (href.startsWith('/')) {
      event.preventDefault();
      navigate(href);
      return;
    }
  });
  window.addEventListener('hashchange', () => window.dispatchEvent(new CustomEvent('app:navigate')));
}
`);

const adminPath = path.join(docsDir, 'js', 'pages', 'admin.js');
let admin = fs.readFileSync(adminPath, 'utf8');
const loginStart = admin.indexOf('async function doLogin(passcode)');
const bookingsStart = admin.indexOf('async function loadBookings');
if (loginStart >= 0 && bookingsStart >= 0) {
  admin = admin.slice(0, loginStart) + `async function doLogin(passcode) {
  const errEl = rootEl?.querySelector('#login-error');
  const btn = rootEl?.querySelector('#login-submit');
  if (passcode !== 'lazur05') {
    const message = 'На статической GitHub-версии локальный вход доступен кодом lazur05.';
    adminState.loginError = message;
    if (errEl) { errEl.textContent = message; errEl.hidden = false; }
    if (btn) { btn.disabled = false; btn.innerHTML = 'Войти'; }
    return;
  }
  setToken('static-local-admin');
  adminState.loginError = '';
  adminState.error = '';
  adminState.loading = false;
  adminState.bookings = loadStaticBookings();
  state.admin.tab = 'bookings';
  adminState.filter = 'all';
  adminState.search = '';
  adminState.cityFilter = 'all';
  adminState.dateFilter = '';
  adminState.carsDraft = null;
  adminState.carsQuery = '';
  adminState.carsFilter = 'all';
  adminState.carsLimit = 40;
  render();
}

function loadStaticBookings() {
  const result = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith('lazur_static_booking_')) {
        const booking = JSON.parse(localStorage.getItem(key));
        if (booking) result.push(booking);
      }
    }
  } catch {}
  return result.sort((a, b) => String(b.id).localeCompare(String(a.id)));
}

` + admin.slice(bookingsStart);
}
admin = admin
  .replace("if (t) apiSend('POST', '/api/admin/logout', undefined, t).catch(() => {});", "if (t && t !== 'static-local-admin') apiSend('POST', '/api/admin/logout', undefined, t).catch(() => {});")
  .replace("const data = await apiSend('GET', '/api/admin/bookings', undefined, token());\n    adminState.bookings = data.bookings || [];", "adminState.bookings = loadStaticBookings();")
  .replace("const data = await apiSend('PUT', '/api/admin/prices', payload, token());", "const data = { prices: payload };\n    try { localStorage.setItem('lazur_static_prices', JSON.stringify(payload)); } catch {}")
  .replace("const data = await apiSend('PUT', '/api/admin/settings', payload, token());", "const data = { ok: true };\n    try { localStorage.setItem('lazur_static_settings', JSON.stringify(payload)); } catch {}")
  .replace("const data = await apiSend('PATCH', `/api/admin/bookings/${encodeURIComponent(id)}`, { status }, token());", "const key = 'lazur_static_booking_' + id;\n      let booking = { id, status };\n      try { const raw = localStorage.getItem(key); if (raw) booking = { ...JSON.parse(raw), status }; localStorage.setItem(key, JSON.stringify(booking)); } catch {}\n      const data = { booking };")
  .replace("else if (action === 'reset-prices') { try { await refreshPrices(); } catch { /* ignore */ }", "else if (action === 'reset-prices') { try { localStorage.removeItem('lazur_static_prices'); await refreshPrices(); } catch { /* ignore */ }")
  .replace("else if (action === 'reset-settings') { try { await refreshSettings(); } catch { /* ignore */ }", "else if (action === 'reset-settings') { try { localStorage.removeItem('lazur_static_settings'); await refreshSettings(); } catch { /* ignore */ }");
admin = admin.replace('Введите код доступа, чтобы управлять заявками, ценами, автопарком и настройками сайта.', 'Демо-вход: изменения и заявки хранятся только в этом браузере. Это не защищённая рабочая админка.');
admin = admin.replace('Заявки, цены, автопарк и настройки сайта ${esc(state.settings?.brandName || \'Lazur Detail\')}.</p>', 'Заявки, цены, автопарк и настройки сайта ${esc(state.settings?.brandName || \'Lazur Detail\')}. Демо-режим: данные хранятся только в этом браузере.</p>');
fs.writeFileSync(adminPath, admin);

const bookingPath = path.join(docsDir, 'js', 'pages', 'booking.js');
let booking = fs.readFileSync(bookingPath, 'utf8');
booking = booking.replace("const data = await apiGet(`/api/slots?date=${encodeURIComponent(draft.date)}&city=${encodeURIComponent(draft.city)}`);", "const toMinutes = (value) => { const [hh, mm] = String(value).split(':').map(Number); return hh * 60 + (mm || 0); };\n    const open = toMinutes(state.settings?.booking?.openTime || '09:00');\n    const close = toMinutes(state.settings?.booking?.closeTime || '21:00');\n    const step = Math.max(15, Number(state.settings?.booking?.slotStepMinutes || 60));\n    const capacity = Math.max(1, Number(state.settings?.booking?.capacityPerSlot || 2));\n    const booked = [];\n    try { for (let i = 0; i < localStorage.length; i += 1) { const key = localStorage.key(i); if (!key?.startsWith('lazur_static_booking_')) continue; const item = JSON.parse(localStorage.getItem(key)); if (item?.city === draft.city && item?.date === draft.date && ['new', 'confirmed'].includes(item.status)) booked.push(item); } } catch {}\n    const today = isoDate(new Date());\n    const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();\n    const data = { slots: [] };\n    for (let t = open; t + step <= close; t += step) {\n      const hh = String(Math.floor(t / 60)).padStart(2, '0');\n      const mm = String(t % 60).padStart(2, '0');\n      const time = hh + ':' + mm;\n      const taken = booked.filter((item) => item.time === time).length;\n      const past = draft.date === today && t <= nowMinutes + 30;\n      data.slots.push({ time, available: !past && taken < capacity, left: Math.max(0, capacity - taken), past });\n    }");
booking = booking.replace("const data = await apiSend('POST', '/api/bookings', body);", "const car = selectedCar();\n    const services = (body.services || []).map((id) => { const service = findService(id); return service ? { id: service.id, name: service.name, from: car ? Number(service.price?.[car.group] || 0) : null } : null; }).filter(Boolean);\n    const totalFrom = car ? services.reduce((sum, service) => sum + Number(service.from || 0), 0) : null;\n    const data = { booking: { id: 'LD-' + String(Date.now()).slice(-8), createdAt: new Date().toISOString(), ...body, services, status: 'new', cityName: cityName(body.city), carLabel: carLabel(), totalFrom } };\n    try { localStorage.setItem('lazur_static_booking_' + data.booking.id, JSON.stringify(data.booking)); } catch {}");
booking = booking.replace("администратор подтвердит время и пришлёт точный адрес.</p>", "администратор подтвердит время и пришлёт точный адрес.</p>\n    <div class=\"price-group-note\" role=\"note\" style=\"margin-top:12px\">Демо-режим: запись и занятость времени сохраняются только в этом браузере.</div>");
booking = booking.replace("const p = new URLSearchParams(window.location.search);", "const hashQuery = window.location.hash.split('?')[1] || window.location.search.replace(/^\\?/, '');\n  const p = new URLSearchParams(hashQuery);");
fs.writeFileSync(bookingPath, booking);

const pricesPath = path.join(docsDir, 'js', 'pages', 'prices.js');
let prices = fs.readFileSync(pricesPath, 'utf8');
prices = prices.replace("const fromUrl = new URLSearchParams(window.location.search).get('group');", "const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search.replace(/^\\?/, '')).get('group');");
fs.writeFileSync(pricesPath, prices);

const appPath = path.join(docsDir, 'js', 'app.js');
let app = fs.readFileSync(appPath, 'utf8');
app = app
  .replace("const loc = currentLocation();", "const loc = currentLocation();")
  .replace("if (loc.pathname === '/')", "if (loc.pathname === '/' || loc.pathname === '')")
  .replace("if (loc.hash) scrollToHash(loc.hash);\n  else window.scrollTo({ top: 0, left: 0 });", "if (loc.hash) scrollToHash(loc.hash);\n  else if (loc.search.startsWith('?anchor=')) {\n    const anchor = decodeURIComponent(loc.search.slice(8));\n    requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));\n  } else window.scrollTo({ top: 0, left: 0 });")
  .replace('href="/"', 'href="#/"')
  .replaceAll('href="/catalog', 'href="#/catalog')
  .replaceAll('href="/prices', 'href="#/prices')
  .replaceAll('href="/booking', 'href="#/booking')
  .replaceAll('href="/zapis', 'href="#/zapis')
  .replaceAll('href="/credits', 'href="#/credits')
  .replaceAll('href="/privacy', 'href="#/privacy')
  .replaceAll('href="/admin', 'href="#/admin')
  .replaceAll('href="/carsharing', 'href="#/carsharing')
  .replaceAll('href="/\#', 'href="#');
fs.writeFileSync(appPath, app);

function walkAndPatch(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walkAndPatch(file);
    else if (/\.(html|js|css)$/.test(entry.name)) {
      let text = fs.readFileSync(file, 'utf8');
      text = text
        .replaceAll('src="/assets/', 'src="./assets/')
        .replaceAll('src="/js/', 'src="./js/')
        .replaceAll('href="/css/', 'href="./css/')
        .replaceAll('href="/assets/', 'href="./assets/')
        .replaceAll('href="/"', 'href="#/"')
        .replaceAll('href="/catalog', 'href="#/catalog')
        .replaceAll('href="/prices', 'href="#/prices')
        .replaceAll('href="/booking', 'href="#/booking')
        .replaceAll('href="/zapis', 'href="#/zapis')
        .replaceAll('href="/credits', 'href="#/credits')
        .replaceAll('href="/privacy', 'href="#/privacy')
        .replaceAll('src="./assets/projects/', 'src="assets/projects/')
        .replaceAll('href="/admin', 'href="#/admin')
        .replaceAll('href="/carsharing', 'href="#/carsharing')
        .replaceAll('href="/#locations"', 'href="#locations"')
        .replaceAll('href="/#faq"', 'href="#faq"')
        .replaceAll('src="/${esc(', 'src="./${esc(')
        .replaceAll('src="/`', 'src="./`')
        .replaceAll('`/assets/', '`./assets/')
        .replaceAll('`/data/', '`./data/');
      fs.writeFileSync(file, text);
    }
  }
}
walkAndPatch(docsDir);

const workflowDir = path.join(root, '.github', 'workflows');
fs.mkdirSync(workflowDir, { recursive: true });
const workflowPath = path.join(workflowDir, 'deploy.yml');
if (!fs.existsSync(workflowPath)) {
  fs.writeFileSync(workflowPath, `name: Deploy GitHub Pages\n\non:\n  push:\n    branches: [main]\n  workflow_dispatch:\n\npermissions:\n  contents: read\n  pages: write\n  id-token: write\n\nconcurrency:\n  group: pages\n  cancel-in-progress: true\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 20\n      - run: npm run build:github\n      - uses: actions/upload-pages-artifact@v3\n        with:\n          path: docs\n\n  deploy:\n    needs: build\n    runs-on: ubuntu-latest\n    environment:\n      name: github-pages\n      url: \${{ steps.deployment.outputs.page_url }}\n    steps:\n      - name: Deploy to GitHub Pages\n        id: deployment\n        uses: actions/deploy-pages@v4\n`);
}

console.log(`GitHub Pages build ready: ${docsDir}`);
