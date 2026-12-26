import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogFile = path.join(root, 'data', 'catalog.json');
const pricesFile = path.join(root, 'data', 'prices.json');

const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const prices = JSON.parse(fs.readFileSync(pricesFile, 'utf8'));

const tariffs = [
  {
    id: 'ab',
    name: 'Эконом',
    description: 'Компактные седаны и хэтчбеки для ежедневных поездок по городу.',
    daily: 2200,
    deposit: 5000,
    minAge: 21,
    minExperience: 2,
    mileage: '250 км в сутки',
  },
  {
    id: 'c',
    name: 'Комфорт',
    description: 'Седаны и лифтбеки среднего класса с удобным оснащением.',
    daily: 3200,
    deposit: 8000,
    minAge: 23,
    minExperience: 3,
    mileage: '300 км в сутки',
  },
  {
    id: 'de',
    name: 'Бизнес',
    description: 'Бизнес-седаны для деловых встреч и дальних поездок.',
    daily: 5500,
    deposit: 12000,
    minAge: 25,
    minExperience: 5,
    mileage: '350 км в сутки',
  },
  {
    id: 'suv',
    name: 'SUV / Минивэн',
    description: 'Кроссоверы, внедорожники и минивэны для семьи и трассы.',
    daily: 4200,
    deposit: 10000,
    minAge: 23,
    minExperience: 3,
    mileage: '300 км в сутки',
  },
  {
    id: 'premium',
    name: 'Премиум',
    description: 'Премиальные кроссоверы и седаны с расширенной комплектацией.',
    daily: 9500,
    deposit: 20000,
    minAge: 27,
    minExperience: 5,
    mileage: '350 км в сутки',
  },
];

const F = (makhachkala, kaspiysk) => ({ makhachkala, kaspiysk });
const items = {
  'lada/vesta': { enabled: true, cities: F(true, true), note: 'Удобный вариант для города и поездок по Дагестану.' },
  'lada/granta': { enabled: true, cities: F(true, false), note: 'Каспийск — по предварительному бронированию.' },
  'kia/rio': { enabled: true, cities: F(true, true), note: '' },
  'hyundai/solaris': { enabled: true, cities: F(true, true), note: '' },
  'volkswagen/polo': { enabled: true, cities: F(false, true), note: 'В Махачкале временно недоступна.' },
  'kia/ceed': { enabled: true, cities: F(true, true), note: '' },
  'hyundai/elantra': { enabled: true, cities: F(true, false), note: '' },
  'toyota/corolla': { enabled: true, cities: F(true, true), note: 'Экономичный и надёжный седан на каждый день.' },
  'skoda/octavia': { enabled: true, cities: F(true, true), note: '' },
  'geely/emgrand': { enabled: true, cities: F(false, false), note: 'Автомобиль временно снят с аренды — скоро вернётся.' },
  'mazda/mazda3': { enabled: true, cities: F(false, true), note: '' },
  'toyota/camry': { enabled: true, cities: F(true, true), note: 'Популярный выбор для деловых поездок.' },
  'kia/k5': { enabled: true, cities: F(true, false), note: '' },
  'hyundai/sonata': { enabled: true, cities: F(true, true), note: '' },
  'geely/preface': { enabled: true, cities: F(true, true), note: '' },
  'mazda/mazda6': { enabled: true, cities: F(false, true), note: '' },
  'kia/sportage': { enabled: true, cities: F(true, true), note: '' },
  'hyundai/tucson': { enabled: true, cities: F(true, true), note: '' },
  'toyota/rav4': { enabled: true, cities: F(true, true), note: 'Кроссовер для города и горных маршрутов.' },
  'chery/tiggo-7-pro': { enabled: true, cities: F(true, true), note: '' },
  'haval/jolion': { enabled: true, cities: F(true, false), note: '' },
  'geely/coolray': { enabled: true, cities: F(true, true), note: '' },
  'changan/cs35-plus': { enabled: true, cities: F(true, true), note: '' },
  'lixiang/l7': { enabled: true, cities: F(true, true), note: 'Премиальный кроссовер с увеличенным запасом хода.' },
  'bmw/x5': { enabled: true, cities: F(true, false), note: 'Каспийск — только по предварительной заявке.' },
  'mercedes-benz/e-class': { enabled: true, cities: F(true, true), note: '' },
  'lexus/rx': { enabled: true, cities: F(true, true), note: '' },
  'zeekr/001': { enabled: true, cities: F(false, false), note: 'Автомобиль на плановом обслуживании.' },
  'exeed/txl': { enabled: true, cities: F(false, true), note: '' },
};

const valid = new Set();
for (const brand of catalog.brands || []) {
  for (const model of brand.models || []) valid.add(`${brand.id}/${model.id}`);
}
for (const key of Object.keys(items)) {
  if (!valid.has(key)) {
    console.warn(`Skipping missing model: ${key}`);
    delete items[key];
  }
}
for (const key of Object.keys(items)) {
  if (!valid.has(key)) continue;
  const groupId = catalog.brands.flatMap((b) => b.models.map((m) => ({ id: m.id, b: b.id, group: m.group }))).find((x) => `${x.b}/${x.id}` === key)?.group;
  if (!tariffs.some((t) => t.id === groupId)) console.warn(`Model ${key} has group ${groupId} without tariff`);
}

const oldItems = catalog.carsharing?.items || {};
const mergedItems = { ...oldItems, ...items };

catalog.carsharing = {
  title: 'Каршеринг Lazur Detail',
  description: 'Автомобили из каталога Lazur Detail в аренду в Махачкале и Каспийске. Тарифы демонстрационные, основаны на средних ценах аренды по Дагестану.',
  note: 'Тарифы и условия — демонстрационные, не являются публичной офертой. Итоговую стоимость и условия аренды подтверждает администратор.',
  cities: [
    { id: 'makhachkala', name: 'Махачкала' },
    { id: 'kaspiysk', name: 'Каспийск' },
  ],
  tariffs,
  items: mergedItems,
};

const csCategory = {
  id: 'carsharing',
  name: 'Каршеринг',
  description: 'Аренда автомобиля из каталога на сутки. Демо-тарифы по классам; итоговые условия подтверждает администратор.',
  icon: 'car',
  services: [
    {
      id: 'carsharing',
      name: 'Каршеринг — аренда на сутки',
      description: 'Предварительная заявка на аренду. Демо-тариф по классу автомобиля, залог и условия — в карточке тарифа.',
      featured: false,
      price: Object.fromEntries(tariffs.map((t) => [t.id, t.daily])),
    },
  ],
};

const cats = prices.categories || [];
const existingIdx = cats.findIndex((c) => c.id === 'carsharing');
if (existingIdx >= 0) cats[existingIdx] = csCategory;
else cats.push(csCategory);
prices.categories = cats;

const tmpC = `${catalogFile}.tmp`;
fs.writeFileSync(tmpC, JSON.stringify(catalog, null, 2) + '\n');
fs.renameSync(tmpC, catalogFile);

const tmpP = `${pricesFile}.tmp`;
fs.writeFileSync(tmpP, JSON.stringify(prices, null, 2) + '\n');
fs.renameSync(tmpP, pricesFile);

console.log(`Carsharing seeded: ${Object.keys(mergedItems).length} items, ${tariffs.length} tariffs; prices category added.`);
