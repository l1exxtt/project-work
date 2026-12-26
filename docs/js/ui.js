import { icon, logoMark } from './icons.js';
import {
  state, esc, catalogUrl, getBrand, getModel, getGeneration, getCar, groups, popularGeneration,
  bodyKind, fromPrice, servicePrice, findService, groupInfo, money, dateChipLabel, isoDate, addDays, parseIsoDate, plural, imgSrc,
} from './store.js';
import { navigate } from './router.js';

/* ---------- toasts ---------- */
export function toast(message, type = 'success') {
  const root = document.getElementById('toasts');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `${icon(type === 'error' ? 'info' : 'check', 18)}<span>${esc(message)}</span>`;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-visible'));
  setTimeout(() => {
    el.classList.remove('is-visible');
    setTimeout(() => el.remove(), 250);
  }, 3600);
}

/* ---------- brand bits ---------- */
function brandParts() {
  const latin = state.settings?.brandLatin || 'LAZUR DETAIL';
  const words = latin.trim().split(/\s+/);
  if (words.length > 1) return { main: words[0], sub: `${words.slice(1).join(' ')} · 05` };
  return { main: words[0] || 'LAZUR', sub: 'DETAIL · 05' };
}

export function brandName() {
  return state.settings?.brandName || 'Lazur Detail';
}

/* ---------- header / footer ---------- */
export function headerHtml(pathname = '/') {
  const bp = brandParts();
  const isActive = (prefix) => (prefix === '/' ? pathname === '/' : pathname === prefix || pathname.startsWith(`${prefix}/`));
  return `
  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a class="brand brand-image" href="#/" aria-label="${esc(brandName())} — на главную">
        <img src="./assets/lazur-logo.svg" alt="LAZUR DETAIL 05" width="132" height="36">
      </a>
      <nav class="main-nav" aria-label="Основная навигация">
        <a href="#/prices" class="${isActive('/prices') ? 'is-active' : ''}">Услуги и цены</a>
        <a href="#/catalog" class="${isActive('/catalog') ? 'is-active' : ''}">Каталог авто</a>
        <a href="#/carsharing" class="${isActive('/carsharing') ? 'is-active' : ''}">Каршеринг</a>
        <a href="#locations">Студии</a>
        <a href="#faq">Вопросы</a>
      </nav>
      <div class="header-actions">
        <span class="header-cities">${icon('pin', 15)} Махачкала · Каспийск</span>
        <a class="btn btn-primary btn-sm header-cta" href="#/booking">Записаться ${icon('arrowRight', 16)}</a>
        <button class="burger" type="button" data-action="toggle-menu" aria-label="Открыть меню" aria-expanded="false" aria-controls="mobile-menu">${icon('menu', 24)}</button>
      </div>
    </div>
  </header>
  <div class="mobile-menu" id="mobile-menu" aria-hidden="true">
    <div class="mobile-menu-top">
      <span class="eyebrow">${esc(state.settings?.tagline || 'Детейлинг в Махачкале и Каспийске')}</span>
      <button class="icon-btn" type="button" data-action="close-menu" aria-label="Закрыть меню">${icon('close', 24)}</button>
    </div>
    <nav class="mobile-nav" aria-label="Мобильная навигация">
      <a href="#/prices"><span>Услуги и цены</span>${icon('arrowUpRight', 20)}</a>
      <a href="#/catalog"><span>Каталог автомобилей</span>${icon('arrowUpRight', 20)}</a>
      <a href="#/carsharing"><span>Каршеринг</span>${icon('arrowUpRight', 20)}</a>
      <a href="#/booking"><span>Онлайн-запись</span>${icon('arrowUpRight', 20)}</a>
      <a href="#locations"><span>Студии</span>${icon('arrowUpRight', 20)}</a>
      <a href="#faq"><span>Вопросы</span>${icon('arrowUpRight', 20)}</a>
    </nav>
    <div class="mobile-menu-bottom">
      <div class="mobile-cities">${state.settings?.cities?.map((c) => `<span>${icon('pin', 15)} ${esc(c.name)}</span>`).join('') || ''}</div>
      <a class="btn btn-primary btn-block" href="#/booking">Записаться онлайн ${icon('arrowRight', 18)}</a>
    </div>
  </div>`;
}

