import { icon } from '../icons.js';
import {
  state, esc, apiSend, apiGet, refreshPrices, refreshSettings, groups, fromPrice, formatDateShort,
  formatDateTimeShort,
} from '../store.js';
import { breadcrumbsHtml, toast } from '../ui.js';

const STATUS = { new: 'Новая', confirmed: 'Подтверждена', done: 'Выполнена', canceled: 'Отменена' };
const STATUS_ORDER = ['new', 'confirmed', 'done', 'canceled'];

let rootEl = null;
let adminState = { bookings: null, loading: false, error: '', loginError: '', filter: 'all', saving: false };

function token() { return state.admin.token; }

function setToken(value) {
  state.admin.token = value || '';
  try {
    if (value) sessionStorage.setItem('lazur_admin_token', value);
    else sessionStorage.removeItem('lazur_admin_token');
  } catch { /* ignore */ }
}

function logout(message = '') {
  const t = token();
  if (t && t !== 'static-local-admin') apiSend('POST', '/api/admin/logout', undefined, t).catch(() => {});
  setToken('');
  adminState.bookings = null;
  adminState.loginError = message;
  state.admin.tab = 'bookings';
  render();
}

function handleAuthError(err) {
  if (err.status === 401) {
    logout('Сессия истекла — войдите заново.');
    return true;
  }
  return false;
}

/* ------------------------------------------------------------------ login */

function loginHtml() {
  return `<div class="container">
    ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Админ-панель' }])}
    <div class="admin-login">
      <span class="admin-login-icon">${icon('lock', 24)}</span>
      <h1>Админ-панель</h1>
      <p>Демо-вход: изменения и заявки хранятся только в этом браузере. Это не защищённая рабочая админка.</p>
      <form data-form="login" novalidate>
        <label class="field">
          <span class="field-label">Код доступа</span>
          <input type="password" id="admin-pass" autocomplete="current-password" placeholder="Введите код" required>
        </label>
        <div class="booking-error" id="login-error"${adminState.loginError ? '' : ' hidden'}>${esc(adminState.loginError || '')}</div>
        <button class="btn btn-primary btn-block" type="submit" id="login-submit">Войти ${icon('arrowRight', 17)}</button>
      </form>
      <p style="margin-top:16px;font-size:12.5px;color:var(--muted-2)">Доступ только для администраторов студии. Если вы забыли код — обратитесь к владельцу сайта.</p>
    </div>
  </div>`;
}

async function doLogin(passcode) {
  const errEl = rootEl?.querySelector('#login-error');
  const btn = rootEl?.querySelector('#login-submit');
  if (passcode !== 'lazur05') {
    const message = 'На статической GitHub-версии локальный вход доступен кодом lazur05.';
    adminState.loginError = message;
    if (errEl) { errEl.textContent = message; errEl.hidden = false; }
    if (btn) { btn.disabled = false; btn.innerHTML = 'Войти'; }
    return;
  }
  setToken('static-local-admin');
  adminState.loginError = '';
  adminState.bookings = loadStaticBookings();
  state.admin.tab = 'bookings';
  adminState.filter = 'all';
  render();
}

function loadStaticBookings() {
  const result = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith('lazur_static_booking_')) {
        const booking = JSON.parse(localStorage.getItem(key));
        if (booking) result.push(booking);
      }
    }
  } catch {}
  return result.sort((a, b) => String(b.id).localeCompare(String(a.id)));
}

async function loadBookings(showToast = false) {
  adminState.loading = true;
  adminState.error = '';
  if (state.admin.tab === 'bookings') renderPanel();
  try {
    adminState.bookings = loadStaticBookings();
    adminState.loading = false;
    if (showToast) toast('Заявки обновлены');
    render();
  } catch (err) {
    adminState.loading = false;
    if (handleAuthError(err)) return;
    adminState.error = err.message || 'Не удалось загрузить заявки';
    render();
  }
}

/* ------------------------------------------------------------------ bookings tab */

