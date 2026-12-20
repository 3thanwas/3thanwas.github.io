// Run from any working directory. The generated pages deploy straight from main.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { esc as e, ic, engraving } from '../assets/art.js';
import { party } from '../assets/model.js';
import { guideThemes } from '../assets/themes.js';
import { overview, buildReader, missingPage } from './reader.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const origin = 'https://3thanwas.github.io';
const read = (f) => readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read('source/' + f + '.json'));
const hash = (source) => createHash('sha256').update(source).digest('hex').slice(0, 12);
const write = (file, text) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text.trimEnd() + '\n');
};
const data = json('guide');
data.characters = data.roster.map((id) => json('characters/' + id));
delete data.roster;
const chars = party(data);
const builds = chars.flatMap((c) => c.builds);
for (const key of ['path', 'id'])
  assert.equal(builds.length, new Set(builds.map((b) => b[key])).size, 'Duplicate build ' + key);
assert(
  builds.every((b) => /^\/builds\/[a-z0-9-]+\/[a-z0-9-]+\/$/.test(b.path)),
  'Invalid build path',
);
const bundle = JSON.stringify(data);
write('assets/guide.json', bundle);
const base = guideThemes.entries[0];
const paletteCSS = (palette, i) => {
  const colors = Object.entries(guideThemes.compile(palette))
    .map(([k, v]) => '  ' + k + ': ' + v + ';')
    .join('\n');
  const rule = i ? ':root[data-theme="' + palette.id + '"]' : ':root';
  const mode = guideThemes.isLight(palette) ? 'light' : 'dark';
  return rule + ' {\n  color-scheme: ' + mode + ';\n' + colors + '\n}';
};
const defaults = paletteCSS(base, 0);
write(
  'assets/defaults.css',
  '/* Generated from themes.js for first paint and the reading guide. */\n' +
    guideThemes.entries.map(paletteCSS).join('\n'),
);
const semantic = read('assets/guide.css').match(/:root \{[^}]+\}/)[0];
const drawing = engraving
  .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="700" height="220" ')
  .replace('<defs>', '<style>' + defaults + semantic + '</style><defs>')
  .replace(/(\d+\.\d{2})\d+/g, '$1');
write('assets/mountains.svg', drawing);
write(
  'assets/die.svg',
  ic('die').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor', base.gold),
);
const version = (f) => '/assets/' + f + '?v=' + hash(read('assets/' + f));
const css = ['defaults.css', 'guide.css', 'reader.css']
  .map((name) => '<link rel="stylesheet" href="' + version(name) + '">')
  .join('\n');
const shell = read('tools/shell.html');
const js = version('start.js');
// Absolute asset paths also work for missing URLs at any directory depth.
write(
  '404.html',
  [
    '<!doctype html>',
    '<html lang="en"><head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex">',
    '<title>Page not found · Tao’s party</title>',
    '<link rel="icon" href="/assets/die.svg">',
    css,
    '</head><body>',
    missingPage(chars),
    '</body></html>',
  ].join('\n'),
);
const pages = [];
function add(path, title, description, content, c, b) {
  const url = origin + path,
    card = 'cards/' + (b?.id || 'party') + '.jpg';
  const alt = b
    ? c.name + ' · ' + b.name + ' · ' + b.build
    : 'Tao’s party · ' + builds.length + ' builds for eight characters in Baldur’s Gate 3';
  const image = origin + '/' + card;
  const doc = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '<meta name="theme-color" content="' + base.base + '">',
    '<meta name="color-scheme" content="dark light">',
    '<title>' + e(title) + '</title>',
    // Apply a saved palette before the first paint. This never hides the HTML.
    '<script>try{document.documentElement.dataset.theme=localStorage.getItem(' +
      JSON.stringify(guideThemes.preference) +
      ')||""}catch{}</script>',
    '<link rel="canonical" href="' + url + '">',
    '<link rel="icon" type="image/svg+xml" href="/assets/die.svg">',
    '<meta name="description" content="' + e(description) + '">',
    ...Object.entries({
      'og:type': 'website',
      'og:site_name': 'Tao’s party · BG3 Field Guide',
      'og:title': title,
      'og:description': description,
      'og:url': url,
      'og:image': image,
      'og:image:width': 1200,
      'og:image:height': 630,
      'og:image:type': 'image/jpeg',
      'og:image:alt': alt,
      'twitter:card': 'summary_large_image',
      'twitter:title': title,
      'twitter:description': description,
      'twitter:image': image,
      'twitter:image:alt': alt,
    }).map(
      ([key, val]) =>
        '<meta ' +
        (key.startsWith('og:') ? 'property' : 'name') +
        '="' +
        key +
        '" content="' +
        e(val) +
        '">',
    ),
    '<link rel="preload" href="/assets/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>',
    '<link rel="preload" href="/assets/fonts/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>',
    '<link rel="preload" href="/assets/guide.json?v=' + hash(bundle) + '" as="fetch" crossorigin>',
    '<link rel="modulepreload" href="' + version('app.js') + '">',
    css,
    '<script type="module" src="' + js + '"></script>',
    '</head>',
    '<body>',
    '<!-- Generated by tools/build.mjs. Change the source files, then rebuild. -->',
    content,
    '<template id="app-shell">' + shell + '</template>',
    '</body>',
    '</html>',
  ].join('\n');
  assert(!/\b(undefined|NaN)\b/.test(doc), path + ' has missing data');
  write(path.slice(1) + 'index.html', doc);
  pages.push({
    url,
    card,
    icon: ic(c?.id || 'party'),
    accent: c?.accent || 'var(--mint)',
    label: c?.name || 'Party overview',
    name: b?.name || 'Tao’s party',
    subtitle: b?.build || chars.length + ' characters · ' + builds.length + ' builds',
  });
}
add(
  '/',
  'Tao’s party · Baldur’s Gate 3',
  'Browse ' +
    builds.length +
    ' builds for eight characters. Compare levels, plan feats and look up gear, spells and combat routines for a modded Baldur’s Gate 3 party.',
  overview(chars, data),
);
for (const c of chars)
  for (const b of c.builds) {
    add(
      b.path,
      c.name + ' · ' + b.name + ' | Baldur’s Gate 3',
      b.build + '. ' + b.pitch,
      buildReader(c, b, data),
      c,
      b,
    );
  }
write(
  'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    pages.map((p) => '  <url><loc>' + p.url + '</loc></url>').join('\n') +
    '\n</urlset>',
);
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml');
console.log(
  'Generated ' +
    pages.length +
    ' pages with ' +
    builds.reduce((n, b) => n + b.levels.length, 0) +
    ' level entries.',
);
if (process.argv.includes('--cards')) {
  const run = spawnSync(process.env.PYTHON || 'python3', ['tools/cards.py'], {
    input: JSON.stringify({ pages, art: engraving }),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (run.status !== 0) throw run.error || new Error('Card rendering failed');
} else if (pages.some((p) => !existsSync(p.card)))
  console.warn('Missing preview images. Run npm run cards.');
