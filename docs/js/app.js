import { state, loadCore } from './store.js';
import { initRouter, currentLocation } from './router.js';
import {
  headerHtml, footerHtml, closeMobileMenu, toggleMobileMenu, initDefaultPickers,
} from './ui.js';
import { homePage } from './pages/home.js';
import { pricesPage } from './pages/prices.js';
import { catalogPage } from './pages/catalog.js';
import { carPage } from './pages/car.js';
import { bookingPage } from './pages/booking.js';
import { carsharingPage } from './pages/carsharing.js';
import { adminPage } from './pages/admin.js';
import { creditsPage } from './pages/credits.js';
import { privacyPage } from './pages/privacy.js';
import { icon } from './icons.js';
import { esc } from './store.js';
import { initHeroLaser } from './hero-laser.js';

const app = document.getElementById('app');
let revealObserver = null;

function notFoundPage() {
  const brand = state.settings?.brandName || 'Lazur Detail';
  return {
    html: `<section class="notfound">
      <div class="container">
        <div class="notfound-code">404</div>
        <h1>Такой страницы нет</h1>
        <p>Возможно, ссылка устарела или в адресе опечатка. Загляните в каталог автомобилей или посмотрите услуги и цены.</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">
          <a class="btn btn-primary" href="#/">На главную ${icon('arrowRight', 17)}</a>
          <a class="btn btn-ghost" href="#/catalog">Каталог авто</a>
          <a class="btn btn-ghost" href="#/prices">Услуги и цены</a>
        </div>
      </div>
    </section>`,
    title: `Страница не найдена — ${brand}`,
    description: 'Страница не найдена.',
  };
}

function resolveRoute(pathname) {
  const segs = pathname.split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  if (!segs.length) return { type: 'home' };
  const head = segs[0];
  if (head === 'prices') return segs.length === 1 ? { type: 'prices' } : { type: 'notfound' };
  if (head === 'catalog') {
    if (segs.length === 1) return { type: 'catalog' };
    if (segs.length <= 4) return { type: 'car', brandId: segs[1], modelId: segs[2] || '', genId: segs[3] || '' };
    return { type: 'notfound' };
  }
  if (head === 'booking' || head === 'zapis') return segs.length === 1 ? { type: 'booking' } : { type: 'notfound' };
  if (head === 'carsharing' && segs.length === 1) return { type: 'carsharing' };
  if (head === 'admin' && segs.length === 1) return { type: 'admin' };
  if (head === 'credits' && segs.length === 1) return { type: 'credits' };
  if (head === 'privacy' && segs.length === 1) return { type: 'privacy' };
  return { type: 'notfound' };
}

function setMeta(name, content) {
  if (!content) return;
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function renderHeader(pathname) {
  const host = document.getElementById('chrome-header');
  if (host) host.innerHTML = headerHtml(pathname);
  onScroll();
}

function renderFooter() {
  const host = document.getElementById('chrome-footer');
  if (host) host.innerHTML = footerHtml();
}

function onScroll() {
  const header = document.getElementById('site-header');
  if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  const bar = document.getElementById('scroll-progress-bar');
  if (bar) {
    const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    bar.style.width = `${Math.min(window.scrollY / max * 100, 100)}%`;
  }
}

function refreshReveals() {
  if (!revealObserver) {
    app.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => el.classList.add('is-visible'));
    return;
  }
  app.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => revealObserver.observe(el));
}

function initReveal() {
  if (!('IntersectionObserver' in window)) return;
  revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.classList?.contains('reveal') && !node.classList.contains('is-visible')) revealObserver.observe(node);
        node.querySelectorAll?.('.reveal:not(.is-visible)').forEach((el) => revealObserver.observe(el));
      }
    }
  });
  mo.observe(app, { childList: true, subtree: true });
}