function bookingActionsHtml(b) {
  const id = esc(b.id);
  const btn = (status, cls, label) => `<button class="btn ${cls} btn-sm" type="button" data-booking-status="${status}" data-id="${id}">${label}</button>`;
  if (b.status === 'new') return `${btn('confirmed', 'btn-primary', `${icon('check', 15)} Подтвердить`)}${btn('canceled', 'btn-ghost', 'Отменить')}`;
  if (b.status === 'confirmed') return `${btn('done', 'btn-primary', `${icon('check', 15)} Выполнена`)}${btn('canceled', 'btn-ghost', 'Отменить')}`;
  return btn('new', 'btn-ghost', 'Вернуть в новые');
}

function bookingCardHtml(b) {
  const services = (b.services || []).map((s) => `<span class="chip">${esc(s.name)}${s.from !== null && s.from !== undefined ? ` · ${fromPrice(s.from)}` : ''}</span>`).join('');
  const phoneHref = String(b.phone || '').replace(/[^\d+]/g, '');
  const source = b.source && b.source !== 'site' ? `<div class="booking-admin-field"><small>Источник</small><span>${esc(b.source)}</span></div>` : '';
  return `<article class="booking-admin status-${esc(b.status)}">
    <div class="booking-admin-head">
      <div><span class="booking-admin-id">${esc(b.id)}</span> <span class="booking-admin-date">· создана ${esc(formatDateTimeShort(b.createdAt))}</span></div>
      <span class="status-badge status-${esc(b.status)}">${esc(STATUS[b.status] || b.status)}</span>
    </div>
    <div class="booking-admin-body">
      <div class="booking-admin-grid">
        <div class="booking-admin-field"><small>Клиент</small><strong>${esc(b.name)}</strong> · <a href="tel:${esc(phoneHref)}">${esc(b.phone)}</a></div>
        <div class="booking-admin-field"><small>Город и время</small><strong>${esc(b.cityName)} · ${esc(formatDateShort(b.date))}, ${esc(b.time)}</strong></div>
        <div class="booking-admin-field"><small>Автомобиль</small><strong>${esc(b.carLabel || '—')}</strong></div>
        <div class="booking-admin-field"><small>Удобная связь</small><strong>${esc(b.contactMethod || 'Звонок')}</strong></div>
      </div>
      <div class="booking-admin-field"><small>Услуги</small><div class="booking-admin-services">${services || '<span style="color:var(--muted-2)">—</span>'}</div></div>
      ${b.totalFrom !== null && b.totalFrom !== undefined ? `<div class="booking-admin-field"><small>Стоимость «от»</small><strong>${fromPrice(b.totalFrom)}</strong></div>` : ''}
      ${b.comment ? `<div class="booking-admin-field"><small>Комментарий клиента</small><span>${esc(b.comment)}</span></div>` : ''}
      <div class="booking-admin-actions">${bookingActionsHtml(b)}</div>
    </div>
  </article>`;
}

function bookingsTabHtml() {
  const all = adminState.bookings || [];
  const counts = { all: all.length };
  for (const s of STATUS_ORDER) counts[s] = all.filter((b) => b.status === s).length;
  const filters = [['all', 'Все'], ...STATUS_ORDER.map((s) => [s, STATUS[s]])];
  const visible = adminState.filter === 'all' ? all : all.filter((b) => b.status === adminState.filter);

  let body;
  if (adminState.loading && !adminState.bookings) {
    body = `<div class="loading-wrap" style="min-height:200px"><span class="spinner"></span><span>Загружаем заявки…</span></div>`;
  } else if (adminState.error && !adminState.bookings) {
    body = `<div class="admin-empty">Не удалось загрузить заявки: ${esc(adminState.error)}. <button class="text-link" type="button" data-action="refresh-bookings" style="margin-left:6px">Повторить</button></div>`;
  } else if (!visible.length) {
    body = `<div class="admin-empty">${all.length ? 'В этом статусе пока нет заявок.' : 'Заявок пока нет. Как только клиент оставит запись на сайте, она появится здесь.'}</div>`;
  } else {
    body = `<div class="booking-admin-list">${visible.map(bookingCardHtml).join('')}</div>`;
  }

  return `<div class="admin-stats">
      <div class="admin-stat accent"><small>Всего заявок</small><strong>${counts.all}</strong></div>
      <div class="admin-stat"><small>Новые</small><strong>${counts.new}</strong></div>
      <div class="admin-stat warn"><small>Подтверждены</small><strong>${counts.confirmed}</strong></div>
      <div class="admin-stat"><small>Выполнены</small><strong>${counts.done}</strong></div>
    </div>
    <div class="admin-filters">${filters.map(([id, label]) => `<button class="admin-filter${adminState.filter === id ? ' is-active' : ''}" type="button" data-status-filter="${id}">${esc(label)} · ${counts[id]}</button>`).join('')}</div>
    ${body}`;
}

