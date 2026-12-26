import { icon } from '../icons.js';
import {
  state, esc, apiGet, apiSend, getCar, findService, allServices, minPrice, fromPrice, money, groupInfo,
  dateChipLabel, formatDateHuman, formatDateShort, isoDate, addDays, parseIsoDate, servicesWord, bodyKind,
  catalogStats, plural, carsharingEntry, carsharingEntryAvailable,
} from '../store.js';
import { breadcrumbsHtml, initCarPickerForm, toast } from '../ui.js';
import { navigate } from '../router.js';

const STEPS = [
  { n: 1, label: 'Автомобиль' },
  { n: 2, label: 'Услуги' },
  { n: 3, label: 'Время' },
  { n: 4, label: 'Контакты' },
];
const CONTACTS = ['Звонок', 'WhatsApp', 'Telegram'];
const CATEGORY_ICONS = { drop: 'drop', seat: 'seat', sparkle: 'sparkle', layers: 'layers', car: 'car' };

let draft = null;
let layoutEl = null;
let mainEl = null;
let summaryEl = null;
let picker = null;
let slotsReqId = 0;
let draftQueryKey = '';

const DRAFT_KEY = 'lazur_booking_draft';

function hashQueryString() {
  return window.location.hash.split('?')[1] || '';
}

function baseDraft() {
  return {
    step: 1, brandId: '', modelId: '', genId: '', customCar: '',
    services: [], city: '', date: '', time: '',
    name: '', phone: '', contactMethod: 'Звонок', comment: '', consent: false,
    slots: null, slotsLoading: false, slotsError: '',
    submitting: false, error: '', done: false, result: null,
  };
}

function saveDraft() {
  if (!draft || draft.done) return;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      v: 1,
      appliedQuery: draftQueryKey,
      step: draft.step,
      brandId: draft.brandId,
      modelId: draft.modelId,
      genId: draft.genId,
      customCar: draft.customCar,
      services: draft.services,
      city: draft.city,
      date: draft.date,
      time: draft.time,
      name: draft.name,
      phone: draft.phone,
      contactMethod: draft.contactMethod,
      comment: draft.comment,
      consent: draft.consent,
    }));
  } catch { /* localStorage may be unavailable */ }
}

function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

function readSavedDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && data.v === 1 ? data : null;
  } catch { return null; }
}

function applyQueryToDraft(d, p) {
  const car = getCar(p.get('brand') || '', p.get('model') || '', p.get('gen') || '');
  if (car) { d.brandId = car.brand.id; d.modelId = car.model.id; d.genId = car.gen.id; }
  const svcId = p.get('service');
  if (svcId && findService(svcId) && !d.services.includes(svcId)) d.services.push(svcId);
  const cityId = p.get('city');
  if (cityId && (state.settings?.cities || []).some((c) => c.id === cityId)) d.city = cityId;
}

function restoreSavedDraft(d, saved) {
  const customCar = typeof saved.customCar === 'string' ? saved.customCar.slice(0, 120) : '';
  if (customCar.trim()) {
    d.customCar = customCar;
  } else {
    const car = getCar(saved.brandId || '', saved.modelId || '', saved.genId || '');
    if (car) { d.brandId = car.brand.id; d.modelId = car.model.id; d.genId = car.gen.id; }
  }
  if (Array.isArray(saved.services)) {
    d.services = [...new Set(saved.services)].filter((id) => typeof id === 'string' && findService(id));
  }
  const cities = state.settings?.cities || [];
  d.city = typeof saved.city === 'string' && cities.some((c) => c.id === saved.city) ? saved.city : '';
  const todayIso = isoDate(new Date());
  const maxIso = isoDate(addDays(new Date(), daysAhead()));
  d.date = typeof saved.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved.date) && saved.date >= todayIso && saved.date <= maxIso ? saved.date : '';
  d.time = d.date && typeof saved.time === 'string' && /^\d{2}:\d{2}$/.test(saved.time) ? saved.time : '';
  if (d.date === todayIso && d.time) {
    const [hh, mm] = d.time.split(':').map(Number);
    const now = new Date();
    if (hh * 60 + mm <= now.getHours() * 60 + now.getMinutes() + 30) d.time = '';
  }
  d.name = typeof saved.name === 'string' ? saved.name.slice(0, 80) : '';
  d.phone = typeof saved.phone === 'string' ? saved.phone.slice(0, 30) : '';
  d.contactMethod = CONTACTS.includes(saved.contactMethod) ? saved.contactMethod : 'Звонок';
  d.comment = typeof saved.comment === 'string' ? saved.comment.slice(0, 800) : '';
  d.consent = Boolean(saved.consent);
  const hasCar = Boolean(getCar(d.brandId, d.modelId, d.genId) || d.customCar.trim());
  let maxStep = 1;
  if (hasCar) maxStep = 2;
  if (hasCar && d.services.length) maxStep = 3;
  if (hasCar && d.services.length && d.city && d.date && d.time) maxStep = 4;
  const savedStep = Number.isInteger(saved.step) ? saved.step : 1;
  d.step = Math.min(Math.max(1, savedStep), maxStep);
  return d;
}

function createDraft() {
  const hashQuery = window.location.hash.split('?')[1] || window.location.search.replace(/^\?/, '');
  const p = new URLSearchParams(hashQuery);
  const hashQs = hashQueryString();
  const query = hashQs ? new URLSearchParams(hashQs) : p;
  const queryStr = query.toString();
  const saved = readSavedDraft();
  const d = baseDraft();
  if (queryStr && saved && saved.appliedQuery === queryStr) {
    restoreSavedDraft(d, saved);
    draftQueryKey = queryStr;
  } else if (queryStr) {
    applyQueryToDraft(d, query);
    draftQueryKey = queryStr;
  } else if (saved) {
    restoreSavedDraft(d, saved);
    draftQueryKey = typeof saved.appliedQuery === 'string' ? saved.appliedQuery : '';
  } else {
    draftQueryKey = '';
  }
  return d;
}

