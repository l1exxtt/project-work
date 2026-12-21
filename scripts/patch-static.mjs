import fs from 'node:fs';
import path from 'node:path';

const docs = path.resolve('docs');

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.(html|js|css)$/.test(entry.name)) {
      let s = fs.readFileSync(p, 'utf8');
      s = s
        .replace(/(["'(=])\/assets\//g, '$1./assets/')
        .replace(/(["'(=])\/css\//g, '$1./css/')
        .replace(/(["'(=])\/js\//g, '$1./js/')
        .replace(/(["'(=])\/data\//g, '$1./data/')
        .replace(/(["'])\/(?!\/)/g, '$1./#/')
        .replace(/href="\.\/\#\//g, 'href="#/')
        .replace(/href='\.\/\#\//g, "href='#/");
      fs.writeFileSync(p, s);
    }
  }
}
walk(docs);

const index = path.join(docs, 'index.html');
let html = fs.readFileSync(index, 'utf8');
html = html
  .replace(/(?:href|src)=(["'])\/[^"']*\1/g, (m) => m)
  .replace('href="./css/styles.css"', 'href="./css/styles.css"')
  .replace('src="./js/app.js"', 'src="./js/app.js"');
fs.writeFileSync(index, html);