export function footerHtml() {
  const year = new Date().getFullYear();
  const cities = (state.settings?.cities || []).map((c) => c.name).join(' · ');
  const bp = brandParts();
  const phone = state.settings?.phone;
  const socials = [];
  if (state.settings?.telegram) socials.push(`<a href="${esc(state.settings.telegram)}" target="_blank" rel="noopener noreferrer">Telegram</a>`);
  if (state.settings?.whatsapp) socials.push(`<a href="${esc(state.settings.whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`);
  return `
  <footer class="site-footer">
    <div class="container">
      <div class="footer-top">
        <div class="footer-brand">
          <a class="brand brand-image" href="#/" aria-label="${esc(brandName())} — на главную">
            <img src="./assets/lazur-logo.svg" alt="LAZUR DETAIL 05" width="154" height="42">
          </a>
          <p class="footer-tagline">${esc(state.settings?.tagline || 'Детейлинг в Махачкале и Каспийске')}. Бережный уход за кузовом и салоном, понятные цены и удобная онлайн-запись.</p>
          <div class="footer-cities">${icon('pin', 16)}<span>${esc(cities)}</span></div>
          ${phone ? `<a class="footer-phone" href="tel:${esc(phone.replace(/[^\d+]/g, ''))}">${icon('phone', 16)} ${esc(phone)}</a>` : ''}
          ${socials.length ? `<div class="footer-socials">${socials.join('')}</div>` : ''}
        </div>
        <div class="footer-col">
          <h3>Услуги</h3>
          <a href="#/prices#wash">Мойка и экспресс-уход</a>
          <a href="#/prices#interior">Химчистка салона</a>
          <a href="#/prices#polish">Полировка и защита</a>
          <a href="#/prices#complex">Комплексные работы</a>
        </div>
        <div class="footer-col">
          <h3>Каталог</h3>
          <a href="#/catalog">Подбор по автомобилю</a>
          <a href="#/catalog/toyota">Toyota</a>
          <a href="#/catalog/lada">LADA</a>
          <a href="#/catalog/bmw">BMW</a>
          <a href="#/catalog/lexus">Lexus</a>
          <a href="#/catalog/lixiang">LiXiang</a>
        </div>
        <div class="footer-col">
          <h3>Студия</h3>
          <a href="#/carsharing">Каршеринг</a>
          <a href="#/booking">Онлайн-запись</a>
          <a href="#locations">Махачкала и Каспийск</a>
          <a href="#faq">Частые вопросы</a>
          <a href="#/credits">Источники фотографий</a>
          <a href="#/privacy">Политика конфиденциальности</a>
          <a href="#/admin">Админ-панель</a>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${year} ${esc(state.settings?.brandName || 'Lazur Detail')}. Все права защищены.</span>
        <span>Цены на сайте указаны «от» и не являются публичной офертой. Точная стоимость — после осмотра автомобиля.</span>
      </div>
    </div>
  </footer>`;
}

export function breadcrumbsHtml(items) {
  return `<nav class="breadcrumbs" aria-label="Хлебные крошки">${items.map((it, i) => {
    const sep = i > 0 ? `<span class="crumb-sep" aria-hidden="true">/</span>` : '';
    return `${sep}${it.href ? `<a href="${esc(it.href)}">${esc(it.label)}</a>` : `<span aria-current="page">${esc(it.label)}</span>`}`;
  }).join('')}</nav>`;
}

export function sectionHead({ eyebrow, title, text = '', align = 'left', action = '' }) {
  return `<div class="section-head section-head-${align}">
    <div class="section-head-main">
      ${eyebrow ? `<span class="eyebrow"><span class="eyebrow-line"></span>${esc(eyebrow)}</span>` : ''}
      <h2 class="section-title">${title}</h2>
      ${text ? `<p class="section-text">${text}</p>` : ''}
    </div>
    ${action ? `<div class="section-head-action">${action}</div>` : ''}
  </div>`;
}

