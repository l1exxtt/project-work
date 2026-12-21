import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'public', 'assets', 'placeholders');
fs.mkdirSync(outDir, { recursive: true });

const cars = {
  sedan: {
    label: 'Седан',
    body: 'M68 340 C66 318 86 305 116 300 L214 290 C244 284 264 260 290 234 C306 218 326 212 356 212 L452 212 C486 212 510 226 534 252 L566 286 L676 298 C710 304 732 317 732 340 L732 358 L68 358 Z',
    wheels: [214, 594], r: 51, well: 60, cy: 342,
    windows: [
      'M244 286 C264 254 294 228 334 226 L388 226 L388 286 Z',
      'M402 226 L454 226 C482 230 502 246 522 268 L538 286 L402 286 Z',
    ],
  },
  hatchback: {
    label: 'Хэтчбек',
    body: 'M74 340 C72 316 92 304 122 299 L214 289 C240 283 262 258 288 232 C304 217 324 211 354 211 L486 211 C528 213 556 244 590 292 L686 302 C716 308 730 320 730 340 L730 358 L74 358 Z',
    wheels: [212, 600], r: 51, well: 60, cy: 342,
    windows: [
      'M244 286 C264 254 294 228 334 224 L388 224 L388 286 Z',
      'M402 224 L472 224 C506 228 532 252 558 286 L402 286 Z',
    ],
  },
  wagon: {
    label: 'Универсал',
    body: 'M70 340 C68 316 88 303 116 298 L210 288 C238 282 260 256 286 230 C302 214 324 208 354 208 L544 208 C608 210 652 248 678 296 L700 302 C720 308 730 320 730 340 L730 358 L70 358 Z',
    wheels: [210, 602], r: 51, well: 60, cy: 342,
    windows: [
      'M242 284 C262 252 292 226 332 222 L386 222 L386 284 Z',
      'M400 222 L470 222 L470 284 L400 284 Z',
      'M484 222 L548 222 C578 224 602 240 620 268 L630 284 L484 284 Z',
    ],
  },
  suv: {
    label: 'Кроссовер / внедорожник',
    body: 'M66 330 C64 304 84 288 116 280 L218 268 C248 260 268 238 294 204 C312 180 336 168 372 166 L508 166 C548 168 578 188 604 226 L640 266 L688 276 C718 284 732 300 732 326 L732 350 L66 350 Z',
    wheels: [216, 600], r: 56, well: 66, cy: 334,
    windows: [
      'M246 270 C268 236 300 200 342 190 L392 190 L392 270 Z',
      'M408 190 L456 190 L456 270 L408 270 Z',
      'M472 190 L516 190 C548 194 574 218 598 254 L616 270 L472 270 Z',
    ],
  },
  minivan: {
    label: 'Минивэн',
    body: 'M68 330 C66 302 84 282 118 270 L214 236 C256 212 306 184 370 182 L534 182 C586 184 622 210 650 262 L686 278 C718 286 732 300 732 326 L732 352 L68 352 Z',
    wheels: [214, 604], r: 54, well: 64, cy: 336,
    windows: [
      'M250 252 C282 224 332 198 382 198 L438 198 L438 262 L224 268 Z',
      'M454 198 L526 198 L526 262 L454 262 Z',
      'M542 198 L572 198 C604 204 628 228 648 264 L660 276 L542 268 Z',
    ],
  },
  coupe: {
    label: 'Купе',
    body: 'M66 342 C66 320 86 307 118 302 L260 290 C292 284 318 260 350 244 C376 232 414 230 452 238 C496 248 534 268 574 290 L680 302 C712 308 732 320 732 342 L732 358 L66 358 Z',
    wheels: [214, 598], r: 52, well: 61, cy: 342,
    windows: [
      'M292 286 C316 264 344 244 378 242 L412 242 L412 286 Z',
      'M426 242 C456 246 490 262 526 286 L426 286 Z',
    ],
  },
  pickup: {
    label: 'Пикап',
    body: 'M68 330 C66 306 84 290 116 282 L220 270 C250 262 270 240 294 208 C312 186 336 174 372 172 L446 172 C480 174 504 192 522 228 L544 270 L706 278 C724 282 734 296 734 318 L734 352 L68 352 Z',
    wheels: [216, 612], r: 55, well: 65, cy: 336,
    windows: [
      'M248 272 C268 240 300 202 342 196 L388 196 L388 272 Z',
      'M404 196 L444 196 C470 200 492 224 510 256 L522 270 L404 270 Z',
    ],
    extra: 'M548 272 L704 280 M560 280 L560 344 M704 286 L704 344',
  },
};

