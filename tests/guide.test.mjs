import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { party } from '../assets/model.js';
import { guidePath, readLocation } from '../assets/routes.js';
import { createRules } from '../assets/rules.js';
import { progression } from '../assets/combat.js';
import { esc, sections } from '../assets/art.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const data = JSON.parse(read('assets/guide.json'));
const chars = party(data);
const builds = chars.flatMap((c) => c.builds);
const home = read('index.html');
const origin = 'https://3thanwas.github.io';
const rules = createRules(data.featCatalog);

test('the browser bundle matches all source files', () => {
  const { roster, ...guide } = JSON.parse(read('source/guide.json'));
  assert.deepEqual(data, {
    ...guide,
    characters: roster.map((id) => JSON.parse(read('source/characters/' + id + '.json'))),
  });
});
test('all pages have real content, working navigation, canonical URLs and distinct preview images', () => {
  const routes = new Set(['/', ...builds.map((b) => b.path)]);
  const images = new Set();
  for (const path of routes) {
    const html = read(path.slice(1) + 'index.html');
    assert.equal(html.match(/<h1>/g)?.length, 1, path);
    assert(html.includes('<link rel="canonical" href="' + origin + path + '">'), path);
    assert(html.includes('property="og:url" content="' + origin + path + '"'));
    assert(html.includes('name="twitter:card" content="summary_large_image"'));
    const image = new URL(html.match(/property="og:image" content="([^"]+)"/)[1]);
    assert.equal(image.origin, origin);
    assert(readFileSync(new URL('..' + image.pathname, import.meta.url)).length > 1000);
    images.add(image.href);
    for (const [, href] of html.split('<template')[0].matchAll(/<a [^>]*href="([^"]+)"/g)) {
      const url = new URL(href, origin + path);
      assert(routes.has(url.pathname), href);
      if (url.hash)
        assert((url.pathname === path ? html : home).includes('id="' + url.hash.slice(1) + '"'), href);
    }
  }
  assert.equal(images.size, builds.length + 1);
  for (const b of builds) {
    const html = read(b.path.slice(1) + 'index.html');
    assert(home.includes('href="' + b.path + '"'), b.path);
    assert(html.includes('<h1>' + esc(b.name) + '</h1>'));
    assert.equal(html.match(/id="level-\d+"/g)?.length, b.levels.length);
    assert(progression(b).some((item) => item.at === 1 && item.slot === 'opener'));
    for (const key of [...Object.keys(sections), 'spells']) assert(html.includes('id="' + key + '"'));
    for (const plan of b.plans) assert(html.includes(esc(plan.name)));
  }
});
test('level order, feat choices and final scores agree for all presets', () => {
  for (const b of builds)
    for (const plan of b.plans) {
      assert(rules.choicesValid(b.base, plan, plan.choices), b.id);
      const built = rules.deriveBuild(b.base, plan, plan.choices);
      assert.deepEqual(built.stats.end, plan.end, b.id);
      built.levels.forEach((l, i) => {
        assert.equal(l.level, i + 1);
        assert(l.gain);
        assert(l.currentStats.every(Number.isFinite));
      });
    }
});
test('old and new links preserve section, party level, build, path and custom picks', () => {
  for (const c of chars)
    for (const b of c.builds)
      for (const p of b.plans) {
        const path = guidePath(false, b, 'feats', 7, { ...p, custom: true });
        const now = readLocation(new URL(path, origin), chars);
        const old = readLocation(
          new URL('/#' + c.id + '/' + b.id + '/feats/7/' + p.id + '?picks=' + p.choices.join(','), origin),
          chars,
        );
        assert.deepEqual(now, old);
        assert.equal(now.build, b.id);
        assert.deepEqual(now.picks, p.choices);
      }
  assert.equal(readLocation(new URL('/#party/11', origin), chars).level, '11');
});
