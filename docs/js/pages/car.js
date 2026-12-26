import { icon } from '../icons.js';
import {
  state, esc, getBrand, getModel, getGeneration, groups, groupInfo, popularGeneration, gensWord,
  modelsWord, plural, fromPrice, money, minPrice, servicePrice, findService, bookingUrl, catalogUrl,
  bodyKind, formatDateHuman, carsharingEntry, carsharingEntryAvailable, carsharingCities, carsharingTariff,
} from '../store.js';
import { breadcrumbsHtml, carImageHtml, photoCaption, imageBadge, carPickerHtml } from '../ui.js';

const CATEGORY_ICONS = { drop: 'drop', seat: 'seat', sparkle: 'sparkle', layers: 'layers' };
const TOP_SERVICES = ['wash-complex', 'express', 'interior-detailing', 'polish-body', 'ceramic', 'complex'];

function yearRangeOf(model) {
  const froms = model.generations.map((g) => g.yearFrom).filter(Boolean);
  const tos = model.generations.map((g) => g.yearTo);
  const min = Math.min(...froms);
  const open = tos.some((t) => !t);
  const max = Math.max(...tos.filter(Boolean));
  return `${min}–${open ? 'н.в.' : max}`;
}

function uniqueBodies(gens) {
  return [...new Set(gens.map((g) => g.body).filter(Boolean))];
}

function interiorPrice(groupId) {
  const svc = findService('interior-detailing');
  return svc ? servicePrice(svc, groupId) : null;
}

function carsharingStripHtml(brand, model, compact = false) {
  const entry = carsharingEntry(brand.id, model.id);
  if (!entry?.enabled) return '';
  const cities = carsharingCities();
  const available = cities.filter((c) => carsharingEntryAvailable(entry, c.id));
  const tariff = carsharingTariff(model.group);
  const labels = cities.map((c) => `${c.name}: ${carsharingEntryAvailable(entry, c.id) ? 'в доступе' : 'недоступна'}`).join(' · ');
  return `<div class="car-cs-strip${compact ? ' is-compact' : ''}">
    <span class="cs-status ${available.length ? 'is-available' : 'is-unavailable'}">${available.length ? 'В доступе в каршеринге' : 'Недоступна в каршеринге'}</span>
    <span class="car-cs-text">${esc(labels)}</span>
    ${tariff ? `<span class="car-cs-price">от ${money(tariff.daily)} / сутки</span>` : ''}
    <a class="car-cs-link" href="#/carsharing">Подробнее ${icon('arrowUpRight', 14)}</a>
  </div>`;
}

function ctaCardHtml({ brand, model, groupId, gen = null }) {
  const price = interiorPrice(groupId);
  const g = groupInfo(groupId);
  const url = bookingUrl({ brandId: brand.id, modelId: model.id, genId: gen?.id });
  return `<div class="car-cta-card">
    <span class="eyebrow"><span class="eyebrow-line"></span>Онлайн-запись</span>
    <h2>Записаться на детейлинг</h2>
    <p>${gen ? `${esc(brand.name)} ${esc(model.name)} ${esc(gen.name)} (${esc(gen.years)})` : `${esc(brand.name)} ${esc(model.name)}`} — группа «${esc(g.name)} — ${esc(g.title)}».</p>
    ${price !== null ? `<div class="car-cta-price"><span>Химчистка салона</span><strong>${fromPrice(price)}</strong></div>` : ''}
    <a class="btn btn-primary" href="${url}">Записаться онлайн ${icon('arrowRight', 18)}</a>
    <p class="car-cta-note">${icon('info', 15)}<span>Оплата в студии после работ. Точную стоимость мастер подтвердит после осмотра.</span></p>
  </div>`;
}