const types = ['sedan', 'hatchback', 'wagon', 'suv', 'minivan', 'coupe', 'pickup'];

for (const type of types) {
  const c = cars[type];
  const [wx1, wx2] = c.wheels;
  const windows = c.windows.map((d) => `<path d="${d}" fill="#CDE7E2" opacity=".5"/>`).join('\n    ');
  const extra = c.extra ? `<path d="${c.extra}" fill="none" stroke="#0B1112" stroke-opacity=".45" stroke-width="3"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" role="img" aria-label="${c.label}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#DDE8E4"/>
      <stop offset=".55" stop-color="#E9E4D8"/>
      <stop offset="1" stop-color="#D6DCD5"/>
    </linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#263C3E"/>
      <stop offset=".55" stop-color="#142224"/>
      <stop offset="1" stop-color="#0B1112"/>
    </linearGradient>
    <linearGradient id="glow" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#52D6CC" stop-opacity=".55"/>
      <stop offset="1" stop-color="#52D6CC" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="halo" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#27B3AA" stop-opacity=".28"/>
      <stop offset="1" stop-color="#27B3AA" stop-opacity="0"/>
    </radialGradient>
    <mask id="wheelCut">
      <rect width="800" height="500" fill="#fff"/>
      <circle cx="${wx1}" cy="${c.cy}" r="${c.well}" fill="#000"/>
      <circle cx="${wx2}" cy="${c.cy}" r="${c.well}" fill="#000"/>
    </mask>
    <filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  <ellipse cx="560" cy="250" rx="300" ry="180" fill="url(#halo)" filter="url(#blur)"/>
  <text x="748" y="140" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="158" fill="#0B1112" opacity=".055">05</text>
  <path d="M0 408 C170 384 300 430 470 406 C610 386 710 402 800 392 L800 500 L0 500 Z" fill="#0B1112" opacity=".06"/>
  <ellipse cx="400" cy="404" rx="326" ry="14" fill="#0B1112" opacity=".22" filter="url(#blur)"/>
  <g mask="url(#wheelCut)">
    <path d="${c.body}" fill="url(#body)"/>
    <path d="M88 334 C210 318 360 312 720 324" fill="none" stroke="url(#glow)" stroke-width="5" stroke-linecap="round"/>
    ${windows}
    <path d="M120 316 L704 308" fill="none" stroke="#E9DCC8" stroke-opacity=".22" stroke-width="2"/>
  </g>
  ${extra}
  ${[wx1, wx2].map((wx) => `
  <g>
    <circle cx="${wx}" cy="${c.cy}" r="${c.r}" fill="#0B1112"/>
    <circle cx="${wx}" cy="${c.cy}" r="${Math.round(c.r * 0.7)}" fill="#1E2D2F" stroke="#D6935A" stroke-opacity=".85" stroke-width="3"/>
    ${Array.from({ length: 5 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      return `<line x1="${wx}" y1="${c.cy}" x2="${(wx + Math.cos(a) * c.r * 0.62).toFixed(1)}" y2="${(c.cy + Math.sin(a) * c.r * 0.62).toFixed(1)}" stroke="#E9DCC8" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>`;
    }).join('')}
    <circle cx="${wx}" cy="${c.cy}" r="7" fill="#D6935A"/>
  </g>`).join('')}
  <text x="40" y="464" font-family="Arial, Helvetica, sans-serif" font-size="13" letter-spacing="3.5" fill="#0B1112" opacity=".45">LAZUR DETAIL · ${c.label.toUpperCase()}</text>
  <rect x="684" y="449" width="76" height="22" rx="11" fill="#0B1112" opacity=".08"/>
  <text x="722" y="465" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="1.5" fill="#0B1112" opacity=".55">ФОТО СКОРО</text>
</svg>
`;
  fs.writeFileSync(path.join(outDir, `${type}.svg`), svg);
}
console.log('Placeholders written:', types.join(', '));
