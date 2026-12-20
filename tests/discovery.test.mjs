import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { party } from '../assets/model.js';
import { tacticGroups, badges } from '../assets/catalog.js';
import { indexGuide, queryGuide } from '../assets/search.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const data = JSON.parse(read('assets/guide.json'));
const chars = party(data);
const rows = indexGuide(chars, (b) => ({ r: b.base }), data);
const search = (q, options = {}) =>
  queryGuide(rows, q, { chars, chosen: (c) => c.builds[0], level: 1, ...options });
const ids = (result) => result.groups.flat().map((r) => r.b.id);

test('each named build has two tags and one unambiguous result', () => {
  for (const c of chars) {
    assert.deepEqual(
      c.builds.filter((b) => b.isDefault),
      [c.builds[0]],
    );
    for (const b of c.builds) {
      assert.equal(b.tags.length, 2);
      assert(b.tags.every((tag) => tag.trim()));
      assert.deepEqual(ids(search(b.name)), [b.id]);
    }
  }
  const [original, alternate] = chars[0].builds;
  assert.match(badges(original), /Default/);
  assert.doesNotMatch(badges(original), /Selected/);
  assert.match(badges(alternate, true), /Selected/);
  assert.match(badges(alternate, false, true), /Preview/);
  assert.doesNotMatch(badges(alternate, false, true), /Default|Selected/);
});
test('Witch Hunter keeps the two old URLs and respects saved choices and filters', () => {
  const hits = search('Witch Hunter');
  assert.equal(hits.matchCount, 3);
  assert.deepEqual(ids(hits), ['gnome-mh-wh-occ', 'wyll-witch', 'laezel-witch-hunter']);
  assert.deepEqual(
    hits.groups.flat().map((r) => r.b.path),
    ['/builds/gnome/witch-hunter/', '/builds/wyll/witch-hunter/', '/builds/laezel/witch-hunter/'],
  );
  assert.deepEqual(ids(search('witch hunter', { scope: 'wyll' })), ['wyll-witch']);
  assert.deepEqual(ids(search('witch hunter', { scope: 'selected' })), []);
  const chosen = (c) => c.builds.find((b) => b.base.aliases?.includes('Witch Hunter')) || c.builds[0];
  assert.deepEqual(ids(search('WITCH HUNTER', { scope: 'active', chosen })), [
    'gnome-mh-wh-occ',
    'laezel-witch-hunter',
  ]);
  assert.equal(search('gnome witch hunter').matchCount, 1);
});
test('role, character, level and spell searches keep meaningful groups', () => {
  assert.equal(search('mage hunter').matchCount, 5);
  assert(
    search('mage hunter')
      .groups.flat()
      .every((r) => r.cat === 'Build' && r.b.tags[0] === 'Mage hunter'),
  );
  assert.equal(search("Lae'zel").matchCount, 7);
  assert.equal(search('level 7').groups.length, chars.length + 1);
  assert(search('level 7').groups[0][0].party);
  const seven = search('wyll lvl 7').groups.flat();
  assert(seven.length >= 9 && seven.every((r) => r.c.id === 'wyll' && r.level === 7));
  const blades = search('Cerebral Blade');
  assert(blades.matchCount > blades.groups.length);
  assert.equal(search('decaying blade').groups[0][0].b.id, 'wyll-mystic');
  const calculators = search('crit calculator').groups.flat();
  assert.equal(calculators.length, 7);
  assert.ok(calculators.every((item) => item.action === 'storm'));
  assert.ok(calculators.some((item) => item.b.id === 'gnome-loaded-dice'));
});
test('grouped tactics retain their original targets in both views', () => {
  const topics = tacticGroups(data);
  assert.equal(topics.length, 5);
  assert(topics.every((g) => g.items.length));
  const items = topics.flatMap((g) => g.items);
  assert.deepEqual(
    items.map((x) => x.index).sort((a, b) => a - b),
    data.overview.tactics.map((_, i) => i),
  );
  const html = read('index.html');
  for (const t of items) assert(html.includes('id="tactic-' + t.index + '"'));
  assert.equal(search('who has the flail').groups[0][0].action, 'tactic-4');
  assert(html.includes('Homebrew Blade Cantrips'));
});
test('the custom 404 page can recover from deeply nested missing links', () => {
  const html = read('404.html');
  assert.match(html, /name="robots" content="noindex"/);
  for (const c of chars) assert(html.includes('href="' + c.builds[0].path + '"'));
  for (const [, path] of html.matchAll(/(?:href|src)="([^"]+)"/g)) assert.match(path, /^[#\/]/);
  assert(!read('sitemap.xml').includes('404.html'));
});
