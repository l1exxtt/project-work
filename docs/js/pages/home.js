import { icon } from '../icons.js';
import {
  state, esc, catalogStats, featuredCars, popularGeneration, fromPrice, minPrice,
  findService, catalogUrl, bookingUrl, plural,
} from '../store.js';
import { carPickerHtml, carImageHtml } from '../ui.js';

function featuredList(limit = 6) {
  const out = featuredCars(limit);
  if (out.length >= limit) return out;
  for (const brand of state.catalog?.brands || []) {
    for (const model of brand.models || []) {
      if (!model.popular) continue;
      if (out.some((x) => x.brand.id === brand.id && x.model.id === model.id)) continue;
      const gen = popularGeneration(model);
      if (gen) out.push({ brand, model, gen });
      if (out.length >= limit) break;
    }
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}

function moneyRu(value) {
  return new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
}

export function homePage() {
  const stats = catalogStats();
  const categories = state.prices?.categories || [];
  const featured = featuredList(5);
  const cities = state.settings?.cities || [];

  const featuredGallery = featured.map(({ brand, model, gen }, index) => {
    const size = index === 0 ? 'gallery-lead' : index === 3 ? 'gallery-wide' : '';
    return `<a class="swiss-project ${size} reveal" href="${catalogUrl(brand.id, model.id, gen.id)}">
      <div class="swiss-project-media">
        ${carImageHtml({ brand, model, gen, showBadge: false })}
      </div>
      <div class="swiss-project-meta">
        <span>${String(index + 1).padStart(2, '0')}</span>
        <span>${esc(brand.name)} · ${esc(model.name)}</span>
        <span>${esc(gen.years)}</span>
      </div>
    </a>`;
  }).join('');

  const serviceLabels = [
    ['01', 'Коррекция лакокрасочного покрытия', 'Убираем риски, паутинку и матовость. Восстанавливаем глубину цвета и ровность поверхности.'],
    ['02', 'Керамическое покрытие', 'Долговременная защита лака от воды, загрязнений и внешних воздействий.'],
    ['03', 'Плёнка для защиты кузова', 'Тонкая, практически незаметная защита наиболее уязвимых участков автомобиля.'],
    ['04', 'Химчистка салона', 'Аккуратная глубокая чистка ткани, кожи, пластика и труднодоступных зон.'],
    ['05', 'Комплексная мойка', 'Ручная мойка, сушка и бережная уборка — основа безупречного ухода.'],
  ];

  const priceServiceIds = ['polish-body', 'ceramic', 'predsale', 'interior-detailing', 'wash-complex'];
  const serviceRows = serviceLabels.map(([number, label, description], index) => {
    const service = state.prices?.categories
      ?.flatMap((category) => category.services || [])
      ?.find((item) => item.id === priceServiceIds[index]);
    const prices = service?.price ? Object.values(service.price).filter((n) => Number.isFinite(n)) : [];
    const minimum = prices.length ? Math.min(...prices) : null;
    const galleryPhoto = featured[index % featured.length];
    const preview = galleryPhoto
      ? `./assets/cars/${galleryPhoto.brand.id}-${galleryPhoto.model.id}.jpg`
      : '';
    return `<a class="swiss-service-row reveal" href="#/prices">
      <span class="swiss-service-number">${number}</span>
      <div class="swiss-service-name">
        <h3>${esc(label)}</h3>
        <p>${esc(description)}</p>
      </div>
      <div class="swiss-service-price">
        <span>${minimum !== null ? 'от ' + moneyRu(minimum) : 'По запросу'}</span>
      </div>
      ${preview ? `<span class="swiss-service-preview" aria-hidden="true"><img src="${esc(preview)}" alt="" loading="lazy"></span>` : ''}
      <span class="swiss-service-arrow">↗</span>
    </a>`;
  }).join('');

  const locations = cities.map((city, index) => `<article class="swiss-location reveal">
    <div class="swiss-location-visual">
      ${index === 0
        ? '<span class="swiss-location-code">МК<br>05</span>'
        : '<span class="swiss-location-code">КС<br>05</span>'}
    </div>
    <div class="swiss-location-meta">
      <span>0${index + 1}</span>
      <span>${esc(city.name)}</span>
    </div>
    <h3>${esc(city.name)}</h3>
    <p>${esc(city.hours || 'Ежедневно по записи')}</p>
    <a href="${bookingUrl({ city: city.id })}">Записаться в студию <span>↗</span></a>
  </article>`).join('');

  const faq = [
    ['Можно ли записаться заранее?', 'Да. Выберите автомобиль, услуги, город и удобное время на странице записи. Администратор подтвердит заявку и сообщит точный адрес и маршрут.'],
    ['Как определяется стоимость?', 'Стоимость рассчитывается по классу автомобиля и выбранным услугам. На сайте указана минимальная цена «от». Точная сумма называется после осмотра.'],
    ['Сколько занимает работа?', 'Мойка занимает несколько часов, химчистка и восстановительные работы требуют больше времени. Сроки и порядок этапов подтверждает мастер после диагностики.'],
  ];
  const faqHtml = faq.map(([question, answer], index) => `<details class="swiss-faq-item reveal"${index === 0 ? ' open' : ''}>
    <summary><span>0${index + 1}</span><strong>${esc(question)}</strong><i aria-hidden="true">+</i></summary>
    <p>${esc(answer)}</p>
  </details>`).join('');

  const html = `
  <div class="swiss-home" id="top">
    <div class="scroll-progress" aria-hidden="true"><span id="scroll-progress-bar"></span></div>

    <section class="swiss-hero" aria-labelledby="hero-title">
      <div class="swiss-hero-image" aria-hidden="true">
        <img src="./assets/cars/mercedes-benz-s-class.jpg" alt="" fetchpriority="high">
      </div>
      <div class="swiss-hero-shade"></div>
      <div class="swiss-hero-grid container">
        <div class="swiss-hero-label">
          <span>LAZUR DETAIL 05</span>
          <span>MAKHACHKALA / KASPISK</span>
        </div>
        <div class="swiss-hero-content">
          <h1 id="hero-title">Уход —<br><em>это искусство.</em></h1>
          <p>Профессиональный детейлинг в Махачкале и Каспийске.</p>
          <div class="swiss-hero-actions">
            <a class="swiss-button swiss-button-light" href="#gallery">Посмотреть работы <span>↘</span></a>
            <a class="swiss-link-light" href="#/booking">Записаться <span>↗</span></a>
          </div>
        </div>
        <div class="swiss-hero-index">
          <span>ДЕТЕЙЛИНГ / СТУДИЯ</span>
          <span>05</span>
        </div>
      </div>
    </section>

    <section class="swiss-intro" id="studio">
      <div class="container swiss-intro-grid">
        <div class="swiss-kicker reveal"><span>О студии</span><b>01</b></div>
        <div class="swiss-intro-copy reveal">
          <h2>За пределами<br>обычного ухода.</h2>
        </div>
        <div class="swiss-intro-text reveal">
          <p>Мы считаем, что каждая поверхность требует точности, внимания и уважения. У каждого автомобиля есть свой характер. Наша задача — раскрыть его.</p>
          <a class="swiss-text-link" href="#/booking">Записаться на осмотр <span>↗</span></a>
        </div>
      </div>
    </section>

    <section class="swiss-services" id="services">
      <div class="container">
        <header class="swiss-section-head reveal">
          <div class="swiss-kicker"><span>Услуги</span><b>02</b></div>
          <h2>Точность в каждой<br>детали.</h2>
          <a class="swiss-text-link" href="#/prices">Все услуги и цены <span>↗</span></a>
        </header>
        <div class="swiss-service-list">${serviceRows}</div>
      </div>
    </section>

    <section class="swiss-gallery" id="gallery">
      <div class="container">
        <header class="swiss-gallery-head reveal">
          <div class="swiss-kicker"><span>Автомобили в каталоге</span><b>03</b></div>
          <h2>Взгляд.<br>Форма. Свет.</h2>
          <p>Фотографии автомобилей из открытого каталога. Проектная галерея будет заполнена реальными работами студии.</p>
        </header>
        ${featuredGallery.length ? `<div class="swiss-gallery-grid">${featuredGallery}</div>` : `<div class="swiss-gallery-empty"><span>Фото проектов появятся здесь после загрузки реальных работ студии.</span></div>`}
      </div>
    </section>

    <section class="swiss-before-after" id="before-after">
      <div class="container">
        <header class="swiss-ba-head reveal">
          <div class="swiss-kicker"><span>До и после</span><b>04</b></div>
          <h2>Результат должен<br>быть виден.</h2>
        </header>
        <div class="swiss-ba-empty reveal">
          <div class="swiss-ba-frame swiss-ba-compare" role="group" aria-label="Сравнение процесса детейлинга">
            <img class="swiss-ba-before" src="./assets/projects/mobile-wash-partner-washing-a-car-jpg.jpg" alt="Процесс подготовки автомобиля — Wikimedia Commons">
            <div class="swiss-ba-after" aria-hidden="true">
              <img src="./assets/projects/asset-3-jpg.jpg" alt="">
            </div>
            <input class="swiss-ba-range" type="range" min="0" max="100" value="52" aria-label="Сравнить этапы обработки">
            <span class="swiss-ba-label swiss-ba-label-before">До</span>
            <span class="swiss-ba-label swiss-ba-label-after">После</span>
          </div>
          <div class="swiss-ba-copy">
            <span>Процесс ухода</span>
            <p>Переместите ползунок, чтобы сравнить этап подготовки и завершающий результат. Фото взяты из открытого каталога Wikimedia Commons.</p>
            <a class="swiss-text-link" href="#/credits">Источники фото <span>↗</span></a>
          </div>
        </div>
      </div>
    </section>

    <section class="swiss-catalog" id="catalog">
      <div class="container swiss-catalog-grid">
        <div class="swiss-catalog-copy reveal">
          <div class="swiss-kicker"><span>Каталог</span><b>05</b></div>
          <h2>${stats.brands} марок.<br>${stats.models} моделей.</h2>
          <p>Выберите марку, модель и поколение. Система покажет актуальную ценовую группу и услуги.</p>
          <a class="swiss-button swiss-button-dark" href="#/catalog">Открыть каталог <span>↗</span></a>
        </div>
        <div class="swiss-catalog-picker reveal">
          ${carPickerHtml({ title: 'Подбор по автомобилю', text: 'Марка — модель — поколение', button: 'Показать стоимость', hint: 'Точная цена определяется после осмотра', variant: 'light' })}
        </div>
      </div>
    </section>

    <section class="swiss-locations" id="locations">
      <div class="container">
        <header class="swiss-location-head reveal">
          <div class="swiss-kicker"><span>Студии</span><b>06</b></div>
          <h2>Два города.<br>Единый стандарт.</h2>
        </header>
        <div class="swiss-location-grid">${locations}</div>
      </div>
    </section>

    <section class="swiss-faq" id="faq">
      <div class="container swiss-faq-grid">
        <header class="reveal">
          <div class="swiss-kicker"><span>Вопросы</span><b>07</b></div>
          <h2>Важно<br>знать.</h2>
        </header>
        <div class="swiss-faq-list">${faqHtml}</div>
      </div>
    </section>

    <section class="swiss-final">
      <div class="swiss-final-image" aria-hidden="true"><img src="./assets/cars/toyota-land-cruiser.png" alt="" loading="lazy"></div>
      <div class="swiss-final-shade"></div>
      <div class="container swiss-final-grid">
        <span>LAZUR DETAIL 05 / ЗАПИСЬ</span>
        <h2>Вашему автомобилю<br>нужна точность.</h2>
        <a class="swiss-button swiss-button-light" href="#/booking">Записаться <span>↗</span></a>
      </div>
    </section>
  </div>`;

  function mount(root) {
    const compare = root.querySelector('.swiss-ba-compare');
    if (!compare) return;
    const range = compare.querySelector('.swiss-ba-range');
    const after = compare.querySelector('.swiss-ba-after');
    const update = () => {
      if (!range || !after) return;
      const value = Number(range.value);
      after.style.width = `${value}%`;
      compare.style.setProperty('--compare-pos', `${value}%`);
    };
    range?.addEventListener('input', update);
    update();
  }

  return {
    html,
    mount,
    title: `${state.settings?.brandName || 'LAZUR DETAIL 05'} — профессиональный детейлинг в Махачкале и Каспийске`,
    description: 'Коррекция лака, керамическое покрытие, химчистка салона и комплексный уход за автомобилем в Махачкале и Каспийске.',
  };
}