function pricesCardHtml({ brand, model, groupId, gen = null, all = false }) {
  const g = groupInfo(groupId);
  const svcUrl = (serviceId) => bookingUrl({ brandId: brand.id, modelId: model.id, genId: gen?.id, serviceId });
  let rows = '';
  if (all) {
    rows = (state.prices?.categories || []).map((cat) => (cat.services || []).map((s) => {
      const p = servicePrice(s, groupId);
      return `<a class="car-price-line is-link" href="${svcUrl(s.id)}">
        <span class="car-price-line-main">
          <span class="car-price-line-name">${esc(s.name)}${s.featured ? ' <span class="price-featured-badge">хит</span>' : ''}</span>
          <span class="car-price-line-desc">${esc(cat.name)}</span>
        </span>
        <span class="car-price-line-value">${p !== null ? fromPrice(p) : 'по запросу'}</span>
      </a>`;
    }).join('')).join('');
  } else {
    const services = TOP_SERVICES.map((id) => findService(id)).filter(Boolean);
    rows = services.map((s) => {
      const p = servicePrice(s, groupId);
      return `<a class="car-price-line is-link" href="${svcUrl(s.id)}">
        <span class="car-price-line-main">
          <span class="car-price-line-name">${esc(s.name)}</span>
          <span class="car-price-line-desc">${esc(s.description || '')}</span>
        </span>
        <span class="car-price-line-value">${p !== null ? fromPrice(p) : 'по запросу'}</span>
      </a>`;
    }).join('');
  }
  return `<div class="car-prices-card">
    <div class="car-prices-head">
      <h2>Цены для вашего авто</h2>
      <span class="chip chip-teal">${esc(g.name)} — ${esc(g.title)}</span>
    </div>
    ${rows}
    <div class="car-prices-more">
      <span>${all ? 'Цены указаны «от» и зависят от состояния автомобиля.' : 'И ещё услуги: химчистка двигателя, озонирование, антидождь, полировка фар.'}</span>
      <a class="text-link" href="#/prices?group=${esc(groupId)}">Весь прайс ${icon('arrowUpRight', 16)}</a>
    </div>
  </div>`;
}

function otherBrandsHtml(excludeId) {
  const popular = (state.catalog?.brands || []).filter((b) => b.tier === 1 && b.id !== excludeId);
  return `<div class="catalog-section-title" style="margin-top:44px"><h2>Детейлинг других марок</h2><span><a class="text-link" href="#/catalog">Весь каталог ${icon('arrowUpRight', 16)}</a></span></div>
    <div class="brand-strip-track">${popular.map((b) => `<a class="brand-pill" href="#/catalog/${esc(b.id)}">${esc(b.name)} ${icon('arrowUpRight', 14)}</a>`).join('')}</div>`;
}

/* ------------------------------------------------------------------ brand */

function brandLevel(brand) {
  const models = brand.models;
  const genCount = models.reduce((n, m) => n + m.generations.length, 0);
  const cards = models.map((model) => {
    const pop = popularGeneration(model);
    const g = groupInfo(model.group);
    const price = interiorPrice(model.group);
    return `<a class="model-card" href="${catalogUrl(brand.id, model.id)}">
      ${carImageHtml({ brand, model, gen: pop, showBadge: true })}
      <div class="model-card-body">
        <span class="car-brand">${esc(g.name)} — ${esc(g.title)}</span>
        <h3>${esc(model.name)}</h3>
        <p class="model-card-meta">${esc(gensWord(model.generations.length))} · ${esc(yearRangeOf(model))} · ${esc(uniqueBodies(model.generations).slice(0, 2).join(', '))}</p>
        ${carsharingStripHtml(brand, model, true)}
        <div class="model-card-foot">
          <span class="model-card-price">Химчистка салона<strong>${price !== null ? fromPrice(price) : 'по запросу'}</strong></span>
          <span class="model-card-arrow">${icon('arrowUpRight', 18)}</span>
        </div>
      </div>
    </a>`;
  }).join('');

  const html = `
  <section class="page-hero" style="padding-bottom:34px">
    <div class="container">
      ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Каталог', href: '/catalog' }, { label: brand.name }])}
      <span class="eyebrow eyebrow-light" style="margin-top:20px"><span class="eyebrow-line"></span>Марка · ${esc(modelsWord(models.length))}</span>
      <h1>Детейлинг <em>${esc(brand.name)}</em> в Махачкале и Каспийске</h1>
      <p class="page-hero-lead">Выберите модель и поколение ${esc(brand.name)} — класс автомобиля определится автоматически, и вы сразу увидите цены на химчистку салона, полировку, керамику и другие услуги.</p>
    </div>
  </section>

  <section class="section" style="padding-top:8px">
    <div class="container">
      <div class="catalog-section-title"><h2>Модели ${esc(brand.name)}</h2><span>${esc(modelsWord(models.length))} · ${esc(gensWord(genCount))}</span></div>
      <div class="models-grid">${cards}</div>
      ${otherBrandsHtml(brand.id)}
    </div>
  </section>`;

  return {
    html,
    title: `Детейлинг ${brand.name} в Махачкале и Каспийске — цены | ${state.settings?.brandName || 'Lazur Detail'}`,
    description: `Цены на детейлинг ${brand.name}: химчистка салона, полировка, керамика. Выберите модель и поколение.`,
  };
}

