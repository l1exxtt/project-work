import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const catalogFile = path.join(root, 'data', 'catalog.json');
const cacheFile = path.join(root, 'scripts', 'photo-cache-openverse.json');
const carsDir = path.join(root, 'public', 'assets', 'cars');
fs.mkdirSync(carsDir, { recursive: true });

const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
let cache = {};
try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { cache = {}; }

const overrides = {
  'lixiang/l9': 'Li Auto L9', 'lixiang/mega': 'Li Auto MEGA', 'lixiang/one': 'Li Auto ONE',
  'gac/gs8': 'GAC GS8', 'gac/gs5': 'GAC GS5', 'gac/gs4': 'GAC GS4', 'gac/gs3': 'GAC GS3', 'gac/m8': 'GAC M8', 'gac/empow': 'GAC Empow',
  'changan/cs75-plus': 'Changan CS75 Plus', 'changan/cs55-plus': 'Changan CS55 Plus', 'changan/cs35-plus': 'Changan CS35 Plus',
  'changan/uni-t': 'Changan UNI-T', 'changan/uni-k': 'Changan UNI-K', 'changan/uni-v': 'Changan UNI-V',
  'haval/jolion': 'Haval Jolion', 'haval/dargo': 'Haval Dargo', 'haval/f7': 'Haval F7', 'haval/f7x': 'Haval F7x',
  'chery/tiggo-7-pro': 'Chery Tiggo 7 Pro', 'chery/tiggo-8-pro': 'Chery Tiggo 8 Pro', 'chery/tiggo-4-pro': 'Chery Tiggo 4 Pro',
  'geely/coolray': 'Geely Coolray', 'geely/monjaro': 'Geely Monjaro', 'geely/tugella': 'Geely Tugella', 'geely/okavango': 'Geely Okavango',
  'mazda/cx-5': 'Mazda CX-5', 'subaru/forester': 'Subaru Forester', 'suzuki/vitara': 'Suzuki Vitara',
  'suzuki/grand-vitara': 'Suzuki Grand Vitara', 'porsche/cayenne': 'Porsche Cayenne', 'volvo/xc60': 'Volvo XC60',
  'omoda/c5': 'Omoda C5', 'omoda/c7': 'Omoda C7', 'omoda/s5': 'Omoda S5',
  'jaecoo/j7': 'Jaecoo J7', 'jaecoo/j8': 'Jaecoo J8', 'jetour/dashing': 'Jetour Dashing', 'jetour/t2': 'Jetour T2',
  'tank/300': 'Tank 300', 'tank/500': 'Tank 500', 'byd/han': 'BYD Han', 'byd/song-plus': 'BYD Song Plus',
  'zeekr/001': 'Zeekr 001', 'zeekr/009': 'Zeekr 009', 'zeekr/x': 'Zeekr X', 'zeekr/007': 'Zeekr 007', 'zeekr/7x': 'Zeekr 7X',
  'voyah/free': 'Voyah Free', 'voyah/dream': 'Voyah Dream', 'voyah/passion': 'Voyah Passion', 'voyah/courage': 'Voyah Courage',
  'deepal/s07': 'Deepal S07', 'deepal/sl03': 'Deepal SL03', 'moskvich/moskvich-3': 'Moskvich 3', 'moskvich/moskvich-6': 'Moskvich 6',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'LazurDetailSiteBuilder/1.0 (local detailing studio website; open-license car photos)';

function saveJson(file, value) { fs.writeFileSync(file, JSON.stringify(value, null, 2)); }
function queryFor(brand, model) {
  const key = `${brand.id}/${model.id}`;
  if (overrides[key]) return overrides[key];
  const brandName = brand.id === 'lixiang' ? 'Li Auto' : brand.name.replace(/\s*\(.*\)\s*/g, '').trim();
  let modelName = model.name.replace(/\s*\/.*$/, '').trim();
  return `${brandName} ${modelName}`.replace(/\s+/g, ' ').trim();
}
function allowedLicense(r) {
  const l = `${r.license || ''}${r.license_version ? r.license_version : ''}`.toLowerCase();
  const u = `${r.license_url || ''}`.toLowerCase();
  if (/nc|nd|sampling/.test(l + ' ' + u)) return false;
  return /cc0|pdm|publicdomain|cc[- ]?by|creativecommons.org\/licenses\/by|creativecommons.org\/publicdomain/.test(l + ' ' + u);
}

async function search(query) {
  const url = 'https://api.openverse.org/v1/images/?' + new URLSearchParams({ q: query, license_type: 'commercial,modification', page_size: '12' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (res.status === 429) { await sleep(10000 * (attempt + 1)); continue; }
      if (!res.ok) throw new Error(`Openverse HTTP ${res.status}`);
      return await res.json();
    } catch (err) { if (attempt === 2) throw err; await sleep(3000 * (attempt + 1)); }
  }
}

async function download(url, dest) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`Image HTTP ${res.status}`);
      const type = res.headers.get('content-type') || '';
      if (!type.startsWith('image/')) throw new Error(`Not image: ${type}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 2500) throw new Error('Image too small');
      fs.writeFileSync(dest, buf);
      return { ext: type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg' };
    } catch (err) { if (attempt === 2) throw err; await sleep(2500 * (attempt + 1)); }
  }
}

async function run(limit = Infinity) {
  const jobs = [];
  for (const brand of catalog.brands) for (const model of brand.models) {
    if (!model.photo) jobs.push({ brand, model });
  }
  let done = 0, added = 0;
  for (const { brand, model } of jobs.slice(0, limit)) {
    const key = `${brand.id}/${model.id}`;
    try {
      if (cache[key]) {
        const cachePath = path.join(root, 'public', cache[key].src || '');
        if (cache[key].src && fs.existsSync(cachePath)) {
          model.photo = cache[key]; done += 1; continue;
        }
        delete cache[key];
      }
      const query = queryFor(brand, model);
      const data = await search(query);
      const wanted = (brand.name + ' ' + model.name).toLowerCase().split(/\s+/).filter((x) => x.length >= 2);
      let found = null;
      for (const r of data.results || []) {
        if (!allowedLicense(r) || !r.url) continue;
        const title = (r.title || '').toLowerCase();
        if (wanted.slice(0, 2).every((token) => title.includes(token) || query.toLowerCase().includes(token))) { found = r; break; }
      }
      if (!found) { done += 1; if (done % 10 === 0) console.log(`[${done}/${jobs.length}] added=${added} missing=${key}`); await sleep(500); continue; }
      const extUrl = found.url.split('?')[0];
      let ext = (extUrl.match(/\.(jpe?g|png|webp)$/i)?.[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg');
      const dest = path.join(carsDir, `${brand.id}-${model.id}.${ext}`);
      await download(found.url, dest);
      const photo = {
        src: `assets/cars/${brand.id}-${model.id}.${ext}`,
        source: found.foreign_landing_url || found.url,
        sourceLabel: `Openverse · ${found.provider || 'Commons'}`,
        author: found.creator || 'Openverse contributors',
        license: found.license === 'cc0' ? 'CC0' : found.license === 'pdm' ? 'Public domain' : `CC ${String(found.license || '').replace(/^cc-?/, '').toUpperCase()} ${found.license_version || ''}`.trim(),
        licenseUrl: found.license_url || '',
        level: 'model',
        note: 'Открытое фото модели; конкретное поколение может отличаться',
      };
      model.photo = photo; cache[key] = photo; added += 1;
      saveJson(cacheFile, cache); saveJson(catalogFile, catalog);
      console.log(`+ ${key}: ${photo.license} — ${photo.author}`);
      await sleep(700);
    } catch (err) {
      console.log(`! ${key}: ${err.message}`); await sleep(1500);
    }
    done += 1;
    if (done % 10 === 0) { saveJson(catalogFile, catalog); saveJson(cacheFile, cache); console.log(`[${done}/${jobs.length}] added=${added}`); }
  }
  saveJson(catalogFile, catalog); saveJson(cacheFile, cache);
  console.log(`Done: added=${added}`);
}

await run(Number(process.argv[2]) || Infinity);
