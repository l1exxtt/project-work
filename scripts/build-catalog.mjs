import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { core1 } from './catalog-core1.mjs';
import { core2 } from './catalog-core2.mjs';
import { core3 } from './catalog-core3.mjs';
import { core4 } from './catalog-core4.mjs';
import { more1 } from './catalog-more1.mjs';
import { more2 } from './catalog-more2.mjs';
import { more3 } from './catalog-more3.mjs';
import { more4 } from './catalog-more4.mjs';
import { more5 } from './catalog-more5.mjs';
import { more6 } from './catalog-more6.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outFile = path.join(root, 'data', 'catalog.json');

const rawBrands = [...core1, ...core2, ...core3, ...core4, ...more1, ...more2, ...more3, ...more4, ...more5, ...more6];

const existing = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { brands: [] };
const photoByKey = new Map();
for (const brand of existing.brands || []) {
  for (const model of brand.models || []) {
    if (model.photo) photoByKey.set(`${brand.id}/${model.id}`, model.photo);
  }
}

const GROUPS = new Set(['ab', 'c', 'de', 'suv', 'premium']);
const seenBrands = new Set();
const seenModels = new Set();

const brands = rawBrands.map((brand) => {
  if (seenBrands.has(brand.slug)) throw new Error(`Duplicate brand slug: ${brand.slug}`);
  seenBrands.add(brand.slug);
  const models = brand.models.map((model) => {
    const key = `${brand.slug}/${model.slug}`;
    if (seenModels.has(key)) throw new Error(`Duplicate model: ${key}`);
    seenModels.add(key);
    if (!GROUPS.has(model.group)) throw new Error(`Unknown group ${model.group} for ${key}`);
    const usedGenIds = new Set();
    const generations = model.gens.map((gen) => {
      let gid = `g${gen.from}`;
      let n = 2;
      while (usedGenIds.has(gid)) gid = `g${gen.from}-${n++}`;
      usedGenIds.add(gid);
      return {
        id: gid,
        name: gen.name,
        yearFrom: gen.from,
        yearTo: gen.to ?? null,
        years: `${gen.from}–${gen.to ?? 'н.в.'}`,
        body: gen.body,
      };
    });
    const out = {
      id: model.slug,
      name: model.name,
      group: model.group,
      popular: Boolean(model.popular),
      generations,
    };
    const photo = photoByKey.get(key);
    if (photo) out.photo = photo;
    return out;
  });
  return { id: brand.slug, name: brand.name, country: brand.country, tier: brand.tier, models };
});

const catalog = {
  generatedAt: new Date().toISOString(),
  groups: [
    { id: 'ab', name: 'A/B', title: 'Компактные', description: 'Городские седаны, хэтчбеки и лифтбеки' },
    { id: 'c', name: 'C', title: 'Средний класс', description: 'Гольф-класс и компактные седаны' },
    { id: 'de', name: 'D/E', title: 'Бизнес-класс', description: 'Бизнес-седаны и крупные лифтбеки' },
    { id: 'suv', name: 'SUV/MPV', title: 'Кроссоверы и минивэны', description: 'Кроссоверы, внедорожники, пикапы и минивэны' },
    { id: 'premium', name: 'Premium', title: 'Премиум', description: 'Премиальные бренды и крупные представительские модели' },
  ],
  brands,
};

const stats = {
  brands: brands.length,
  tier1: brands.filter((b) => b.tier === 1).length,
  models: brands.reduce((n, b) => n + b.models.length, 0),
  generations: brands.reduce((n, b) => n + b.models.reduce((k, m) => k + m.generations.length, 0), 0),
  photos: brands.reduce((n, b) => n + b.models.filter((m) => m.photo).length, 0),
};
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(catalog, null, 2));
console.log('Catalog written:', stats);
if (stats.brands !== 50) console.warn(`Expected 50 brands, got ${stats.brands}`);
