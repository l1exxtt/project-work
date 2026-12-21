export function navigate(to, options = {}) {
  const url = new URL(to, window.location.origin);
  const target = url.pathname + url.search + url.hash;
  if (options.replace) history.replaceState({}, '', target);
  else history.pushState({}, '', target);
  window.dispatchEvent(new CustomEvent('app:navigate'));
}

export function currentLocation() {
  return { pathname: window.location.pathname, search: window.location.search, hash: window.location.hash };
}

export function initRouter() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    if (link.target === '_blank' || link.hasAttribute('download') || link.dataset.external !== undefined) return;
    const href = link.getAttribute('href');
    if (!href) return;
    if (href.startsWith('tel:') || href.startsWith('mailto:')) return;
    if (href.startsWith('#')) {
      event.preventDefault();
      const el = document.getElementById(href.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState({}, '', href);
      }
      return;
    }
    let url;
    try { url = new URL(link.href, window.location.origin); } catch { return; }
    if (url.origin !== window.location.origin) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) {
      // Same page anchor (for example /#services while already on /)
      event.preventDefault();
      const el = document.getElementById(url.hash.slice(1));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else { history.pushState({}, '', url.pathname + url.search + url.hash); window.dispatchEvent(new CustomEvent('app:navigate')); }
      return;
    }
    if (url.pathname === window.location.pathname && url.search === window.location.search && !url.hash) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    event.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });

  window.addEventListener('popstate', () => window.dispatchEvent(new CustomEvent('app:navigate')));
}
