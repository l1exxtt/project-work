import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const catalogFile = path.join(root, 'data', 'catalog.json');
const cacheFile = path.join(root, 'scripts', 'photo-cache.json');
const carsDir = path.join(root, 'public', 'assets', 'cars');
fs.mkdirSync(carsDir, { recursive: true });

const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
let cache = {};
try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch {}

const WIKI = 'https://en.wikipedia.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const UA = 'LazurDetailSiteBuilder/1.0 (local detailing studio website; open-license car photos)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const overrides = {
  'lada/samara':'Lada Samara','lada/2110':'Lada 2110','lada/kalina':'Lada Kalina','lada/largus':'Lada Largus','lada/haval':'Haval','lada/kalina':'Lada Kalina',
  'lixiang/l9':'Li Auto L9','lixiang/mega':'Li Auto MEGA','lixiang/one':'Li Auto ONE','lixiang/l8':'Li Auto L8','lixiang/l7':'Li Auto L7','lixiang/l6':'Li Auto L6',
  'gac/gs8':'GAC GS8','gac/gs5':'GAC GS5','gac/gs4':'GAC GS4','gac/gs3':'GAC GS3','gac/m8':'GAC M8','gac/empow':'GAC Empow',
  'changan/cs75-plus':'Changan CS75 Plus','changan/cs55-plus':'Changan CS55 Plus','changan/cs35-plus':'Changan CS35 Plus','changan/uni-t':'Changan UNI-T','changan/uni-k':'Changan UNI-K','changan/uni-v':'Changan UNI-V','changan/eado':'Changan Eado','changan/lamore':'Changan Lamore',
  'haval/h6':'Haval H6','haval/jolion':'Haval Jolion','haval/dargo':'Haval Dargo','haval/f7':'Haval F7','haval/f7x':'Haval F7x','haval/h9':'Haval H9','haval/m6':'Haval M6',
  'chery/tiggo-7-pro':'Chery Tiggo 7 Pro','chery/tiggo-8-pro':'Chery Tiggo 8 Pro','chery/tiggo-4-pro':'Chery Tiggo 4','chery/tiggo-9':'Chery Tiggo 9','chery/arrizo-8':'Chery Arrizo 8','chery/arrizo-5':'Chery Arrizo 5',
  'geely/coolray':'Geely Coolray','geely/atlas':'Geely Atlas','geely/monjaro':'Geely Monjaro','geely/tugella':'Geely Tugella','geely/okavango':'Geely Okavango','geely/emgrand':'Geely Emgrand','geely/preface':'Geely Preface',
  'exeed/txl':'Exeed TXL','exeed/vx':'Exeed VX','exeed/lx':'Exeed LX','exeed/rx':'Exeed RX',
  'mazda/cx-5':'Mazda CX-5','mazda/cx-9':'Mazda CX-9','mazda/cx-30':'Mazda CX-30','mazda/mazda3':'Mazda3','mazda/mazda6':'Mazda6',
  'subaru/forester':'Subaru Forester','subaru/outback':'Subaru Outback','subaru/impreza':'Subaru Impreza','subaru/xv':'Subaru XV','subaru/legacy':'Subaru Legacy',
  'suzuki/vitara':'Suzuki Vitara','suzuki/grand-vitara':'Suzuki Grand Vitara','suzuki/sx4':'Suzuki SX4','suzuki/jimny':'Suzuki Jimny','suzuki/swift':'Suzuki Swift',
  'infiniti/fx-qx70':'Infiniti QX70','infiniti/qx60':'Infiniti QX60','infiniti/qx80':'Infiniti QX80','infiniti/q50':'Infiniti Q50','infiniti/qx50':'Infiniti QX50',
  'chevrolet/lacetti':'Chevrolet Lacetti','chevrolet/cruze':'Chevrolet Cruze','chevrolet/aveo':'Chevrolet Aveo','chevrolet/captiva':'Chevrolet Captiva','chevrolet/tahoe':'Chevrolet Tahoe','chevrolet/camaro':'Chevrolet Camaro',
  'ford/focus':'Ford Focus','ford/mondeo':'Ford Mondeo','ford/kuga':'Ford Kuga','ford/explorer':'Ford Explorer','ford/mustang':'Ford Mustang',
  'skoda/octavia':'Skoda Octavia','skoda/rapid':'Skoda Rapid','skoda/superb':'Skoda Superb','skoda/kodiaq':'Skoda Kodiaq','skoda/karoq':'Skoda Karoq','skoda/fabia':'Skoda Fabia',
  'opel/astra':'Opel Astra','opel/insignia':'Opel Insignia','opel/corsa':'Opel Corsa','opel/mokka':'Opel Mokka',
  'peugeot/308':'Peugeot 308','peugeot/408':'Peugeot 408','peugeot/3008':'Peugeot 3008','peugeot/5008':'Peugeot 5008','peugeot/2008':'Peugeot 2008',
  'citroen/c3':'Citroen C3','citroen/c4':'Citroen C4','citroen/c5':'Citroen C5','citroen/c3-aircross':'Citroen C3 Aircross','citroen/c5-aircross':'Citroen C5 Aircross',
  'land-rover/range-rover':'Range Rover','land-rover/range-rover-sport':'Range Rover Sport','land-rover/discovery':'Land Rover Discovery','land-rover/discovery-sport':'Land Rover Discovery Sport','land-rover/defender':'Land Rover Defender','land-rover/range-rover-velar':'Range Rover Velar','land-rover/range-rover-evoque':'Range Rover Evoque',
  'porsche/911':'Porsche 911','porsche/cayenne':'Porsche Cayenne','porsche/macan':'Porsche Macan','porsche/panamera':'Porsche Panamera','porsche/taycan':'Porsche Taycan',
  'volvo/xc90':'Volvo XC90','volvo/xc60':'Volvo XC60','volvo/xc40':'Volvo XC40','volvo/s90':'Volvo S90','volvo/s60':'Volvo S60',
  'jeep/grand-cherokee':'Jeep Grand Cherokee','jeep/wrangler':'Jeep Wrangler','jeep/cherokee':'Jeep Cherokee','jeep/compass':'Jeep Compass','jeep/renegade':'Jeep Renegade',
  'cadillac/escalade':'Cadillac Escalade','cadillac/cts':'Cadillac CTS','cadillac/srx':'Cadillac SRX','cadillac/xt5':'Cadillac XT5','cadillac/ct5':'Cadillac CT5',
  'gaz/volga':'GAZ Volga','gaz/gazelle-business':'GAZelle Business','gaz/gazelle-nn':'GAZelle NN','gaz/sobol-nn':'Sobol NN','uaz/patriot':'UAZ Patriot','uaz/hunter':'UAZ Hunter','uaz/pickup':'UAZ Pickup','uaz/profi':'UAZ Profi',
  'moskvich/moskvich-3':'Moskvich 3','moskvich/moskvich-3e':'Moskvich 3e','moskvich/moskvich-6':'Moskvich 6','moskvich/moskvich-8':'Moskvich 8',
  'omoda/c5':'Omoda C5','omoda/c7':'Omoda C7','omoda/s5':'Omoda S5','jaecoo/j6':'Jaecoo J6','jaecoo/j7':'Jaecoo J7','jaecoo/j8':'Jaecoo J8','jetour/x70':'Jetour X70','jetour/x90':'Jetour X90','jetour/dashing':'Jetour Dashing','jetour/t2':'Jetour T2',
  'tank/300':'Tank 300','tank/400':'Tank 400','tank/500':'Tank 500','tank/700':'Tank 700','byd/song-pro':'BYD Song Pro','byd/song-plus':'BYD Song Plus','byd/tang':'BYD Tang','byd/han':'BYD Han','byd/seal':'BYD Seal','byd/dolphin':'BYD Dolphin',
  'zeekr/001':'Zeekr 001','zeekr/009':'Zeekr 009','zeekr/x':'Zeekr X','zeekr/007':'Zeekr 007','zeekr/7x':'Zeekr 7X','voyah/free':'Voyah Free','voyah/dream':'Voyah Dream','voyah/passion':'Voyah Passion','voyah/courage':'Voyah Courage',
  'hongqi/h5':'Hongqi H5','hongqi/h9':'Hongqi H9','hongqi/hs5':'Hongqi HS5','hongqi/hs7':'Hongqi HS7','hongqi/e-hs9':'Hongqi E-HS9','seres/seres-5':'Seres 5','seres/seres-7':'Seres 7','seres/aito-m5':'AITO M5','seres/aito-m7':'AITO M7','seres/aito-m9':'AITO M9',
  'deepal/sl03':'Deepal SL03','deepal/s07':'Deepal S07','deepal/s05':'Deepal S05','mg/hs':'MG HS','mg/zs':'MG ZS','mg/mg5':'MG 5','mg/mg6':'MG 6','mg/cyberster':'MG Cyberster',
};

