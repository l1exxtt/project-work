import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const catalogFile = path.join(root, 'data', 'catalog.json');
const carsDir = path.join(root, 'public', 'assets', 'cars');
const cacheFile = path.join(__dirname, 'expand-photo-cache.json');
const reportFile = path.join(__dirname, 'expand-report.json');
const TARGET_ADDED = Number(process.argv.find((a) => a.startsWith('--target='))?.slice(9) || 100);
const RUN_LIMIT = Number(process.argv.find((a) => a.startsWith('--limit='))?.slice(8) || 0);
const DRY = process.argv.includes('--dry');

// sharp is kept outside the repository; it is only a local build helper.
const sharpCandidates = [
  process.env.SHARP_PATH,
  'C:/Users/osman/AppData/Local/Temp/opencode/imgtool/package.json',
].filter(Boolean);
let sharp = null;
for (const p of sharpCandidates) {
  try {
    const require = createRequire(p);
    sharp = require('sharp');
    break;
  } catch { /* try next */ }
}
if (!sharp) throw new Error('sharp not found; set SHARP_PATH to a package.json that can resolve sharp');

const UA = 'LazurDetailSiteBuilder/1.0 (local detailing studio website; open-license car photos)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
let photoCache = {};
try { photoCache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { photoCache = {}; }
const report = { added: [], skipped: [], errors: [] };

const G = (name, from, to, body) => ({ name, from, to, body });
const M = (name, slug, group, gen, extra = {}) => ({ name, slug, group, gen, ...extra });
const B = (name, slug, country, tier, models, extra = {}) => ({ name, slug, country, tier, models, ...extra });

function singleGen(name, from, to, body) {
  return [G(name, from, to, body)];
}

// More than 100 candidates are listed on purpose: only models with a verified
// free-license exterior photo are added, until the target is reached.
const NEW_BRANDS = [
  B('Avatr', 'avatr', 'Китай', 2, [
    M('11', '11', 'premium', singleGen('I поколение', 2022, null, 'кроссовер')),
    M('12', '12', 'premium', singleGen('I поколение', 2023, null, 'седан')),
    M('07', '07', 'premium', singleGen('I поколение', 2024, null, 'кроссовер')),
  ]),
  B('Xiaomi', 'xiaomi', 'Китай', 1, [
    M('SU7', 'su7', 'de', singleGen('I поколение', 2024, null, 'седан'), { popular: true }),
    M('YU7', 'yu7', 'suv', singleGen('I поколение', 2025, null, 'кроссовер')),
  ]),
  B('Forthing', 'forthing', 'Китай', 2, [
    M('T5 EVO', 't5-evo', 'suv', singleGen('I поколение', 2020, null, 'кроссовер'), { query: 'Forthing T5 EVO' }),
    M('T5', 't5', 'suv', singleGen('I поколение', 2018, null, 'кроссовер'), { query: 'Dongfeng Forthing T5' }),
  ]),
  B('FAW', 'faw', 'Китай', 2, [
    M('Bestune T77', 'bestune-t77', 'suv', singleGen('I поколение', 2018, null, 'кроссовер'), { query: 'Bestune T77' }),
    M('Bestune B70', 'bestune-b70', 'de', singleGen('III поколение', 2020, null, 'седан'), { query: 'Bestune B70' }),
  ]),
  B('JAC', 'jac', 'Китай', 2, [
    M('JS6', 'js6', 'suv', singleGen('I поколение', 2021, null, 'кроссовер'), { query: 'JAC JS6' }),
    M('J7', 'j7', 'de', singleGen('I поколение', 2020, null, 'седан'), { query: 'JAC J7' }),
  ]),
  B('Genesis', 'genesis', 'Корея', 2, [
    M('GV80', 'gv80', 'premium', singleGen('I поколение', 2020, null, 'кроссовер')),
    M('G80', 'g80', 'premium', singleGen('III поколение', 2020, null, 'седан'), { query: 'Genesis G80' }),
    M('GV70', 'gv70', 'premium', singleGen('I поколение', 2021, null, 'кроссовер')),
  ]),
  B('Acura', 'acura', 'Япония', 2, [
    M('MDX', 'mdx', 'premium', singleGen('IV поколение', 2021, null, 'кроссовер')),
    M('TLX', 'tlx', 'premium', singleGen('II поколение', 2020, null, 'седан')),
  ]),
  B('Isuzu', 'isuzu', 'Япония', 2, [
    M('D-Max', 'd-max', 'suv', singleGen('III поколение', 2019, null, 'пикап'), { query: 'Isuzu D-Max' }),
    M('MU-X', 'mu-x', 'suv', singleGen('II поколение', 2020, null, 'кроссовер'), { query: 'Isuzu MU-X' }),
  ]),
  B('Dodge', 'dodge', 'США', 2, [
    M('Charger', 'charger', 'premium', [G('VII поколение', 2011, 2023, 'седан'), G('VIII поколение', 2024, null, 'седан')]),
    M('Durango', 'durango', 'premium', singleGen('III поколение', 2011, null, 'кроссовер')),
  ]),
  B('Chrysler', 'chrysler', 'США', 2, [
    M('300C', '300c', 'premium', singleGen('II поколение', 2011, 2023, 'седан'), { query: 'Chrysler 300C' }),
    M('Pacifica', 'pacifica', 'premium', singleGen('II поколение', 2016, null, 'минивэн')),
  ]),
  B('RAM', 'ram', 'США', 2, [
    M('1500', '1500', 'premium', singleGen('V поколение', 2018, null, 'пикап'), { query: 'Ram 1500' }),
  ]),
  B('Lincoln', 'lincoln', 'США', 2, [
    M('Navigator', 'navigator', 'premium', singleGen('IV поколение', 2017, null, 'кроссовер')),
    M('Aviator', 'aviator', 'premium', singleGen('II поколение', 2019, null, 'кроссовер')),
  ]),
  B('Jaguar', 'jaguar', 'Великобритания', 2, [
    M('F-Pace', 'f-pace', 'premium', singleGen('I поколение', 2016, null, 'кроссовер'), { query: 'Jaguar F-Pace' }),
    M('XF', 'xf', 'premium', singleGen('II поколение', 2015, null, 'седан')),
    M('F-Type', 'f-type', 'premium', singleGen('I поколение', 2013, 2024, 'купе'), { query: 'Jaguar F-Type' }),
  ]),
  B('Maserati', 'maserati', 'Италия', 2, [
    M('Levante', 'levante', 'premium', singleGen('I поколение', 2016, null, 'кроссовер')),
    M('Ghibli', 'ghibli', 'premium', singleGen('III поколение', 2013, null, 'седан')),
    M('Grecale', 'grecale', 'premium', singleGen('I поколение', 2022, null, 'кроссовер')),
  ]),
  B('Bentley', 'bentley', 'Великобритания', 2, [
    M('Bentayga', 'bentayga', 'premium', singleGen('I поколение', 2015, null, 'кроссовер')),
    M('Continental GT', 'continental-gt', 'premium', singleGen('III поколение', 2018, null, 'купе')),
  ]),
  B('Ferrari', 'ferrari', 'Италия', 2, [
    M('Roma', 'roma', 'premium', singleGen('I поколение', 2019, null, 'купе')),
    M('296 GTB', '296-gtb', 'premium', singleGen('I поколение', 2022, null, 'купе'), { query: 'Ferrari 296 GTB' }),
  ]),
  B('Lamborghini', 'lamborghini', 'Италия', 2, [
    M('Urus', 'urus', 'premium', singleGen('I поколение', 2018, null, 'кроссовер')),
    M('Huracan', 'huracan', 'premium', singleGen('I поколение', 2014, 2024, 'купе'), { query: 'Lamborghini Huracan' }),
  ]),
  B('Aston Martin', 'aston-martin', 'Великобритания', 2, [
    M('DBX', 'dbx', 'premium', singleGen('I поколение', 2020, null, 'кроссовер')),
    M('DB11', 'db11', 'premium', singleGen('I поколение', 2016, 2023, 'купе')),
  ]),
  B('Alfa Romeo', 'alfa-romeo', 'Италия', 2, [
    M('Stelvio', 'stelvio', 'premium', singleGen('I поколение', 2016, null, 'кроссовер')),
    M('Giulia', 'giulia', 'premium', singleGen('I поколение', 2015, null, 'седан')),
  ]),
  B('Cupra', 'cupra', 'Испания', 2, [
    M('Formentor', 'formentor', 'suv', singleGen('I поколение', 2020, null, 'кроссовер')),
    M('Leon', 'leon', 'c', singleGen('IV поколение', 2020, null, 'хэтчбек')),
  ]),
  B('Dacia', 'dacia', 'Румыния', 2, [
    M('Jogger', 'jogger', 'suv', singleGen('I поколение', 2021, null, 'минивэн')),
    M('Sandero', 'sandero', 'c', singleGen('III поколение', 2020, null, 'хэтчбек')),
  ]),
  B('MINI', 'mini', 'Великобритания', 2, [
    M('Cooper', 'cooper', 'c', singleGen('III поколение', 2014, 2024, 'хэтчбек')),
    M('Countryman', 'countryman', 'suv', singleGen('III поколение', 2023, null, 'кроссовер')),
  ]),
  B('Smart', 'smart', 'Германия', 2, [
    M('#1', '1', 'suv', singleGen('I поколение', 2022, null, 'кроссовер'), { query: 'Smart #1', match: ['smart', '1'] }),
    M('#3', '3', 'suv', singleGen('I поколение', 2023, null, 'кроссовер'), { query: 'Smart #3', match: ['smart', '3'] }),
  ]),
  B('Polestar', 'polestar', 'Швеция', 2, [
    M('Polestar 2', '2', 'de', singleGen('I поколение', 2019, null, 'лифтбек'), { query: 'Polestar 2', match: ['polestar', '2'] }),
    M('Polestar 4', '4', 'premium', singleGen('I поколение', 2023, null, 'кроссовер'), { query: 'Polestar 4', match: ['polestar', '4'] }),
  ]),
  B('BAIC', 'baic', 'Китай', 2, [
    M('BJ40', 'bj40', 'suv', singleGen('I поколение', 2013, null, 'внедорожник')),
  ]),
  B('KGM', 'kgm', 'Корея', 2, [
    M('Torres', 'torres', 'suv', singleGen('I поколение', 2022, null, 'кроссовер'), { query: 'SsangYong Torres', match: ['torres'] }),
  ]),
];

const EXISTING = [
  ['toyota', [
    M('Sequoia', 'sequoia', 'suv', singleGen('III поколение', 2022, null, 'кроссовер')),
    M('Tundra', 'tundra', 'suv', singleGen('III поколение', 2021, null, 'пикап')),
    M('4Runner', '4runner', 'suv', singleGen('VI поколение', 2024, null, 'внедорожник')),
    M('Crown', 'crown', 'de', singleGen('XVI поколение', 2022, null, 'седан')),
    M('bZ4X', 'bz4x', 'suv', singleGen('I поколение', 2022, null, 'кроссовер'), { query: 'Toyota bZ4X' }),
  ]],
  ['kia', [
    M('EV6', 'ev6', 'suv', singleGen('I поколение', 2021, null, 'кроссовер')),
    M('EV9', 'ev9', 'premium', singleGen('I поколение', 2023, null, 'кроссовер')),
    M('Niro', 'niro', 'suv', singleGen('II поколение', 2021, null, 'кроссовер')),
    M('Picanto', 'picanto', 'ab', singleGen('III поколение', 2017, null, 'хэтчбек')),
    M('Mohave', 'mohave', 'premium', singleGen('II поколение', 2019, null, 'кроссовер')),
  ]],
  ['hyundai', [
    M('Ioniq 5', 'ioniq-5', 'suv', singleGen('I поколение', 2021, null, 'кроссовер')),
    M('Ioniq 6', 'ioniq-6', 'de', singleGen('I поколение', 2022, null, 'седан')),
    M('Bayon', 'bayon', 'c', singleGen('I поколение', 2021, null, 'кроссовер')),
    M('Venue', 'venue', 'c', singleGen('I поколение', 2019, null, 'кроссовер')),
    M('Grandeur', 'grandeur', 'de', singleGen('VII поколение', 2022, null, 'седан')),
  ]],
  ['honda', [
    M('ZR-V', 'zr-v', 'suv', singleGen('I поколение', 2022, null, 'кроссовер'), { query: 'Honda ZR-V' }),
    M('Vezel', 'vezel', 'c', singleGen('II поколение', 2021, null, 'кроссовер')),
    M('Step WGN', 'step-wgn', 'c', singleGen('VI поколение', 2022, null, 'минивэн'), { query: 'Honda Stepwgn' }),
  ]],
  ['bmw', [
    M('X2', 'x2', 'suv', singleGen('II поколение', 2023, null, 'кроссовер')),
    M('X4', 'x4', 'suv', singleGen('II поколение', 2018, null, 'кроссовер')),
    M('XM', 'xm', 'premium', singleGen('I поколение', 2022, null, 'кроссовер')),
    M('iX', 'ix', 'premium', singleGen('I поколение', 2021, null, 'кроссовер')),
    M('Z4', 'z4', 'premium', singleGen('III поколение', 2018, null, 'родстер')),
  ]],
  ['mercedes-benz', [
    M('GLB', 'glb', 'suv', singleGen('I поколение', 2019, null, 'кроссовер')),
    M('CLA', 'cla', 'de', singleGen('II поколение', 2019, null, 'седан')),
    M('CLS', 'cls', 'premium', singleGen('III поколение', 2018, null, 'седан')),
    M('EQS', 'eqs', 'premium', singleGen('I поколение', 2021, null, 'седан')),
    M('EQE', 'eqe', 'premium', singleGen('I поколение', 2022, null, 'седан')),
  ]],
  ['audi', [
    M('Q3', 'q3', 'suv', singleGen('II поколение', 2018, null, 'кроссовер')),
    M('Q4 e-tron', 'q4-e-tron', 'suv', singleGen('I поколение', 2021, null, 'кроссовер'), { query: 'Audi Q4 e-tron' }),
    M('e-tron GT', 'e-tron-gt', 'premium', singleGen('I поколение', 2021, null, 'седан'), { query: 'Audi e-tron GT' }),
    M('A5', 'a5', 'de', singleGen('II поколение', 2016, null, 'купе')),
  ]],
  ['lexus', [
    M('UX', 'ux', 'suv', singleGen('I поколение', 2018, null, 'кроссовер')),
    M('LBX', 'lbx', 'suv', singleGen('I поколение', 2023, null, 'кроссовер')),
    M('RZ', 'rz', 'premium', singleGen('I поколение', 2022, null, 'кроссовер')),
  ]],
  ['volkswagen', [
    M('ID.4', 'id-4', 'suv', singleGen('I поколение', 2020, null, 'кроссовер'), { query: 'Volkswagen ID.4', match: ['volkswagen', 'id', '4'] }),
    M('ID.6', 'id-6', 'suv', singleGen('I поколение', 2021, null, 'кроссовер'), { query: 'Volkswagen ID.6', match: ['volkswagen', 'id', '6'] }),
    M('ID.3', 'id-3', 'c', singleGen('I поколение', 2020, null, 'хэтчбек'), { query: 'Volkswagen ID.3', match: ['volkswagen', 'id', '3'] }),
    M('Amarok', 'amarok', 'suv', singleGen('II поколение', 2022, null, 'пикап')),
    M('Caddy', 'caddy', 'c', singleGen('V поколение', 2020, null, 'минивэн')),
  ]],
  ['nissan', [
    M('Ariya', 'ariya', 'suv', singleGen('I поколение', 2022, null, 'кроссовер')),
    M('Terra', 'terra', 'suv', singleGen('II поколение', 2018, null, 'внедорожник')),
    M('Armada', 'armada', 'suv', singleGen('III поколение', 2024, null, 'кроссовер')),
    M('Pathfinder', 'pathfinder', 'suv', singleGen('V поколение', 2021, null, 'кроссовер')),
  ]],
  ['mitsubishi', [
    M('L200', 'l200', 'suv', singleGen('VI поколение', 2018, null, 'пикап')),
    M('Xpander', 'xpander', 'suv', singleGen('I поколение', 2017, null, 'минивэн')),
    M('Xforce', 'xforce', 'suv', singleGen('I поколение', 2023, null, 'кроссовер')),
  ]],
  ['mazda', [
    M('CX-60', 'cx-60', 'suv', singleGen('I поколение', 2022, null, 'кроссовер'), { query: 'Mazda CX-60' }),
    M('CX-80', 'cx-80', 'suv', singleGen('I поколение', 2024, null, 'кроссовер'), { query: 'Mazda CX-80' }),
    M('MX-5', 'mx-5', 'de', singleGen('IV поколение', 2015, null, 'родстер'), { query: 'Mazda MX-5' }),
    M('CX-3', 'cx-3', 'c', singleGen('I поколение', 2015, null, 'кроссовер'), { query: 'Mazda CX-3' }),
  ]],
  ['subaru', [
    M('Crosstrek', 'crosstrek', 'suv', singleGen('III поколение', 2023, null, 'кроссовер')),
    M('Ascent', 'ascent', 'suv', singleGen('I поколение', 2018, null, 'кроссовер')),
    M('BRZ', 'brz', 'de', singleGen('II поколение', 2021, null, 'купе')),
    M('WRX', 'wrx', 'de', singleGen('V поколение', 2021, null, 'седан')),
  ]],
  ['suzuki', [
    M('Ignis', 'ignis', 'c', singleGen('II поколение', 2016, null, 'хэтчбек')),
    M('Baleno', 'baleno', 'c', singleGen('II поколение', 2022, null, 'хэтчбек')),
    M('Ertiga', 'ertiga', 'c', singleGen('II поколение', 2018, null, 'минивэн')),
    M('Fronx', 'fronx', 'c', singleGen('I поколение', 2023, null, 'кроссовер')),
  ]],
  ['ford', [
    M('Bronco', 'bronco', 'suv', singleGen('VI поколение', 2021, null, 'внедорожник')),
    M('F-150', 'f-150', 'premium', singleGen('XIV поколение', 2020, null, 'пикап'), { query: 'Ford F-150', match: ['ford', 'f', '150'] }),
    M('Ranger', 'ranger', 'suv', singleGen('IV поколение', 2022, null, 'пикап')),
    M('Puma', 'puma', 'c', singleGen('I поколение', 2019, null, 'кроссовер')),
  ]],
  ['skoda', [
    M('Kamiq', 'kamiq', 'c', singleGen('I поколение', 2019, null, 'кроссовер')),
    M('Scala', 'scala', 'c', singleGen('I поколение', 2019, null, 'хэтчбек')),
    M('Enyaq', 'enyaq', 'suv', singleGen('I поколение', 2020, null, 'кроссовер')),
    M('Slavia', 'slavia', 'c', singleGen('I поколение', 2021, null, 'седан')),
  ]],
  ['peugeot', [
    M('208', '208', 'ab', singleGen('II поколение', 2019, null, 'хэтчбек')),
    M('508', '508', 'de', singleGen('II поколение', 2018, null, 'седан')),
    M('Partner', 'partner', 'c', singleGen('III поколение', 2018, null, 'минивэн')),
  ]],
  ['volvo', [
    M('EX30', 'ex30', 'suv', singleGen('I поколение', 2023, null, 'кроссовер')),
    M('V90', 'v90', 'de', singleGen('II поколение', 2016, null, 'универсал')),
    M('V60', 'v60', 'de', singleGen('III поколение', 2018, null, 'универсал')),
  ]],
  ['cadillac', [
    M('Lyriq', 'lyriq', 'premium', singleGen('I поколение', 2022, null, 'кроссовер')),
    M('XT6', 'xt6', 'premium', singleGen('I поколение', 2019, null, 'кроссовер')),
    M('XT4', 'xt4', 'premium', singleGen('I поколение', 2018, null, 'кроссовер')),
  ]],
  ['chevrolet', [
    M('Niva', 'niva', 'suv', singleGen('I поколение', 2002, null, 'внедорожник'), { query: 'Chevrolet Niva' }),
    M('Tracker', 'tracker', 'c', singleGen('II поколение', 2019, null, 'кроссовер')),
    M('Trailblazer', 'trailblazer', 'suv', singleGen('III поколение', 2020, null, 'кроссовер')),
    M('Suburban', 'suburban', 'premium', singleGen('XII поколение', 2020, null, 'кроссовер')),
    M('Silverado', 'silverado', 'premium', singleGen('IV поколение', 2018, null, 'пикап')),
  ]],
  ['jeep', [
    M('Gladiator', 'gladiator', 'suv', singleGen('I поколение', 2019, null, 'пикап')),
    M('Grand Wagoneer', 'grand-wagoneer', 'premium', singleGen('I поколение', 2021, null, 'кроссовер')),
    M('Liberty', 'liberty', 'suv', singleGen('II поколение', 2007, 2012, 'кроссовер')),
  ]],
  ['chery', [
    M('Tiggo 5x', 'tiggo-5x', 'c', singleGen('I поколение', 2017, null, 'кроссовер'), { query: 'Chery Tiggo 5x' }),
    M('Tiggo 8', 'tiggo-8', 'suv', singleGen('I поколение', 2018, null, 'кроссовер')),
    M('C5', 'c5', 'de', singleGen('I поколение', 2024, null, 'седан')),
  ]],
  ['geely', [
    M('Cityray', 'cityray', 'suv', singleGen('I поколение', 2024, null, 'кроссовер')),
    M('Starray', 'starray', 'suv', singleGen('I поколение', 2024, null, 'кроссовер')),
    M('Galaxy E5', 'galaxy-e5', 'suv', singleGen('I поколение', 2024, null, 'кроссовер')),
  ]],
  ['exeed', [
    M('Exlantix ES', 'exlantix-es', 'premium', singleGen('I поколение', 2023, null, 'седан'), { query: 'Exeed Exlantix ES' }),
    M('Exlantix ET', 'exlantix-et', 'premium', singleGen('I поколение', 2024, null, 'кроссовер'), { query: 'Exeed Exlantix ET' }),
  ]],
  ['changan', [
    M('Hunter', 'hunter', 'suv', singleGen('I поколение', 2022, null, 'пикап')),
    M('CS95', 'cs95', 'suv', singleGen('II поколение', 2023, null, 'кроссовер')),
  ]],
  ['haval', [
    M('H3', 'h3', 'suv', singleGen('II поколение', 2024, null, 'кроссовер')),
    M('H5', 'h5', 'suv', singleGen('II поколение', 2023, null, 'внедорожник')),
  ]],
  ['jetour', [
    M('T1', 't1', 'suv', singleGen('I поколение', 2024, null, 'внедорожник')),
    M('X50', 'x50', 'c', singleGen('I поколение', 2024, null, 'кроссовер')),
    M('G700', 'g700', 'premium', singleGen('I поколение', 2025, null, 'внедорожник')),
  ]],
  ['byd', [
    M('Atto 3', 'atto-3', 'suv', singleGen('I поколение', 2022, null, 'кроссовер')),
    M('Qin Plus', 'qin-plus', 'de', singleGen('I поколение', 2021, null, 'седан')),
    M('Sealion 7', 'sealion-7', 'premium', singleGen('I поколение', 2024, null, 'кроссовер')),
    M('Denza D9', 'denza-d9', 'premium', singleGen('I поколение', 2022, null, 'минивэн'), { query: 'Denza D9' }),
  ]],
  ['zeekr', [
    M('Mix', 'mix', 'premium', singleGen('I поколение', 2024, null, 'минивэн')),
  ]],
  ['hongqi', [
    M('HS3', 'hs3', 'suv', singleGen('I поколение', 2023, null, 'кроссовер')),
    M('HQ9', 'hq9', 'premium', singleGen('I поколение', 2022, null, 'минивэн')),
    M('EH7', 'eh7', 'premium', singleGen('I поколение', 2024, null, 'седан')),
  ]],
  ['mg', [
    M('MG4', 'mg4', 'c', singleGen('I поколение', 2022, null, 'хэтчбек'), { query: 'MG4 EV' }),
    M('MG7', 'mg7', 'de', singleGen('II поколение', 2022, null, 'лифтбек'), { query: 'MG7' }),
    M('RX5', 'rx5', 'suv', singleGen('III поколение', 2022, null, 'кроссовер'), { query: 'Roewe RX5' }),
    M('Marvel R', 'marvel-r', 'suv', singleGen('I поколение', 2021, null, 'кроссовер')),
  ]],
  ['gac', [
    M('E9', 'e9', 'premium', singleGen('I поколение', 2023, null, 'минивэн'), { query: 'GAC Trumpchi E9' }),
    M('Emkoo', 'emkoo', 'suv', singleGen('I поколение', 2022, null, 'кроссовер'), { query: 'GAC Emkoo' }),
    M('M6', 'm6', 'suv', singleGen('I поколение', 2021, null, 'минивэн'), { query: 'GAC Trumpchi M6' }),
  ]],
  ['renault', [
    M('Austral', 'austral', 'suv', singleGen('I поколение', 2022, null, 'кроссовер')),
    M('Rafale', 'rafale', 'suv', singleGen('I поколение', 2023, null, 'кроссовер')),
    M('Scenic', 'scenic', 'suv', singleGen('V поколение', 2024, null, 'кроссовер')),
    M('Trafic', 'trafic', 'c', singleGen('III поколение', 2014, null, 'минивэн')),
  ]],
];

const BAD_TITLE = /interior|dashboard|dash board|cockpit|infotainment|steering|seat|engine|motor bay|under the hood|trunk|boot|badge|logo|emblem|grille|headlight|taillight|tail light|wheel|door panel|button|screen|display|key|brochure|patent|drawing|diagram|blueprint|toy|diecast|1:18|lego|render|ai generated|crash|accident|wreck|fire|burn|cutaway|chassis|concept|prototype|police|taxi|limousine|ambulance|hearse|commercial|advert|poster|stamp|coin|medal|model car|scale model|miniature/i;

function norm(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-z0-9а-я]+/gi, ' ').trim();
}
function compact(s) { return norm(s).replace(/\s+/g, ''); }

