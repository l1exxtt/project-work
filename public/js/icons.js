const ICONS = {
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 6.8"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  pin: '<path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2.2 2A16 16 0 0 1 3 6.2 2 2 0 0 1 5 4Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  shield: '<path d="M12 3 5 6v5c0 4.4 2.9 8.3 7 10 4.1-1.7 7-5.6 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  sparkle: '<path d="M11 3c.5 4.2 2.2 5.9 6.5 6.5-4.3.6-6 2.3-6.5 6.5-.5-4.2-2.2-5.9-6.5-6.5C8.8 8.9 10.5 7.2 11 3Z"/><path d="M18.5 15.5c.2 1.7.9 2.4 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.1 2.3-.8 2.5-2.5Z"/>',
  drop: '<path d="M12 3s6 6.2 6 11a6 6 0 0 1-12 0c0-4.8 6-11 6-11Z"/><path d="M9.2 14.2a3 3 0 0 0 2.8 2.8"/>',
  seat: '<path d="M8 4h4a3 3 0 0 1 3 3v4H9a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2Z"/><path d="M6 11v4a3 3 0 0 0 3 3h9v-4"/><path d="M9 18v2M16 18v2"/><path d="M8 14h8"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  wave: '<path d="M3 9c2.6-3.2 5.2-3.2 7.8 0s5.2 3.2 7.8 0 2.6-2.2 3-1.8"/><path d="M3 15c2.6-3.2 5.2-3.2 7.8 0s5.2 3.2 7.8 0 2.6-2.2 3-1.8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  car: '<path d="M4 14 6.2 8.5A2 2 0 0 1 8 7h8a2 2 0 0 1 1.8 1.5L20 14"/><path d="M3 14h18v4h-2v1.2a1.3 1.3 0 0 1-2.6 0V18H7.6v1.2a1.3 1.3 0 0 1-2.6 0V18H3v-4Z"/><path d="M6.5 14h11"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 15v2"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M15 8l4 4-4 4M19 12H9"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.1 8.1A7 7 0 0 1 18.7 9M17.9 15.9A7 7 0 0 1 5.3 15"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  wallet: '<path d="M20 12.5V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2"/><path d="M21 11h-5a2 2 0 0 0 0 4h5v-4Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  brush: '<path d="M14.5 4.5 19.5 9.5 9 20H4v-5L14.5 4.5Z"/><path d="m12 7 5 5"/><path d="M4 20h6"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 16V5M7 10l5-5 5 5"/><path d="M5 20h14"/>',
  printer: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8 9h8M8 13h5"/>',
};

export function icon(name, size = 20, extra = '') {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="icon ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function logoMark(size = 44) {
  return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient id="lm-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#52D6CC"/><stop offset="1" stop-color="#1C8C8C"/></linearGradient>
    </defs>
    <rect x="1.5" y="1.5" width="61" height="61" rx="18" fill="#0E1819" stroke="rgba(233,220,200,.18)"/>
    <path d="M11 39.5c7.5-9.5 14.5-9.5 22 0s14.5 9.5 20.5 1.8" fill="none" stroke="url(#lm-g)" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M15 48c5.5-6 11-6 16.5 0s11 6 16 1.2" fill="none" stroke="#E9DCC8" stroke-opacity=".45" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="46" cy="18" r="5" fill="#D6935A"/>
  </svg>`;
}