function hasCatalogCar() {
  return getCar(draft.brandId, draft.modelId, draft.genId);
}
function selectedCar() {
  if (draft.customCar.trim()) return null;
  return hasCatalogCar();
}
function carGroup() { return selectedCar()?.group || null; }
function carLabel() {
  const custom = draft.customCar.trim();
  if (custom) return custom;
  const car = hasCatalogCar();
  return car ? `${car.brand.name} ${car.model.name}, ${car.gen.name} (${car.gen.years})` : '';
}
function cityName(id) {
  return (state.settings?.cities || []).find((c) => c.id === id)?.name || '';
}
function selectedServices() {
  return draft.services.map((id) => findService(id)).filter(Boolean);
}
function priceFor(service, group) {
  if (!service) return null;
  if (group && service.price?.[group] !== undefined) return Number(service.price[group]);
  return minPrice(service);
}
function isCarsharing() {
  return Boolean(draft?.services?.includes('carsharing'));
}
function computeTotal() {
  const list = selectedServices();
  if (!list.length) return null;
  const group = carGroup();
  return list.reduce((sum, s) => sum + (priceFor(s, group) || 0), 0);
}
function daysAhead() {
  return Math.max(0, Number(state.settings?.booking?.daysAhead ?? 21));
}

/* ------------------------------------------------------------------ summary */

function summaryHtml() {
  if (draft.done) return '';
  const car = selectedCar();
  const label = carLabel();
  const group = car?.group || null;
  const g = group ? groupInfo(group) : null;
  const services = selectedServices();
  const total = computeTotal();
  const hasGroupPrice = Boolean(group && services.length);
  const cs = isCarsharing();
  const csEntry = cs && car ? carsharingEntry(car.brand.id, car.model.id) : null;
  const csOffHere = Boolean(csEntry && draft.city && !carsharingEntryAvailable(csEntry, draft.city));

  const servicesHtml = services.length
    ? `<ul class="booking-summary-services">${services.map((s) => `<li><span>${esc(s.name)}</span><b>${fromPrice(priceFor(s, group))}</b></li>`).join('')}</ul>`
    : '<span style="color:var(--muted-2)">пока не выбраны</span>';

  const dateLabel = draft.date
    ? `${formatDateShort(draft.date)}${draft.time ? `, ${draft.time}` : ''}`
    : '—';

  const csChip = csEntry
    ? `<div style="margin-top:6px"><span class="cs-status ${csEntry.cities && Object.values(csEntry.cities).some(Boolean) ? 'is-available' : 'is-unavailable'}">${esc(csOffHere ? `В ${cityName(draft.city) || 'городе'} недоступна` : 'Каршеринг Lazur Detail')}</span></div>`
    : '';
  const stepsList = cs
    ? `<li>${icon('check', 15)}<span>Вы оставляете предварительную заявку на аренду.</span></li>
      <li>${icon('check', 15)}<span>Администратор подтверждает доступность авто в городе, залог и условия.</span></li>
      <li>${icon('check', 15)}<span>Автомобиль передаётся после подписания договора; онлайн-оплата не нужна.</span></li>`
    : `<li>${icon('check', 15)}<span>Вы оставляете заявку — она попадает администратору.</span></li>
      <li>${icon('check', 15)}<span>Администратор связывается, подтверждает время и отвечает на вопросы.</span></li>
      <li>${icon('check', 15)}<span>Приезжаете в студию, мастер осматривает авто и называет точную сумму.</span></li>`;

  const summaryNote = cs
    ? 'Демо-тариф за сутки для класса авто. Доступность, залог и итоговые условия аренды подтверждает администратор; онлайн-оплаты нет.'
    : hasGroupPrice
      ? 'Цены «от» для вашего класса авто. Точная стоимость — после осмотра. Оплата — в студии, онлайн-оплаты нет.'
      : 'Минимальные цены «от». Класс авто и точную стоимость мастер определит после осмотра. Оплата — в студии, онлайн-оплаты нет.';

  return `<div class="booking-summary">
    <h3>Ваша ${cs ? 'заявка на аренду' : 'запись'}</h3>
    <div class="booking-summary-list">
      <div class="booking-summary-item">
        <div><small>Автомобиль</small><strong>${label ? esc(label) : '<span style="color:var(--muted-2);font-weight:500">не выбран</span>'}</strong>${g ? `<div style="margin-top:4px"><span class="chip chip-teal">${esc(g.name)} — ${esc(g.title)}</span></div>` : ''}${csChip}</div>
      </div>
      <div class="booking-summary-item">
        <div style="width:100%"><small>Услуги</small>${servicesHtml}</div>
      </div>
      <div class="booking-summary-item">
        <div><small>Город</small><strong>${draft.city ? esc(cityName(draft.city)) : '<span style="color:var(--muted-2);font-weight:500">не выбран</span>'}</strong></div>
        <div style="text-align:right"><small>Дата и время</small><strong>${esc(dateLabel)}</strong></div>
      </div>
    </div>
    <div class="booking-summary-total">
      <span>${cs ? 'Аренда на сутки' : hasGroupPrice ? 'Стоимость' : 'Предварительно'}</span>
      <strong>${total !== null ? fromPrice(total) : '—'}</strong>
    </div>
    ${csOffHere ? `<p class="booking-summary-note" style="color:#f3a08f">В городе ${esc(cityName(draft.city))} этот автомобиль отмечен как недоступный. Администратор предложит другой автомобиль, город или время.</p>` : ''}
    <p class="booking-summary-note">${summaryNote}</p>
    <ul class="booking-summary-steps">${stepsList}</ul>
  </div>`;
}