/* ---------- car picker ---------- */
export function carPickerHtml({ title = '', text = '', button = 'Показать цены', hint = '', className = '', variant = 'glass', iconName = 'car' } = {}) {
  return `<form class="car-picker car-picker-${variant} ${className}" data-car-picker novalidate>
    ${title ? `<div class="picker-head">
      <span class="picker-icon">${icon(iconName, 22)}</span>
      <div><div class="picker-title">${esc(title)}</div>${text ? `<div class="picker-text">${esc(text)}</div>` : ''}</div>
    </div>` : ''}
    <div class="picker-fields">
      <label class="field">
        <span class="field-label">Марка</span>
        <span class="select-wrap"><select name="brand" data-picker="brand" aria-label="Марка автомобиля"><option value="">Марка</option></select>${icon('chevronDown', 16, 'select-arrow')}</span>
      </label>
      <label class="field">
        <span class="field-label">Модель</span>
        <span class="select-wrap"><select name="model" data-picker="model" aria-label="Модель автомобиля" disabled><option value="">Модель</option></select>${icon('chevronDown', 16, 'select-arrow')}</span>
      </label>
      <label class="field">
        <span class="field-label">Поколение</span>
        <span class="select-wrap"><select name="gen" data-picker="gen" aria-label="Поколение автомобиля" disabled><option value="">Поколение</option></select>${icon('chevronDown', 16, 'select-arrow')}</span>
      </label>
    </div>
    <button class="btn btn-primary picker-submit" type="submit">${esc(button)} ${icon('arrowRight', 18)}</button>
    ${hint ? `<p class="picker-hint">${icon('info', 14)} ${esc(hint)}</p>` : ''}
  </form>`;
}

export function fillSelect(select, options, placeholder) {
  if (!select) return;
  select.innerHTML = `<option value="">${esc(placeholder)}</option>${options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}`;
}

/**
 * Initialises cascading brand → model → generation selects inside a picker form.
 * Returns a controller with getValue/setValue.
 */
export function initCarPickerForm(form, options = {}) {
  if (!form) return null;
  const brandSel = form.querySelector('[data-picker="brand"]');
  const modelSel = form.querySelector('[data-picker="model"]');
  const genSel = form.querySelector('[data-picker="gen"]');
  const submitBtn = form.querySelector('.picker-submit');
  if (!brandSel || !modelSel || !genSel) return null;

  let currentBrand = '';
  let currentModel = '';
  let currentGen = '';

  brandSel.innerHTML = `<option value="">Марка</option>${(state.catalog?.brands || []).map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}`;

  function loadModels(selected = '') {
    currentModel = '';
    currentGen = '';
    modelSel.innerHTML = `<option value="">${selected ? 'Модель не найдена' : 'Модель'}</option>`;
    genSel.innerHTML = '<option value="">Поколение</option>';
    if (!selected) {
      modelSel.disabled = true;
      genSel.disabled = true;
    } else {
      const brand = getBrand(selected);
      modelSel.disabled = false;
      modelSel.innerHTML = `<option value="">Модель</option>${(brand?.models || []).map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}`;
      genSel.disabled = true;
    }
    if (submitBtn) submitBtn.disabled = false;
  }

  function loadGens(selected = '') {
    currentGen = '';
    genSel.disabled = !selected;
    if (!selected) {
      genSel.innerHTML = '<option value="">Поколение</option>';
    } else {
      const model = getModel(currentBrand, selected);
      genSel.innerHTML = `<option value="">Поколение</option>${(model?.generations || []).map((g) => `<option value="${esc(g.id)}">${esc(g.name)} · ${esc(g.years)}</option>`).join('')}`;
    }
  }

  function getValue() {
    const brandId = brandSel.value;
    const modelId = modelSel.value;
    const genId = genSel.value;
    const car = getCar(brandId, modelId, genId);
    return { brandId, modelId, genId, car };
  }

  function notify() {
    if (typeof options.onChange === 'function') options.onChange(getValue());
  }

  brandSel.addEventListener('change', () => {
    currentBrand = brandSel.value;
    loadModels(currentBrand);
    notify();
  });
  modelSel.addEventListener('change', () => {
    currentModel = modelSel.value;
    loadGens(currentModel);
    notify();
  });
  genSel.addEventListener('change', () => { currentGen = genSel.value; notify(); });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = getValue();
    if (!value.car) {
      toast('Выберите марку, модель и поколение автомобиля', 'error');
      const target = !value.brandId ? brandSel : !value.modelId ? modelSel : genSel;
      target.focus();
      return;
    }
    if (typeof options.onSubmit === 'function') options.onSubmit(value);
    else navigate(catalogUrl(value.brandId, value.modelId, value.genId));
  });

  function setValue({ brandId = '', modelId = '', genId = '' } = {}) {
    if (brandId && getBrand(brandId)) {
      brandSel.value = brandId;
      currentBrand = brandId;
      loadModels(brandId);
      if (modelId && getModel(brandId, modelId)) {
        modelSel.value = modelId;
        currentModel = modelId;
        loadGens(modelId);
        if (genId && getGeneration(brandId, modelId, genId)) {
          genSel.value = genId;
          currentGen = genId;
        }
      }
    } else {
      brandSel.value = '';
      currentBrand = '';
      loadModels();
    }
    notify();
  }

  if (options.initial) setValue(options.initial);
  else notify();

  return { getValue, setValue, elements: { brandSel, modelSel, genSel } };
}

