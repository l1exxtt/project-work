import { icon } from '../icons.js';
import {
  state, esc, money, bodyKind, catalogUrl, bookingUrl, carsharingUrl, plural,
  carsharingData, carsharingTariffs, carsharingCities,
  carsharingActiveEntries, carsharingEntryAvailable, imgSrc,
} from '../store.js';
import { breadcrumbsHtml } from '../ui.js';

const TARIFF_ORDER = ['ab', 'c', 'de', 'suv', 'premium'];

let pageState = null;

function readCityFromUrl(cities) {
  let query = '';
  try {
    const hash = window.location.hash || '';
    const qIndex = hash.indexOf('?');
    if (qIndex >= 0) query = hash.slice(qIndex + 1);
    else query = window.location.search.replace(/^\?/, '');
  } catch { /* ignore */ }
  const requested = new URLSearchParams(query).get('city') || '';
  return cities.some((c) => c.id === requested) ? requested : (cities[0]?.id || 'makhachkala');
}

function tarifRank(id) {
  const i = TARIFF_ORDER.indexOf(id);
  return i === -1 ? 99 : i;
}

function photoSrc(item) {
  const photo = item.gen?.photo || item.model?.photo || null;
  const raw = photo?.src || `./assets/placeholders/${bodyKind(item.gen?.body || 'седан')}.svg`;
  return imgSrc(raw);
}

function heroEntryFor(entries, cityId) {
  const available = entries.filter((x) => carsharingEntryAvailable(x.entry, cityId));
  const pool = available.length ? available : entries;
  return pool.find((x) => x.key === 'lixiang/l7') || pool.find((x) => x.model.photo) || pool[0] || null;
}

function heroCardHtml(hero, cityId, cities) {
  if (!hero) return '';
  const available = carsharingEntryAvailable(hero.entry, cityId);
  const other = cities.find((c) => c.id !== cityId && carsharingEntryAvailable(hero.entry, c.id));
  const city = cities.find((c) => c.id === cityId);
  const actions = available
    ? `<a class="btn btn-primary btn-sm" href="${bookingUrl({ brandId: hero.brand.id, modelId: hero.model.id, genId: hero.gen?.id, serviceId: 'carsharing', city: cityId })}">Забронировать ${icon('arrowRight', 16)}</a>
       <a class="btn btn-ghost btn-sm" href="${catalogUrl(hero.brand.id, hero.model.id, hero.gen?.id)}">О модели</a>`
    : other
      ? `<a class="btn btn-primary btn-sm" href="${carsharingUrl(other.id)}">Доступна в ${esc(other.name)} ${icon('arrowRight', 16)}</a>`
      : `<button class="btn btn-ghost btn-sm" type="button" disabled>Сейчас недоступна</button>`;
  return `<aside class="cs-hero-card" aria-label="Автомобиль дня">
    <div class="cs-hero-card-top">
      <span>Автомобиль в фокусе</span>
      <span class="cs-status ${available ? 'is-available' : 'is-unavailable'}">${available ? 'В доступе' : 'Недоступна'}</span>
    </div>
    <h2>${esc(hero.brand.name)} ${esc(hero.model.name)}</h2>
    <p class="cs-hero-card-model">${esc(hero.gen?.years || '')} · ${esc(hero.gen?.body || '')} · ${esc(hero.tariff?.name || hero.group.title)}</p>
    <div class="cs-hero-card-price">
      <strong>${money(hero.tariff?.daily)}</strong><span>/ сутки · залог ${money(hero.tariff?.deposit)}</span>
    </div>
    <div class="cs-hero-card-actions">${actions}</div>
    <p class="cs-hero-card-note">${available ? `Доступна в городе ${esc(city?.name || '')}. Бронирование — предварительная заявка без онлайн-оплаты.` : 'Можно проверить наличие в другом городе или выбрать другой автомобиль из автопарка.'}</p>
  </aside>`;
}

