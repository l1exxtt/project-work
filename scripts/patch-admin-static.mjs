import fs from 'node:fs';

const file = 'docs/js/pages/admin.js';
let s = fs.readFileSync(file, 'utf8');

const start = s.indexOf('async function doLogin(passcode)');
if (start >= 0) {
  const end = s.indexOf('\nasync function loadBookings', start);
  if (end >= 0) {
    const staticBlock = `async function doLogin(passcode) {
  const errEl = rootEl?.querySelector('#login-error');
  const btn = rootEl?.querySelector('#login-submit');
  if (passcode !== 'lazur05') {
    adminState.loginError = 'На статической GitHub-версии локальный вход доступен кодом lazur05.';
    if (errEl) { errEl.textContent = adminState.loginError; errEl.hidden = false; }
    if (btn) { btn.disabled = false; btn.innerHTML = 'Войти'; }
    return;
  }
  setToken('static-local-admin');
  adminState.loginError = '';
  adminState.bookings = loadStaticBookings();
  state.admin.tab = 'bookings';
  adminState.filter = 'all';
  render();
}

function loadStaticBookings() {
  const result = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith('lazur_static_booking_')) {
        const booking = JSON.parse(localStorage.getItem(key));
        if (booking) result.push(booking);
      }
    }
  } catch {}
  return result.sort((a, b) => String(b.id).localeCompare(String(a.id)));
}

`;
    s = s.slice(0, start) + staticBlock + s.slice(end + 1);
  }
}

s = s.replaceAll("/api/admin/bookings", "./static-bookings.json");
s = s.replaceAll("/api/admin/login", "./static-login");
s = s.replaceAll("/api/admin/logout", "./static-logout");
s = s.replaceAll("/api/admin/prices", "./static-prices");
s = s.replaceAll("/api/admin/settings", "./static-settings");

fs.writeFileSync(file, s);