function scrollToHash(hash) {
  if (!hash) return;
  const id = hash.slice(1);
  if (!id) return;
  const el = document.getElementById(id);
  if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function render() {
  const loc = currentLocation();
  const route = resolveRoute(loc.pathname);
  closeMobileMenu();
  renderHeader(loc.pathname);

  let page = null;
  try {
    if (route.type === 'home') page = homePage();
    else if (route.type === 'prices') page = pricesPage();
    else if (route.type === 'catalog') page = catalogPage();
    else if (route.type === 'car') page = carPage(route);
    else if (route.type === 'booking') page = bookingPage();
    else if (route.type === 'carsharing') page = carsharingPage();
    else if (route.type === 'admin') page = adminPage();
    else if (route.type === 'credits') page = creditsPage();
    else if (route.type === 'privacy') page = privacyPage();
  } catch (err) {
    console.error('Ошибка отрисовки страницы:', err);
    page = null;
  }
  if (!page) page = notFoundPage();

  const main = document.getElementById('main');
  if (!main) return;
  main.innerHTML = page.html;
  if (page.title) document.title = page.title;
  setMeta('description', page.description);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle && page.title) ogTitle.setAttribute('content', page.title);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc && page.description) ogDesc.setAttribute('content', page.description);

  if (typeof page.mount === 'function') {
    try { page.mount(main); } catch (err) { console.error('Ошибка инициализации страницы:', err); }
  }
  initDefaultPickers(main);
  renderFooter();
  refreshReveals();
  if (loc.pathname === '/' || loc.pathname === '') {
    requestAnimationFrame(() => initHeroLaser());
  }

  if (loc.hash) scrollToHash(loc.hash);
  else if (loc.search.startsWith('?anchor=')) {
    const anchor = decodeURIComponent(loc.search.slice(8));
    requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  } else window.scrollTo({ top: 0, left: 0 });
  onScroll();
}

function globalClick(event) {
  const btn = event.target.closest('[data-action]');
  if (btn) {
    if (btn.dataset.action === 'toggle-menu') { toggleMobileMenu(); return; }
    if (btn.dataset.action === 'close-menu') { closeMobileMenu(); return; }
  }
  if (event.target.closest('#mobile-menu a')) closeMobileMenu();
}

async function boot() {
  try {
    await loadCore();
  } catch (err) {
    console.error('Не удалось загрузить данные сайта:', err);
    app.innerHTML = `<div class="loading-wrap" style="min-height:100vh;padding:24px;text-align:center">
      <strong style="font-family:var(--font-display);font-size:20px;color:var(--text)">Не удалось загрузить сайт</strong>
      <span>Проверьте соединение с сервером и обновите страницу.</span>
      <button class="btn btn-primary btn-sm" type="button" onclick="location.reload()">Обновить</button>
    </div>`;
    return;
  }

  // Keep global error handler quiet for aborted fetches.
  app.innerHTML = `<div id="chrome-header"></div><main id="main"></main><div id="chrome-footer"></div>`;

  initRouter();
  window.addEventListener('app:navigate', render);
  window.addEventListener('app:settings-changed', () => {
    renderHeader(currentLocation().pathname);
    renderFooter();
  });
  document.addEventListener('click', globalClick);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMobileMenu();
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  initReveal();
  initPremiumEffects();
  if (document.querySelector('.hero')) initHeroLaser();
  render();
}

function initPremiumEffects() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (!document.getElementById('cursor-glow')) {
    const glow = document.createElement('div');
    glow.id = 'cursor-glow';
    document.body.appendChild(glow);
  }
  const glow = document.getElementById('cursor-glow');
  let rx = 0, ry = 0, gx = 0, gy = 0;
  document.addEventListener('mousemove', (event) => {
    rx = event.clientX; ry = event.clientY;
    document.body.classList.add('pointer-ready');
  }, { passive: true });
  document.addEventListener('mouseleave', () => document.body.classList.remove('pointer-ready'));
  function glowLoop() {
    gx += (rx - gx) * 0.14;
    gy += (ry - gy) * 0.14;
    glow.style.left = `${gx}px`;
    glow.style.top = `${gy}px`;
    requestAnimationFrame(glowLoop);
  }
  glowLoop();

  const mo = new MutationObserver(() => {
    app.querySelectorAll('.car-card, .service-card, .bento-card, .model-card, .brand-card, .location-card').forEach((card) => {
      if (card.dataset.tiltReady) return;
      card.dataset.tiltReady = '1';
      card.addEventListener('pointermove', (event) => {
        const r = card.getBoundingClientRect();
        const px = (event.clientX - r.left) / r.width;
        const py = (event.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${Math.round(px * 100)}%`);
        card.style.setProperty('--my', `${Math.round(py * 100)}%`);
        const tx = (py - 0.5) * -4;
        const ty = (px - 0.5) * 5;
        card.style.transform = `perspective(900px) rotateX(${tx}deg) rotateY(${ty}deg) translateY(-3px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  });
  mo.observe(app, { childList: true, subtree: true });
}

boot();