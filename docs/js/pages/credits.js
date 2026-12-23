import { icon } from '../icons.js';
import { state, esc, catalogStats, plural } from '../store.js';
import { breadcrumbsHtml } from '../ui.js';

export function creditsPage() {
  const stats = catalogStats();
  const brands = state.catalog?.brands || [];
  const withPhotos = brands
    .map((brand) => ({ brand, models: brand.models.filter((m) => m.photo?.src) }))
    .filter((x) => x.models.length);
  const photoCount = withPhotos.reduce((n, x) => n + x.models.length, 0);
  const brandsWithPhotos = withPhotos.length;

  const brandBlocks = withPhotos.map(({ brand, models }) => `<section class="credits-brand">
      <h2>${esc(brand.name)} <span>${models.length} ${models.length === 1 ? 'фото' : 'фото'}</span></h2>
      <div class="credits-list">
        ${models.map((m) => {
          const p = m.photo;
          const license = p.licenseUrl ? `<a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.license || 'лицензия')}</a>` : esc(p.license || 'свободная лицензия');
          const source = p.source ? `<a href="${esc(p.source)}" target="_blank" rel="noopener noreferrer">${esc(p.sourceLabel || 'источник')}</a>` : esc(p.sourceLabel || '');
          return `<div class="credit-item">
            <strong>${esc(brand.name)} ${esc(m.name)}</strong>
            <span>Автор: ${esc(p.author || 'неизвестен')} · Лицензия: ${license} · Источник: ${source}</span>
            <span>${esc(p.note || 'Фото модели; конкретное поколение может отличаться.')}</span>
          </div>`;
        }).join('')}
      </div>
    </section>`).join('');

  const projectCredits = `<section class="credits-brand">
      <h2>Иллюстрации процесса <span>2 фото</span></h2>
      <div class="credits-list">
        <div class="credit-item"><strong>Мойка автомобиля вручную</strong><span>Автор: Juanacosta84 · Лицензия: <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a> · Источник: <a href="https://commons.wikimedia.org/wiki/File:Mobile_Wash_partner_washing_a_car.jpg" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></span><span>Иллюстрация процесса мойки; не проект студии.</span></div>
        <div class="credit-item"><strong>Обработка кузова автомобиля</strong><span>Автор: AZ Auto Detailing Scottsdale · Лицензия: <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a> · Источник: <a href="https://commons.wikimedia.org/wiki/File:Asset_3.jpg" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></span><span>Иллюстрация процесса полировки; не проект студии.</span></div>
      </div>
    </section>`;

  const html = `
  <div class="doc-page">
    <section class="page-hero" style="padding-bottom:20px">
      <div class="container">
        ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Источники фотографий' }])}
        <span class="eyebrow eyebrow-light" style="margin-top:20px"><span class="eyebrow-line"></span>Открытые лицензии</span>
        <h1>Источники <em>фотографий</em></h1>
        <p class="page-hero-lead">В каталоге и иллюстрациях используются изображения с открытыми лицензиями из Wikimedia Commons и Википедии. Для фотографий указаны автор, лицензия и ссылка на источник. Если проверенного фото модели нет — показываем нейтральный силуэт типа кузова.</p>
        <div class="credits-stats">
          <span class="chip chip-teal">${photoCount} ${plural(photoCount, 'фотография', 'фотографии', 'фотографий')}</span>
          <span class="chip chip-sand">${brandsWithPhotos} ${plural(brandsWithPhotos, 'марка', 'марки', 'марок')} с фото</span>
          <span class="chip chip-sand">${stats.models - photoCount} ${plural(stats.models - photoCount, 'модель', 'модели', 'моделей')} с силуэтом</span>
        </div>
      </div>
    </section>

    <section class="container" style="padding-top:8px">
      <div class="doc-card" style="margin-top:0">
        <div class="credits-legend">
          <div class="credits-legend-item">${icon('info', 18)}<span><b>«Фото модели»</b> — фотография реального автомобиля этой модели из открытого источника. Конкретное поколение или комплектация на фото могут отличаться от выбранного.</span></div>
          <div class="credits-legend-item">${icon('info', 18)}<span><b>Силуэт</b> — нейтральная иллюстрация типа кузова (седан, хэтчбек, универсал, кроссовер, минивэн, купе, пикап). Используется, когда для модели пока нет проверенной фотографии со свободной лицензией.</span></div>
          <div class="credits-legend-item">${icon('shield', 18)}<span><b>Только свободные лицензии:</b> Public Domain, CC0, CC BY, CC BY-SA. Фотографии с Auto.ru, Avito, Drom и других сайтов объявлений не используются. Копии изображений хранятся локально, чтобы не зависеть от доступности источника.</span></div>
          <div class="credits-legend-item">${icon('info', 18)}<span><b>Формат WebP:</b> для быстрой загрузки фотографии каталога уменьшены до 960 px по большей стороне и сохранены в WebP. Автор, лицензия и ссылка на оригинал сохранены.</span></div>
        </div>
      </div>

      ${brandBlocks || `<div class="doc-card"><div class="doc-body"><p>На момент сборки каталога фотографии ещё не подключены — все модели показаны с силуэтами типа кузова. Список источников появится здесь автоматически после загрузки фотографий.</p></div></div>`}
      ${projectCredits}

      ${photoCount ? `<div class="doc-card"><div class="doc-body">
        <h2 style="margin-top:0">Как мы оформляем атрибуцию</h2>
        <p>Для каждой фотографии в каталоге указаны автор, лицензия со ссылкой на её текст и ссылка на страницу файла в Wikimedia Commons. Атрибуция также выводится под фото на странице автомобиля. Если вы автор фотографии и хотите уточнить подпись или убрать изображение — свяжитесь с нами, и мы отреагируем в кратчайший срок.</p>
      </div></div>` : ''}
    </section>
  </div>`;

  return {
    html,
    title: `Источники фотографий — ${state.settings?.brandName || 'Lazur Detail'}`,
    description: 'Список открытых источников и лицензий фотографий автомобилей, использованных в каталоге.',
  };
}