function maxAllowedStep() {
  if (!draft) return 1;
  const hasCar = Boolean(selectedCar() || draft.customCar.trim());
  if (!hasCar) return 1;
  if (!draft.services.length) return 2;
  if (!(draft.city && draft.date && draft.time)) return 3;
  return 4;
}

function syncStepsState() {
  if (!mainEl || !draft) return;
  const allowed = draft.done ? 0 : maxAllowedStep();
  mainEl.querySelectorAll('.booking-step-dot[data-step]').forEach((el) => {
    const n = Number(el.dataset.step);
    el.disabled = draft.done || n > allowed;
    el.classList.toggle('is-current', !draft.done && n === draft.step);
  });
}

function renderSummary() {
  if (!draft) return;
  if (!draft.done) saveDraft();
  if (summaryEl) summaryEl.innerHTML = summaryHtml();
  syncStepsState();
}

/* ------------------------------------------------------------------ step 1 */

function stepCarHtml() {
  const stats = catalogStats();
  return `<div class="booking-body">
    <h2>Шаг 1. Выберите автомобиль</h2>
    <p class="booking-body-lead">Найдите своё авто в каталоге — мы подставим цены для его класса. Если модели нет в списке, укажите её вручную.</p>
    <form id="step-car-form" novalidate>
      <div class="booking-block">
        <div class="booking-block-title"><span>Из каталога</span><span style="font-weight:600;letter-spacing:0;text-transform:none">${stats.brands} ${plural(stats.brands, 'марка', 'марки', 'марок')} · ${stats.models} ${plural(stats.models, 'модель', 'модели', 'моделей')}</span></div>
        <div class="booking-fields">
          <label class="field">
            <span class="field-label">Марка</span>
            <span class="select-wrap"><select data-picker="brand" aria-label="Марка автомобиля"><option value="">Выберите марку</option></select>${icon('chevronDown', 16, 'select-arrow')}</span>
          </label>
          <label class="field">
            <span class="field-label">Модель</span>
            <span class="select-wrap"><select data-picker="model" aria-label="Модель автомобиля" disabled><option value="">Сначала марка</option></select>${icon('chevronDown', 16, 'select-arrow')}</span>
          </label>
          <label class="field">
            <span class="field-label">Поколение</span>
            <span class="select-wrap"><select data-picker="gen" aria-label="Поколение автомобиля" disabled><option value="">Сначала модель</option></select>${icon('chevronDown', 16, 'select-arrow')}</span>
          </label>
        </div>
      </div>
      <div class="booking-block">
        <div class="booking-block-title"><span>Или вручную</span></div>
        <label class="field">
          <span class="field-label">Марка и модель авто</span>
          <input type="text" id="custom-car" maxlength="120" autocomplete="off" placeholder="Например, Dodge Charger 2020" value="${esc(draft.customCar)}">
        </label>
        <p class="slots-hint">Если авто нет в каталоге — не страшно: мастер определит класс и стоимость после осмотра.</p>
      </div>
      <div class="booking-nav">
        <button class="btn btn-ghost" type="button" data-action="open-catalog">${icon('search', 16)} Каталог авто</button>
        <button class="btn btn-primary" type="submit">Далее: услуги ${icon('arrowRight', 17)}</button>
      </div>
    </form>
  </div>`;
}

function afterStepCar() {
  const form = mainEl.querySelector('#step-car-form');
  const customInput = mainEl.querySelector('#custom-car');
  if (!form) return;
  let syncing = false;
  picker = initCarPickerForm(form, {
    initial: { brandId: draft.brandId, modelId: draft.modelId, genId: draft.genId },
    onChange: (value) => {
      if (syncing) return;
      draft.brandId = value.brandId || '';
      draft.modelId = value.modelId || '';
      draft.genId = value.genId || '';
      if (value.brandId) {
        draft.customCar = '';
        if (customInput) customInput.value = '';
      }
      renderSummary();
    },
    onSubmit: (value) => {
      draft.brandId = value.brandId || '';
      draft.modelId = value.modelId || '';
      draft.genId = value.genId || '';
      draft.customCar = '';
      goStep(2);
    },
  });
  if (picker) {
    // initCarPickerForm calls onChange before `picker` is assigned; sync values once more.
    draft.brandId = picker.getValue().brandId || draft.brandId;
    draft.modelId = picker.getValue().modelId || draft.modelId;
    draft.genId = picker.getValue().genId || draft.genId;
  }
  if (customInput) {
    customInput.addEventListener('input', () => {
      draft.customCar = customInput.value;
      if (draft.customCar.trim() && picker && picker.getValue().brandId) {
        syncing = true;
        picker.setValue({});
        syncing = false;
        draft.brandId = '';
        draft.modelId = '';
        draft.genId = '';
      }
      renderSummary();
    });
  }
}

/* ------------------------------------------------------------------ step 2 */

