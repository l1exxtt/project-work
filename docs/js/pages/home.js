import { icon } from '../icons.js';
import {
  state, esc, catalogStats, featuredCars, popularGeneration, fromPrice, minPrice,
  findService, catalogUrl, bookingUrl, plural, carsharingActiveEntries, carsharingCities,
  carsharingEntryAvailable, carsharingTariffs, imgSrc,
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
  const csEntries = carsharingActiveEntries();
  const csCities = carsharingCities();
  const csAvailable = csEntries.filter((x) => csCities.some((c) => carsharingEntryAvailable(x.entry, c.id)));
  const csHero = csAvailable.find((x) => x.key === 'lixiang/l7') || csAvailable.find((x) => x.model.photo && x.gen) || csAvailable[0] || csEntries.find((x) => x.model.photo) || null;
  const csPhoto = csHero ? (csHero.gen?.photo || csHero.model.photo)?.src : '';
  const csDaily = carsharingTariffs().map((t) => Number(t.daily)).filter((n) => Number.isFinite(n) && n > 0);
  const csMin = csDaily.length ? Math.min(...csDaily) : null;
  const csCityCounts = csCities.map((c) => ({
    ...c,
    count: csEntries.filter((x) => carsharingEntryAvailable(x.entry, c.id)).length,
  }));
  const csSection = csEntries.length ? `<section class="swiss-carsharing" id="carsharing">
      <div class="container">
        <header class="swiss-section-head reveal">
          <div class="swiss-kicker"><span>Каршеринг</span><b>06</b></div>
          <h2>Город в твоём<br>ритме.</h2>
          <a class="swiss-text-link" href="#/carsharing">Открыть витрину <span>↗</span></a>
        </header>
        <div class="swiss-cs-grid">
          <a class="swiss-cs-media reveal" href="#/carsharing" aria-label="Открыть витрину каршеринга">
            ${csPhoto ? `<img src="${esc(imgSrc(csPhoto))}" alt="${esc(csHero ? `${csHero.brand.name} ${csHero.model.name}` : 'Автомобиль каршеринга')}" loading="lazy" decoding="async">` : ''}
            <span class="swiss-cs-badge">${csAvailable.length} ${plural(csAvailable.length, 'авто', 'авто', 'авто')} в доступе</span>
            ${csHero ? `<span class="swiss-cs-caption">${esc(csHero.brand.name)} ${esc(csHero.model.name)} · ${esc(csHero.tariff?.name || csHero.group.name)}</span>` : ''}
          </a>
          <div class="swiss-cs-copy reveal">
            <p>Те же автомобили из каталога — теперь в аренду. Проверьте доступность в Махачкале и Каспийске, выберите класс и оставьте предварительную заявку без онлайн-оплаты.</p>
            <div class="swiss-cs-stats">
              <div><strong>${csAvailable.length}</strong><span>${plural(csAvailable.length, 'авто', 'авто', 'авто')} в доступе</span></div>
              <div><strong>${csCities.length}</strong><span>${plural(csCities.length, 'город', 'города', 'городов')}</span></div>
              ${csMin !== null ? `<div><strong>от ${moneyRu(csMin)}</strong><span>за сутки</span></div>` : ''}
            </div>
            <div class="swiss-cs-cities">${csCityCounts.map((c) => `<a class="swiss-cs-city" href="#/carsharing?city=${esc(c.id)}">${esc(c.name)} <span>${c.count} ${plural(c.count, 'авто', 'авто', 'авто')}</span></a>`).join('')}</div>
            <div class="swiss-cs-actions">
              <a class="swiss-button swiss-button-light" href="#/carsharing">Выбрать автомобиль <span>↗</span></a>
              <a class="swiss-text-link" href="#/catalog">Весь каталог <span>↗</span></a>
            </div>
          </div>
        </div>
      </div>
    </section>` : '';

  const featuredGallery = featured.map(({ brand, model, gen }, index) => {
    const size = index === 0 ? 'gallery-lead' : index === 3 ? 'gallery-wide' : '';
    return `<a class="swiss-project ${size} reveal" href="${catalogUrl(brand.id, model.id, gen.id)}" draggable="false">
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

  const priceServiceIds = ['polish-body', 'ceramic', null, 'interior-detailing', 'wash-complex'];
  const serviceRows = serviceLabels.map(([number, label, description], index) => {
    const service = priceServiceIds[index]
      ? state.prices?.categories
        ?.flatMap((category) => category.services || [])
        ?.find((item) => item.id === priceServiceIds[index])
      : null;
    const prices = service?.price ? Object.values(service.price).filter((n) => Number.isFinite(n)) : [];
    const minimum = prices.length ? Math.min(...prices) : null;
    const galleryPhoto = featured[index % featured.length];
    const preview = galleryPhoto?.model?.photo?.src || '';
    return `<a class="swiss-service-row reveal" href="#/prices">
      <span class="swiss-service-number">${number}</span>
      <div class="swiss-service-name">
        <h3>${esc(label)}</h3>
        <p>${esc(description)}</p>
      </div>
      <div class="swiss-service-price">
        <span>${minimum !== null ? 'от ' + moneyRu(minimum) : 'По запросу'}</span>
      </div>
      ${preview ? `<span class="swiss-service-preview" aria-hidden="true"><img src="${esc(imgSrc(preview))}" alt="" loading="lazy" decoding="async"></span>` : ''}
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
        <img src="assets/projects/asset-3-jpg.jpg" alt="" fetchpriority="high">
      </div>
      <div class="studio-hero-light" aria-hidden="true">
        <div class="studio-hero-light-img">
          <img src="assets/projects/asset-3-jpg.jpg" alt="">
          <span class="studio-hero-glow"></span>
        </div>
      </div>
      <div class="swiss-hero-shade"></div>
      <div class="swiss-hero-grid container">
        <div class="swiss-hero-label">
          <span>LAZUR DETAIL 05</span>
          <span>МАХАЧКАЛА / КАСПИЙСК</span>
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

    <section class="swiss-before-after" id="process">
      <div class="container">
        <header class="swiss-ba-head reveal">
          <div class="swiss-kicker"><span>В деталях</span><b>04</b></div>
          <h2>Точность —<br>это процесс.</h2>
        </header>
        <div class="swiss-process-grid reveal">
          <figure class="swiss-process-item">
            <div class="swiss-process-media"><img src="assets/projects/mobile-wash-partner-washing-a-car-jpg.jpg" alt="Мастер бережно моет автомобиль вручную" loading="lazy"></div>
            <figcaption><span>01 / ПОДГОТОВКА</span><strong>Бережная мойка кузова</strong></figcaption>
          </figure>
          <figure class="swiss-process-item">
            <div class="swiss-process-media"><img src="assets/projects/asset-3-jpg.jpg" alt="Мастер обрабатывает кузов автомобиля в зоне фар" loading="lazy"></div>
            <figcaption><span>02 / ОБРАБОТКА</span><strong>Работа с поверхностью</strong></figcaption>
          </figure>
          <div class="swiss-ba-copy">
            <span>Иллюстрации процесса</span>
            <p>Это фотографии из открытых источников, а не работы студии и не сравнение одного автомобиля до и после.</p>
            <a class="swiss-text-link" href="#/credits">Источники фото <span>↗</span></a>
          </div>
        </div>
      </div>
    </section>

    <section class="swiss-catalog" id="catalog">
      <div class="container swiss-catalog-grid">
        <div class="swiss-catalog-copy reveal">
          <div class="swiss-kicker"><span>Каталог</span><b>05</b></div>
          <h2>${stats.brands} марок.<br>${stats.models} модели.</h2>
          <p>Выберите марку, модель и поколение. Система покажет актуальную ценовую группу и услуги.</p>
          <a class="swiss-button swiss-button-dark" href="#/catalog">Открыть каталог <span>↗</span></a>
        </div>
        <div class="swiss-catalog-picker reveal">
          ${carPickerHtml({ title: 'Подбор по автомобилю', text: 'Марка — модель — поколение', button: 'Показать стоимость', hint: 'Точная цена определяется после осмотра', variant: 'light' })}
        </div>
      </div>
    </section>

    ${csSection}

    <section class="swiss-locations" id="locations">
      <div class="container">
        <header class="swiss-location-head reveal">
          <div class="swiss-kicker"><span>Студии</span><b>07</b></div>
          <h2>Два города.<br>Единый стандарт.</h2>
        </header>
        <div class="swiss-location-grid">${locations}</div>
      </div>
    </section>

    <section class="swiss-faq" id="faq">
      <div class="container swiss-faq-grid">
        <header class="reveal">
          <div class="swiss-kicker"><span>Вопросы</span><b>08</b></div>
          <h2>Важно<br>знать.</h2>
        </header>
        <div class="swiss-faq-list">${faqHtml}</div>
      </div>
    </section>

    <section class="swiss-final">
      <div class="swiss-final-image" aria-hidden="true"><img src="assets/projects/mobile-wash-partner-washing-a-car-jpg.jpg" alt="" loading="lazy"></div>
      <div class="swiss-final-shade"></div>
      <div class="container swiss-final-grid">
        <span>LAZUR DETAIL 05 / ЗАПИСЬ</span>
        <h2>Вашему автомобилю<br>нужна точность.</h2>
        <a class="swiss-button swiss-button-light" href="#/booking">Записаться <span>↗</span></a>
      </div>
    </section>
  </div>`;

  return {
    html,
    title: `${state.settings?.brandName || 'LAZUR DETAIL 05'} — профессиональный детейлинг в Махачкале и Каспийске`,
    description: 'Коррекция лака, керамическое покрытие, химчистка салона и комплексный уход за автомобилем в Махачкале и Каспийске.',
  };
}