function save(file, value) { fs.writeFileSync(file, JSON.stringify(value, null, 2)); }
function clean(v='') { return String(v).replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim(); }

async function api(base, params, attempt=0) {
  const u = `${base}?${new URLSearchParams({...params,format:'json',origin:'*'})}`;
  try {
    const r=await fetch(u,{headers:{'User-Agent':UA,Accept:'application/json'},signal:AbortSignal.timeout(18000)});
    const t=await r.text();
    if(r.status===429 && attempt<3){await sleep(10000*(attempt+1));return api(base,params,attempt+1)}
    if(!r.ok) throw new Error(`HTTP ${r.status}`);
    await sleep(500); return JSON.parse(t);
  } catch(e){ if(attempt<2){await sleep(2500*(attempt+1));return api(base,params,attempt+1)} throw e; }
}

function free(meta) {
  const s=String(meta?.LicenseShortName?.value||meta?.licenseShortName||'');
  const u=String(meta?.LicenseUrl?.value||meta?.license_url||'');
  const non=/non.?free|fair use|noncommercial|non-commercial/i.test(s+' '+u);
  return !non && /^(cc0|cc[ -]?by|public domain|pdm|pd)/i.test(s.trim()) || /creativecommons.org\/(licenses\/by|publicdomain)/i.test(u);
}

