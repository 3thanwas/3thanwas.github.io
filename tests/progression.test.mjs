import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { party } from '../assets/model.js';
import { createRules, critThresholds } from '../assets/rules.js';
import { progression } from '../assets/combat.js';
import { taskFor } from '../assets/lineup.js';

const data = JSON.parse(readFileSync(new URL('../assets/guide.json', import.meta.url)));
const builds = party(data).flatMap((c) => c.builds);
const { deriveBuild } = createRules(data.featCatalog);
const find = (id) => builds.find((b) => b.id === id);
function plan(id, i = 0) {
  const b = find(id),
    preset = b.plans[i];
  return deriveBuild(b.base, preset, preset.choices);
}
const facts = (id, n, i) => Object.fromEntries(plan(id, i).levels[n - 1].facts);
const at = (id, take) => find(id).base.levels.find((l) => l.take === take)?.level;
const step = (id, title) => progression(find(id)).find((s) => s.title === title)?.at;

test('every class rank is earned in order and all feats occupy a real class slot', () => {
  assert.equal(builds.length, 38);
  for (const { id, base: b } of builds) {
    const ranks = {},
      slots = [];
    assert.ok(b.routeNote && b.levels.filter((l) => l.milestone).length >= 4, id);
    for (const [i, row] of b.levels.entries()) {
      const [, name, num] = row.take.match(/^(.+) (\d+)$/);
      ranks[name] = (ranks[name] || 0) + 1;
      assert.equal(Number(num), ranks[name], id);
      assert.equal(row.level, i + 1, id);
      assert.deepEqual(row.counts, ranks, id);
      assert.equal(
        row.split,
        Object.entries(ranks)
          .map(([k, n]) => k + ' ' + n)
          .join(' / '),
        id,
      );
      if ([4, 8, 12].includes(Number(num)) || row.take === 'Fighter 6') slots.push(i + 1);
    }
    assert.deepEqual(
      b.feats.map((f) => f.level),
      slots,
      id,
    );
    for (const [name, n] of Object.entries(ranks))
      assert.ok(b.build.includes(name + ' ' + n), id + ' ' + name + ' ' + n);
    if (b.blade) {
      const source =
        id === 'gale'
          ? 'Bard 6'
          : id === 'wyll-mystic'
            ? 'Monk 6'
            : id === 'laezel-ek'
              ? 'Fighter 7'
              : id.startsWith('gnome')
                ? 'Gunslinger 6'
                : 'Wizard 6';
      assert.equal(b.blade.at, at(id, source), id);
    }
    for (const p of b.featPlans) {
      const r = deriveBuild(b, p, p.choices);
      const mm = p.choices.findIndex((x) => data.featCatalog[x].group === 'MM');
      assert.equal(r.meta?.level, b.meta?.via ? at(id, 'Sorcerer 2') : slots[mm], id);
      for (const { facts: rows = [] } of r.levels)
        for (const [k, v] of rows) assert.doesNotMatch(String(v), /undefined|NaN/, id + ' ' + k);
    }
  }
});
test('all Astarion builds start Scion, then earn Bladesong and War Magic', () => {
  for (const { id } of builds.filter((b) => b.id.startsWith('astarion'))) {
    assert.equal(at(id, 'Rogue 3'), 3);
    assert.equal(at(id, 'Wizard 1'), 4);
    assert.equal(step(id, 'Start Bladesong'), 6);
    assert.equal(step(id, 'Attack, then use a cantrip'), 9);
    assert.equal(facts(id, 3)['Sneak Attack'], '2d6');
    assert.equal(facts(id, 8)['Attacks / action'], 1);
    assert.equal(facts(id, 9)['Attacks / action'], 2);
  }
  assert.equal(facts('astarion', 17)['Sneak Attack'], '5d6');
  assert.equal(facts('astarion-mh-686', 15)['Weapon crit · before gear'], '19+');
});
test('both Ashlyn paths level Kensei and Rage together before the split', () => {
  for (const id of ['ashlyn', 'ashlyn-wildheart8']) {
    assert.deepEqual(
      find(id)
        .levels.slice(0, 9)
        .map((l) => l[0]),
      [
        'Monk 1',
        'Monk 2',
        'Monk 3',
        'Barbarian 1',
        'Monk 4',
        'Monk 5',
        'Barbarian 2',
        'Barbarian 3',
        'Barbarian 4',
      ],
    );
    assert.equal(step(id, 'Start Rage and attack'), 4);
    assert.equal(step(id, 'Extra Attack'), 6);
    assert.equal(step(id, 'Choose a Heart Rage'), 8);
    assert.equal(facts(id, 5)['Attacks / action'], 1);
    assert.equal(facts(id, 6)['Attacks / action'], 2);
    assert.equal(facts(id, 20)['Attacks / action'], 2);
  }
  assert.equal(facts('ashlyn', 12)['Symbiotic Entity'], '12 temp HP');
  assert.equal(facts('ashlyn', 13)['Symbiotic Entity'], '16 temp HP');
  assert.equal(facts('ashlyn-wildheart8', 14)['Flurry hits'], 3);
  assert.equal(facts('ashlyn-wildheart8', 15)['Martial Arts'], 'd10');
  assert.equal(step('ashlyn-wildheart8', 'Use Wolverine'), 18);
});
test('the gnome takes Hunter 6 immediately after Expert Strike and both crit displays use the same ranks', () => {
  for (const id of ['gnome-mh-hr', 'gnome-mh-spell', 'gnome-mh-wh']) {
    assert.deepEqual(
      ['Gunslinger 6', 'Monster Hunter 1', 'Monster Hunter 5', 'Monster Hunter 6', 'Gunslinger 9'].map(
        (t) => at(id, t),
      ),
      [9, 10, 14, 15, 18],
    );
    for (const [level, weapon, spell] of [
      [4, 20, 20],
      [5, 19, 20],
      [14, 19, 20],
      [15, 18, 19],
      [17, 18, 19],
      [18, 17, 19],
      [20, 17, 19],
    ]) {
      const c = plan(id).levels[level - 1].counts;
      assert.deepEqual(critThresholds(c), { weapon, spell });
      assert.deepEqual(critThresholds(c, 1), { weapon: weapon - 1, spell: spell - 1 });
      assert.equal(facts(id, level)['Expected ranged crit'], weapon + '+');
    }
  }
});
test('late game metrics wait for their specific class ranks and reflect the chosen preset', () => {
  assert.equal(facts('laezel', 9)['Ward capacity'], 'Level 10');
  assert.equal(facts('laezel', 10)['Ward capacity'], 9);
  assert.equal(facts('laezel', 13).Attacks, 2);
  assert.equal(facts('laezel', 14).Attacks, 3);
  assert.equal(facts('laezel-conquest', 13)['Save aura'], '+4 · 3 m');
  assert.equal(facts('laezel-conquest', 13, 1)['Save aura'], '+5 · 3 m');
  assert.equal(facts('laezel-clockwork', 7)['Sorcery points'], 2);
  assert.equal(facts('laezel-clockwork', 10)['Sorcery points'], 3);
  assert.equal(facts('karlach-oath', 11)['Save aura'], '+4 · 3 m');
  assert.equal(facts('karlach-oath', 14)['Save aura'], '+5 · 3 m');
  assert.equal(facts('shadowheart-sea', 10)['Channel Divinity'], 2);
  assert.equal(facts('shadowheart-sea', 11)['Channel Divinity'], 3);
  assert.equal(facts('shadowheart-stars', 9)['Channel Divinity'], 3);
  assert.equal(step('gale', 'Protect a companion'), 13);
  assert.match(plan('gale', 3).levels[7].gain, /War Caster/);
});
test('old checkmarks apply only before a changed class sequence', () => {
  for (const b of builds) {
    const p = b.plans[0];
    for (const { level } of b.base.levels) {
      const idx = b.base.feats.filter((f) => f.level <= level).length;
      const legacy = [p.id, ...p.choices.slice(0, idx)].join('~');
      assert.equal(taskFor(b, p, level).value === legacy, !(level >= b.base.revisedFrom), b.id);
    }
  }
});