function cardHtml(item, cityId, cities) {
  const available = carsharingEntryAvailable(item.entry, cityId);
  const other = cities.find((c) => c.id !== cityId && carsharingEntryAvailable(item.entry, c.id));
  const src = photoSrc(item);
  const chips = cities.map((c) => {
    const on = carsharingEntryAvailable(item.entry, c.id);
    return `<span class="cs-city-chip ${on ? 'is-on' : ''}">${esc(c.name)}: ${on ? 'в доступе' : 'недоступна'}</span>`;
  }).join('');
  const action = available
    ? `<a class="btn btn-primary btn-sm" href="${bookingUrl({ brandId: item.brand.id, modelId: item.model.id, genId: item.gen?.id, serviceId: 'carsharing', city: cityId })}">Забронировать ${icon('arrowRight', 16)}</a>`
    : other
      ? `<a class="btn btn-ghost btn-sm" href="${carsharingUrl(other.id)}">Доступна в ${esc(other.name)}</a>`
      : '<button class="btn btn-ghost btn-sm" type="button" disabled>Недоступна</button>';
  return `<article class="cs-card ${available ? '' : 'is-off'}" data-cs-card="${esc(item.key)}">
    <a class="cs-card-media" href="${catalogUrl(item.brand.id, item.model.id, item.gen?.id)}" aria-label="${esc(`${item.brand.name} ${item.model.name} — карточка модели`)}">
      <img src="${esc(src)}" alt="${esc(`${item.brand.name} ${item.model.name}`)}" loading="lazy" decoding="async">
      <span class="cs-status ${available ? 'is-available' : 'is-unavailable'}">${available ? 'В доступе' : 'Недоступна'}</span>
      <span class="cs-card-class">${esc(item.tariff?.name || item.group.name)}</span>
    </a>
    <div class="cs-card-body">
      <span class="cs-card-brand">${esc(item.brand.name)} · ${esc(item.group.name)} — ${esc(item.group.title)}</span>
      <h3 class="cs-card-title"><a href="${catalogUrl(item.brand.id, item.model.id, item.gen?.id)}">${esc(item.model.name)}</a></h3>
      <div class="cs-card-meta">
        <span>${esc(item.gen?.name || '')}</span>
        <span>${esc(item.gen?.years || '')}</span>
        <span>${esc(item.gen?.body || '')}</span>
      </div>
      <div class="cs-card-cities" aria-label="Доступность по городам">${chips}</div>
      ${item.entry.note ? `<p class="cs-card-note">${icon('info', 14)}<span>${esc(item.entry.note)}</span></p>` : ''}
      <div class="cs-card-foot">
        <div class="cs-card-price">
          <small>Аренда на сутки</small>
          <strong>${money(item.tariff?.daily)} <span>/ сутки</span></strong>
        </div>
        <div class="cs-card-actions">
          ${action}
          <a class="btn btn-ghost btn-sm" href="${catalogUrl(item.brand.id, item.model.id, item.gen?.id)}">О модели</a>
        </div>
      </div>
    </div>
  </article>`;
}