const WM_SEARCH_API = 'https://api.wikimedia.org/core/v1/commons/search/page';
const WM_QUERY_API = 'https://commons.wikimedia.org/w/api.php';

// Wikidata/Wikimedia APIs throttle bursts; wait for Retry-After and retry.
async function requestJson(url, tries = 7) {
  let lastErr = null;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
      if (res.status === 429) {
        const ra = Number(res.headers.get('retry-after') || 5);
        lastErr = new Error('HTTP 429');
        await sleep(Math.min(Math.max(ra + 1, 2), 30) * 1000);
        continue;
      }
      if (res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status}`);
        await sleep(2000 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      await sleep(1500 * (attempt + 1));
    }
  }
  throw lastErr || new Error('request failed');
}

async function downloadImage(url, tries = 4) {
  let lastErr = null;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(35000) });
      if (res.status === 429) {
        const ra = Number(res.headers.get('retry-after') || 3);
        lastErr = new Error('image HTTP 429');
        await sleep((Math.min(ra, 20) + 1) * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`image HTTP ${res.status}`);
      const type = res.headers.get('content-type') || '';
      if (!type.startsWith('image/')) throw new Error(`not an image: ${type}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 8000) return buf;
      throw new Error('image too small');
    } catch (err) {
      lastErr = err;
      await sleep(1500 * (attempt + 1));
    }
  }
  throw lastErr || new Error('image download failed');
}