/* ------------------------------------------------------------------ model */

function genRowHtml(brand, model, gen, currentGenId = null) {
  const price = interiorPrice(model.group);
  return `<a class="gen-row${gen.id === currentGenId ? ' is-current' : ''}" href="${catalogUrl(brand.id, model.id, gen.id)}">
    <span class="gen-row-main">
      <span class="gen-row-name">${esc(gen.name)}</span>
      <span class="gen-row-meta"><span>${esc(gen.years)}</span><span>${esc(gen.body)}</span></span>
    </span>
    <span class="gen-row-side">
      <span class="gen-row-price"><small>химчистка салона</small>${price !== null ? fromPrice(price) : 'по запросу'}</span>
      ${icon('arrowRight', 18)}
    </span>
  </a>`;
}

function modelLevel(brand, model) {
  const g = groupInfo(model.group);
  const pop = popularGeneration(model);
  const photo = pop?.photo || model.photo || null;
  const gens = model.generations;
  const html = `
  <section class="page-hero" style="padding-bottom:16px">
    <div class="container">
      ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Каталог', href: '/catalog' }, { label: brand.name, href: `/catalog/${brand.id}` }, { label: model.name }])}
      <span class="eyebrow eyebrow-light" style="margin-top:20px"><span class="eyebrow-line"></span>${esc(brand.name)} · группа ${esc(g.name)} — ${esc(g.title)}</span>
      <h1>Детейлинг <em>${esc(brand.name)} ${esc(model.name)}</em></h1>
      <p class="page-hero-lead">Цены на детейлинг ${esc(brand.name)} ${esc(model.name)} — химчистка салона, восстановительная полировка, керамика и комплексный уход. Выберите поколение, чтобы записаться онлайн.</p>
    </div>
  </section>

  <section class="section" style="padding-top:10px">
    <div class="container">
      <div class="car-layout">
        <div>
          <article class="car-single">
            <div class="car-media ${!photo ? 'is-placeholder' : ''}">
              <img src="./${esc((photo?.src || `./assets/placeholders/${bodyKind(pop?.body || 'седан')}.svg`).replace(/^\//, ''))}" alt="${esc(`${brand.name} ${model.name}${pop ? `, ${pop.name}` : ''}`)}">
              ${imageBadge(photo)}
            </div>
            <div class="car-single-info">
              <span class="car-kicker">${esc(brand.name)} · ${esc(model.name)}</span>
              <h2>${esc(model.name)}</h2>
              <div class="car-meta-row">
                <span class="chip chip-teal">${esc(g.name)} — ${esc(g.title)}</span>
                <span class="chip">${esc(gensWord(gens.length))}</span>
                <span class="chip">${esc(yearRangeOf(model))}</span>
                ${uniqueBodies(gens).slice(0, 3).map((b) => `<span class="chip">${esc(b)}</span>`).join('')}
              </div>
              ${carsharingStripHtml(brand, model)}
              ${photo ? photoCaption(photo) : ''}
            </div>
          </article>

          <div style="margin-top:26px">
            <div class="catalog-section-title"><h2>Поколения ${esc(model.name)}</h2><span>Выберите поколение</span></div>
            <div class="gen-list">${gens.map((gen) => genRowHtml(brand, model, gen)).join('')}</div>
          </div>
        </div>
        <aside class="car-side">
          ${ctaCardHtml({ brand, model, groupId: model.group })}
          ${pricesCardHtml({ brand, model, groupId: model.group })}
        </aside>
      </div>
    </div>
  </section>`;

  return {
    html,
    title: `Детейлинг ${brand.name} ${model.name} — цены в Махачкале и Каспийске | ${state.settings?.brandName || 'Lazur Detail'}`,
    description: `Химчистка салона, полировка и керамика для ${brand.name} ${model.name}. Выберите поколение и узнайте стоимость.`,
  };
}