async function info(title) {
  const d=await api(COMMONS,{action:'query',titles:`File:${title}`,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'1200'});
  const p=Object.values(d?.query?.pages||{})[0]; const ii=p?.imageinfo?.[0];
  if(!ii || !free(ii.extmetadata||{})) return null;
  const m=ii.extmetadata||{};
  return {url:ii.thumburl||ii.url,source:ii.descriptionurl||`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title)}`,author:clean(m.Artist?.value||m.Credit?.value||'Wikimedia Commons contributors').slice(0,140),license:clean(m.LicenseShortName?.value||''),licenseUrl:m.LicenseUrl?.value||''};
}

async function find(query) {
  const d=await api(WIKI,{action:'query',titles:query,prop:'pageimages|pageprops',piprop:'thumbnail|name',pithumbsize:'1200',redirects:'1'});
  const p=Object.values(d?.query?.pages||{}).find(x=>x.missing===undefined&&x.pageprops?.disambiguation===undefined&&x.pageimage);
  if(p) { const i=await info(p.pageimage); if(i) return i; }
  const s=await api(WIKI,{action:'query',list:'search',srsearch:`${query} car`,srlimit:'8'});
  const titles=(s?.query?.search||[]).map(x=>x.title).filter(x=>!/disambiguation/i.test(x));
  for(const title of titles.slice(0,6)) {
    const q=await api(WIKI,{action:'query',titles:title,prop:'pageimages|pageprops',piprop:'thumbnail|name',pithumbsize:'1200',redirects:'1'});
    for(const x of Object.values(q?.query?.pages||{})) if(x.pageimage&&x.pageprops?.disambiguation===undefined){const i=await info(x.pageimage);if(i)return i}
  }
  const c=await api(COMMONS,{action:'query',generator:'search',gsrsearch:`${query} filetype:bitmap`,gsrnamespace:'6',gsrlimit:'12',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'1200'});
  const pages=Object.values(c?.query?.pages||{});
  for(const p of pages){const ii=p.imageinfo?.[0];if(!ii||!free(ii.extmetadata||{}))continue;const m=ii.extmetadata||{};if(!/\.(jpe?g|png|webp)$/i.test(ii.thumburl||ii.url||''))continue;return{url:ii.thumburl||ii.url,source:ii.descriptionurl||`https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`,author:clean(m.Artist?.value||m.Credit?.value||'Wikimedia Commons contributors').slice(0,140),license:clean(m.LicenseShortName?.value||''),licenseUrl:m.LicenseUrl?.value||''}}
  return null;
}

async function download(url,dest){for(let i=0;i<3;i++){try{const r=await fetch(url,{headers:{'User-Agent':UA},signal:AbortSignal.timeout(25000)});if(!r.ok)throw new Error(`HTTP ${r.status}`);const type=r.headers.get('content-type')||'';if(!type.startsWith('image/'))throw new Error(`type ${type}`);const b=Buffer.from(await r.arrayBuffer());if(b.length<25000)throw new Error('too small');fs.writeFileSync(dest,b);return}catch(e){if(i===2)throw e;await sleep(2500*(i+1))}}}

async function run(limit=Infinity){const jobs=[];for(const b of catalog.brands)for(const m of b.models)if(!m.photo)jobs.push({b,m});let done=0,added=0;for(const {b,m} of jobs.slice(0,limit)){const key=`${b.id}/${m.id}`;try{if(cache[key]){const cached=path.join(root,'public',cache[key].src||'');if(fs.existsSync(cached)){m.photo=cache[key];done++;continue}}const q=overrides[key]||`${b.name.replace(/\s*\(.*\)/,'').trim()} ${m.name.replace(/\s*\/.*$/,'').trim()}`.replace(/\s+/g,' ').trim();const img=await find(q);if(!img){done++;continue}const ext=(img.url.match(/\.(jpe?g|png|webp)/i)?.[1]||'jpg').toLowerCase().replace('jpeg','jpg');const filename=`${b.id}-${m.id}.${ext}`;const dest=path.join(carsDir,filename);await download(img.url,dest);const photo={src:`assets/cars/${filename}`,source:img.source,sourceLabel:'Wikipedia / Wikimedia Commons',author:img.author,license:img.license,licenseUrl:img.licenseUrl,level:'model',note:'Открытое фото модели; конкретное поколение может отличаться'};m.photo=photo;cache[key]=photo;added++;save(catalogFile,catalog);save(cacheFile,cache);console.log(`+ ${key}: ${q} :: ${photo.license} — ${photo.author}`);await sleep(700)}catch(e){console.log(`! ${key}: ${e.message}`)}done++;if(done%10===0){save(catalogFile,catalog);save(cacheFile,cache);console.log(`[${done}/${jobs.length}] added=${added}`)}}save(catalogFile,catalog);save(cacheFile,cache);console.log(`Done: added=${added}, missing=${jobs.length-added}`)}

await run(Number(process.argv[2])||Infinity);
