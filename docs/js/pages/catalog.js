import { icon } from '../icons.js';
import {
  state, esc, catalogStats, brandMonogram, modelsWord, gensWord, plural,
} from '../store.js';
import { breadcrumbsHtml, carPickerHtml, emptyState } from '../ui.js';

function normalize(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/gi, ' ').trim();
}

function brandMatches(brand, query) {
  if (!query) return { brandMatch: true, matchedModels: [] };
  const q = normalize(query);
  const tokens = q.split(/\s+/).filter(Boolean);
  const brandName = normalize(brand.name);
  const brandMatch = tokens.every((t) => brandName.includes(t));
  const matchedModels = brand.models.filter((m) => {
    const mn = normalize(`${brand.name} ${m.name}`);
    return tokens.every((t) => mn.includes(t) || brandName.includes(t));
  });
  return { brandMatch, matchedModels };
}

function brandCardHtml(brand, matchedModels = []) {
  const modelCount = brand.models.length;
  const genCount = brand.models.reduce((n, m) => n + m.generations.length, 0);
  const matchedNames = matchedModels.filter((m) => !normalize(brand.name).includes(normalize(m.name))).map((m) => m.name);
  const extra = matchedNames.length ? `<div class="brand-card-match">${esc(matchedNames.slice(0, 3).join(', '))}${matchedNames.length > 3 ? ` +${matchedNames.length - 3}` : ''}</div>` : '';
  return `<a class="brand-card" href="#/catalog/${esc(brand.id)}" data-brand-card>
    ${brand.tier === 1 ? '<span class="chip chip-tier">популярная</span>' : ''}
    <span class="brand-mono">${esc(brandMonogram(brand.name))}</span>
    <span class="brand-card-name">${esc(brand.name)}</span>
    ${extra}
    <span class="brand-card-meta"><span>${esc(modelsWord(modelCount))}</span>${icon('arrowUpRight', 16)}</span>
  </a>`;
}

function brandsHtml(query = '') {
  const brands = state.catalog?.brands || [];
  const trimmed = query.trim();
  if (!trimmed) {
    const popular = brands.filter((b) => b.tier === 1);
    const others = brands.filter((b) => b.tier !== 1);
    return `
      <div class="catalog-section-title"><h2>Популярные марки</h2><span>${popular.length} марок</span></div>
      <div class="brands-grid">${popular.map((b) => brandCardHtml(b)).join('')}</div>
      <div class="catalog-section-title" style="margin-top:34px"><h2>Все марки</h2><span>${others.length} марок</span></div>
      <div class="brands-grid">${others.map((b) => brandCardHtml(b)).join('')}</div>`;
  }
  const results = [];
  for (const brand of brands) {
    const { brandMatch, matchedModels } = brandMatches(brand, trimmed);
    if (brandMatch) results.push({ brand, matchedModels: [] });
    else if (matchedModels.length) results.push({ brand, matchedModels });
  }
  if (!results.length) {
    return emptyState({
      iconName: 'search',
      title: 'Ничего не нашлось',
      text: `Мы не нашли «${trimmed}» в каталоге. Попробуйте другое название или выберите авто вручную при записи.`,
      actionHtml: `<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:16px"><button class="btn btn-outline btn-sm" type="button" data-action="clear-search">Сбросить поиск</button><a class="btn btn-primary btn-sm" href="#/booking">Записаться с другим авто</a></div>`,
    });
  }
  return `
    <div class="catalog-section-title"><h2>Результаты поиска</h2><span>${results.length} ${plural(results.length, 'марка', 'марки', 'марок')}</span></div>
    <div class="brands-grid">${results.map(({ brand, matchedModels }) => brandCardHtml(brand, matchedModels)).join('')}</div>`;
}

export function catalogPage() {
  const stats = catalogStats();
  const html = `
  <section class="page-hero">
    <div class="container">
      ${breadcrumbsHtml([{ label: 'Главная', href: '/' }, { label: 'Каталог автомобилей' }])}
      <div class="hero-grid" style="margin-top:18px">
        <div>
          <span class="eyebrow eyebrow-light"><span class="eyebrow-line"></span>Каталог · ${stats.brands} марок</span>
          <h1>Найдите свой автомобиль — <em>увидите свои цены</em></h1>
          <p class="page-hero-lead">${stats.brands} марок, ${stats.models} ${plural(stats.models, 'модель', 'модели', 'моделей')} и ${stats.generations} ${plural(stats.generations, 'поколение', 'поколения', 'поколений')}. Выберите марку, модель и поколение: класс автомобиля определится автоматически, а цены на детейлинг — сразу.</p>
        </div>
        <div class="hero-picker-wrap" style="justify-self:stretch;max-width:none">
          ${carPickerHtml({
            title: 'Быстрый подбор',
            text: 'Марка → модель → поколение',
            button: 'Показать цены',
          })}
        </div>
      </div>
    </div>
  </section>

  <section class="section" style="padding-top:36px">
    <div class="container">
      <div class="catalog-toolbar">
        <div class="search-box">
          ${icon('search', 19)}
          <input type="search" id="catalog-search" placeholder="Марка или модель — например, Camry" aria-label="Поиск по каталогу" autocomplete="off">
          <button class="search-clear" type="button" data-action="clear-search" aria-label="Очистить поиск" hidden>${icon('close', 18)}</button>
        </div>
        <div class="catalog-stats-line">В каталоге: <strong>${stats.brands} ${plural(stats.brands, 'марка', 'марки', 'марок')}</strong> · <strong>${stats.models} ${plural(stats.models, 'модель', 'модели', 'моделей')}</strong> · <strong>${stats.generations} ${plural(stats.generations, 'поколение', 'поколения', 'поколений')}</strong></div>
      </div>
      <div id="catalog-results">${brandsHtml('')}</div>
      <div class="catalog-note" style="margin-top:34px">
        <span>${icon('info', 18)} Нет вашей марки или модели? Каталог постоянно пополняется — при записи выберите «Другое авто» и укажите название: мастер подберёт услуги и класс вручную.</span>
        <a class="text-link" href="#/booking" style="color:var(--teal)">Записаться с другим авто ${icon('arrowRight', 17)}</a>
      </div>
    </div>
  </section>`;

  function mount(root) {
    const input = root.querySelector('#catalog-search');
    const results = root.querySelector('#catalog-results');
    const clearBtn = root.querySelector('.search-clear');
    if (!input || !results) return;
    const apply = () => {
      const q = input.value;
      results.innerHTML = brandsHtml(q);
      if (clearBtn) clearBtn.hidden = !q;
    };
    input.addEventListener('input', apply);
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        input.value = '';
        apply();
        input.focus();
      });
    }
    results.addEventListener('click', (event) => {
      const clear = event.target.closest('[data-action="clear-search"]');
      if (!clear) return;
      input.value = '';
      apply();
      input.focus();
    });
  }

  return {
    html,
    title: `Каталог автомобилей — подбор цен на детейлинг | ${state.settings?.brandName || 'Lazur Detail'}`,
    description: 'Выберите марку, модель и поколение автомобиля — покажем цены на детейлинг для вашего класса авто. 50 марок в каталоге.',
    mount,
  };
}