function requiredTokens(brand, model) {
  if (model.match) return model.match;
  const brandFirst = norm(String(brand.name).split(/[\s/]/)[0]);
  const modelNorm = norm(model.name);
  const tokens = [brandFirst, ...modelNorm.split(' ').filter((t) => t.length > 1)];
  return [...new Set(tokens)];
}

function stripDates(title) {
  return String(title || '')
    .replace(/\b(?:19|20)\d{2}[-–/.]\d{1,2}[-–/.]\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2}\b/g, ' ')
    .replace(/\b(?:19|20)\d{2}\b/g, ' ');
}

function scoreTitle(title, brand, model) {
  if (BAD_TITLE.test(title)) return -1;
  const tokens = requiredTokens(brand, model);
  const clean = stripDates(title);
  const nTitle = norm(clean);
  const cTitle = compact(clean);
  let score = 0;
  for (const t of tokens) {
    const tk = norm(t);
    if (!tk) continue;
    if (nTitle.split(' ').includes(tk)) score += 8;
    else if (cTitle.includes(tk.replace(/\s+/g, ''))) score += 5;
    else return -1;
  }
  // Prefer clean exterior shots and well-known Commons car photographers.
  if (/\b(front|rear|back|side|three quarter|3\/4|exterior|outside|parked|street|cars? shows?|auto show|iaa|motorshow|auto expo|expo|salon)\b/i.test(title)) score += 3;
  if (/\b(20\d\d|19\d\d)\b/.test(title)) score += 1;
  if (WIKI_PHOTOGRAPHERS.test(title)) score += 1;
  if (/img\d{3}|\b00\d\b/i.test(title)) score += 1;
  return score;
}