function stepServicesHtml() {
  const car = selectedCar();
  const group = car?.group || null;
  const g = group ? groupInfo(group) : null;
  const categories = state.prices?.categories || [];
  const count = draft.services.length;

  const banner = g
    ? `<div class="price-group-note" style="margin-top:16px">${icon('info', 18)}<span>Цены показаны для <strong>${esc(car.brand.name)} ${esc(car.model.name)}</strong> — группа «${esc(g.name)} — ${esc(g.title)}».</span></div>`
    : `<div class="price-group-note" style="margin-top:16px">${icon('info', 18)}<span>Для <strong>${esc(carLabel())}</strong> показаны минимальные цены «от». Точный класс и стоимость мастер определит после осмотра.</span></div>`;

  const list = categories.map((cat) => {
    const picks = (cat.services || []).map((s) => {
      const on = draft.services.includes(s.id);
      const price = priceFor(s, group);
      const small = group ? 'для вашего авто' : 'мин. цена';
      return `<label class="service-pick${on ? ' is-selected' : ''}" data-service-row="${esc(s.id)}">
        <input type="checkbox" data-service-input value="${esc(s.id)}"${on ? ' checked' : ''}>
        <span class="service-pick-check">${icon('check', 15)}</span>
        <span class="service-pick-main">
          <span class="service-pick-name">${esc(s.name)}${s.featured ? ' <span class="price-featured-badge">хит</span>' : ''}</span>
          ${s.description ? `<span class="service-pick-desc">${esc(s.description)}</span>` : ''}
        </span>
        <span class="service-pick-price"><small>${small}</small>${price !== null ? fromPrice(price) : 'по запросу'}</span>
      </label>`;
    }).join('');
    return `<div class="service-pick-cat">
      <h3>${icon(CATEGORY_ICONS[cat.icon] || 'sparkle', 18)} ${esc(cat.name)}</h3>
      ${picks}
    </div>`;
  }).join('');

  const csNote = isCarsharing()
    ? `<div class="price-group-note" style="margin-top:12px">${icon('info', 18)}<span>Вы оформляете <strong>каршеринг</strong>: стоимость аренды на сутки уже выбрана по классу авто. Доступность в городе, залог и условия подтвердит администратор.</span></div>`
    : '';

  return `<div class="booking-body">
    <h2>Шаг 2. Какие услуги нужны?</h2>
    <p class="booking-body-lead">Можно выбрать одну или несколько услуг. Если сомневаетесь — выберите примерное направление, мастер уточнит детали при осмотре.</p>
    ${banner}${csNote}
    <div class="booking-block">
      <div class="booking-block-title"><span>Услуги</span><span id="services-count" style="font-weight:600;letter-spacing:0;text-transform:none">${count ? `выбрано: ${count}` : 'ничего не выбрано'}</span></div>
      <div class="service-pick-list">${list}</div>
    </div>
    <div class="booking-nav">
      <button class="btn btn-outline" type="button" data-action="back">${icon('arrowLeft', 17)} Назад</button>
      <button class="btn btn-primary" type="button" data-action="to-step-3" id="to-step-3"${count ? '' : ' disabled'}>Далее: дата и время ${icon('arrowRight', 17)}</button>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ step 3 */

function visibleDates() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out = [];
  for (let i = 0; i <= daysAhead(); i += 1) out.push(isoDate(addDays(today, i)));
  return out;
}

function slotsAreaHtml() {
  if (!draft.city) {
    return `<div class="slots-empty">${icon('pin', 16)} Сначала выберите город — покажем свободное время.</div>`;
  }
  if (draft.slotsLoading) {
    return `<div class="slots-empty" style="display:flex;align-items:center;gap:10px"><span class="spinner" style="width:18px;height:18px;border-width:2px;border-color:rgba(21,119,116,.25);border-top-color:var(--teal-deep)"></span> Загружаем свободное время…</div>`;
  }
  if (draft.slotsError) {
    return `<div class="slots-empty" style="color:#9B2E1C">Не удалось загрузить расписание: ${esc(draft.slotsError)}. <button class="text-link" type="button" data-action="retry-slots" style="border:0;background:none;margin-left:4px;color:var(--teal-deep)">Повторить</button></div>`;
  }
  if (!draft.slots || !draft.slots.length) {
    return `<div class="slots-empty">На эту дату нет доступного времени. Попробуйте выбрать другой день.</div>`;
  }
  const anyAvailable = draft.slots.some((s) => s.available);
  if (!anyAvailable) {
    const phone = state.settings?.phone;
    const contact = phone ? ` или свяжитесь с нами по телефону ${esc(phone)}` : '';
    return `<div class="slots-empty">На ${esc(formatDateHuman(draft.date))} всё занято. Выберите, пожалуйста, другой день${contact}.</div>`;
  }
  const buttons = draft.slots.map((s) => `<button class="slot-btn${draft.time === s.time ? ' is-active' : ''}" type="button" data-action="pick-time" data-time="${esc(s.time)}" aria-pressed="${draft.time === s.time}"${s.available ? '' : ' disabled'}>${esc(s.time)}</button>`).join('');
  return `<div class="slots-grid">${buttons}</div>
    <p class="slots-hint">Время местное. Если нужного времени нет — напишите в комментарии, администратор предложит варианты.</p>`;
}

function updateSlotsArea() {
  const el = mainEl?.querySelector('#slots-area');
  if (el) el.innerHTML = slotsAreaHtml();
  syncStep3Buttons();
}

function syncStep3Buttons() {
  const next = mainEl?.querySelector('#to-step-4');
  if (next) next.disabled = !(draft.city && draft.date && draft.time);
  const dateEl = mainEl?.querySelector('.date-strip');
  if (dateEl) dateEl.querySelectorAll('[data-date]').forEach((b) => b.classList.toggle('is-active', b.dataset.date === draft.date));
  const cityWrap = mainEl?.querySelector('.city-options');
  if (cityWrap) cityWrap.querySelectorAll('[data-city]').forEach((b) => b.classList.toggle('is-active', b.dataset.city === draft.city));
  if (mainEl) {
    mainEl.querySelectorAll('.slot-btn').forEach((b) => {
      const on = b.dataset.time === draft.time;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  const chosen = mainEl?.querySelector('#chosen-slot');
  if (chosen) {
    chosen.textContent = draft.date
      ? `${formatDateHuman(draft.date)}${draft.time ? `, ${draft.time}` : ' — выберите время'}`
      : 'Выберите дату и время';
  }
}

async function loadSlots({ autoAdvance = false } = {}) {
  if (!draft.city || !draft.date) { updateSlotsArea(); return; }
  const reqId = ++slotsReqId;
  draft.slotsLoading = true;
  draft.slotsError = '';
  updateSlotsArea();
  try {
    const toMinutes = (value) => { const [hh, mm] = String(value).split(':').map(Number); return hh * 60 + (mm || 0); };
    const open = toMinutes(state.settings?.booking?.openTime || '09:00');
    const close = toMinutes(state.settings?.booking?.closeTime || '21:00');
    const step = Math.max(15, Number(state.settings?.booking?.slotStepMinutes || 60));
    const capacity = Math.max(1, Number(state.settings?.booking?.capacityPerSlot || 2));
    const booked = [];
    try { for (let i = 0; i < localStorage.length; i += 1) { const key = localStorage.key(i); if (!key?.startsWith('lazur_static_booking_')) continue; const item = JSON.parse(localStorage.getItem(key)); if (item?.city === draft.city && item?.date === draft.date && ['new', 'confirmed'].includes(item.status)) booked.push(item); } } catch {}
    const today = isoDate(new Date());
    const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
    const data = { slots: [] };
    for (let t = open; t + step <= close; t += step) {
      const hh = String(Math.floor(t / 60)).padStart(2, '0');
      const mm = String(t % 60).padStart(2, '0');
      const time = hh + ':' + mm;
      const taken = booked.filter((item) => item.time === time).length;
      const past = draft.date === today && t <= nowMinutes + 30;
      data.slots.push({ time, available: !past && taken < capacity, left: Math.max(0, capacity - taken), past });
    }
    if (reqId !== slotsReqId) return;
    draft.slots = data.slots || [];
    draft.slotsLoading = false;
    if (draft.time && !draft.slots.some((s) => s.time === draft.time && s.available)) draft.time = '';
    const todayIso = isoDate(new Date());
    if (autoAdvance && draft.date === todayIso && draft.slots.length && draft.slots.every((s) => !s.available) && daysAhead() >= 1) {
      draft.date = isoDate(addDays(new Date(), 1));
      draft.time = '';
      renderStep();
      loadSlots({ autoAdvance: false });
      return;
    }
    updateSlotsArea();
    renderSummary();
  } catch (err) {
    if (reqId !== slotsReqId) return;
    draft.slotsLoading = false;
    draft.slotsError = err.message || 'ошибка сети';
    draft.slots = null;
    updateSlotsArea();
  }
}

function stepDateTimeHtml() {
  const cities = state.settings?.cities || [];
  const dates = visibleDates();
  if (!draft.date) draft.date = dates[0];
  const booking = state.settings?.booking || {};
  const cityButtons = cities.map((c) => `<button class="city-option${draft.city === c.id ? ' is-active' : ''}" type="button" data-action="pick-city" data-city="${esc(c.id)}" aria-pressed="${draft.city === c.id}">
      <strong>${esc(c.name)}</strong><span>${esc(c.hours || 'Ежедневно по записи')}</span>
    </button>`).join('');
  const dateChips = dates.map((iso) => {
    const c = dateChipLabel(iso);
    const isToday = iso === isoDate(new Date());
    return `<button class="date-chip${draft.date === iso ? ' is-active' : ''}" type="button" data-action="pick-date" data-date="${esc(iso)}" aria-pressed="${draft.date === iso}">
      <small>${isToday ? 'сегодня' : esc(c.weekday)}</small>
      <strong>${esc(c.day)}</strong>
      <em>${esc(c.month)}</em>
    </button>`;
  }).join('');

  return `<div class="booking-body">
    <h2>Шаг 3. Город, дата и время</h2>
    <p class="booking-body-lead">Выберите удобную студию и свободный слот. Мы работаем по записи — администратор подтвердит время и пришлёт точный адрес.</p>
    <div class="price-group-note" role="note" style="margin-top:12px">Демо-режим: запись и занятость времени сохраняются только в этом браузере.</div>
    <div class="booking-block">
      <div class="booking-block-title"><span>Город</span></div>
      <div class="city-options">${cityButtons}</div>
    </div>
    <div class="booking-block">
      <div class="booking-block-title"><span>Дата</span><span style="font-weight:600;letter-spacing:0;text-transform:none">${daysAhead() + 1} ${icon('calendar', 13)}</span></div>
      <div class="date-strip">${dateChips}</div>
    </div>
    <div class="booking-block">
      <div class="booking-block-title"><span>Время</span><span style="font-weight:600;letter-spacing:0;text-transform:none">${esc(booking.openTime || '09:00')}–${esc(booking.closeTime || '21:00')}</span></div>
      <div id="slots-area">${slotsAreaHtml()}</div>
    </div>
    <div class="price-group-note" style="margin-top:18px">${icon('clock', 18)}<span id="chosen-slot">${esc(draft.date ? `${formatDateHuman(draft.date)}${draft.time ? `, ${draft.time}` : ' — выберите время'}` : 'Выберите дату и время')}</span></div>
    <div class="booking-nav">
      <button class="btn btn-outline" type="button" data-action="back">${icon('arrowLeft', 17)} Назад</button>
      <button class="btn btn-primary" type="button" data-action="to-step-4" id="to-step-4"${draft.city && draft.date && draft.time ? '' : ' disabled'}>Далее: контакты ${icon('arrowRight', 17)}</button>
    </div>
  </div>`;
}

function afterStepDateTime() {
  if (draft.city && draft.date && draft.slots === null && !draft.slotsLoading) {
    loadSlots({ autoAdvance: !draft.time });
  } else {
    syncStep3Buttons();
  }
}

/* ------------------------------------------------------------------ step 4 */

function stepContactsHtml() {
  const car = carLabel();
  return `<div class="booking-body">
    <h2>Шаг 4. Контакты для подтверждения</h2>
    <p class="booking-body-lead">Оставьте имя и телефон — администратор свяжется с вами, подтвердит запись и ответит на вопросы. Никакой онлайн-оплаты не потребуется.</p>
    <form id="step-contacts-form" novalidate>
      <div class="booking-block">
        <div class="booking-block-title"><span>Заявка</span><span style="font-weight:600;letter-spacing:0;text-transform:none">${esc(car || 'автомобиль не выбран')}</span></div>
        <div class="booking-fields">
          <div class="booking-fields booking-fields-2">
            <label class="field">
              <span class="field-label">Ваше имя *</span>
              <input type="text" id="bk-name" name="name" autocomplete="name" maxlength="80" placeholder="Как к вам обращаться" value="${esc(draft.name)}" required>
            </label>
            <label class="field">
              <span class="field-label">Телефон *</span>
              <input type="tel" id="bk-phone" name="phone" autocomplete="tel" inputmode="tel" maxlength="30" placeholder="+7 (___) ___-__-__" value="${esc(draft.phone)}" required>
            </label>
          </div>
          <div class="field">
            <span class="field-label">Как удобнее связаться?</span>
            <div class="segmented" id="contact-methods" role="group" aria-label="Способ связи">
              ${CONTACTS.map((m) => `<button class="segmented-btn${draft.contactMethod === m ? ' is-active' : ''}" type="button" data-action="pick-contact" data-method="${esc(m)}" aria-pressed="${draft.contactMethod === m}">${esc(m)}</button>`).join('')}
            </div>
          </div>
          <label class="field">
            <span class="field-label">Комментарий <span style="font-weight:500;text-transform:none;letter-spacing:0">— необязательно</span></span>
            <textarea id="bk-comment" name="comment" maxlength="800" placeholder="Например: сильные загрязнения на передних сиденьях, нужен совет по полировке…">${esc(draft.comment)}</textarea>
          </label>
        </div>
      </div>
      <div class="booking-block">
        <label class="consent-row">
          <input type="checkbox" id="bk-consent"${draft.consent ? ' checked' : ''}>
          <span class="consent-box">${icon('check', 14)}</span>
          <span class="consent-text">Соглашаюсь на обработку персональных данных в соответствии с <a href="#/privacy" target="_blank" rel="noopener">политикой конфиденциальности</a>. Данные нужны только для подтверждения записи.</span>
        </label>
      </div>
      <div id="booking-error" class="booking-error"${draft.error ? '' : ' hidden'}>${esc(draft.error || '')}</div>
      <div class="booking-nav">
        <button class="btn btn-outline" type="button" data-action="back"${draft.submitting ? ' disabled' : ''}>${icon('arrowLeft', 17)} Назад</button>
        <button class="btn btn-primary" type="submit" id="booking-submit"${draft.submitting ? ' disabled' : ''}>${draft.submitting ? 'Отправляем…' : `Отправить заявку ${icon('arrowRight', 17)}`}</button>
      </div>
    </form>
  </div>`;
}

function captureContacts() {
  if (!mainEl) return;
  const name = mainEl.querySelector('#bk-name');
  const phone = mainEl.querySelector('#bk-phone');
  const comment = mainEl.querySelector('#bk-comment');
  const consent = mainEl.querySelector('#bk-consent');
  if (name) draft.name = name.value;
  if (phone) draft.phone = phone.value;
  if (comment) draft.comment = comment.value;
  if (consent) draft.consent = consent.checked;
}

function showFormError(message) {
  draft.error = message || '';
  const box = mainEl?.querySelector('#booking-error');
  if (!box) return;
  if (message) {
    box.textContent = message;
    box.hidden = false;
  } else {
    box.hidden = true;
    box.textContent = '';
  }
}

function setSubmitting(on) {
  draft.submitting = on;
  const btn = mainEl?.querySelector('#booking-submit');
  if (btn) {
    btn.disabled = on;
    btn.innerHTML = on ? 'Отправляем…' : `Отправить заявку ${icon('arrowRight', 17)}`;
  }
  const back = mainEl?.querySelector('.booking-nav [data-action="back"]');
  if (back) back.disabled = on;
}

function afterStepContacts() {
  const form = mainEl.querySelector('#step-contacts-form');
  if (!form) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitBooking();
  });
  form.addEventListener('input', () => {
    showFormError('');
    captureContacts();
    saveDraft();
  });
  form.addEventListener('change', () => {
    captureContacts();
    saveDraft();
  });
}

async function submitBooking() {
  if (draft.submitting) return;
  captureContacts();
  const digits = draft.phone.replace(/\D/g, '');
  if (draft.name.trim().length < 2) { showFormError('Укажите имя — как к вам обращаться.'); mainEl.querySelector('#bk-name')?.focus(); return; }
  if (digits.length < 10 || digits.length > 15) { showFormError('Укажите корректный телефон, например +7 (928) 000-00-00.'); mainEl.querySelector('#bk-phone')?.focus(); return; }
  if (!draft.services.length) { showFormError('Выберите хотя бы одну услугу — вернитесь на шаг «Услуги».'); return; }
  if (!draft.city || !draft.date || !draft.time) { showFormError('Выберите город, дату и время — вернитесь на шаг «Время».'); return; }
  const car = selectedCar();
  if (!car && draft.customCar.trim().length < 2) { showFormError('Укажите автомобиль — вернитесь на шаг «Автомобиль».'); return; }
  if (!draft.consent) { showFormError('Нужно согласие на обработку персональных данных.'); return; }

  draft.error = '';
  showFormError('');
  setSubmitting(true);
  const body = {
    name: draft.name.trim(),
    phone: draft.phone.trim(),
    contactMethod: draft.contactMethod,
    comment: draft.comment.trim(),
    city: draft.city,
    date: draft.date,
    time: draft.time,
    services: draft.services,
    consent: true,
    source: 'site',
  };
  if (car) body.car = { brandId: car.brand.id, modelId: car.model.id, genId: car.gen.id };
  else body.customCar = draft.customCar.trim();
  try {
    const car = selectedCar();
    const services = (body.services || []).map((id) => { const service = findService(id); return service ? { id: service.id, name: service.name, from: car ? Number(service.price?.[car.group] || 0) : null } : null; }).filter(Boolean);
    const totalFrom = car ? services.reduce((sum, service) => sum + Number(service.from || 0), 0) : null;
    const data = { booking: { id: 'LD-' + String(Date.now()).slice(-8), createdAt: new Date().toISOString(), ...body, services, status: 'new', cityName: cityName(body.city), carLabel: carLabel(), totalFrom } };
    try { localStorage.setItem('lazur_static_booking_' + data.booking.id, JSON.stringify(data.booking)); } catch {}
    clearDraft();
    draft.submitting = false;
    draft.done = true;
    draft.result = data.booking;
    draft.error = '';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    draft.submitting = false;
    setSubmitting(false);
    if (err.status === 409) {
      draft.time = '';
      draft.slots = null;
      showFormError('Это время только что заняли. Вернитесь на шаг «Время» и выберите другой слот — свободные обновятся автоматически.');
    } else {
      showFormError(err.message || 'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.');
    }
  }
}

/* ------------------------------------------------------------------ done */

function doneHtml() {
  const b = draft.result || {};
  const cs = Boolean((b.services || draft.services || []).some((s) => (s?.id || s) === 'carsharing'));
  return `<div class="booking-body">
    <div class="booking-done">
      <div class="booking-done-icon">${icon('check', 36)}</div>
      <span class="eyebrow" style="justify-content:center;color:var(--teal-deep)"><span class="eyebrow-line"></span>${cs ? 'Заявка на аренду принята' : 'Заявка принята'}</span>
      <h2 style="margin-top:12px">${cs ? 'Спасибо! Администратор подтвердит аренду' : 'Спасибо! Администратор скоро свяжется с вами'}</h2>
      <p>${cs ? 'Администратор свяжется с вами, подтвердит доступность автомобиля в выбранном городе, размер залога и условия аренды.' : 'Заявка отправлена. Мы перезвоним или напишем в мессенджер, чтобы подтвердить время, ответить на вопросы и прислать точный адрес студии.'}</p>
      <div class="booking-done-id"><small>Номер заявки</small><strong>${esc(b.id || '')}</strong></div>
      <div class="booking-done-details">
        <div><span>Город</span><strong>${esc(b.cityName || cityName(draft.city))}</strong></div>
        <div><span>Дата и время</span><strong>${esc(formatDateShort(b.date || draft.date))}${b.time || draft.time ? `, ${esc(b.time || draft.time)}` : ''}</strong></div>
        <div><span>Автомобиль</span><strong>${esc(b.carLabel || carLabel() || '—')}</strong></div>
        <div><span>Услуги</span><strong>${(b.services || []).map((s) => esc(s.name)).join(', ') || '—'}</strong></div>
        <div><span>Стоимость</span><strong>${b.totalFrom !== null && b.totalFrom !== undefined ? fromPrice(b.totalFrom) : 'уточнит мастер'}</strong></div>
        <div><span>Связь</span><strong>${esc(b.contactMethod || draft.contactMethod || 'Звонок')}</strong></div>
      </div>
      <div class="booking-done-actions">
        <button class="btn btn-primary" type="button" data-action="new-booking">${cs ? 'Оформить ещё одну заявку' : 'Записаться ещё раз'} ${icon('refresh', 17)}</button>
        <a class="btn btn-outline" href="#/catalog">В каталог авто</a>
        ${cs ? '<a class="btn btn-ghost" href="#/carsharing">К витрине каршеринга</a>' : '<a class="btn btn-ghost" href="#/">На главную</a>'}
      </div>
      <p style="margin-top:18px;font-size:13px">${cs ? 'Онлайн-оплата не требуется. Аренда оформляется после подтверждения условий и подписания договора.' : 'Оплата — в студии после выполнения работ. Если планы изменились, просто сообщите администратору.'}</p>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ render */

function stepsHtml() {
  const allowed = draft.done ? 0 : maxAllowedStep();
  return `<div class="booking-steps" aria-label="Этапы записи">${STEPS.map((s) => {
    const cls = draft.done ? 'is-done' : draft.step === s.n ? 'is-active' : draft.step > s.n ? 'is-done' : '';
    const current = !draft.done && draft.step === s.n;
    const disabled = draft.done || s.n > allowed;
    return `<button class="booking-step-dot ${cls}" type="button" data-action="go-step" data-step="${s.n}"${disabled ? ' disabled' : ''}${current ? ' aria-current="step"' : ''}><i>${draft.step > s.n || draft.done ? icon('check', 13) : s.n}</i><span>${esc(s.label)}</span></button>`;
  }).join('')}</div>`;
}

function renderStep() {
  if (!mainEl) return;
  let body = '';
  if (draft.done) body = doneHtml();
  else if (draft.step === 1) body = stepCarHtml();
  else if (draft.step === 2) body = stepServicesHtml();
  else if (draft.step === 3) body = stepDateTimeHtml();
  else body = stepContactsHtml();
  mainEl.innerHTML = `<div class="booking-card">${stepsHtml()}${body}</div>`;
  if (draft.done) return;
  if (draft.step === 1) afterStepCar();
  else if (draft.step === 3) afterStepDateTime();
  else if (draft.step === 4) afterStepContacts();
}

function renderAll() {
  renderStep();
  renderSummary();
  const layout = layoutEl;
  if (layout) layout.classList.toggle('is-done', draft.done);
}

function goStep(step) {
  if (draft.step === 4) captureContacts();
  draft.step = Math.min(4, Math.max(1, step));
  draft.error = '';
  renderAll();
  const card = mainEl?.querySelector('.booking-card');
  if (card) {
    const top = card.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
}

function onLayoutClick(event) {
  const btn = event.target.closest('[data-action]');
  if (!btn || !layoutEl.contains(btn)) return;
  const action = btn.dataset.action;
  if (action === 'open-catalog') { navigate('/catalog'); return; }
  if (action === 'go-step') {
    const step = Number(btn.dataset.step);
    if (draft.done || !Number.isInteger(step) || step === draft.step || step > maxAllowedStep()) return;
    goStep(step);
    return;
  }
  if (action === 'back') {
    if (draft.submitting) return;
    if (draft.step > 1) goStep(draft.step - 1);
    return;
  }
  if (action === 'to-step-3') {
    if (!draft.services.length) { toast('Выберите хотя бы одну услугу', 'error'); return; }
    goStep(3);
    return;
  }
  if (action === 'to-step-4') {
    if (!(draft.city && draft.date && draft.time)) { toast('Выберите город, дату и время', 'error'); return; }
    goStep(4);
    return;
  }
  if (action === 'pick-city') {
    const id = btn.dataset.city;
    if (draft.city === id) return;
    draft.city = id;
    draft.time = '';
    draft.slots = null;
    draft.slotsError = '';
    renderStep();
    renderSummary();
    loadSlots({ autoAdvance: true });
    return;
  }
  if (action === 'pick-date') {
    const iso = btn.dataset.date;
    if (draft.date === iso) return;
    draft.date = iso;
    draft.time = '';
    draft.slots = null;
    draft.slotsError = '';
    if (mainEl) {
      mainEl.querySelectorAll('[data-date]').forEach((b) => b.classList.toggle('is-active', b.dataset.date === iso));
    }
    syncStep3Buttons();
    renderSummary();
    loadSlots({ autoAdvance: false });
    return;
  }
  if (action === 'pick-time') {
    const time = btn.dataset.time;
    draft.time = draft.time === time ? '' : time;
    syncStep3Buttons();
    renderSummary();
    return;
  }
  if (action === 'retry-slots') {
    draft.slots = null;
    loadSlots({ autoAdvance: false });
    return;
  }
  if (action === 'pick-contact') {
    draft.contactMethod = btn.dataset.method;
    if (mainEl) {
      mainEl.querySelectorAll('[data-action="pick-contact"]').forEach((b) => {
        const on = b.dataset.method === draft.contactMethod;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    saveDraft();
    return;
  }
  if (action === 'new-booking') {
    clearDraft();
    draftQueryKey = '';
    draft = baseDraft();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function onLayoutChange(event) {
  const input = event.target.closest('[data-service-input]');
  if (!input) return;
  const id = input.value;
  const row = input.closest('[data-service-row]');
  if (input.checked) {
    if (!draft.services.includes(id)) draft.services.push(id);
  } else {
    draft.services = draft.services.filter((x) => x !== id);
  }
  if (row) row.classList.toggle('is-selected', input.checked);
  const countEl = mainEl?.querySelector('#services-count');
  if (countEl) countEl.textContent = draft.services.length ? `выбрано: ${draft.services.length}` : 'ничего не выбрано';
  const next = mainEl?.querySelector('#to-step-3');
  if (next) next.disabled = !draft.services.length;
  renderSummary();
}

function initialPageQuery() {
  const hashQs = hashQueryString();
  return new URLSearchParams(hashQs || window.location.search.replace(/^\?/, ''));
}

export function bookingPage() {
  const csMode = initialPageQuery().get('service') === 'carsharing';
  const html = `
  <div class="booking-page">
    <div class="container">
      ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: csMode ? 'Бронирование каршеринга' : 'Онлайн-запись' }])}
      <div style="padding-top:18px;max-width:760px">
        <span class="eyebrow" style="color:var(--teal-deep)"><span class="eyebrow-line"></span>${csMode ? 'Каршеринг · Махачкала и Каспийск' : 'Онлайн-запись · Махачкала и Каспийск'}</span>
        <h1 style="font-size:clamp(28px,4.6vw,46px);margin-top:12px;color:var(--light-text)">${csMode ? 'Бронирование <em style="color:var(--teal-deep)">каршеринга</em>' : 'Запись на детейлинг <em style="color:var(--teal-deep)">за пару минут</em>'}</h1>
        <p style="margin-top:12px;color:var(--light-muted);font-size:16px">${csMode ? 'Автомобиль и услуга «Каршеринг» уже выбраны. Проверьте город, дату и время — заявку подтвердит администратор, онлайн-оплата не нужна.' : 'Выберите автомобиль, услуги и удобное время. Заявку подтвердит администратор — онлайн-оплата не нужна.'}</p>
        <p class="booking-draft-hint">${icon('info', 14)} Черновик записи сохраняется в этом браузере — можно вернуться к ней позже.</p>
      </div>
      <div class="booking-layout" id="booking-layout">
        <div id="booking-main"></div>
        <aside id="booking-summary" aria-live="polite"></aside>
      </div>
    </div>
  </div>`;

  function mount(root) {
    layoutEl = root.querySelector('#booking-layout');
    mainEl = root.querySelector('#booking-main');
    summaryEl = root.querySelector('#booking-summary');
    if (!layoutEl || !mainEl || !summaryEl) return;
    draft = createDraft();
    picker = null;
    slotsReqId = 0;
    layoutEl.addEventListener('click', onLayoutClick);
    layoutEl.addEventListener('change', onLayoutChange);
    renderAll();
    // Optional: if query had car/service/city, keep the user on step 1 but with prefill; summary shows it.
  }

  return {
    html,
    title: `Онлайн-запись на детейлинг — ${state.settings?.brandName || 'Lazur Detail'} | Махачкала и Каспийск`,
    description: 'Запишитесь на детейлинг онлайн: выберите автомобиль, услуги, город и удобное время. Махачкала и Каспийск.',
    mount,
  };
}
