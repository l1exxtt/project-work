import { icon } from '../icons.js';
import {
  state, esc, apiSend, apiGet, refreshPrices, refreshSettings, groups, fromPrice, formatDateShort,
  formatDateTimeShort,
} from '../store.js';
import { breadcrumbsHtml, toast } from '../ui.js';

const STATUS = { new: 'Новая', confirmed: 'Подтверждена', done: 'Выполнена', canceled: 'Отменена' };
const STATUS_ORDER = ['new', 'confirmed', 'done', 'canceled'];

let rootEl = null;
let adminState = {
  bookings: null, loading: false, error: '', loginError: '', filter: 'all',
  search: '', cityFilter: 'all', dateFilter: '', saving: false,
};

function token() { return state.admin.token; }

function setToken(value) {
  state.admin.token = value || '';
  try {
    if (value) sessionStorage.setItem('lazur_admin_token', value);
    else sessionStorage.removeItem('lazur_admin_token');
  } catch { /* ignore */ }
}

function isStaticDemo() {
  return token() === 'static-local-admin';
}

function readStaticBookings() {
  const result = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith('lazur_static_booking_')) {
        const booking = JSON.parse(localStorage.getItem(key));
        if (booking) result.push(booking);
      }
    }
  } catch { /* ignore */ }
  return result.sort((a, b) => String(b.id).localeCompare(String(a.id)));
}

async function patchBooking(id, patch) {
  if (isStaticDemo()) {
    const key = 'lazur_static_booking_' + id;
    let booking = { id };
    try {
      const raw = localStorage.getItem(key);
      if (raw) booking = JSON.parse(raw);
    } catch { /* ignore */ }
    booking = { ...booking, ...patch, id: booking.id || id };
    try {
      localStorage.setItem(key, JSON.stringify(booking));
    } catch {
      throw new Error('Не удалось сохранить: хранилище браузера недоступно');
    }
    return booking;
  }
  const data = await apiSend('PATCH', `/api/admin/bookings/${encodeURIComponent(id)}`, patch, token());
  return data.booking;
}

function collectBackupData() {
  let bookings = adminState.bookings || [];
  let prices = state.prices || null;
  let settings = state.settings || null;
  if (isStaticDemo()) {
    bookings = readStaticBookings();
    try {
      const raw = localStorage.getItem('lazur_static_prices');
      if (raw) prices = JSON.parse(raw);
    } catch { /* ignore */ }
    try {
      const raw = localStorage.getItem('lazur_static_settings');
      if (raw) settings = JSON.parse(raw);
    } catch { /* ignore */ }
  }
  return {
    app: 'Lazur Detail',
    format: 'lazur-demo-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    demo: true,
    bookings,
    prices,
    settings,
  };
}

function exportDemoData() {
  const payload = collectBackupData();
  try {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lazur-demo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast(`Резервная копия скачана: заявок — ${payload.bookings.length}`);
  } catch {
    toast('Не удалось сформировать файл резервной копии', 'error');
  }
}

function validateBackupData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Файл не похож на резервную копию');
  if (data.format && data.format !== 'lazur-demo-backup') throw new Error('Неизвестный формат резервной копии');
  if (!Array.isArray(data.bookings)) throw new Error('В файле нет списка заявок (bookings)');
  if (!data.prices || !Array.isArray(data.prices.categories)) throw new Error('В файле нет корректного раздела цен (prices)');
  if (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) throw new Error('В файле нет настроек (settings)');
  const validService = (s) => s && typeof s.id === 'string' && s.price && typeof s.price === 'object' && !Array.isArray(s.price);
  if (!data.prices.categories.every((c) => c && typeof c.id === 'string' && Array.isArray(c.services) && c.services.every(validService))) {
    throw new Error('Раздел цен повреждён: нужны categories → services → price');
  }
  for (const b of data.bookings) {
    if (!b || typeof b !== 'object' || typeof b.id !== 'string' || !b.id.trim()) {
      throw new Error('В списке заявок есть запись без номера');
    }
  }
  return true;
}

