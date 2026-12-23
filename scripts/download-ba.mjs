import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('public/assets/projects');
fs.mkdirSync(dir, { recursive: true });

const images = [
  {
    name: 'mobile-wash-partner-washing-a-car-jpg.jpg',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Mobile_Wash_partner_washing_a_car.jpg/1280px-Mobile_Wash_partner_washing_a_car.jpg',
    author: 'Juanacosta84',
    license: 'CC BY-SA 4.0',
  },
  {
    name: 'asset-3-jpg.jpg',
    url: 'https://upload.wikimedia.org/wikipedia/commons/b/bd/Asset_3.jpg',
    author: 'AZ Auto Detailing Scottsdale',
    license: 'CC BY-SA 3.0',
  },
];

for (const image of images) {
  const response = await fetch(image.url, {
    headers: { 'User-Agent': 'LazurDetailSite/1.0 (open-license image attribution)' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${image.name}: HTTP ${response.status}`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) throw new Error(`${image.name}: not an image (${contentType})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 10000) throw new Error(`${image.name}: file unexpectedly small`);
  fs.writeFileSync(path.join(dir, image.name), bytes);
  console.log(`${image.name}: ${bytes.length} bytes · ${image.author} · ${image.license}`);
}
