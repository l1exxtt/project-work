'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || 'lazur05';
const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;

const FILES = {
  catalog: path.join(DATA_DIR, 'catalog.json'),
  prices: path.join(DATA_DIR, 'prices.json'),
  settings: path.join(DATA_DIR, 'settings.json'),
  bookings: path.join(DATA_DIR, 'bookings.json'),
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

const sessions = new Map();
const rateBuckets = new Map();
const loginBuckets = new Map();

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    return fallback;
  }
}

function writeJson(file, value) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

if (!fs.existsSync(FILES.bookings)) writeJson(FILES.bookings, []);

function getCatalog() { return readJson(FILES.catalog, { brands: [], groups: [] }); }
function getPrices() { return readJson(FILES.prices, { categories: [] }); }
function getSettings() { return readJson(FILES.settings, {}); }
function getBookings() { return readJson(FILES.bookings, []); }

function publicSettings(s) {
  return {
    brandName: s.brandName,
    brandLatin: s.brandLatin,
    tagline: s.tagline,
    phone: s.phone || '',
    whatsapp: s.whatsapp || '',
    telegram: s.telegram || '',
    cities: s.cities || [],
    booking: s.booking || {},
  };
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function sendError(res, status, message, extra = {}) {
  send(res, status, { ok: false, error: message, ...extra });
}

function readBody(req, limit = 512 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(Object.assign(new Error('payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(Object.assign(new Error('invalid json'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
}

function rateLimit(map, key, limit, windowMs) {
  const now = Date.now();
  const item = map.get(key);
  if (!item || now > item.resetAt) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  item.count += 1;
  return item.count <= limit;
}

function moscowNowParts() {
  const now = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`,
    time: `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`,
    minutes: now.getUTCHours() * 60 + now.getUTCMinutes(),
  };
}

function timeToMinutes(t) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(t || ''));
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

function validDateString(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function dateDiffDays(fromStr, toStr) {
  const a = Date.parse(`${fromStr}T00:00:00Z`);
  const b = Date.parse(`${toStr}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

function findCar(catalog, brandId, modelId, genId) {
  const brand = catalog.brands.find((b) => b.id === brandId);
  if (!brand) return null;
  const model = brand.models.find((m) => m.id === modelId);
  if (!model) return null;
  const generation = model.generations.find((g) => g.id === genId);
  if (!generation) return null;
  return {
    brandId: brand.id,
    brandName: brand.name,
    modelId: model.id,
    modelName: model.name,
    genId: generation.id,
    genName: generation.name,
    years: generation.years,
    body: generation.body,
    group: model.group,
    label: `${brand.name} ${model.name}, ${generation.name} (${generation.years})`,
  };
}

function findService(prices, id) {
  for (const category of prices.categories || []) {
    for (const service of category.services || []) {
      if (service.id === id) return service;
    }
  }
  return null;
}

function slotsFor(date, cityId) {
  const settings = getSettings();
  const catalog = getCatalog();
  const city = (settings.cities || []).find((c) => c.id === cityId);
  if (!city) return { error: 'Неизвестный город' };
  if (!validDateString(date)) return { error: 'Некорректная дата' };
  const now = moscowNowParts();
  const diff = dateDiffDays(now.date, date);
  const daysAhead = Number(settings.booking?.daysAhead ?? 21);
  if (diff < 0) return { error: 'Нельзя записаться на прошедшую дату' };
  if (diff > daysAhead) return { error: `Онлайн-запись доступна на ${daysAhead} дней вперёд` };

  const step = Math.max(15, Number(settings.booking?.slotStepMinutes ?? 60));
  const open = timeToMinutes(settings.booking?.openTime || '09:00');
  const close = timeToMinutes(settings.booking?.closeTime || '21:00');
  const capacity = Math.max(1, Number(settings.booking?.capacityPerSlot ?? 2));
  const bookings = getBookings().filter((b) => b.city === cityId && b.date === date && ['new', 'confirmed'].includes(b.status));

  const slots = [];
  for (let t = open; t + step <= close; t += step) {
    const hh = String(Math.floor(t / 60)).padStart(2, '0');
    const mm = String(t % 60).padStart(2, '0');
    const time = `${hh}:${mm}`;
    const taken = bookings.filter((b) => b.time === time).length;
    const isPast = diff === 0 && t <= now.minutes + 30;
    slots.push({ time, available: !isPast && taken < capacity, left: Math.max(0, capacity - taken), past: isPast });
  }
  return { slots, capacity, step, city: cityId, date };
}

function cleanString(value, max = 200) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function validateCatalog(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 'Некорректная структура каталога';
  if (!Array.isArray(payload.brands) || !payload.brands.length) return 'В каталоге нет марок';
  if (!Array.isArray(payload.groups) || !payload.groups.length) return 'В каталоге нет классов автомобилей';
  const groupIds = new Set(payload.groups.map((g) => g && g.id));
  const brandIds = new Set();
  const carCount = { brands: 0, models: 0 };
  for (const brand of payload.brands) {
    if (!brand || typeof brand !== 'object') return 'Некорректная марка в каталоге';
    if (typeof brand.id !== 'string' || !/^[a-z0-9-]{2,40}$/.test(brand.id)) return 'Некорректный id марки';
    if (brandIds.has(brand.id)) return `Марка ${brand.id} повторяется`;
    brandIds.add(brand.id);
    if (!cleanString(brand.name) || !Array.isArray(brand.models)) return `Некорректные данные марки ${brand.id}`;
    const modelIds = new Set();
    for (const model of brand.models) {
      if (!model || typeof model !== 'object') return `Некорректная модель в марке ${brand.name}`;
      if (typeof model.id !== 'string' || !/^[a-z0-9-]{1,60}$/.test(model.id)) return `Некорректный id модели в марке ${brand.name}`;
      if (modelIds.has(model.id)) return `Модель ${model.id} повторяется в марке ${brand.name}`;
      modelIds.add(model.id);
      if (!cleanString(model.name)) return `У модели нет названия в марке ${brand.name}`;
      if (!groupIds.has(model.group)) return `Неизвестный класс у ${brand.name} ${model.name}`;
      if (!Array.isArray(model.generations) || !model.generations.length) return `У ${brand.name} ${model.name} нет поколений`;
      for (const gen of model.generations) {
        if (!gen || typeof gen.id !== 'string' || !cleanString(gen.name)) return `Некорректное поколение у ${brand.name} ${model.name}`;
        if (!Number.isFinite(Number(gen.yearFrom))) return `У ${brand.name} ${model.name} не указан год начала выпуска`;
      }
      const photo = model.photo;
      if (photo !== undefined && photo !== null) {
        if (typeof photo !== 'object') return `Некорректное фото у ${brand.name} ${model.name}`;
        const src = String(photo.src || '');
        if (src.length > 1_200_000) return `Слишком большое фото у ${brand.name} ${model.name}`;
        if (src && !/^(data:image\/(?:webp|jpeg|jpg|png);base64,|https?:\/\/|\/|assets\/)/i.test(src)) return `Недопустимый источник фото у ${brand.name} ${model.name}`;
      }
      carCount.models += 1;
    }
    carCount.brands += 1;
  }
  if (payload.carsharing !== undefined) {
    const cs = payload.carsharing;
    if (!cs || typeof cs !== 'object' || (cs.items !== undefined && (typeof cs.items !== 'object' || Array.isArray(cs.items)))) return 'Некорректный раздел каршеринга';
    for (const [key, entry] of Object.entries(cs.items || {})) {
      if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(key)) return `Некорректный ключ каршеринга: ${key}`;
      if (!brandIds.has(key.split('/')[0])) return `Каршеринг ссылается на неизвестную марку: ${key}`;
      if (!entry || typeof entry !== 'object') return `Некорректная запись каршеринга: ${key}`;
      if (entry.note !== undefined && (typeof entry.note !== 'string' || entry.note.length > 220)) return `Слишком длинный комментарий каршеринга: ${key}`;
      for (const [, v] of Object.entries(entry.cities || {})) {
        if (typeof v !== 'boolean') return `Некорректная доступность по городам: ${key}`;
      }
    }
  }
  if (carCount.models > 2000) return 'Слишком много автомобилей в каталоге';
  return '';
}

function validatePrices(payload) {
  if (!payload || !Array.isArray(payload.categories) || !payload.categories.length) return 'Некорректная структура прайса';
  const current = getPrices();
  const oldById = new Map();
  for (const cat of current.categories || []) for (const s of cat.services || []) oldById.set(s.id, s);
  const groupIds = (getCatalog().groups || []).map((g) => g.id);
  const usedCats = new Set();
  for (const cat of payload.categories) {
    if (!cat || !cat.id || !cleanString(cat.name) || usedCats.has(cat.id)) return 'Некорректная категория';
    usedCats.add(cat.id);
    if (!Array.isArray(cat.services)) return 'Некорректный список услуг';
    const usedServices = new Set();
    for (const s of cat.services) {
      if (!s || !s.id || usedServices.has(s.id) || !cleanString(s.name)) return 'Некорректная услуга';
      usedServices.add(s.id);
      const old = oldById.get(s.id);
      if (!old) return `Неизвестная услуга: ${s.id}`;
      if (!s.price) return `Нет цены для услуги: ${s.name}`;
      for (const gid of groupIds) {
        const n = Number(s.price[gid]);
        if (!Number.isFinite(n) || n < 0 || n > 10000000 || !Number.isInteger(n)) return `Некорректная цена: ${s.name} / ${gid}`;
      }
    }
  }
  return null;
}

function normalizePrices(payload) {
  const current = getPrices();
  const oldById = new Map();
  for (const cat of current.categories || []) for (const s of cat.services || []) oldById.set(s.id, s);
  const groupIds = (getCatalog().groups || []).map((g) => g.id);
  return {
    currency: current.currency || '₽',
    note: current.note || '',
    categories: payload.categories.map((cat) => ({
      id: cat.id,
      name: cleanString(cat.name, 120),
      description: cleanString(cat.description, 300),
      icon: cleanString(cat.icon || oldById.get(cat.services?.[0]?.id)?.icon || 'sparkle', 30),
      services: cat.services.map((s) => {
        const old = oldById.get(s.id);
        const price = {};
        for (const gid of groupIds) price[gid] = parseInt(s.price[gid], 10);
        return {
          id: s.id,
          name: cleanString(s.name, 140),
          description: cleanString(s.description, 400),
          ...(s.featured || old?.featured ? { featured: true } : {}),
          price,
        };
      }),
    })),
  };
}

function normalizeSettings(payload) {
  const current = getSettings();
  const booking = payload.booking || {};
  const open = /^\d{2}:\d{2}$/.test(booking.openTime || '') ? booking.openTime : current.booking?.openTime || '09:00';
  const close = /^\d{2}:\d{2}$/.test(booking.closeTime || '') ? booking.closeTime : current.booking?.closeTime || '21:00';
  const step = Math.min(240, Math.max(15, parseInt(booking.slotStepMinutes, 10) || current.booking?.slotStepMinutes || 60));
  const capacity = Math.min(20, Math.max(1, parseInt(booking.capacityPerSlot, 10) || current.booking?.capacityPerSlot || 2));
  const daysAhead = Math.min(90, Math.max(1, parseInt(booking.daysAhead, 10) || current.booking?.daysAhead || 21));
  const cities = (current.cities || []).map((c) => {
    const incoming = (payload.cities || []).find((x) => x && x.id === c.id) || {};
    return {
      id: c.id,
      name: c.name,
      hours: cleanString(incoming.hours ?? c.hours, 80),
      note: cleanString(incoming.note ?? c.note, 120),
    };
  });
  return {
    brandName: cleanString(payload.brandName ?? current.brandName, 60),
    brandLatin: cleanString(payload.brandLatin ?? current.brandLatin, 60),
    tagline: cleanString(payload.tagline ?? current.tagline, 140),
    siteUrl: cleanString(payload.siteUrl ?? current.siteUrl ?? '', 150).replace(/\/+$/, ''),
    phone: cleanString(payload.phone ?? current.phone ?? '', 30),
    whatsapp: cleanString(payload.whatsapp ?? current.whatsapp ?? '', 200),
    telegram: cleanString(payload.telegram ?? current.telegram ?? '', 200),
    cities,
    booking: { openTime: open, closeTime: close, slotStepMinutes: step, capacityPerSlot: capacity, daysAhead },
  };
}

function newBookingId(bookings) {
  const now = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const ymd = now.toISOString().slice(2, 10).replace(/-/g, '');
  for (let i = 0; i < 50; i += 1) {
    const id = `LD-${ymd}-${crypto.randomInt(1000, 10000)}`;
    if (!bookings.some((b) => b.id === id)) return id;
  }
  return `LD-${ymd}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function notifyTelegram(booking) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  const lines = [
    '🚘 Новая заявка на детейлинг',
    `№ ${booking.id}`,
    `Город: ${booking.cityName}`,
    `Авто: ${booking.carLabel || 'не выбрано'}`,
    `Услуги: ${booking.services.map((s) => s.name).join(', ')}`,
    `Когда: ${booking.date} в ${booking.time}`,
    `Клиент: ${booking.name}, ${booking.phone}`,
    `Связь: ${booking.contactMethod}`,
    booking.comment ? `Комментарий: ${booking.comment}` : null,
  ].filter(Boolean);
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: lines.join('\n'), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.warn('Telegram notify failed:', err.message);
  }
}

async function handleApi(req, res, url) {
  const { pathname } = url;
  const method = req.method || 'GET';

  if (method === 'GET' && pathname === '/api/catalog') return send(res, 200, getCatalog());
  if (method === 'GET' && pathname === '/api/prices') return send(res, 200, getPrices());
  if (method === 'GET' && pathname === '/api/settings') return send(res, 200, publicSettings(getSettings()));

  if (method === 'GET' && pathname === '/api/slots') {
    const result = slotsFor(url.searchParams.get('date') || '', url.searchParams.get('city') || '');
    if (result.error) return sendError(res, 400, result.error);
    return send(res, 200, { ok: true, ...result });
  }

  if (method === 'POST' && pathname === '/api/bookings') {
    if (!rateLimit(rateBuckets, clientIp(req), 12, 10 * 60 * 1000)) return sendError(res, 429, 'Слишком много заявок. Попробуйте позже или позвоните нам.');
    let body;
    try { body = await readBody(req); } catch (err) { return sendError(res, err.status || 400, 'Некорректный запрос'); }
    if (body.website) return send(res, 200, { ok: true, id: 'LD-000000-0000', spam: true });

    const settings = getSettings();
    const catalog = getCatalog();
    const prices = getPrices();
    const name = cleanString(body.name, 80);
    const phoneRaw = cleanString(body.phone, 30);
    const phoneDigits = phoneRaw.replace(/\D/g, '');
    const comment = cleanString(body.comment, 800);
    const contactMethod = ['Звонок', 'WhatsApp', 'Telegram'].includes(body.contactMethod) ? body.contactMethod : 'Звонок';
    const city = (settings.cities || []).find((c) => c.id === body.city);
    const date = cleanString(body.date, 10);
    const time = cleanString(body.time, 5);
    const consent = body.consent === true || body.consent === 'true';

    if (name.length < 2) return sendError(res, 400, 'Укажите имя');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) return sendError(res, 400, 'Укажите корректный телефон');
    if (!city) return sendError(res, 400, 'Выберите город');
    if (!consent) return sendError(res, 400, 'Нужно согласие на обработку персональных данных');
    if (!Array.isArray(body.services) || !body.services.length) return sendError(res, 400, 'Выберите хотя бы одну услугу');
    const serviceIds = [...new Set(body.services.map((x) => cleanString(x, 60)))];
    const services = [];
    for (const id of serviceIds) {
      const svc = findService(prices, id);
      if (!svc) return sendError(res, 400, 'Неизвестная услуга в заявке');
      services.push({ id: svc.id, name: svc.name, price: svc.price });
    }

    let car = null;
    let carLabel = '';
    let customCar = '';
    if (body.car && typeof body.car === 'object' && body.car.brandId) {
      car = findCar(catalog, cleanString(body.car.brandId, 60), cleanString(body.car.modelId, 60), cleanString(body.car.genId, 30));
      if (!car) return sendError(res, 400, 'Не удалось найти выбранный автомобиль');
      carLabel = car.label;
    } else {
      customCar = cleanString(body.customCar, 120);
      if (customCar.length < 2) return sendError(res, 400, 'Укажите автомобиль или выберите его из каталога');
      carLabel = customCar;
    }

    const slotInfo = slotsFor(date, city.id);
    if (slotInfo.error) return sendError(res, 400, slotInfo.error);
    const slot = slotInfo.slots.find((s) => s.time === time);
    if (!slot) return sendError(res, 400, 'Выберите доступное время');
    if (!slot.available) return sendError(res, 409, 'Это время уже занято. Пожалуйста, выберите другое.');

    const group = car?.group || null;
    let totalFrom = null;
    if (group) totalFrom = services.reduce((sum, s) => sum + (Number(s.price?.[group]) || 0), 0);

    const bookings = getBookings();
    const booking = {
      id: newBookingId(bookings),
      createdAt: new Date().toISOString(),
      status: 'new',
      city: city.id,
      cityName: city.name,
      date,
      time,
      car: car ? { brandId: car.brandId, modelId: car.modelId, genId: car.genId, brandName: car.brandName, modelName: car.modelName, genName: car.genName, years: car.years, group: car.group } : null,
      customCar: customCar || null,
      carLabel,
      services: services.map((s) => ({ id: s.id, name: s.name, from: group ? Number(s.price?.[group]) || null : null })),
      totalFrom,
      name,
      phone: phoneRaw,
      contactMethod,
      comment,
      source: cleanString(body.source || 'site', 60),
    };
    bookings.push(booking);
    writeJson(FILES.bookings, bookings);
    notifyTelegram(booking);
    return send(res, 201, { ok: true, id: booking.id, booking: { id: booking.id, status: booking.status, date, time, cityName: city.name, carLabel, services: booking.services, totalFrom, name, contactMethod } });
  }

  if (method === 'POST' && pathname === '/api/admin/login') {
    if (!rateLimit(loginBuckets, clientIp(req), 10, 10 * 60 * 1000)) return sendError(res, 429, 'Слишком много попыток входа');
    let body;
    try { body = await readBody(req); } catch (err) { return sendError(res, 400, 'Некорректный запрос'); }
    const a = crypto.createHash('sha256').update(String(body.passcode || '')).digest();
    const b = crypto.createHash('sha256').update(ADMIN_PASSCODE).digest();
    if (!crypto.timingSafeEqual(a, b)) return sendError(res, 401, 'Неверный код доступа');
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, Date.now() + ADMIN_SESSION_MS);
    return send(res, 200, { ok: true, token, expiresAt: Date.now() + ADMIN_SESSION_MS });
  }

  if (pathname.startsWith('/api/admin/')) {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const expires = sessions.get(token);
    if (!token || !expires || expires < Date.now()) {
      if (token) sessions.delete(token);
      return sendError(res, 401, 'Требуется вход в админ-панель');
    }
    if (method === 'POST' && pathname === '/api/admin/logout') {
      sessions.delete(token);
      return send(res, 200, { ok: true });
    }
    if (method === 'GET' && pathname === '/api/admin/bookings') {
      const bookings = getBookings().slice().sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));
      return send(res, 200, { ok: true, bookings });
    }
    if (method === 'GET' && pathname === '/api/admin/settings') {
      return send(res, 200, { ok: true, settings: getSettings() });
    }
    const bookingMatch = /^\/api\/admin\/bookings\/([^/]+)$/.exec(pathname);
    if (method === 'PATCH' && bookingMatch) {
      let body;
      try { body = await readBody(req); } catch (err) { return sendError(res, 400, 'Некорректный запрос'); }
      const allowed = ['new', 'confirmed', 'done', 'canceled'];
      if (body.status === undefined && body.note === undefined) return sendError(res, 400, 'Нет изменений для сохранения');
      if (body.status !== undefined && !allowed.includes(body.status)) return sendError(res, 400, 'Некорректный статус');
      const bookings = getBookings();
      const booking = bookings.find((b) => b.id === decodeURIComponent(bookingMatch[1]));
      if (!booking) return sendError(res, 404, 'Заявка не найдена');
      if (body.status !== undefined) booking.status = body.status;
      if (body.note !== undefined) booking.note = typeof body.note === 'string' ? body.note.trim().slice(0, 600) : '';
      booking.updatedAt = new Date().toISOString();
      writeJson(FILES.bookings, bookings);
      return send(res, 200, { ok: true, booking });
    }
    if (method === 'PUT' && pathname === '/api/admin/prices') {
      let body;
      try { body = await readBody(req); } catch (err) { return sendError(res, 400, 'Некорректный запрос'); }
      const err = validatePrices(body);
      if (err) return sendError(res, 400, err);
      const prices = normalizePrices(body);
      writeJson(FILES.prices, prices);
      return send(res, 200, { ok: true, prices });
    }
    if (method === 'PUT' && pathname === '/api/admin/settings') {
      let body;
      try { body = await readBody(req); } catch (err) { return sendError(res, 400, 'Некорректный запрос'); }
      const settings = normalizeSettings(body);
      if (!settings.brandName) return sendError(res, 400, 'Укажите название');
      writeJson(FILES.settings, settings);
      return send(res, 200, { ok: true, settings: publicSettings(settings) });
    }
    if (method === 'PUT' && pathname === '/api/admin/catalog') {
      let body;
      try { body = await readBody(req, 8 * 1024 * 1024); } catch (err) { return sendError(res, err.status || 400, err.status === 413 ? 'Каталог с фото слишком большой' : 'Некорректный запрос'); }
      const err = validateCatalog(body);
      if (err) return sendError(res, 400, err);
      body.generatedAt = new Date().toISOString();
      writeJson(FILES.catalog, body);
      return send(res, 200, { ok: true, catalog: body });
    }
    return sendError(res, 404, 'Не найдено');
  }

  return sendError(res, 404, 'API: метод не найден');
}

function findInCatalog(catalog, brandId, modelId, genId) {
  const brand = (catalog.brands || []).find((b) => b.id === brandId);
  const model = brand && brand.models.find((m) => m.id === modelId);
  const generation = model && genId ? model.generations.find((g) => g.id === genId) : null;
  return { brand, model, generation };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function seoForPath(pathname, origin) {
  const settings = getSettings();
  const catalog = getCatalog();
  const brandName = settings.brandName || 'Lazur Detail';
  const tagline = settings.tagline || 'Детейлинг в Махачкале и Каспийске';
  const segments = pathname.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  let title = `${brandName} — детейлинг в Махачкале и Каспийске`;
  let description = `${brandName}: химчистка салона, полировка, керамика и детейлинг в Махачкале и Каспийске. Цены по классам авто и онлайн-запись.`;
  let noindex = false;
  let canonicalPath = '/';
  let pageType = 'website';

  if (segments[0] === 'carsharing') {
    title = `Каршеринг в Махачкале и Каспийске — ${brandName}`;
    description = 'Демо-витрина каршеринга Lazur Detail: автомобили из каталога, тарифы по классам и доступность в Махачкале и Каспийске. Заявка без онлайн-оплаты.';
    canonicalPath = '/carsharing';
  } else if (segments[0] === 'prices') {
    title = `Услуги и цены на детейлинг — ${brandName} | Махачкала и Каспийск`;
    description = 'Цены на химчистку салона, полировку, керамику, мойку и комплексный детейлинг. Стоимость зависит от класса автомобиля. Онлайн-запись.';
    canonicalPath = '/prices';
  } else if (segments[0] === 'catalog') {
    canonicalPath = '/catalog';
    if (!segments[1]) {
      title = `Каталог автомобилей — подбор цен на детейлинг | ${brandName}`;
      description = 'Выберите марку, модель и поколение автомобиля — покажем цены на детейлинг для вашего класса авто. 50 марок в каталоге.';
    } else {
      const { brand, model, generation } = findInCatalog(catalog, segments[1], segments[2], segments[3]);
      if (!brand) { noindex = true; title = `Страница не найдена — ${brandName}`; }
      else if (!model) {
        title = `Детейлинг ${brand.name} в Махачкале и Каспийске — цены | ${brandName}`;
        description = `Цены на детейлинг ${brand.name}: химчистка салона, полировка, керамика. Выберите модель и поколение.`;
        canonicalPath = `/catalog/${brand.id}`;
        pageType = 'website';
      } else if (!generation) {
        title = `Детейлинг ${brand.name} ${model.name} — цены в Махачкале и Каспийске | ${brandName}`;
        description = `Химчистка салона, полировка и керамика для ${brand.name} ${model.name}. Выберите поколение и узнайте стоимость.`;
        canonicalPath = `/catalog/${brand.id}/${model.id}`;
      } else {
        title = `Детейлинг ${brand.name} ${model.name} ${generation.name} (${generation.years}) — цены | ${brandName}`;
        description = `Цены на детейлинг ${brand.name} ${model.name} ${generation.name}: химчистка салона, полировка, керамика, мойка. Запись онлайн в Махачкале и Каспийске.`;
        canonicalPath = `/catalog/${brand.id}/${model.id}/${generation.id}`;
      }
    }
  } else if (segments[0] === 'booking' || segments[0] === 'zapis') {
    title = `Онлайн-запись на детейлинг — ${brandName} | Махачкала и Каспийск`;
    description = 'Запишитесь на детейлинг онлайн: выберите автомобиль, услуги, город и удобное время. Махачкала и Каспийск.';
    canonicalPath = '/booking';
  } else if (segments[0] === 'credits') {
    title = `Источники фотографий — ${brandName}`;
    description = 'Список открытых источников и лицензий фотографий автомобилей, использованных в каталоге.';
    canonicalPath = '/credits';
  } else if (segments[0] === 'privacy') {
    title = `Политика конфиденциальности — ${brandName}`;
    description = 'Политика обработки персональных данных и согласие на обработку данных при онлайн-записи.';
    canonicalPath = '/privacy';
  } else if (segments[0] === 'admin') {
    title = `Админ-панель — ${brandName}`;
    description = 'Панель управления заявками, ценами и настройками.';
    noindex = true;
    canonicalPath = '/admin';
  } else if (segments.length) {
    noindex = true;
    title = `Страница не найдена — ${brandName}`;
  }
  return { title, description, noindex, canonical: `${origin}${canonicalPath === '/' ? '' : canonicalPath}`, tagline, brandName, pageType };
}

function injectSeo(html, seo, settings) {
  const title = escapeHtml(seo.title);
  const desc = escapeHtml(seo.description);
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${desc}">`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${title}">`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${desc}">`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeHtml(seo.canonical)}">`)
    .replace('<!--CANONICAL-->', `<link rel="canonical" href="${escapeHtml(seo.canonical)}">${seo.noindex ? '\n  <meta name="robots" content="noindex, nofollow">' : ''}`);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AutoDetailing',
    name: seo.brandName,
    description: seo.description,
    url: seo.canonical,
    areaServed: (settings.cities || []).map((c) => ({ '@type': 'City', name: c.name })),
    priceRange: '₽₽',
    currenciesAccepted: 'RUB',
    openingHours: (settings.cities || [])[0]?.hours || undefined,
  };
  out = out.replace('<!--JSONLD-->', `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`);
  return out;
}

function sitemapXml(origin) {
  const catalog = getCatalog();
  const urls = ['/', '/prices', '/catalog', '/carsharing', '/booking', '/credits', '/privacy'];
  for (const brand of catalog.brands || []) {
    urls.push(`/catalog/${brand.id}`);
    for (const model of brand.models || []) {
      urls.push(`/catalog/${brand.id}/${model.id}`);
      for (const gen of model.generations || []) urls.push(`/catalog/${brand.id}/${model.id}/${gen.id}`);
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  const body = urls.map((u) => `  <url><loc>${escapeHtml(origin + u)}</loc><lastmod>${today}</lastmod></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function serveStatic(req, res, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return sendError(res, 400, 'Некорректный путь'); }
  if (pathname === '/robots.txt') {
    const origin = getOrigin(req);
    const body = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`;
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    return res.end(body);
  }
  if (pathname === '/sitemap.xml') {
    const xml = sitemapXml(getOrigin(req));
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    return res.end(xml);
  }
  if (pathname === '/favicon.ico') {
    const fav = path.join(PUBLIC_DIR, 'assets', 'favicon.svg');
    if (fs.existsSync(fav)) {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' });
      return fs.createReadStream(fav).pipe(res);
    }
  }

  let filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!filePath.startsWith(PUBLIC_DIR)) return sendError(res, 403, 'Доступ запрещён');
  if (pathname === '/' || !path.extname(pathname)) {
    // SPA fallback with server-side SEO metadata.
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    const seo = seoForPath(pathname, getOrigin(req));
    const out = injectSeo(html, seo, getSettings());
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(req.method === 'HEAD' ? undefined : out);
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg', '.ico', '.woff2'].includes(ext);
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': isImage ? 'public, max-age=86400' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') return res.end();
  return fs.createReadStream(filePath).pipe(res);
}

function getOrigin(req) {
  const settings = getSettings();
  if (settings.siteUrl) return settings.siteUrl.replace(/\/+$/, '');
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  return `${proto}://${req.headers.host || `localhost:${PORT}`}`;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  let url;
  try { url = new URL(req.url, `http://${req.headers.host || 'localhost'}`); } catch { return sendError(res, 400, 'Некорректный запрос'); }
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendError(res, 405, 'Метод не поддерживается');
    return serveStatic(req, res, url);
  } catch (err) {
    console.error('Server error:', err);
    if (!res.headersSent) sendError(res, 500, 'Внутренняя ошибка сервера');
    else res.end();
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Порт ${PORT} уже занят. Возможно, сайт уже запущен — откройте http://localhost:${PORT}`);
    console.error('  Если это другой процесс, закройте его или запустите сервер на другом порту: set PORT=3001 && start-site.bat\n');
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, HOST, () => {
  console.log(`\n  Lazur Detail — сайт запущен: http://localhost:${PORT}`);
  console.log(`  Админ-панель: http://localhost:${PORT}/admin (код по умолчанию: ${ADMIN_PASSCODE})`);
  console.log('  Для остановки нажмите Ctrl+C\n');
});