async function importDemoFile(file) {
  if (!isStaticDemo()) {
    toast('Импорт JSON доступен в демо-режиме на GitHub Pages', 'error');
    return;
  }
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    toast('Не удалось прочитать JSON: проверьте файл', 'error');
    return;
  }
  try {
    validateBackupData(data);
  } catch (err) {
    toast(err.message || 'Некорректный файл резервной копии', 'error');
    return;
  }
  try {
    const oldKeys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith('lazur_static_booking_')) oldKeys.push(key);
    }
    for (const key of oldKeys) localStorage.removeItem(key);
    for (const b of data.bookings) {
      const id = String(b.id).trim();
      const status = Object.prototype.hasOwnProperty.call(STATUS, b.status) ? b.status : 'new';
      localStorage.setItem('lazur_static_booking_' + id, JSON.stringify({ ...b, id, status }));
    }
    const prices = data.prices;
    const settings = data.settings;
    localStorage.setItem('lazur_static_prices', JSON.stringify(prices));
    localStorage.setItem('lazur_static_settings', JSON.stringify(settings));
    state.prices = prices;
    state.settings = settings;
    adminState.bookings = readStaticBookings();
    adminState.error = '';
    adminState.filter = 'all';
    adminState.search = '';
    adminState.cityFilter = 'all';
    adminState.dateFilter = '';
    window.dispatchEvent(new CustomEvent('app:settings-changed'));
    render();
    toast(`Импортировано: заявок — ${data.bookings.length}, цены и настройки обновлены`);
  } catch {
    toast('Не удалось сохранить импорт: возможно, переполнено хранилище браузера', 'error');
  }
}

