export const state = {
  catalog: null,
  prices: null,
  settings: null,
  admin: {
    token: sessionStorage.getItem('lazur_admin_token') || '',
    tab: 'bookings',
    filter: 'all',
    bookings: null,
    loading: false,
  },
};

export async function apiGet(path) {
  const isStaticApi = path.startsWith('/api/');
  if (isStaticApi) throw Object.assign(new Error('Сервер записи недоступен на статической публикации'), { status: 503 });
  const res = await fetch(path, { headers: { Accept: 'application/json' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Ошибка загрузки'), { status: res.status, data });
  return data;
}

export async function apiSend(method, path, body, token = '') {
  if (path.startsWith('/api/')) throw Object.assign(new Error('API недоступен в статическом демо-режиме'), { status: 503 });
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Ошибка запроса'), { status: res.status, data });
  return data;
}

function readStaticOverride(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

export async function loadCore(force = false) {
  if (state.catalog && state.prices && state.settings && !force) return;
  const [catalog, prices, settings] = await Promise.all([
    apiGet('./data/catalog.json'),
    apiGet('./data/prices.json'),
    apiGet('./data/settings.json'),
  ]);
  state.catalog = catalog;
  state.catalog = readStaticOverride('lazur_static_catalog', catalog);
  state.prices = readStaticOverride('lazur_static_prices', prices);
  state.settings = readStaticOverride('lazur_static_settings', settings);
}

export async function refreshPrices() {
  state.prices = readStaticOverride('lazur_static_prices', null) || await apiGet(`./data/prices.json?t=${Date.now()}`);
  return state.prices;
}

export async function refreshSettings() {
  state.settings = readStaticOverride('lazur_static_settings', null) || await apiGet(`./data/settings.json?t=${Date.now()}`);
  return state.settings;
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

const nf = new Intl.NumberFormat('ru-RU');
export function money(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  return `${nf.format(Number(n))}\u00A0₽`;
}
export function fromPrice(n) {
  if (n === null || n === undefined) return 'по запросу';
  return `от ${money(n)}`;
}

export function groups() {
  return state.catalog?.groups || [];
}
export function groupInfo(id) {
  return groups().find((g) => g.id === id) || { id, name: id, title: id, description: '' };
}
export function groupOptions() {
  return groups().map((g) => ({ value: g.id, label: `${g.name} — ${g.title}` }));
}

export function getBrand(brandId) {
  return (state.catalog?.brands || []).find((b) => b.id === brandId) || null;
}
export function getModel(brandId, modelId) {
  return getBrand(brandId)?.models.find((m) => m.id === modelId) || null;
}
export function getGeneration(brandId, modelId, genId) {
  return getModel(brandId, modelId)?.generations.find((g) => g.id === genId) || null;
}
export function getCar(brandId, modelId, genId) {
  const brand = getBrand(brandId);
  const model = brand && brand.models.find((m) => m.id === modelId);
  const gen = model && model.generations.find((g) => g.id === genId);
  if (!brand || !model || !gen) return null;
  return { brand, model, gen, group: model.group };
}

export function allServices() {
  const out = [];
  for (const cat of state.prices?.categories || []) {
    for (const s of cat.services || []) out.push({ ...s, categoryId: cat.id, categoryName: cat.name });
  }
  return out;
}
export function findService(id) {
  return allServices().find((s) => s.id === id) || null;
}
export function getCategory(id) {
  return (state.prices?.categories || []).find((c) => c.id === id) || null;
}
export function minPrice(service) {
  const vals = groups().map((g) => Number(service.price?.[g.id])).filter((n) => Number.isFinite(n) && n > 0);
  return vals.length ? Math.min(...vals) : null;
}
export function servicePrice(service, groupId) {
  if (!service) return null;
  if (groupId && service.price?.[groupId] !== undefined) return Number(service.price[groupId]);
  return minPrice(service);
}

export function bodyKind(body = '') {
  const b = body.toLowerCase();
  if (/пикап/.test(b)) return 'pickup';
  if (/внедорожник|кроссовер/.test(b)) return 'suv';
  if (/минивэн|фургон|компактвэн/.test(b)) return 'minivan';
  if (/универсал/.test(b)) return 'wagon';
  if (/купе|кабриолет/.test(b)) return 'coupe';
  if (/хэтчбек|лифтбек/.test(b)) return 'hatchback';
  return 'sedan';
}

export function modelImage(model, gen = null) {
  const photo = gen?.photo || model?.photo || null;
  if (photo?.src) return { src: photo.src, isPlaceholder: false, photo };
  const kind = bodyKind(gen?.body || model?.generations?.[0]?.body || 'седан');
  return { src: `./assets/placeholders/${kind}.svg`, isPlaceholder: true, photo: null };
}

export function imgSrc(src) {
  const s = String(src || '');
  if (s.startsWith('data:') || s.startsWith('http://') || s.startsWith('https://')) return s;
  return `./${s.replace(/^\//, '')}`;
}

export function brandMonogram(name = '') {
  const cleaned = name.replace(/\(.*?\)/g, '').replace(/[^A-Za-zА-Яа-яЁё0-9]/g, ' ').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (!parts.length) return 'LD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function popularGeneration(model) {
  if (!model?.generations?.length) return null;
  return model.generations[model.generations.length - 1];
}

export function catalogStats() {
  const brands = state.catalog?.brands || [];
  const models = brands.reduce((n, b) => n + b.models.length, 0);
  const generations = brands.reduce((n, b) => n + b.models.reduce((k, m) => k + m.generations.length, 0), 0);
  const photos = brands.reduce((n, b) => n + b.models.filter((m) => m.photo).length, 0);
  return { brands: brands.length, models, generations, photos };
}

/* ---------- carsharing ---------- */
export function carsharingData() {
  return state.catalog?.carsharing || null;
}

export function carsharingTariffs() {
  return Array.isArray(carsharingData()?.tariffs) ? carsharingData().tariffs : [];
}

export function carsharingTariff(id) {
  const list = carsharingTariffs();
  return list.find((t) => t.id === id) || list.find((t) => t.id === 'c') || list[0] || null;
}

export function carsharingCities() {
  const list = carsharingData()?.cities;
  if (Array.isArray(list) && list.length) return list;
  return (state.settings?.cities || []).map((c) => ({ id: c.id, name: c.name }));
}

export function carsharingEntry(brandId, modelId) {
  const items = carsharingData()?.items;
  if (!items || !brandId || !modelId) return null;
  return items[`${brandId}/${modelId}`] || null;
}

export function carsharingEntryAvailable(entry, cityId) {
  return Boolean(entry && cityId && entry.cities && entry.cities[cityId]);
}

export function carsharingActiveEntries() {
  const out = [];
  for (const brand of state.catalog?.brands || []) {
    for (const model of brand.models || []) {
      const entry = carsharingEntry(brand.id, model.id);
      if (!entry?.enabled) continue;
      const gen = popularGeneration(model) || model.generations?.[0] || null;
      const tariff = carsharingTariff(model.group);
      out.push({
        key: `${brand.id}/${model.id}`,
        brand,
        model,
        gen,
        entry,
        tariff,
        group: groupInfo(model.group),
      });
    }
  }
  return out;
}

export function carsharingCarsCountByCity(cityId) {
  return carsharingActiveEntries().filter((x) => carsharingEntryAvailable(x.entry, cityId)).length;
}

export function featuredCars(limit = 6) {
  const out = [];
  for (const brand of state.catalog?.brands || []) {
    for (const model of brand.models) {
      if (!model.popular || !model.photo) continue;
      const gen = popularGeneration(model);
      if (gen) out.push({ brand, model, gen });
    }
  }
  // If there are not enough photographed popular models, add any photographed models.
  if (out.length < limit) {
    for (const brand of state.catalog?.brands || []) {
      for (const model of brand.models) {
        if (!model.photo) continue;
        if (out.some((x) => x.brand.id === brand.id && x.model.id === model.id)) continue;
        const gen = popularGeneration(model);
        if (gen) out.push({ brand, model, gen });
        if (out.length >= limit) break;
      }
      if (out.length >= limit) break;
    }
  }
  // Spread across brands for a nicer mix.
  const seen = new Set();
  const spread = [];
  for (const item of out) {
    if (!seen.has(item.brand.id) && spread.length < limit) {
      seen.add(item.brand.id);
      spread.push(item);
    }
  }
  for (const item of out) {
    if (spread.length >= limit) break;
    if (!spread.includes(item)) spread.push(item);
  }
  return spread.slice(0, limit);
}

export function sharePhotoCredit(photo) {
  if (!photo) return '';
  const author = photo.author || 'Wikimedia Commons';
  const license = photo.license || 'свободная лицензия';
  const licenseHtml = photo.licenseUrl
    ? `<a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(license)}</a>`
    : esc(license);
  return `Фото: ${esc(author)} · ${licenseHtml}`;
}

/* ---------- dates ---------- */
export function pad2(n) { return String(n).padStart(2, '0'); }

export function isoDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseIsoDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WEEKDAYS_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function dateChipLabel(iso) {
  const d = parseIsoDate(iso);
  return { weekday: WEEKDAYS[d.getDay()], day: String(d.getDate()), month: MONTHS_SHORT[d.getMonth()] };
}
export function formatDateHuman(iso) {
  if (!iso) return '';
  const d = parseIsoDate(iso);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}, ${WEEKDAYS_FULL[d.getDay()]}`;
}
export function formatDateShort(iso) {
  if (!iso) return '';
  const d = parseIsoDate(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}
export function formatDateTimeShort(isoDateTime) {
  if (!isoDateTime) return '';
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
export function plural(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
export function modelsWord(n) { return `${n} ${plural(n, 'модель', 'модели', 'моделей')}`; }
export function gensWord(n) { return `${n} ${plural(n, 'поколение', 'поколения', 'поколений')}`; }
export function servicesWord(n) { return `${n} ${plural(n, 'услуга', 'услуги', 'услуг')}`; }

export function bookingUrl({ brandId, modelId, genId, serviceId, city } = {}) {
  const p = new URLSearchParams();
  if (brandId) p.set('brand', brandId);
  if (modelId) p.set('model', modelId);
  if (genId) p.set('gen', genId);
  if (serviceId) p.set('service', serviceId);
  if (city) p.set('city', city);
  const q = p.toString();
  return `/booking${q ? `?${q}` : ''}`;
}

export function catalogUrl(brandId, modelId, genId) {
  const parts = ['/catalog', brandId, modelId, genId].filter(Boolean);
  return parts.join('/');
}

export function carsharingUrl(city) {
  return city ? `/carsharing?city=${encodeURIComponent(city)}` : '/carsharing';
}
