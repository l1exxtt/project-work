import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const catalogFile = path.join(root, 'data', 'catalog.json');
const carsDir = path.join(root, 'public', 'assets', 'cars');
fs.mkdirSync(carsDir, { recursive: true });

const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const cacheFile = path.join(__dirname, 'photo-cache.json');
let photoCache = {};
try { photoCache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { photoCache = {}; }
const UA = 'LazurDetailSiteBuilder/1.0 (local detailing studio website; open-license car photos) node-fetch';
const WIKI = 'https://en.wikipedia.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';

const OVERRIDES = {
  'gaz/volga': 'GAZ Volga',
  'gaz/gazelle-business': 'GAZelle Business',
  'gaz/gazelle-nn': 'GAZelle NN',
  'gaz/sobol-nn': 'Sobol NN',
  'mg/mg5': 'MG 5',
  'mg/mg6': 'MG 6',
  'ferrari/none': 'none',
  'mazda/mazda3': 'Mazda3',
  'mazda/mazda6': 'Mazda6',
  'mercedes-benz/gle': 'Mercedes-Benz GLE',
  'infiniti/fx-qx70': 'Infiniti QX70',
  'infiniti/qx60': 'Infiniti QX60',
  'infiniti/qx80': 'Infiniti QX80',
  'infiniti/q50': 'Infiniti Q50',
  'infiniti/qx50': 'Infiniti QX50',
  'mitsubishi/eclipse-cross': 'Mitsubishi Eclipse Cross',
  'land-rover/range-rover': 'Range Rover',
  'land-rover/range-rover-sport': 'Range Rover Sport',
  'land-rover/range-rover-velar': 'Range Rover Velar',
  'land-rover/range-rover-evoque': 'Range Rover Evoque',
  'land-rover/discovery': 'Land Rover Discovery',
  'land-rover/discovery-sport': 'Land Rover Discovery Sport',
  'land-rover/defender': 'Land Rover Defender',
  'toyota/land-cruiser': 'Toyota Land Cruiser',
  'toyota/land-cruiser-prado': 'Toyota Land Cruiser Prado',
  'volkswagen/multivan': 'Volkswagen Multivan',
  'mercedes-benz/g-class': 'Mercedes-Benz G-Class',
  'mercedes-benz/v-class': 'Mercedes-Benz V-Class',
  'uaz/patriot': 'UAZ Patriot',
  'uaz/hunter': 'UAZ Hunter',
  'uaz/pickup': 'UAZ Pickup',
  'uaz/profi': 'UAZ Profi',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(base, params, attempt = 0) {
  const url = `${base}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`;
  let res;
  let text = '';
  try {
    res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(18000) });
    text = await res.text();
  } catch (err) {
    if (attempt < 2) {
      await sleep(3000 * (attempt + 1));
      return api(base, params, attempt + 1);
    }
    throw err;
  }
  const rateLimited = res.status === 429 || /too many requests/i.test(text.slice(0, 300));
  if (rateLimited) {
    if (attempt < 3) {
      const wait = 10000 * (attempt + 1);
      console.log(`  … Wikimedia rate limit, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      return api(base, params, attempt + 1);
    }
    throw new Error('Wikimedia rate limit');
  }
  if (!res.ok) {
    if (attempt < 2) {
      await sleep(2500 * (attempt + 1));
      return api(base, params, attempt + 1);
    }
    throw new Error(`HTTP ${res.status}`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    if (attempt < 2) {
      await sleep(3000 * (attempt + 1));
      return api(base, params, attempt + 1);
    }
    throw new Error('Non-JSON API response');
  }
  await sleep(350);
  return data;
}

function buildQuery(brand, model) {
  const key = `${brand.id}/${model.id}`;
  if (OVERRIDES[key]) return OVERRIDES[key];
  let b = brand.name.replace(/\s*\(.*?\)\s*/g, '').trim();
  if (brand.id === 'lixiang') b = 'Li Auto';
  if (brand.id === 'seres') b = model.name.startsWith('AITO') ? 'AITO' : 'Seres';
  if (brand.id === 'mercedes-benz') b = 'Mercedes-Benz';
  let m = model.name.replace(/\s*\/.*$/, '').trim();
  return `${b} ${m}`.replace(/\s+/g, ' ').trim();
}

function cleanHtml(value = '') {
  return String(value)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function isFreeLicense(meta) {
  const short = meta?.LicenseShortName?.value || '';
  const usage = meta?.UsageTerms?.value || '';
  const nonFree = String(meta?.NonFree?.value || '').toLowerCase() === 'true';
  if (!short || nonFree) return false;
  if (/non-free|fair use|noncommercial|non-commercial/i.test(short + ' ' + usage)) return false;
  return /^(cc0|cc[ -]?by|public domain|pd|pdm|gfdl|copyrighted free use)/i.test(short.trim());
}

async function pageImageInfo(pageimage) {
  const data = await api(WIKI, {
    action: 'query',
    titles: `File:${pageimage}`,
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '1200',
  });
  const page = Object.values(data?.query?.pages || {})[0];
  return page?.imageinfo?.[0] || null;
}

async function findEnwikiImage(query) {
  // 1. Try the exact title first.
  const exact = await api(WIKI, {
    action: 'query',
    titles: query,
    prop: 'pageimages|pageprops',
    piprop: 'thumbnail|name',
    pithumbsize: '1200',
    redirects: '1',
  });
  const pages = Object.values(exact?.query?.pages || {});
  const candidates = [];
  for (const p of pages) {
    if (p.missing !== undefined || p.pageprops?.disambiguation !== undefined) continue;
    if (p.pageimage) candidates.push(p);
  }
  if (!candidates.length) {
    const search = await api(WIKI, { action: 'query', list: 'search', srsearch: `${query} car`, srlimit: '6' });
    const titles = (search?.query?.search || []).map((s) => s.title).filter((t) => !/disambiguation/i.test(t));
    if (titles.length) {
      for (let i = 0; i < titles.length; i += 4) {
        const chunk = titles.slice(i, i + 4);
        const res = await api(WIKI, {
          action: 'query', titles: chunk.join('|'), prop: 'pageimages|pageprops', piprop: 'thumbnail|name', pithumbsize: '1200', redirects: '1',
        });
        const map = new Map(Object.values(res?.query?.pages || {}).map((p) => [p.title, p]));
        for (const t of chunk) {
          const p = res?.query?.normalized?.find((n) => n.from === t)?.to || t;
          const page = map.get(t) || map.get(p);
          if (page && page.missing === undefined && page.pageimage && page.pageprops?.disambiguation === undefined) candidates.push(page);
        }
      }
    }
  }
  for (const page of candidates) {
    const ii = await pageImageInfo(page.pageimage);
    if (!ii) continue;
    const meta = ii.extmetadata || {};
    if (!isFreeLicense(meta)) continue;
    return {
      pageTitle: page.title,
      pageimage: page.pageimage,
      thumbUrl: ii.thumburl || ii.url,
      descriptionUrl: ii.descriptionurl || `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.pageimage)}`,
      author: cleanHtml(meta.Artist?.value || meta.Credit?.value || 'Wikimedia Commons contributors').slice(0, 140) || 'Wikimedia Commons contributors',
      license: cleanHtml(meta.LicenseShortName?.value || ''),
      licenseUrl: meta.LicenseUrl?.value || '',
    };
  }
  return null;
}

async function findCommonsImage(query) {
  const data = await api(COMMONS, {
    action: 'query',
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '8',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '1200',
  });
  const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const tokens = query.toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
  for (const page of pages) {
    const name = page.title.toLowerCase();
    if (!tokens.some((t) => name.includes(t))) continue;
    const ii = page.imageinfo?.[0];
    if (!ii) continue;
    const meta = ii.extmetadata || {};
    if (!isFreeLicense(meta)) continue;
    if (!/\.(jpe?g|png|webp)$/i.test(ii.thumburl || ii.url || '')) continue;
    return {
      pageTitle: page.title.replace(/^File:/, ''),
      thumbUrl: ii.thumburl || ii.url,
      descriptionUrl: ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
      author: cleanHtml(meta.Artist?.value || 'Wikimedia Commons contributors').slice(0, 140) || 'Wikimedia Commons contributors',
      license: cleanHtml(meta.LicenseShortName?.value || ''),
      licenseUrl: meta.LicenseUrl?.value || '',
    };
  }
  return null;
}

function saveCache() {
  const tmp = `${cacheFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(photoCache, null, 2));
  fs.renameSync(tmp, cacheFile);
}

async function processModel(brand, model) {
  const key = `${brand.id}/${model.id}`;
  if (photoCache[key]) {
    const cached = path.join(root, 'public', photoCache[key].src || '');
    if (photoCache[key].src && fs.existsSync(cached)) return { status: 'cached', photo: photoCache[key] };
    delete photoCache[key];
  }
  if (model.photo) {
    const existing = path.join(root, 'public', model.photo.src || '');
    if (model.photo.src && fs.existsSync(existing)) {
      photoCache[key] = model.photo;
      return { status: 'kept' };
    }
  }
  const query = buildQuery(brand, model);
  let img = null;
  try {
    img = await findEnwikiImage(query);
  } catch (err) {
    // ignore and try Commons
  }
  let fromCommons = false;
  if (!img) {
    try {
      img = await findCommonsImage(query);
      fromCommons = Boolean(img);
    } catch (err) {
      img = null;
    }
  }
  if (!img?.thumbUrl) return { status: 'none', query };

  const cleanUrl = img.thumbUrl.split('?')[0];
  const extMatch = cleanUrl.match(/\.(jpe?g|png|webp)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
  const filename = `${brand.id}-${model.id}.${ext}`;
  const dest = path.join(carsDir, filename);
  try {
    let res;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      res = await fetch(img.thumbUrl, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(25000) });
      if (res.ok) break;
      await sleep(2500 * (attempt + 1));
    }
    if (!res || !res.ok) throw new Error(`image HTTP ${res ? res.status : 'network'}`);
    const type = res.headers.get('content-type') || '';
    if (!type.startsWith('image/')) throw new Error(`not an image: ${type}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 2500) throw new Error('image too small');
    fs.writeFileSync(dest, buf);
  } catch (err) {
    return { status: 'download-error', query, error: err.message };
  }
  return {
    status: 'new',
    query,
    photo: {
      src: `assets/cars/${filename}`,
      source: img.descriptionUrl,
      sourceLabel: fromCommons ? 'Wikimedia Commons' : `Wikipedia: ${img.pageTitle}`,
      author: img.author,
      license: img.license,
      licenseUrl: img.licenseUrl || '',
      level: 'model',
      note: 'Открытое фото модели; конкретное поколение может отличаться',
    },
  };
}

function saveCatalog() {
  const tmp = `${catalogFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(catalog, null, 2));
  fs.renameSync(tmp, catalogFile);
}

async function run() {
  const jobs = [];
  for (const brand of catalog.brands) {
    for (const model of brand.models) jobs.push({ brand, model });
  }
  // Apply photos already recorded in the local cache (survives restarts).
  let restored = 0;
  for (const { brand, model } of jobs) {
    const cached = photoCache[`${brand.id}/${model.id}`];
    if (cached && fs.existsSync(path.join(root, 'public', cached.src || ''))) {
      if (!model.photo) { model.photo = cached; restored += 1; }
    }
  }
  if (restored) saveCatalog();
  const onlyMissing = !process.argv.includes('--refresh');
  const results = { new: 0, kept: 0, none: [], errors: [] };
  let cursor = 0;
  let completed = 0;
  const total = jobs.length;
  const concurrency = 1;

  async function worker() {
    while (cursor < jobs.length) {
      const idx = cursor++;
      const { brand, model } = jobs[idx];
      const key = `${brand.id}/${model.id}`;
      let r;
      try {
        r = await processModel(brand, model);
      } catch (err) {
        r = { status: 'error', query: buildQuery(brand, model), error: err.message };
      }
      if (r.status === 'new') {
        model.photo = r.photo;
        photoCache[key] = r.photo;
        results.new += 1;
        saveCache();
        saveCatalog();
        console.log(`  + ${key}: ${r.photo.license} — ${r.photo.author}`);
      } else if (r.status === 'cached' || r.status === 'kept') {
        if (r.status === 'cached' && !model.photo) { model.photo = r.photo; saveCatalog(); }
        results.kept += 1;
      } else if (r.status === 'none') {
        results.none.push({ key, query: r.query });
      } else {
        results.errors.push({ key, query: r.query, error: r.error });
      }
      completed += 1;
      if (completed % 5 === 0 || completed === total) {
        saveCatalog();
        saveCache();
        console.log(`[${completed}/${total}] new=${results.new} kept=${results.kept} none=${results.none.length} errors=${results.errors.length} (${key})`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  saveCatalog();
  fs.writeFileSync(path.join(__dirname, 'photo-report.json'), JSON.stringify(results, null, 2));
  console.log('Done. No image:', results.none.length, 'Errors:', results.errors.length);
  console.log('Missing list:', results.none.map((x) => x.query).join(' | '));
  if (results.errors.length) console.log('Errors:', results.errors);
}

run().catch((err) => { console.error(err); process.exit(1); });