/** Initialise every picker that has no custom owner (default action: open car page). */
export function initDefaultPickers(root = document) {
  root.querySelectorAll('form[data-car-picker]:not([data-picker-custom])').forEach((form) => {
    if (form.dataset.pickerReady === '1') return;
    form.dataset.pickerReady = '1';
    initCarPickerForm(form);
  });
}

/* ---------- media helpers ---------- */
export function imageBadge(photo) {
  if (!photo) return '';
  if (photo.level === 'generation') return '<span class="photo-badge photo-badge-verified">Фото поколения</span>';
  return '<span class="photo-badge">Фото модели</span>';
}

export function photoCaption(photo) {
  if (!photo) return '';
  const author = esc(photo.author || 'Wikimedia Commons');
  const license = photo.licenseUrl
    ? `<a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.license || 'лицензия')}</a>`
    : esc(photo.license || 'свободная лицензия');
  const source = photo.source ? `<a href="${esc(photo.source)}" target="_blank" rel="noopener noreferrer">${esc(photo.sourceLabel || 'источник')}</a>` : esc(photo.sourceLabel || '');
  return `<span class="photo-caption">Фото: ${author} · ${license}${source ? ` · ${source}` : ''}</span>`;
}

export function carImageHtml({ brand, model, gen = null, className = '', showBadge = true }) {
  const photo = gen?.photo || model?.photo || null;
  const src = photo?.src || `./assets/placeholders/${bodyKind(gen?.body || model?.generations?.[0]?.body || 'седан')}.svg`;
  const isPlaceholder = !photo;
  const attrHtml = `src="${esc(imgSrc(src))}"`;
  return `<div class="car-media ${className} ${isPlaceholder ? 'is-placeholder' : ''}">
    <img ${attrHtml} alt="${esc(`${brand.name} ${model.name}${gen ? `, ${gen.name}` : ''}`)}" loading="lazy" decoding="async">
    ${showBadge ? imageBadge(photo) : ''}
  </div>`;
}

/* ---------- misc ---------- */
export function closeMobileMenu() {
  const menu = document.getElementById('mobile-menu');
  const burger = document.querySelector('[data-action="toggle-menu"]');
  if (menu) menu.classList.remove('is-open');
  if (burger) burger.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('menu-open');
}

export function toggleMobileMenu(force) {
  const menu = document.getElementById('mobile-menu');
  const burger = document.querySelector('[data-action="toggle-menu"]');
  if (!menu || !burger) return;
  const open = typeof force === 'boolean' ? force : !menu.classList.contains('is-open');
  menu.classList.toggle('is-open', open);
  menu.setAttribute('aria-hidden', open ? 'false' : 'true');
  burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  document.body.classList.toggle('menu-open', open);
}

export function emptyState({ iconName = 'car', title, text = '', actionHtml = '' }) {
  return `<div class="empty-state">
    <span class="empty-icon">${icon(iconName, 28)}</span>
    <h3>${esc(title)}</h3>
    ${text ? `<p>${esc(text)}</p>` : ''}
    ${actionHtml}
  </div>`;
}

export function classChip(groupId) {
  const g = groupInfo(groupId);
  return `<span class="chip chip-class" title="${esc(g.title || '')}">${esc(g.name || groupId)}</span>`;
}

export function serviceRowForGroup(service, groupId) {
  return servicePrice(service, groupId);
}

export function pluralize(n, forms) { return `${n} ${plural(n, ...forms)}`; }
