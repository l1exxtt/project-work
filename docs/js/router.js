export function navigate(to, options = {}) {
  const clean = String(to || '/').replace(/^\/?/, '/');
  const url = '#' + clean;
  if (options.replace) location.replace(url); else location.hash = clean;
}

function pathRoutePath() {
  let p = location.pathname || '/';
  try { p = decodeURI(p); } catch {}
  p = p.replace(/\/index\.html$/i, '').replace(/\/+$/, '');
  const m = p.match(/^(.*)\/(catalog|prices|booking|zapis|credits|privacy|admin|carsharing)(?:\/(.*))?$/);
  if (!m) return '/';
  const rest = (m[3] || '').replace(/\/+$/, '');
  return '/' + m[2] + (rest ? '/' + rest : '');
}

export function currentLocation() {
  const hash = location.hash || '';
  if (hash.startsWith('#locations') || hash.startsWith('#faq') || hash.startsWith('#before-after') || hash.startsWith('#gallery')) {
    const id = hash.slice(1).split('?')[0];
    return { pathname: '/', search: '', hash: '#' + id };
  }
  if (hash.startsWith('#/')) {
    const raw = hash.slice(1);
    const split = raw.indexOf('?');
    const pathname = split >= 0 ? raw.slice(0, split) : raw;
    const search = split >= 0 ? raw.slice(split) : '';
    return { pathname, search, hash: '' };
  }
  const path = pathRoutePath();
  if (path !== '/') return { pathname: path, search: location.search || '', hash: '' };
  return { pathname: '/', search: '', hash: '' };
}

export function initRouter() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    if (link.target === '_blank' || link.hasAttribute('download') || link.dataset.external !== undefined) return;
    const href = link.getAttribute('href') || '';
    if (href.startsWith('tel:') || href.startsWith('mailto:') || /^https?:/i.test(href)) return;
    if (href.startsWith('#')) {
      if (href.startsWith('#/')) return;
      event.preventDefault();
      const id = href.slice(1).split('?')[0];
      const targetHash = '#/?anchor=' + encodeURIComponent(id);
      if (location.hash !== targetHash) {
        location.hash = targetHash;
        return;
      }
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (href.startsWith('/')) {
      event.preventDefault();
      navigate(href);
      return;
    }
  });
  window.addEventListener('hashchange', () => window.dispatchEvent(new CustomEvent('app:navigate')));
}