function printBookingHtml(b) {
  const brand = esc(state.settings?.brandName || 'Lazur Detail');
  const services = (b.services || []).map((s) => `<tr><td>${esc(s.name)}</td><td class="num">${s.from !== null && s.from !== undefined ? esc(fromPrice(s.from)) : 'по запросу'}</td></tr>`).join('');
  const total = b.totalFrom !== null && b.totalFrom !== undefined ? fromPrice(b.totalFrom) : 'уточнит мастер';
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Заявка ${esc(b.id)} — ${brand}</title>
  <style>
    *{box-sizing:border-box} body{margin:0;padding:32px;font-family:Arial,Helvetica,sans-serif;color:#0e1617;font-size:14px;line-height:1.5}
    h1{margin:2px 0;font-size:22px} .muted{color:#5a6664} .head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:2px solid #0e1617;padding-bottom:16px;margin-bottom:20px}
    .badge{display:inline-block;padding:4px 10px;border:1px solid #0e1617;border-radius:999px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;white-space:nowrap}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 24px;margin-bottom:18px} .field small{display:block;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#5a6664;font-weight:700;margin-bottom:2px}
    .field strong{font-size:14px} table{width:100%;border-collapse:collapse;margin-top:6px} th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #d9d6cf} th{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#5a6664} .num{text-align:right;white-space:nowrap;font-weight:700}
    .total{display:flex;justify-content:space-between;gap:16px;padding:14px 0;margin-top:6px;border-top:2px solid #0e1617;font-weight:700;font-size:16px}
    .note{white-space:pre-wrap;padding:12px 14px;background:#f4f1ea;border-radius:8px;margin-top:6px}
    .footer{margin-top:28px;font-size:11px;color:#5a6664;border-top:1px solid #d9d6cf;padding-top:10px}
    @media print{body{padding:16px}}
  </style></head><body>
  <div class="head"><div><div class="muted" style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">${brand} · заявка на детейлинг</div><h1>${esc(b.id)}</h1><div class="muted">Создана: ${esc(formatDateTimeShort(b.createdAt) || '—')}</div></div><span class="badge">${esc(STATUS[b.status] || b.status || '—')}</span></div>
  <div class="grid">
    <div class="field"><small>Клиент</small><strong>${esc(b.name || '—')}</strong><div>${esc(b.phone || '—')}</div></div>
    <div class="field"><small>Удобная связь</small><strong>${esc(b.contactMethod || 'Звонок')}</strong></div>
    <div class="field"><small>Город и время</small><strong>${esc(b.cityName || '—')} · ${esc(formatDateShort(b.date) || '—')}, ${esc(b.time || '—')}</strong></div>
    <div class="field"><small>Автомобиль</small><strong>${esc(b.carLabel || '—')}</strong></div>
  </div>
  <div class="field"><small>Услуги</small><table><thead><tr><th>Услуга</th><th class="num">Цена «от»</th></tr></thead><tbody>${services || '<tr><td colspan="2">—</td></tr>'}</tbody></table></div>
  <div class="total"><span>Стоимость «от»</span><span>${esc(total)}</span></div>
  ${b.comment ? `<div class="field"><small>Комментарий клиента</small><div class="note">${esc(b.comment)}</div></div>` : ''}
  ${b.note ? `<div class="field" style="margin-top:12px"><small>Заметка администратора</small><div class="note">${esc(b.note)}</div></div>` : ''}
  <div class="footer">Документ сформирован в браузере из демо-заявки. Оплата — в студии после выполнения работ.</div>
  </body></html>`;
}

function printBooking(b) {
  const w = window.open('', '_blank', 'width=760,height=900');
  if (!w) {
    toast('Разрешите всплывающие окна, чтобы напечатать заявку', 'error');
    return;
  }
  w.document.open();
  w.document.write(printBookingHtml(b));
  w.document.close();
  w.focus();
  setTimeout(() => { try { w.print(); } catch { /* ignore */ } }, 300);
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
  adminState.error = '';
  adminState.loading = false;
  adminState.bookings = loadStaticBookings();
  state.admin.tab = 'bookings';
  adminState.filter = 'all';
  adminState.search = '';
  adminState.cityFilter = 'all';
  adminState.dateFilter = '';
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
  const id = esc(b.id);
  const services = (b.services || []).map((s) => `<span class="chip">${esc(s.name)}${s.from !== null && s.from !== undefined ? ` · ${fromPrice(s.from)}` : ''}</span>`).join('');
  const phoneHref = String(b.phone || '').replace(/[^\d+]/g, '');
  const source = b.source && b.source !== 'site' ? `<div class="booking-admin-field"><small>Источник</small><span>${esc(b.source)}</span></div>` : '';
  return `<article class="booking-admin status-${esc(b.status)}" data-booking-id="${id}">
    <div class="booking-admin-head">
      <div><span class="booking-admin-id">${esc(b.id)}</span> <span class="booking-admin-date">· создана ${esc(formatDateTimeShort(b.createdAt))}</span></div>
      <div class="booking-admin-head-right">
        <span class="status-badge status-${esc(b.status)}">${esc(STATUS[b.status] || b.status)}</span>
        <button class="btn btn-ghost btn-sm booking-admin-print" type="button" data-action="print-booking" data-id="${id}" title="Печать заявки или сохранение в PDF">${icon('printer', 15)} Печать / PDF</button>
      </div>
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
      <div class="booking-admin-note">
        <label class="booking-admin-note-field">
          <small>Заметка администратора</small>
          <textarea rows="2" maxlength="600" data-booking-note placeholder="Видна только в админке: договорённости, детали звонка, оплата">${esc(b.note || '')}</textarea>
        </label>
        <button class="btn btn-ghost btn-sm" type="button" data-action="save-note" data-id="${id}">${icon('check', 15)} Сохранить заметку</button>
      </div>
    </div>
  </article>`;
}

function hasActiveFilters() {
  return adminState.filter !== 'all' || Boolean(adminState.search.trim()) || adminState.cityFilter !== 'all' || Boolean(adminState.dateFilter);
}

function cityKeyOf(booking) {
  return String(booking.city || booking.cityName || '');
}

function filteredBookings() {
  const all = adminState.bookings || [];
  const q = adminState.search.trim().toLowerCase();
  const qDigits = q.replace(/[\s()+.-]/g, '');
  const digitQuery = qDigits.length >= 3 && /^\d+$/.test(qDigits);
  return all.filter((b) => {
    if (adminState.filter !== 'all' && b.status !== adminState.filter) return false;
    if (adminState.cityFilter !== 'all' && cityKeyOf(b) !== adminState.cityFilter) return false;
    if (adminState.dateFilter && b.date !== adminState.dateFilter) return false;
    if (!q) return true;
    const hay = [
      b.id, b.name, b.phone, b.carLabel, b.comment, b.note, b.cityName, b.contactMethod,
      ...(b.services || []).map((s) => s.name),
    ].join(' ').toLowerCase();
    if (hay.includes(q)) return true;
    if (digitQuery && String(b.phone || '').replace(/\D/g, '').includes(qDigits)) return true;
    return false;
  });
}

function bookingsListHtml() {
  const all = adminState.bookings || [];
  if (adminState.loading && !adminState.bookings) {
    return `<div class="loading-wrap" style="min-height:200px"><span class="spinner"></span><span>Загружаем заявки…</span></div>`;
  }
  if (adminState.error && !adminState.bookings) {
    return `<div class="admin-empty">Не удалось загрузить заявки: ${esc(adminState.error)}. <button class="text-link" type="button" data-action="refresh-bookings" style="margin-left:6px">Повторить</button></div>`;
  }
  if (!all.length) {
    return `<div class="admin-empty">Заявок пока нет. Как только клиент оставит запись на сайте, она появится здесь.</div>`;
  }
  const visible = filteredBookings();
  if (!visible.length) {
    return `<div class="admin-empty">По выбранным фильтрам ничего не найдено. <button class="text-link" type="button" data-action="clear-booking-filters">Сбросить фильтры</button></div>`;
  }
  return `<div class="booking-admin-list">${visible.map(bookingCardHtml).join('')}</div>`;
}

function bookingsMetaHtml() {
  const all = adminState.bookings || [];
  if (!all.length) return '';
  const visible = filteredBookings();
  return `<span>Показано <strong>${visible.length}</strong> из ${all.length}</span>${hasActiveFilters() ? '<button class="text-link" type="button" data-action="clear-booking-filters">Сбросить фильтры</button>' : ''}`;
}

function renderBookingsListOnly() {
  const listEl = rootEl?.querySelector('#admin-bookings-list');
  if (listEl) listEl.innerHTML = bookingsListHtml();
  const metaEl = rootEl?.querySelector('#admin-bookings-meta');
  if (metaEl) metaEl.innerHTML = bookingsMetaHtml();
}

function bookingsTabHtml() {
  const all = adminState.bookings || [];
  const counts = { all: all.length };
  for (const s of STATUS_ORDER) counts[s] = all.filter((b) => b.status === s).length;
  const filters = [['all', 'Все'], ...STATUS_ORDER.map((s) => [s, STATUS[s]])];

  const cityMap = new Map();
  for (const b of all) {
    const key = cityKeyOf(b);
    if (key && !cityMap.has(key)) cityMap.set(key, b.cityName || b.city || key);
  }
  const cityOptions = [...cityMap.entries()]
    .sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'ru'))
    .map(([key, label]) => `<option value="${esc(key)}"${adminState.cityFilter === key ? ' selected' : ''}>${esc(label)}</option>`)
    .join('');

  return `<div class="admin-stats">
      <div class="admin-stat accent"><small>Всего заявок</small><strong>${counts.all}</strong></div>
      <div class="admin-stat"><small>Новые</small><strong>${counts.new}</strong></div>
      <div class="admin-stat warn"><small>Подтверждены</small><strong>${counts.confirmed}</strong></div>
      <div class="admin-stat"><small>Выполнены</small><strong>${counts.done}</strong></div>
    </div>
    <div class="admin-filters">${filters.map(([id, label]) => `<button class="admin-filter${adminState.filter === id ? ' is-active' : ''}" type="button" data-status-filter="${id}">${esc(label)} · ${counts[id]}</button>`).join('')}</div>
    <div class="admin-search-row">
      <div class="admin-search-box">${icon('search', 18)}<input type="search" data-admin-search value="${esc(adminState.search)}" placeholder="Поиск: имя, телефон, авто, № заявки…" aria-label="Поиск по заявкам" autocomplete="off"></div>
      <select data-admin-city aria-label="Фильтр по городу"><option value="all"${adminState.cityFilter === 'all' ? ' selected' : ''}>Все города</option>${cityOptions}</select>
      <input type="date" data-admin-date value="${esc(adminState.dateFilter)}" aria-label="Фильтр по дате записи">
    </div>
    <div class="admin-results-meta" id="admin-bookings-meta">${bookingsMetaHtml()}</div>
    <div id="admin-bookings-list">${bookingsListHtml()}</div>`;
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
        <div class="admin-top-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-action="export-data">${icon('download', 16)} Экспорт JSON</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="import-data">${icon('upload', 16)} Импорт JSON</button>
          <input type="file" id="admin-import-file" accept=".json,application/json" hidden>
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
      const booking = await patchBooking(id, { status });
      const list = adminState.bookings || [];
      const idx = list.findIndex((b) => b.id === id);
      if (idx >= 0) list[idx] = { ...list[idx], ...booking, status: booking.status || status };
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
  else if (action === 'export-data') exportDemoData();
  else if (action === 'import-data') rootEl.querySelector('#admin-import-file')?.click();
  else if (action === 'clear-booking-filters') {
    adminState.filter = 'all';
    adminState.search = '';
    adminState.cityFilter = 'all';
    adminState.dateFilter = '';
    renderPanel();
  } else if (action === 'print-booking') {
    const booking = (adminState.bookings || []).find((b) => b.id === target.dataset.id);
    if (booking) printBooking(booking);
    else toast('Заявка не найдена', 'error');
  } else if (action === 'save-note') {
    const id = target.dataset.id;
    const card = target.closest('.booking-admin');
    const input = card?.querySelector('[data-booking-note]');
    const note = (input?.value || '').trim();
    target.disabled = true;
    try {
      const booking = await patchBooking(id, { note });
      const list = adminState.bookings || [];
      const idx = list.findIndex((b) => b.id === id);
      if (idx >= 0) list[idx] = { ...list[idx], ...booking, note: booking.note ?? note };
      if (input) input.value = booking.note ?? note;
      toast('Заметка сохранена');
    } catch (err) {
      if (handleAuthError(err)) return;
      toast(err.message || 'Не удалось сохранить заметку', 'error');
    } finally {
      target.disabled = false;
    }
  } else if (action === 'save-prices') savePrices();
  else if (action === 'reset-prices') { try { localStorage.removeItem('lazur_static_prices'); await refreshPrices(); } catch { /* ignore */ } toast('Цены сброшены к сохранённым'); renderPanel(); }
  else if (action === 'reset-settings') { try { localStorage.removeItem('lazur_static_settings'); await refreshSettings(); } catch { /* ignore */ } toast('Настройки сброшены к сохранённым'); render(); }
}

function onRootInput(event) {
  const search = event.target.closest?.('[data-admin-search]');
  if (search && rootEl?.contains(search)) {
    adminState.search = search.value;
    renderBookingsListOnly();
  }
}

function onRootChange(event) {
  const target = event.target;
  if (!target || !rootEl?.contains(target)) return;
  if (target.matches?.('[data-admin-city]')) {
    adminState.cityFilter = target.value;
    renderBookingsListOnly();
    return;
  }
  if (target.matches?.('[data-admin-date]')) {
    adminState.dateFilter = target.value;
    renderBookingsListOnly();
    return;
  }
  if (target.matches?.('#admin-import-file')) {
    const file = target.files?.[0];
    target.value = '';
    if (file) importDemoFile(file);
  }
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
      adminState = {
        bookings: null, loading: false, error: '', loginError: '', filter: 'all',
        search: '', cityFilter: 'all', dateFilter: '', saving: false,
      };
      rootEl.addEventListener('click', onRootClick);
      rootEl.addEventListener('submit', onRootSubmit);
      rootEl.addEventListener('input', onRootInput);
      rootEl.addEventListener('change', onRootChange);
      render();
    },
    fullBleed: true,
  };
}