/* ------------------------------------------------------------------ generation */

function genLevel(brand, model, gen) {
  const g = groupInfo(model.group);
  const photo = gen.photo || model.photo || null;
  const html = `
  <section class="page-hero" style="padding-bottom:16px">
    <div class="container">
      ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Каталог', href: '/catalog' }, { label: brand.name, href: `/catalog/${brand.id}` }, { label: model.name, href: `/catalog/${brand.id}/${model.id}` }, { label: `${gen.name} · ${gen.years}` }])}
      <span class="eyebrow eyebrow-light" style="margin-top:20px"><span class="eyebrow-line"></span>${esc(brand.name)} ${esc(model.name)} · ${esc(gen.years)}</span>
      <h1>Детейлинг <em>${esc(brand.name)} ${esc(model.name)}</em> ${esc(gen.name)}</h1>
      <p class="page-hero-lead">${esc(gen.name)}, ${esc(gen.years)}, ${esc(gen.body)}. Ценовая группа «${esc(g.name)} — ${esc(g.title)}»: цены «от» на все услуги детейлинга для вашего автомобиля.</p>
    </div>
  </section>

  <section class="section" style="padding-top:10px">
    <div class="container">
      <div class="car-layout">
        <div>
          <article class="car-single">
            <div class="car-media ${!photo ? 'is-placeholder' : ''}">
              <img src="./${esc((photo?.src || `./assets/placeholders/${bodyKind(gen.body)}.svg`).replace(/^\//, ''))}" alt="${esc(`${brand.name} ${model.name} ${gen.name}`)}">
              ${imageBadge(photo)}
            </div>
            <div class="car-single-info">
              <span class="car-kicker">${esc(brand.name)} ${esc(model.name)} · поколение</span>
              <h2>${esc(gen.name)}</h2>
              <div class="car-meta-row">
                <span class="chip chip-teal">${esc(g.name)} — ${esc(g.title)}</span>
                <span class="chip">${esc(gen.years)}</span>
                <span class="chip">${esc(gen.body)}</span>
              </div>
              ${carsharingStripHtml(brand, model)}
              ${photo ? photoCaption(photo) : ''}
            </div>
          </article>

          <div style="margin-top:26px">
            <div class="catalog-section-title"><h2>Все поколения ${esc(model.name)}</h2><span><a class="text-link" href="${catalogUrl(brand.id, model.id)}">О модели ${icon('arrowUpRight', 15)}</a></span></div>
            <div class="gens-grid">${model.generations.map((x) => `<a class="gen-chip${x.id === gen.id ? ' is-current' : ''}" href="${catalogUrl(brand.id, model.id, x.id)}">
              <strong>${esc(x.name)}</strong><span>${esc(x.years)} · ${esc(x.body)}</span>
            </a>`).join('')}</div>
          </div>
        </div>
        <aside class="car-side">
          ${ctaCardHtml({ brand, model, groupId: model.group, gen })}
          ${pricesCardHtml({ brand, model, groupId: model.group, gen, all: true })}
        </aside>
      </div>
    </div>
  </section>`;

  return {
    html,
    title: `Детейлинг ${brand.name} ${model.name} ${gen.name} (${gen.years}) — цены | ${state.settings?.brandName || 'Lazur Detail'}`,
    description: `Цены на детейлинг ${brand.name} ${model.name} ${gen.name}: химчистка салона, полировка, керамика, мойка. Запись онлайн в Махачкале и Каспийске.`,
  };
}

export function carPage({ brandId, modelId, genId }) {
  const brand = getBrand(brandId);
  if (!brand) return null;
  if (!modelId) return brandLevel(brand);
  const model = getModel(brandId, modelId);
  if (!model) return null;
  if (!genId) return modelLevel(brand, model);
  const gen = getGeneration(brandId, modelId, genId);
  if (!gen) return null;
  return genLevel(brand, model, gen);
}