function viewHtml(ps) {
  const { entries, tariffs, cities, city, filter, onlyAvailable } = ps;
  const cityObj = cities.find((c) => c.id === city) || cities[0] || { id: city, name: city };
  const available = entries.filter((x) => carsharingEntryAvailable(x.entry, city));
  const hero = heroEntryFor(entries, city);
  const heroSrc = hero ? photoSrc(hero) : '';
  const dailyValues = tariffs.map((t) => Number(t.daily)).filter((n) => Number.isFinite(n) && n > 0);
  const minDaily = dailyValues.length ? Math.min(...dailyValues) : null;
  const cityCounts = cities.map((c) => ({
    ...c,
    count: entries.filter((x) => carsharingEntryAvailable(x.entry, c.id)).length,
  }));
  const cs = carsharingData() || {};

  let list = entries.filter((x) => filter === 'all' || x.model.group === filter);
  if (onlyAvailable) list = list.filter((x) => carsharingEntryAvailable(x.entry, city));
  list = [...list].sort((a, b) => {
    const av = Number(carsharingEntryAvailable(b.entry, city)) - Number(carsharingEntryAvailable(a.entry, city));
    if (av !== 0) return av;
    const tr = tarifRank(a.model.group) - tarifRank(b.model.group);
    if (tr !== 0) return tr;
    return `${a.brand.name} ${a.model.name}`.localeCompare(`${b.brand.name} ${b.model.name}`, 'ru');
  });

  const filterButtons = [
    ['all', 'Все классы'],
    ...tariffs.map((t) => [t.id, t.name]),
  ].map(([id, label]) => `<button class="cs-filter${filter === id ? ' is-active' : ''}" type="button" data-cs-filter="${esc(id)}" aria-pressed="${filter === id}">${esc(label)}</button>`).join('');

  const cityButtons = cityCounts.map((c) => `<button class="cs-city-btn${c.id === city ? ' is-active' : ''}" type="button" data-cs-city="${esc(c.id)}" aria-pressed="${c.id === city}">${esc(c.name)} <span>${c.count}</span></button>`).join('');

  const statsLine = `<div class="cs-hero-stats">
    <span><strong>${available.length}</strong> ${plural(available.length, 'авто', 'авто', 'авто')} в доступе</span>
    <span><strong>${cities.length}</strong> ${plural(cities.length, 'город', 'города', 'городов')}</span>
    <span>${minDaily !== null ? `от <strong>${esc(money(minDaily))}</strong> / сутки` : 'тарифы уточняются'}</span>
  </div>`;

  const cardsHtml = list.length
    ? `<div class="cs-grid">${list.map((item) => cardHtml(item, city, cities)).join('')}</div>`
    : `<div class="cs-empty">${icon('search', 22)}<br>По выбранным фильтрам автомобилей нет. <button class="text-link" type="button" data-cs-reset>Сбросить фильтры</button></div>`;

  const tariffsHtml = tariffs.map((t) => `<article class="cs-tariff" data-cs-tariff="${esc(t.id)}">
    <span class="cs-tariff-name">${esc(t.name)}</span>
    <p class="cs-tariff-desc">${esc(t.description || '')}</p>
    <div class="cs-tariff-price">
      <strong>${money(t.daily)}</strong>
      за сутки · залог ${money(t.deposit)}
    </div>
    <div class="cs-tariff-terms">
      <span>${icon('user', 14)} с ${esc(t.minAge ?? 21)} лет</span>
      <span>${icon('shield', 14)} стаж от ${esc(t.minExperience ?? 2)} лет</span>
      <span>${icon('car', 14)} ${esc(t.mileage || 'пробег по договору')}</span>
    </div>
  </article>`).join('');

  return `
  <section class="cs-hero" aria-labelledby="cs-title">
    ${heroSrc ? `<div class="cs-hero-bg" aria-hidden="true"><img src="${esc(heroSrc)}" alt="" fetchpriority="high"></div>` : ''}
    <div class="cs-hero-shade" aria-hidden="true"></div>
    <div class="container cs-hero-inner">
      <div class="cs-hero-copy">
        ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Каршеринг' }])}
        <span class="eyebrow eyebrow-light" style="margin-top:18px"><span class="eyebrow-line"></span>Каршеринг · ${esc(cityObj.name)}</span>
        <h1 id="cs-title">Городской <em>каршеринг</em> без лишних слов</h1>
        <p class="cs-hero-lead">Те же автомобили, что и в каталоге детейлинга. Выбирайте класс, проверяйте доступность в Махачкале и Каспийске и оставляйте предварительную заявку — без онлайн-оплаты и скрытых условий.</p>
        <div class="cs-city-switch" role="group" aria-label="Город аренды">${cityButtons}</div>
        ${statsLine}
      </div>
      ${heroCardHtml(hero, city, cities)}
    </div>
  </section>

  <section class="cs-section" id="cars">
    <div class="container">
      <div class="cs-head reveal">
        <div>
          <span class="eyebrow"><span class="eyebrow-line"></span>Автопарк · ${esc(cityObj.name)}</span>
          <h2>Автомобили<br>в наличии</h2>
          <p>Показаны только модели, отмеченные для каршеринга. Статус «В доступе» или «Недоступна» указан для выбранного города, а доступность во втором городе видна в карточке.</p>
        </div>
        <div class="cs-head-side">${available.length} из ${entries.length} доступны<br>в городе ${esc(cityObj.name)}</div>
      </div>
      <div class="cs-filters" role="group" aria-label="Фильтр по классу">${filterButtons}</div>
      <div class="cs-filters cs-filters-secondary">
        <button class="cs-filter cs-filter-avail${onlyAvailable ? ' is-active' : ''}" type="button" data-cs-avail aria-pressed="${onlyAvailable}">${icon('check', 14)} Только в доступе</button>
        <button class="cs-filter" type="button" data-cs-reset>${icon('refresh', 14)} Сбросить</button>
      </div>
      ${cardsHtml}
    </div>
  </section>

  <section class="cs-section cs-section-alt" id="tariffs">
    <div class="container">
      <div class="cs-head reveal">
        <div>
          <span class="eyebrow"><span class="eyebrow-line"></span>Тарифы · демо</span>
          <h2>Понятная<br>цена за сутки</h2>
          <p>Ориентир — средние цены аренды автомобилей по Дагестану. Тариф зависит от класса машины; залог возвращается после приёмки автомобиля.</p>
        </div>
        <div class="cs-head-side">${esc(cs.sourceNote || 'Демо-тарифы, не публичная оферта')}</div>
      </div>
      <div class="cs-tariffs">${tariffsHtml}</div>
      <p class="cs-note">${esc(cs.note || 'Тарифы и условия — демонстрационные, не являются публичной офертой.')}</p>
    </div>
  </section>

  <section class="cs-section" id="how">
    <div class="container">
      <div class="cs-head reveal">
        <div>
          <span class="eyebrow"><span class="eyebrow-line"></span>Как это работает</span>
          <h2>Три шага<br>до поездки</h2>
        </div>
      </div>
      <div class="cs-steps">
        <article class="cs-step reveal">
          <h3>Выберите автомобиль и город</h3>
          <p>Проверьте статус в Махачкале или Каспийске. Если машина недоступна, карточка подскажет, можно ли забронировать её в другом городе.</p>
        </article>
        <article class="cs-step reveal">
          <h3>Оставьте заявку на сайте</h3>
          <p>Откроется обычная форма записи: автомобиль и услуга «Каршеринг» уже выбраны. Укажите дату, время и контакты — это предварительное бронирование.</p>
        </article>
        <article class="cs-step reveal">
          <h3>Подтвердите условия с администратором</h3>
          <p>Администратор свяжется с вами, подтвердит доступность, залог и условия аренды. Онлайн-оплата на сайте не требуется.</p>
        </article>
      </div>
    </div>
  </section>

  <section class="cs-section cs-section-alt">
    <div class="container">
      <div class="cs-final">
        <div>
          <h2>Готовы выбрать авто?</h2>
          <p>${available.length ? `В ${esc(cityObj.name)} сейчас доступно ${available.length} ${plural(available.length, 'автомобиль', 'автомобиля', 'автомобилей')}.` : `В ${esc(cityObj.name)} сейчас нет свободных автомобилей — проверьте другой город или загляните позже.`} Бронь бесплатна и ни к чему не обязывает до подтверждения условий.</p>
        </div>
        <div class="cs-final-actions">
          <button class="btn btn-primary" type="button" data-cs-scroll="cars">Выбрать автомобиль ${icon('arrowRight', 17)}</button>
          <a class="btn btn-ghost" href="#/catalog">Весь каталог</a>
        </div>
      </div>
    </div>
  </section>`;
}

