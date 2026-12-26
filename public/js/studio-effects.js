/* ==========================================================================
   Lazur Detail — studio motion layer
   Vanilla JS: hero studio light, card cursor glow, gallery light scrubber.
   No dependencies. Respects prefers-reduced-motion. Does not touch business
   logic, forms or routing.
   ========================================================================== */

const REDUCED_QUERY = window.matchMedia('(prefers-reduced-motion: reduce)');
const FINE_POINTER_QUERY = window.matchMedia('(hover: hover) and (pointer: fine)');

const CARD_SELECTOR = [
  '.swiss-service-row',
  '.swiss-project-media',
  '.swiss-cs-media',
  '.swiss-cs-city',
  '.cs-card',
  '.cs-tariff',
  '.cs-step',
  '.price-category',
  '.prices-aside-card',
  '.car-cta-card',
  '.service-card',
  '.car-card',
  '.model-card',
  '.brand-card',
  '.booking-card',
  '.booking-summary',
  '.admin-car-card',
  '.admin-login',
  '.swiss-location',
  '.swiss-faq-item',
].join(',');

let globalsReady = false;
let heroCleanup = null;
let dragState = null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/* ---------- hero: scroll/pointer-driven studio softbox ---------- */

function bindHero() {
  if (heroCleanup) {
    heroCleanup();
    heroCleanup = null;
  }
  const hero = document.querySelector('.swiss-hero');
  if (!hero || REDUCED_QUERY.matches) return;

  let targetP = 0;
  let curP = 0;
  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let rafId = 0;
  let visible = true;
  let disposed = false;

  const canHover = () => FINE_POINTER_QUERY.matches;

  function measure() {
    const rect = hero.getBoundingClientRect();
    const height = rect.height || window.innerHeight || 1;
    const distance = Math.max(height * 0.72, window.innerHeight * 0.4, 1);
    targetP = clamp(-rect.top / distance, 0, 1);
  }

  function apply() {
    const ls = 0.62 + curP * 0.8;
    const lx = -96 + curP * 172 + curX * 54;
    const ly = 14 - curP * 36 + curY * 24;
    hero.style.setProperty('--lx', `${lx.toFixed(2)}px`);
    hero.style.setProperty('--ly', `${ly.toFixed(2)}px`);
    hero.style.setProperty('--ls', ls.toFixed(4));
    hero.style.setProperty('--lsi', (1 / ls).toFixed(4));
    hero.style.setProperty('--hero-shift', `${(-curP * 26).toFixed(2)}px`);
    hero.style.setProperty('--shade-fade', (0.96 - curP * 0.34).toFixed(4));
  }

  function tick() {
    rafId = 0;
    if (disposed) return;
    curP += (targetP - curP) * 0.09;
    curX += (targetX - curX) * 0.1;
    curY += (targetY - curY) * 0.1;
    if (Math.abs(targetP - curP) < 0.0006) curP = targetP;
    if (Math.abs(targetX - curX) < 0.002) curX = targetX;
    if (Math.abs(targetY - curY) < 0.002) curY = targetY;
    apply();
    const moving = curP !== targetP || curX !== targetX || curY !== targetY;
    if (moving && visible && !disposed) rafId = requestAnimationFrame(tick);
  }

  function kick() {
    if (disposed || !visible) return;
    measure();
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function onPointerMove(event) {
    if (!canHover() || event.pointerType === 'touch') return;
    const rect = hero.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    targetX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    targetY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    kick();
  }

  function onPointerLeave() {
    targetX = 0;
    targetY = 0;
    kick();
  }

  function onScrollOrResize() {
    measure();
    if (!rafId && visible && !disposed) rafId = requestAnimationFrame(tick);
  }

  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      const entry = entries[0];
      visible = !!entry?.isIntersecting;
      if (visible) {
        kick();
      } else if (!disposed) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
        measure();
        curP = targetP;
        curX = targetX;
        curY = targetY;
        apply();
      }
    }, { threshold: 0 })
    : null;

  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });
  hero.addEventListener('pointermove', onPointerMove, { passive: true });
  hero.addEventListener('pointerleave', onPointerLeave, { passive: true });
  if (observer) observer.observe(hero);

  measure();
  curP = targetP;
  apply();

  heroCleanup = () => {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    if (observer) observer.disconnect();
    window.removeEventListener('scroll', onScrollOrResize);
    window.removeEventListener('resize', onScrollOrResize);
    hero.removeEventListener('pointermove', onPointerMove);
    hero.removeEventListener('pointerleave', onPointerLeave);
    for (const name of ['--lx', '--ly', '--ls', '--lsi', '--hero-shift', '--shade-fade']) {
      hero.style.removeProperty(name);
    }
  };
}