/* ------------------------------------------------------------------ prices tab */

function pricesTabHtml() {
  const groupList = groups();
  const order = ['ab', 'c', 'de', 'suv', 'premium'];
  const sorted = [...groupList].sort((a, b) => {
    const ia = order.indexOf(a.id); const ib = order.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const cats = (state.prices?.categories || []).map((cat) => `<div class="admin-price-cat" data-price-cat="${esc(cat.id)}">
      <div class="admin-price-cat-head"><h3>${esc(cat.name)}</h3><span>${(cat.services || []).length} услуг</span></div>
      <div class="admin-table-scroll">
        <table class="admin-price-table">
          <thead><tr><th>Услуга</th>${sorted.map((g) => `<th title="${esc(g.title)}">${esc(g.name)}</th>`).join('')}</tr></thead>
          <tbody>
            ${(cat.services || []).map((s) => `<tr data-price-service="${esc(s.id)}">
              <td class="admin-price-name">${esc(s.name)}</td>
              ${sorted.map((g) => `<td><input class="admin-price-input" type="number" inputmode="numeric" min="0" step="50" data-group-price="${esc(g.id)}" value="${esc(s.price?.[g.id] ?? 0)}" aria-label="${esc(`${s.name} — ${g.name}`)}"></td>`).join('')}
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`).join('');

  return `<div class="price-group-note" style="background:rgba(82,214,204,.08);border-color:rgba(82,214,204,.22);color:#C4D4D2;margin-bottom:16px">${icon('info', 18)}<span>Минимальные цены «от» в рублях для каждой ценовой группы. Изменения сразу появятся на сайте после сохранения. Названия и описания услуг меняются в файле <strong>data/prices.json</strong>.</span></div>
    <div class="admin-prices-wrap">${cats}</div>
    <div class="admin-save-bar">
      <span>Проверьте цены перед сохранением — они сразу попадут на сайт.</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" type="button" data-action="reset-prices">Сбросить</button>
        <button class="btn btn-primary btn-sm" type="button" data-action="save-prices"${adminState.saving ? ' disabled' : ''}>${icon('check', 16)} Сохранить цены</button>
      </div>
    </div>`;
}

function collectPrices() {
  const categories = [];
  rootEl.querySelectorAll('[data-price-cat]').forEach((catEl) => {
    const src = (state.prices.categories || []).find((c) => c.id === catEl.dataset.priceCat);
    if (!src) return;
    const services = [];
    catEl.querySelectorAll('[data-price-service]').forEach((rowEl) => {
      const s = (src.services || []).find((x) => x.id === rowEl.dataset.priceService);
      if (!s) return;
      const price = {};
      rowEl.querySelectorAll('[data-group-price]').forEach((inp) => {
        price[inp.dataset.groupPrice] = Number(inp.value);
      });
      services.push({ ...s, price });
    });
    categories.push({ ...src, services });
  });
  return { categories };
}

async function savePrices() {
  if (adminState.saving) return;
  const payload = collectPrices();
  for (const cat of payload.categories) {
    for (const s of cat.services) {
      for (const g of groups()) {
        const v = s.price[g.id];
        if (!Number.isFinite(v) || v < 0 || !Number.isInteger(v)) {
          toast(`Некорректная цена: ${s.name} / ${g.name}`, 'error');
          return;
        }
      }
    }
  }
  adminState.saving = true;
  renderPanel();
  try {
    const data = { prices: payload };
    try { localStorage.setItem('lazur_static_prices', JSON.stringify(payload)); } catch {}
    state.prices = data.prices;
    adminState.saving = false;
    toast('Цены сохранены — сайт уже показывает новые значения');
    renderPanel();
  } catch (err) {
    adminState.saving = false;
    if (handleAuthError(err)) return;
    toast(err.message || 'Не удалось сохранить цены', 'error');
    renderPanel();
  }
}

/* ------------------------------------------------------------------ settings tab */

function settingsTabHtml() {
  const s = state.settings || {};
  const b = s.booking || {};
  const cities = s.cities || [];
  const cityFields = cities.map((c) => `<div class="admin-fieldset" style="background:rgba(243,238,230,.025)">
      <h3 style="font-size:15px">${esc(c.name)}</h3>
      <div class="admin-two">
        <label class="field"><span class="field-label">График</span><input type="text" data-setting="city-${esc(c.id)}-hours" value="${esc(c.hours || '')}" placeholder="Ежедневно 09:00–21:00"></label>
        <label class="field"><span class="field-label">Подпись</span><input type="text" data-setting="city-${esc(c.id)}-note" value="${esc(c.note || '')}" placeholder="Студия детейлинга"></label>
      </div>
    </div>`).join('');

  return `<form data-form="settings" novalidate style="display:flex;flex-direction:column;gap:14px">
    <div class="admin-settings-grid">
      <div class="admin-fieldset">
        <h3>Название и контакты</h3>
        <div class="admin-two">
          <label class="field"><span class="field-label">Название сайта</span><input type="text" data-setting="brandName" value="${esc(s.brandName || '')}" maxlength="60" required></label>
          <label class="field"><span class="field-label">Логотип (латиницей)</span><input type="text" data-setting="brandLatin" value="${esc(s.brandLatin || '')}" maxlength="60"></label>
        </div>
        <label class="field"><span class="field-label">Подзаголовок / слоган</span><input type="text" data-setting="tagline" value="${esc(s.tagline || '')}" maxlength="140"></label>
        <div class="admin-two">
          <label class="field"><span class="field-label">Телефон</span><input type="text" data-setting="phone" value="${esc(s.phone || '')}" placeholder="+7 (___) ___-__-__" maxlength="30"></label>
          <label class="field"><span class="field-label">WhatsApp (ссылка)</span><input type="url" data-setting="whatsapp" value="${esc(s.whatsapp || '')}" placeholder="https://wa.me/79280000000"></label>
        </div>
        <div class="admin-two">
          <label class="field"><span class="field-label">Telegram (ссылка)</span><input type="url" data-setting="telegram" value="${esc(s.telegram || '')}" placeholder="https://t.me/username"></label>
          <label class="field"><span class="field-label">Адрес сайта для SEO</span><input type="url" data-setting="siteUrl" value="${esc(s.siteUrl || '')}" placeholder="https://example.ru"></label>
        </div>
        <p class="admin-hint">Пустые контакты не показываются на сайте. Адреса студий на сайте не публикуются — администратор отправляет их после подтверждения записи. Переменные <strong>siteUrl</strong> используются в canonical, Open Graph и sitemap.xml.</p>
      </div>

      <div class="admin-fieldset">
        <h3>Студии</h3>
        ${cityFields || '<p class="admin-hint">Города не заданы.</p>'}
      </div>

      <div class="admin-fieldset">
        <h3>Онлайн-запись</h3>
        <div class="admin-two">
          <label class="field"><span class="field-label">Начало дня</span><input type="time" data-setting="openTime" value="${esc(b.openTime || '09:00')}"></label>
          <label class="field"><span class="field-label">Конец дня</span><input type="time" data-setting="closeTime" value="${esc(b.closeTime || '21:00')}"></label>
        </div>
        <div class="admin-two">
          <label class="field"><span class="field-label">Шаг слота, мин</span><input type="number" data-setting="slotStepMinutes" min="15" max="240" step="15" value="${esc(b.slotStepMinutes ?? 60)}"></label>
          <label class="field"><span class="field-label">Машин в слот</span><input type="number" data-setting="capacityPerSlot" min="1" max="20" value="${esc(b.capacityPerSlot ?? 2)}"></label>
        </div>
        <label class="field"><span class="field-label">Горизонт записи, дней</span><input type="number" data-setting="daysAhead" min="1" max="90" value="${esc(b.daysAhead ?? 21)}"></label>
        <p class="admin-hint">Слоты формируются из графика и числа машин на слот. Заявки со статусами «Новая» и «Подтверждена» занимают место в расписании.</p>
      </div>
    </div>
    <div class="admin-save-bar">
      <span>Изменения применятся к сайту сразу после сохранения.</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" type="button" data-action="reset-settings">Сбросить</button>
        <button class="btn btn-primary btn-sm" type="submit"${adminState.saving ? ' disabled' : ''}>${icon('check', 16)} Сохранить настройки</button>
      </div>
    </div>
  </form>`;
}

function readSetting(name) {
  const el = rootEl.querySelector(`[data-setting="${name}"]`);
  return el ? el.value : '';
}

async function saveSettings() {
  if (adminState.saving) return;
  const s = state.settings || {};
  const cities = (s.cities || []).map((c) => ({
    id: c.id,
    hours: readSetting(`city-${c.id}-hours`),
    note: readSetting(`city-${c.id}-note`),
  }));
  const payload = {
    brandName: readSetting('brandName').trim(),
    brandLatin: readSetting('brandLatin').trim(),
    tagline: readSetting('tagline').trim(),
    phone: readSetting('phone').trim(),
    whatsapp: readSetting('whatsapp').trim(),
    telegram: readSetting('telegram').trim(),
    siteUrl: readSetting('siteUrl').trim(),
    cities,
    booking: {
      openTime: readSetting('openTime'),
      closeTime: readSetting('closeTime'),
      slotStepMinutes: Number(readSetting('slotStepMinutes')),
      capacityPerSlot: Number(readSetting('capacityPerSlot')),
      daysAhead: Number(readSetting('daysAhead')),
    },
  };
  if (!payload.brandName) { toast('Укажите название сайта', 'error'); return; }
  if (payload.booking.openTime >= payload.booking.closeTime) { toast('Конец дня должен быть позже начала', 'error'); return; }
  adminState.saving = true;
  renderPanel();
  try {
    const data = { ok: true };
    try { localStorage.setItem('lazur_static_settings', JSON.stringify(payload)); } catch {}
    await refreshSettings();
    adminState.saving = false;
    toast('Настройки сохранены');
    window.dispatchEvent(new CustomEvent('app:settings-changed'));
    render();
  } catch (err) {
    adminState.saving = false;
    if (handleAuthError(err)) return;
    toast(err.message || 'Не удалось сохранить настройки', 'error');
    renderPanel();
  }
}

/* ------------------------------------------------------------------ shell */

function panelHtml() {
  const tab = state.admin.tab || 'bookings';
  if (tab === 'prices') return pricesTabHtml();
  if (tab === 'settings') return settingsTabHtml();
  return bookingsTabHtml();
}

function renderPanel() {
  const panel = rootEl?.querySelector('#admin-panel');
  if (panel) panel.innerHTML = panelHtml();
}

function render() {
  if (!rootEl) return;
  if (!token()) {
    rootEl.innerHTML = `<div class="admin-page">${loginHtml()}</div>`;
    return;
  }
  const tab = state.admin.tab || 'bookings';
  const newCount = adminState.bookings ? adminState.bookings.filter((b) => b.status === 'new').length : null;
  const tabs = [
    ['bookings', 'Заявки', 'calendar', newCount],
    ['prices', 'Цены', 'wallet', null],
    ['settings', 'Настройки', 'refresh', null],
  ];
  rootEl.innerHTML = `<div class="admin-page">
    <div class="container">
      ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Админ-панель' }])}
      <div class="admin-top">
        <div>
          <span class="eyebrow eyebrow-light"><span class="eyebrow-line"></span>Панель управления</span>
          <h1 style="margin-top:10px">Админ-панель</h1>
          <p>Заявки, цены и настройки сайта ${esc(state.settings?.brandName || 'Lazur Detail')}. Демо-режим: данные хранятся только в этом браузере.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${tab === 'bookings' ? `<button class="btn btn-ghost btn-sm" type="button" data-action="refresh-bookings">${icon('refresh', 16)} Обновить</button>` : ''}
          <button class="btn btn-ghost btn-sm" type="button" data-action="logout">${icon('logout', 16)} Выйти</button>
        </div>
      </div>
      <div class="admin-tabs" role="tablist">
        ${tabs.map(([id, label, ic, badge]) => `<button class="admin-tab${tab === id ? ' is-active' : ''}" type="button" role="tab" aria-selected="${tab === id}" data-admin-tab="${id}">${icon(ic, 17)} ${label}${badge ? `<span class="admin-tab-count">${badge}</span>` : ''}</button>`).join('')}
      </div>
      <div class="admin-panel" id="admin-panel">${panelHtml()}</div>
    </div>
  </div>`;
  if (token() && tab === 'bookings' && adminState.bookings === null && !adminState.loading) loadBookings();
}

/* ------------------------------------------------------------------ events */

async function onRootClick(event) {
  const target = event.target.closest('button, [data-admin-tab]');
  if (!target || !rootEl.contains(target)) return;
  if (target.dataset.adminTab) {
    const tab = target.dataset.adminTab;
    if (state.admin.tab === tab) return;
    state.admin.tab = tab;
    adminState.error = '';
    render();
    if (tab === 'bookings' && adminState.bookings === null && !adminState.loading) loadBookings();
    return;
  }
  if (target.dataset.statusFilter) {
    adminState.filter = target.dataset.statusFilter;
    renderPanel();
    return;
  }
  if (target.dataset.bookingStatus) {
    const id = target.dataset.id;
    const status = target.dataset.bookingStatus;
    target.disabled = true;
    try {
      const key = 'lazur_static_booking_' + id;
      let booking = { id, status };
      try { const raw = localStorage.getItem(key); if (raw) booking = { ...JSON.parse(raw), status }; localStorage.setItem(key, JSON.stringify(booking)); } catch {}
      const data = { booking };
      const list = adminState.bookings || [];
      const idx = list.findIndex((b) => b.id === id);
      if (idx >= 0) list[idx] = data.booking;
      toast(`Заявка ${id}: ${STATUS[status] || status}`);
      if (state.admin.tab === 'bookings') render();
    } catch (err) {
      if (handleAuthError(err)) return;
      toast(err.message || 'Не удалось обновить статус', 'error');
      renderPanel();
    }
    return;
  }
  const action = target.dataset.action;
  if (action === 'logout') logout();
  else if (action === 'refresh-bookings') loadBookings(true);
  else if (action === 'save-prices') savePrices();
  else if (action === 'reset-prices') { try { localStorage.removeItem('lazur_static_prices'); await refreshPrices(); } catch { /* ignore */ } toast('Цены сброшены к сохранённым'); renderPanel(); }
  else if (action === 'reset-settings') { try { localStorage.removeItem('lazur_static_settings'); await refreshSettings(); } catch { /* ignore */ } toast('Настройки сброшены к сохранённым'); render(); }
}

function onRootSubmit(event) {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  if (form.dataset.form === 'login') {
    const pass = rootEl.querySelector('#admin-pass')?.value || '';
    if (!pass) {
      const errEl = rootEl.querySelector('#login-error');
      if (errEl) { errEl.textContent = 'Введите код доступа'; errEl.hidden = false; }
      return;
    }
    doLogin(pass);
  } else if (form.dataset.form === 'settings') {
    saveSettings();
  }
}

export function adminPage() {
  return {
    html: `<div class="admin-page"><div class="container"><div class="loading-wrap"><span class="spinner"></span><span>Открываем админ-панель…</span></div></div></div>`,
    mount(root) {
      rootEl = root;
      adminState = { bookings: null, loading: false, error: '', loginError: '', filter: 'all', saving: false };
      rootEl.addEventListener('click', onRootClick);
      rootEl.addEventListener('submit', onRootSubmit);
      render();
    },
    fullBleed: true,
  };
}
