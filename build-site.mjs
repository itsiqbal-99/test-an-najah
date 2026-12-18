import { readFile, writeFile, mkdir, copyFile, rm } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, 'dist');
const origin = 'https://annajahbatam.id';
let html = await readFile(join(root, 'an-najah-4.html'), 'utf8');
html = html.replaceAll('https://annajahbatam.id', origin);
// Cache-bust only the changed CSS and JS, while keeping the editor source readable.
for (const file of ['assets/an-najah-v2.css', 'assets/an-najah-v2.js']) {
  const bytes = await readFile(join(root, file));
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  html = html.replaceAll(new RegExp(file.replaceAll('.', '\\.') + '(?:\\?v=[^"\\s]+)?', 'g'), `${file}?v=${version}`);
}
const pattern = /\bassets\/[a-zA-Z0-9_./-]+\.(?:png|jpe?g|webp|avif|svg|css|js|mp4|woff2?|ico|txt)\b/gi;
const assets = new Set(html.match(pattern) || []);
for (const asset of assets) {
  if (asset.split('/').includes('..')) throw new Error(`Unsafe path: ${asset}`);
  if (/\.(css|js)$/i.test(asset)) {
    const text = await readFile(join(root, asset), 'utf8');
    for (const path of text.match(pattern) || []) assets.add(path);
  }
}
assets.add('assets/TABLER-LICENSE.txt');
// The source uses local paths for its offline editor; public metadata uses canonical URLs.
html = html.replace(/(<meta property="og:image" content=")(assets\/[^\"]+)/, `$1${origin}/$2`);
const socialImage = html.match(/<meta property="og:image" content="([^"]+)"/);
if (!socialImage) throw new Error('Missing Open Graph image metadata');
html = html.replace('</head>', `    <link rel="canonical" href="${origin}/" />\n    <meta property="og:url" content="${origin}/" />\n    <meta name="twitter:card" content="summary_large_image" />\n    <meta name="twitter:image" content="${socialImage[1]}" />\n  </head>`);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const asset of assets) {
  const dest = join(output, asset);
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(join(root, asset), dest);
}
await writeFile(join(output, 'index.html'), html);
await writeFile(join(output, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n/assets/*\n  Cache-Control: public, max-age=86400, must-revalidate\n/\n  Cache-Control: public, max-age=0, must-revalidate\n/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n`);
await writeFile(join(output, '_redirects'), '/an-najah-4.html / 301\n');
await writeFile(join(output, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>\n`);
console.log(`dist ready: ${assets.size} assets`);
