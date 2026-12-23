import { icon } from '../icons.js';
import {
  state, esc, groups, groupInfo, fromPrice, money, minPrice, servicePrice, findService, bookingUrl,
} from '../store.js';
import { breadcrumbsHtml, carPickerHtml, sectionHead } from '../ui.js';

const STORAGE_KEY = 'lazur_price_group';

function initialGroup() {
  const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search.replace(/^\?/, '')).get('group');
  const valid = (id) => groups().some((g) => g.id === id);
  if (fromUrl && valid(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && valid(saved)) return saved;
  } catch { /* ignore */ }
  return valid('c') ? 'c' : groups()[0]?.id || 'ab';
}

const CATEGORY_ICONS = { drop: 'drop', seat: 'seat', sparkle: 'sparkle', layers: 'layers' };
const GROUPS_ORDER = ['ab', 'c', 'de', 'suv', 'premium'];

function orderedGroups() {
  const list = groups();
  return [...list].sort((a, b) => {
    const ia = GROUPS_ORDER.indexOf(a.id);
    const ib = GROUPS_ORDER.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

function categoriesHtml(groupId) {
  const group = groupInfo(groupId);
  return (state.prices?.categories || []).map((cat) => {
    const rows = (cat.services || []).map((s) => {
      const price = servicePrice(s, groupId);
      return `<div class="price-row" id="service-${esc(s.id)}">
        <div class="price-row-main">
          <div class="price-row-name">${esc(s.name)}${s.featured ? '<span class="price-featured-badge">хит</span>' : ''}</div>
          ${s.description ? `<p class="price-row-desc">${esc(s.description)}</p>` : ''}
        </div>
        <div class="price-row-side">
          <div class="price-row-value">
            <small>${esc(group.name || 'цена')}</small>
            <strong>${price !== null ? fromPrice(price) : 'по запросу'}</strong>
          </div>
          <a class="btn btn-outline btn-sm" href="${bookingUrl({ serviceId: s.id })}" aria-label="Записаться: ${esc(s.name)}">Записаться</a>
        </div>
      </div>`;
    }).join('');
    return `<section class="price-category reveal" id="${esc(cat.id)}">
      <div class="price-cat-head">
        <span class="price-cat-icon">${icon(CATEGORY_ICONS[cat.icon] || 'sparkle', 24)}</span>
        <div>
          <h2>${esc(cat.name)}</h2>
          ${cat.description ? `<p>${esc(cat.description)}</p>` : ''}
        </div>
      </div>
      <div class="price-list">${rows}</div>
    </section>`;
  }).join('');
}

function noteHtml(groupId) {
  const g = groupInfo(groupId);
  return `${icon('info', 18)}<span>Показаны цены для группы <strong>«${esc(g.name)} — ${esc(g.title)}»</strong>: ${esc((g.description || '').toLowerCase())}. Если не уверены в группе своего авто — найдите его в <a href="#/catalog" style="text-decoration:underline;font-weight:700">каталоге</a>, класс определится автоматически.</span>`;
}

export function pricesPage() {
  const groupList = orderedGroups();
  const active = initialGroup();
  const interior = findService('interior-detailing');

  const tabs = groupList.map((g) => `<button class="group-tab${g.id === active ? ' is-active' : ''}" type="button" data-group="${esc(g.id)}" aria-pressed="${g.id === active}">
      <strong>${esc(g.name)}</strong>
      <span>${esc(g.title)}</span>
    </button>`).join('');

  const html = `
  <section class="page-hero">
    <div class="container">
      ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Услуги и цены' }])}
      <span class="eyebrow eyebrow-light" style="margin-top:20px"><span class="eyebrow-line"></span>Прайс-лист · Махачкала и Каспийск</span>
      <h1>Цены на детейлинг <em>без сюрпризов</em></h1>
      <p class="page-hero-lead">${state.prices?.note ? esc(state.prices.note) : 'Стоимость зависит от класса автомобиля. Выберите группу своего авто — увидите цены «от» на все услуги.'}</p>
      <div class="page-hero-actions">
        <a class="btn btn-primary" href="#/catalog">Найти своё авто в каталоге ${icon('arrowRight', 18)}</a>
        <a class="btn btn-ghost" href="#price-list">Смотреть прайс ${icon('arrowDown', 17)}</a>
      </div>
    </div>
  </section>

  <section class="section section-light section-prices" id="price-list" style="padding-top:28px">
    <div class="container">
      <div class="prices-layout">
        <div>
          <div class="section-head" style="margin-bottom:22px">
            <div class="section-head-main">
              <span class="eyebrow"><span class="eyebrow-line"></span>Класс автомобиля</span>
              <h2 class="section-title">Выберите группу <em>своего авто</em></h2>
              <p class="section-text">Цены отличаются для разных классов: компактные городские авто, бизнес-седаны, кроссоверы и премиум. Нажмите на группу, чтобы пересчитать прайс.</p>
            </div>
          </div>
          <div class="group-switch" role="tablist" aria-label="Ценовая группа автомобиля">${tabs}</div>
          <div class="price-group-note" id="price-group-note">${noteHtml(active)}</div>
          <div class="price-categories" id="price-categories" style="display:flex;flex-direction:column;gap:16px;margin-top:18px">${categoriesHtml(active)}</div>
        </div>

        <aside class="prices-aside">
          ${carPickerHtml({
            title: 'Узнать цены для своего авто',
            text: 'Каталог из 50 марок — подберём класс автоматически',
            button: 'Показать цены',
            className: 'car-picker-light',
            iconName: 'car',
          })}
          <div class="prices-aside-card">
            <h3>Как формируется стоимость</h3>
            <ul>
              <li>${icon('check', 17)}<span>Цены на сайте — минимальные, «от», для каждой ценовой группы.</span></li>
              <li>${icon('check', 17)}<span>Класс и размер кузова, состояние лака и салона влияют на итог.</span></li>
              <li>${icon('check', 17)}<span>Точную сумму мастер называет после осмотра — до начала работ.</span></li>
              <li>${icon('check', 17)}<span>Оплата в студии после выполнения работ, онлайн-оплаты нет.</span></li>
            </ul>
            <a class="btn btn-primary btn-block" href="#/booking">Записаться на осмотр ${icon('arrowRight', 18)}</a>
          </div>
          ${interior ? `<div class="prices-aside-card" style="background:#fff;color:var(--light-text);border-color:var(--light-line)">
            <span class="eyebrow" style="color:var(--teal-deep)"><span class="eyebrow-line"></span>Чаще всего выбирают</span>
            <h3 style="margin-top:10px">Химчистка салона</h3>
            <p style="color:var(--light-muted)">Комплексная чистка сидений, потолка, ковров и пластика. Подбор химии под материал.</p>
            <div class="car-cta-price" style="background:rgba(11,17,18,.04);border-color:var(--light-line)">
              <span style="color:var(--light-muted)">${esc(groupInfo(active).name)}</span>
              <strong style="color:var(--light-text)" id="aside-interior-price">${fromPrice(servicePrice(interior, active))}</strong>
            </div>
            <a class="btn btn-outline btn-block" href="${bookingUrl({ serviceId: interior.id })}">Записаться на химчистку</a>
          </div>` : ''}
        </aside>
      </div>
    </div>
  </section>`;

  function mount(root) {
    const tabsEl = root.querySelector('.group-switch');
    const noteEl = root.querySelector('#price-group-note');
    const catsEl = root.querySelector('#price-categories');
    const asidePrice = root.querySelector('#aside-interior-price');
    if (!tabsEl || !catsEl) return;
    tabsEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-group]');
      if (!btn) return;
      const id = btn.dataset.group;
      tabsEl.querySelectorAll('[data-group]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      noteEl.innerHTML = noteHtml(id);
      catsEl.innerHTML = categoriesHtml(id);
      if (asidePrice && interior) asidePrice.textContent = fromPrice(servicePrice(interior, id));
      try { localStorage.setItem(STORAGE_KEY, id); } catch { /* ignore */ }
      const url = new URL(window.location.href);
      url.searchParams.set('group', id);
      history.replaceState({}, '', url.pathname + url.search + url.hash);
    });
  }

  return {
    html,
    title: `Услуги и цены на детейлинг — ${state.settings?.brandName || 'Lazur Detail'} | Махачкала и Каспийск`,
    description: 'Цены на химчистку салона, полировку, керамику, мойку и комплексный детейлинг. Стоимость зависит от класса автомобиля. Онлайн-запись.',
    mount,
  };
}