export function carsharingPage() {
  const cities = carsharingCities();
  const entries = carsharingActiveEntries();
  const tariffs = carsharingTariffs();
  pageState = {
    cities,
    entries,
    tariffs,
    city: readCityFromUrl(cities),
    filter: 'all',
    onlyAvailable: false,
  };
  const html = `<div class="cs-page"><div id="cs-root">${viewHtml(pageState)}</div></div>`;

  function mount(root) {
    const host = root.querySelector('#cs-root');
    if (!host || !pageState) return;
    const rerender = () => { host.innerHTML = viewHtml(pageState); };
    host.addEventListener('click', (event) => {
      const cityBtn = event.target.closest('[data-cs-city]');
      if (cityBtn) {
        const id = cityBtn.dataset.csCity;
        if (id && id !== pageState.city) {
          pageState.city = id;
          rerender();
        }
        return;
      }
      const filterBtn = event.target.closest('[data-cs-filter]');
      if (filterBtn) {
        const id = filterBtn.dataset.csFilter || 'all';
        if (id !== pageState.filter) {
          pageState.filter = id;
          rerender();
        }
        return;
      }
      if (event.target.closest('[data-cs-avail]')) {
        pageState.onlyAvailable = !pageState.onlyAvailable;
        rerender();
        return;
      }
      if (event.target.closest('[data-cs-reset]')) {
        pageState.filter = 'all';
        pageState.onlyAvailable = false;
        rerender();
        return;
      }
      const scrollBtn = event.target.closest('[data-cs-scroll]');
      if (scrollBtn) {
        const target = document.getElementById(scrollBtn.dataset.csScroll);
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  return {
    html,
    mount,
    title: `Каршеринг в Махачкале и Каспийске — аренда авто | ${state.settings?.brandName || 'Lazur Detail'}`,
    description: 'Каршеринг Lazur Detail в Махачкале и Каспийске: автомобили из каталога, доступность по городам, демо-тарифы по классам и предварительная заявка без онлайн-оплаты.',
  };
}