const WIKI_PHOTOGRAPHERS = /justanothercardesigner|alexander|migl|vauxford|m 93|k ?evauto|rudolf|n509fz|s5a|zoerides|user3204|quzhouliulian|calreyn88|mr\.? ?choppers|dinkun chen|matti blume|reto|herranderssvensson|osx|charles 01/i;

function decodeEntities(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ').trim();
}

function cleanAuthor(value) {
  const name = decodeEntities(value)
    .replace(/^Photo(?:graph)?\s*(?:by|:)\s*/i, '')
    .replace(/^(?:User|Author|Фото)[:\s]+/i, '')
    .trim();
  if (!name) return 'Wikimedia Commons contributors';
  return name.length > 110 ? `${name.slice(0, 107).trim()}…` : name;
}

function parseLicense(meta) {
  const short = String(meta?.LicenseShortName?.value || '').trim();
  const url = String(meta?.LicenseUrl?.value || '').trim();
  const low = short.toLowerCase();
  const urlLow = url.toLowerCase();
  if (/non[- ]?commercial|\bnc\b|\bnoderivs?\b|\bnd\b/.test(low) || /\/by-nc|\/by-nd/.test(urlLow)) return null;
  if (/^cc[-\s]?0\b/.test(low) || /publicdomain\/zero/.test(urlLow)) {
    return { label: 'CC0', url: url || 'https://creativecommons.org/publicdomain/zero/1.0/' };
  }
  if (/^public domain\b|^pd\b|public domain mark/.test(low) || /publicdomain\/mark/.test(urlLow)) {
    return { label: 'Public domain', url: url || 'https://creativecommons.org/publicdomain/mark/1.0/' };
  }
  const m = low.match(/^cc[-\s]?by([-\s]?sa)?(?:[-\s]?(\d(?:\.\d)?))?\b/);
  if (m) {
    const label = `CC BY${m[1] ? '-SA' : ''}${m[2] ? ` ${m[2]}` : ''}`;
    return { label, url: url || `https://creativecommons.org/licenses/by${m[1] ? '-sa' : ''}/${m[2] || '4.0'}/` };
  }
  const um = urlLow.match(/creativecommons\.org\/licenses\/(by(?:-sa)?)\/(\d(?:\.\d)?)/);
  if (um) return { label: `CC ${um[1].toUpperCase()} ${um[2]}`, url };
  return null;
}