/* ---------- gallery: studio-light scrubber ---------- */

function hydrateScrubbers(root = document) {
  root.querySelectorAll('.swiss-project-media').forEach((media) => {
    if (media.dataset.scrubReady === '1') return;
    const baseImg = media.querySelector('.car-media img');
    const src = baseImg?.getAttribute('src');
    if (!baseImg || !src) return;
    media.dataset.scrubReady = '1';
    media.style.setProperty('--scrub', '58%');

    const overlay = document.createElement('span');
    overlay.className = 'studio-scrub';
    overlay.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.setAttribute('src', src);
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    img.draggable = false;
    overlay.appendChild(img);

    const line = document.createElement('span');
    line.className = 'studio-scrub-line';
    line.setAttribute('aria-hidden', 'true');

    media.appendChild(overlay);
    media.appendChild(line);
  });
}

function setScrub(media, clientX) {
  const rect = media.getBoundingClientRect();
  if (rect.width <= 0) return;
  const pct = clamp(((clientX - rect.left) / rect.width) * 100, 3, 97);
  media.style.setProperty('--scrub', `${pct.toFixed(2)}%`);
}

function endDrag(event) {
  if (!dragState) return;
  if (event && event.pointerId !== dragState.id) return;
  const { media, id, moved } = dragState;
  dragState = null;
  media.classList.remove('is-dragging');
  try {
    if (media.hasPointerCapture?.(id)) media.releasePointerCapture(id);
  } catch { /* ignore */ }
  if (moved) {
    const link = media.closest('.swiss-project');
    if (link) {
      link.dataset.scrubClick = '1';
      window.setTimeout(() => { delete link.dataset.scrubClick; }, 60);
    }
  }
}

function initGlobals() {
  if (globalsReady) return;
  globalsReady = true;

  /* card spotlight follows the cursor */
  let pendingCard = null;
  let cardRaf = 0;
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const card = event.target.closest?.(CARD_SELECTOR);
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pendingCard = {
      card,
      x: clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100),
      y: clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100),
    };
    if (!cardRaf) {
      cardRaf = requestAnimationFrame(() => {
        cardRaf = 0;
        if (!pendingCard || !pendingCard.card.isConnected) return;
        pendingCard.card.style.setProperty('--mx', `${pendingCard.x.toFixed(1)}%`);
        pendingCard.card.style.setProperty('--my', `${pendingCard.y.toFixed(1)}%`);
      });
    }
  }, { passive: true });

  /* scrubber drag (mouse, pen, touch) */
  document.addEventListener('pointerdown', (event) => {
    if (REDUCED_QUERY.matches) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const media = event.target.closest?.('.swiss-project-media');
    if (!media || media.dataset.scrubReady !== '1') return;
    if (dragState) endDrag();
    dragState = {
      media,
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    media.classList.add('is-dragging');
    try { media.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    setScrub(media, event.clientX);
  });

  document.addEventListener('pointermove', (event) => {
    if (!dragState || event.pointerId !== dragState.id) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (!dragState.moved && Math.hypot(dx, dy) > 4) dragState.moved = true;
    if (!dragState.moved) return;
    setScrub(dragState.media, event.clientX);
    if (event.cancelable) event.preventDefault();
  }, { passive: false });

  document.addEventListener('dragstart', (event) => {
    if (event.target.closest?.('.swiss-project-media')) event.preventDefault();
  });

  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  /* dragging the light must not navigate to the car page */
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('.swiss-project');
    if (!link || link.dataset.scrubClick !== '1') return;
    delete link.dataset.scrubClick;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  REDUCED_QUERY.addEventListener?.('change', () => {
    bindHero();
  });
}

export function initStudioEffects() {
  initGlobals();
}

export function refreshStudioEffects() {
  bindHero();
  hydrateScrubbers(document.getElementById('main') || document);
}
