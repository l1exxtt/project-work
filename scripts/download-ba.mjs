import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('public/assets/projects');
fs.mkdirSync(dir, { recursive: true });

const pairs = [
  {
    name: 'paint-polish-before.jpg',
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6a/2008_Ford_Focus_%28LR%29_Titanium_sedan_%282015-07-06%29_01.jpg/1280px-2008_Ford_Focus_%28LR%29_Titanium_sedan_%282015-07-06%29_01.jpg',
  },
  {
    name: 'paint-polish-after.jpg',
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/2015_Ford_Focus_Titanium_sedan_%28LF%29_%282016-01-07%29_01.jpg/1280px-2015_Ford_Focus_Titanium_sedan_%28LF%29_%282016-01-07%29_01.jpg',
  },
];

for (const item of pairs) {
  try {
    const r = await fetch(item.url, { headers: { 'User-Agent': 'LazurDetailSite/1.0' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(path.join(dir, item.name), buf);
    console.log(`${item.name}: ${buf.length} bytes`);
  } catch (err) {
    console.log(`${item.name}: ${err.message}`);
  }
}