async function findPhoto(brand, model) {
  const key = `${brand.slug}/${model.slug}`;
  if (photoCache[key] && fs.existsSync(path.join(carsDir, photoCache[key].file))) return photoCache[key];
  const query = model.query || `${brand.searchName || brand.name} ${model.name}`.replace(/\s+/g, ' ').trim();
  const searchUrl = `${WM_SEARCH_API}?` + new URLSearchParams({ q: `${query} filetype:bitmap`, limit: '50' });
  const data = await requestJson(searchUrl);
  await sleep(900);
  const pages = (data.pages || []).filter((p) => String(p.key || '').startsWith('File:'));
  const shortlist = [];
  for (const page of pages) {
    const title = String(page.title || String(page.key).replace(/^File:/, ''));
    const score = scoreTitle(title, brand, model);
    if (score >= 0) shortlist.push({ page, title, score });
  }
  shortlist.sort((a, b) => b.score - a.score);
  if (!shortlist.length) return null;
  const picks = shortlist.slice(0, 16);
  const infoUrl = `${WM_QUERY_API}?` + new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    titles: picks.map((x) => x.page.key).join('|'),
    prop: 'imageinfo',
    iiprop: 'url|size|extmetadata',
    iiurlwidth: '1280',
  });
  const info = await requestJson(infoUrl);
  await sleep(900);
  const byTitle = new Map();
  for (const p of info?.query?.pages || []) byTitle.set(norm(p.title), p);
  let best = null;
  for (const pick of picks) {
    const pageInfo = byTitle.get(norm(pick.page.key)) || byTitle.get(norm(`File:${pick.title}`));
    const ii = pageInfo?.imageinfo?.[0];
    if (!ii) continue;
    const w = Number(ii.width || 0), h = Number(ii.height || 0);
    if (w < 1000 || h < 550) continue;
    if (w / h < 1.12 || w / h > 2.35) continue;
    if (Number(ii.size || 0) && Number(ii.size) < 25000) continue;
    const lic = parseLicense(ii.extmetadata || {});
    if (!lic) continue;
    const thumbUrl = String(ii.thumburl || '');
    if (!/^https:\/\//.test(thumbUrl)) continue;
    const author = cleanAuthor(ii.extmetadata?.Artist?.value || '');
    let score = pick.score;
    if (w >= 4000) score += 2; else if (w >= 2400) score += 1;
    if (WIKI_PHOTOGRAPHERS.test(author)) score += 2;
    if (!/^https:\/\/thumb\.wikimedia\.org\//.test(thumbUrl)) score -= 2;
    if (!best || score > best.score) best = { score, ii, lic, author, thumbUrl };
  }
  if (!best) return null;
  const buf = await downloadImage(best.thumbUrl);
  const base = `${brand.slug}-${model.slug}`;
  const file = `${base}.webp`;
  const dest = path.join(carsDir, file);
  const tmp = path.join(carsDir, `.tmp-${base}.webp`);
  const infoOut = await sharp(buf)
    .rotate()
    .resize({ width: 960, height: 720, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .webp({ quality: 80, effort: 5, smartSubsample: true })
    .toFile(tmp);
  if (infoOut.width < 500 || infoOut.height < 300) { fs.rmSync(tmp, { force: true }); throw new Error('converted image too small'); }
  fs.renameSync(tmp, dest);
  const result = {
    file,
    src: `assets/cars/${file}`,
    query,
    photo: {
      src: `assets/cars/${file}`,
      source: best.ii.descriptionurl,
      sourceLabel: 'Wikimedia Commons',
      author: best.author,
      license: best.lic.label,
      licenseUrl: best.lic.url,
      level: 'model',
      note: 'Открытое фото модели; конкретное поколение может отличаться',
    },
  };
  photoCache[key] = result;
  saveCache();
  return result;
}

function saveCache() {
  const tmp = `${cacheFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(photoCache, null, 2) + '\n');
  fs.renameSync(tmp, cacheFile);
}
function saveCatalog() {
  const tmp = `${catalogFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(catalog, null, 2) + '\n');
  fs.renameSync(tmp, catalogFile);
}
function findBrand(slug) { return catalog.brands.find((b) => b.id === slug); }
function buildModel(brand, model, photo) {
  return {
    id: model.slug,
    name: model.name,
    group: model.group,
    popular: Boolean(model.popular),
    generations: model.gen.map((g) => ({
      id: `g${g.from}`, name: g.name, yearFrom: g.from, yearTo: g.to,
      years: g.to ? `${g.from}–${g.to}` : `${g.from}–н.в.`, body: g.body,
    })),
    photo,
    added: '2026-expansion',
  };
}

function saveReport() {
  const tmp = `${reportFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(report, null, 2) + '\n');
  fs.renameSync(tmp, reportFile);
}
function stamp() { return new Date().toISOString().slice(11, 19); }

async function run() {
  const initialCount = catalog.brands.reduce((n, b) => n + b.models.length, 0);
  let added = 0;
  if (catalog._expandTarget !== TARGET_ADDED) catalog._expandTarget = TARGET_ADDED;
  // Continue from the existing catalog, not only from freshly added items.
  const candidates = [];
  for (const brand of NEW_BRANDS) for (const model of brand.models) candidates.push({ brand, model, isNewBrand: true });
  for (const [brandSlug, models] of EXISTING) {
    const existing = findBrand(brandSlug);
    if (!existing) { report.errors.push(`brand not found: ${brandSlug}`); continue; }
    const brand = {
      slug: existing.id,
      name: existing.name,
      searchName: existing.searchName || existing.name,
      country: existing.country,
      tier: existing.tier,
    };
    for (const model of models) candidates.push({ brand, model, isNewBrand: false });
  }
  console.log(`[${stamp()}] Catalog now: ${initialCount} models. Added by this run earlier: ${catalog._expandAdded || 0}. Target new: ${TARGET_ADDED}; candidates: ${candidates.length}`);
  for (const { brand, model, isNewBrand } of candidates) {
    if ((catalog._expandAdded || 0) >= TARGET_ADDED) break;
    if (RUN_LIMIT && added >= RUN_LIMIT) break;
    const existingBrand = findBrand(brand.slug);
    if (existingBrand && existingBrand.models.some((m) => m.id === model.slug)) continue;
    let photo = null;
    try {
      photo = await findPhoto(brand, model);
    } catch (err) {
      report.errors.push({ key: `${brand.slug}/${model.slug}`, error: err.message });
      console.log(`[${stamp()}] ! ${brand.slug}/${model.slug}: ${err.message}`);
      saveReport();
      await sleep(650);
      continue;
    }
    if (!photo) {
      report.skipped.push(`${brand.slug}/${model.slug} (${brand.name} ${model.name})`);
      console.log(`[${stamp()}] - skip ${brand.slug}/${model.slug}`);
      saveReport();
      await sleep(450);
      continue;
    }
    if (!DRY) {
      let b = findBrand(brand.slug);
      if (!b) {
        b = { id: brand.slug, name: brand.name, country: brand.country, tier: brand.tier, models: [] };
        catalog.brands.push(b);
      }
      b.models.push(buildModel(brand, model, photo.photo));
      catalog._expandAdded = (catalog._expandAdded || 0) + 1;
      catalog.generatedAt = new Date().toISOString();
      saveCatalog();
    }
    added += 1;
    report.added.push({ key: `${brand.slug}/${model.slug}`, source: photo.photo.source, author: photo.photo.author, license: photo.photo.license });
    saveReport();
    console.log(`[${stamp()}] + [${(catalog._expandAdded || added)}/${TARGET_ADDED}] ${brand.slug}/${model.slug}: ${photo.photo.license} — ${photo.photo.author}`);
    await sleep(450);
  }
  const done = (catalog._expandAdded || 0) >= TARGET_ADDED;
  if (done && !DRY) {
    delete catalog._expandTarget;
    delete catalog._expandAdded;
    catalog.generatedAt = new Date().toISOString();
    saveCatalog();
  }
  saveReport();
  const total = catalog.brands.reduce((n, b) => n + b.models.length, 0);
  console.log(`[${stamp()}] Done. Added in this run: ${added}; total models: ${total}; brands: ${catalog.brands.length}; skipped: ${report.skipped.length}; errors: ${report.errors.length}`);
  if (!done) {
    console.log('NO MORE CANDIDATES WITH PHOTOS');
  }
}

run().catch((err) => { console.error(err); process.exit(1); });
