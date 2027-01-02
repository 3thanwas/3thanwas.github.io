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
  assert.equal(builds.length, 54);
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
      if ([4, 8, 12].includes(Number(num)) || row.take === 'Fighter 6' || row.take === 'Rogue 10') slots.push(i + 1);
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
        id === 'karlach-sanguine-saint' || id === 'karlach-martyr-of-the-holy-avenger'
          ? 'Sorcerer 6'
          : id === 'karlach-blood-confessor' || id === 'laezel-ek'
            ? 'Fighter 7'
            : id === 'gale' || id.startsWith('gale-')
              ? 'Bard 6'
              : id === 'wyll-mystic'
                ? 'Monk 6'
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
test('Gale’s Ilmater variants keep the two existing companion defaults and unlock at the right levels', () => {
  assert.deepEqual(builds.filter(b => b.id.startsWith('gale-') && b.base.collection === 'Ilmater').map(b => b.id), [
    'gale-crimson-confessor', 'gale-red-constellation', 'gale-astral-martyr',
    'gale-sanguine-saint', 'gale-plague-saint',
  ]);
  for (const id of ['gale', 'wyll']) assert.ok(find(id).isDefault);
  const confessor = 'gale-crimson-confessor';
  const crit = 'Decaying Blade · helm, blind, dagger, bleeding';
  assert.equal(facts(confessor, 5)[crit], undefined);
  assert.equal(facts(confessor, 9)[crit], '17+ projected');
  assert.equal(facts(confessor, 10)[crit], '16+ projected');
  assert.equal(facts('gale-red-constellation', 9)[crit], '16+ projected');
  assert.equal(facts('gale-astral-martyr', 9)['Starry Form'], 'Available');
  assert.equal(facts('gale-astral-martyr', 16)['Attacks / action'], 1);
  assert.equal(facts('gale-astral-martyr', 17)['Attacks / action'], 2);
  assert.equal(step('gale-sanguine-saint', 'Choose a constellation'), 15);
  assert.equal(facts('gale-plague-saint', 20)['Symbiotic Entity'], '32 temp HP');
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
test('Ashlyn’s Spores and Wildheart paths keep Extra Attack at 6', () => {
  for (const id of ['ashlyn', 'ashlyn-wildheart8', 'ashlyn-kensei-first']) {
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
test('Storm Titan is Rui’s default, keeps saved routes and unlocks both feat paths at 13', () => {
  const id = 'ashlyn-rune-knight';
  const [titan, spores] = party(data).find((c) => c.id === 'ashlyn').builds;
  assert.equal(titan.id, id);
  assert.equal(titan.isDefault, true);
  assert.equal(spores.legacy, 'character-ashlyn-build-ashlyn-0');
  assert.equal(spores.path, '/builds/ashlyn/kensei-spores/');
  assert.deepEqual(titan.levels.slice(0, 13).map(([take]) => take), [
    'Monk 1', 'Monk 2', 'Monk 3', 'Monk 4',
    'Barbarian 1', 'Barbarian 2', 'Barbarian 3',
    'Fighter 1', 'Fighter 2', 'Fighter 3',
    'Monk 5', 'Barbarian 4', 'Fighter 4',
  ]);
  assert.equal(step(id, 'Start Rage and attack'), 5);
  assert.equal(step(id, 'Choose a Heart Rage'), 7);
  assert.equal(step(id, 'Time Action Surge'), 9);
  assert.equal(step(id, 'Prepare Giant’s Might'), 10);
  assert.equal(step(id, 'Extra Attack'), 11);
  assert.equal(step(id, 'Stunning Strike'), 11);
  assert.equal(step(id, 'Surge with Extra Attack'), 11);
  assert.equal(step(id, 'Three-hit Flurry'), 18);
  assert.equal(facts(id, 8)['Action Surge'], 'Level 9');
  assert.equal(facts(id, 9)['Rune charges'], 'Level 10');
  assert.equal(facts(id, 10)['Rune charges'], 3);
  assert.equal(facts(id, 10)['Attacks / action'], 1);
  assert.equal(facts(id, 10)['Action Surge'], '+1 dagger attack');
  assert.equal(facts(id, 11)['Attacks / action'], 2);
  assert.equal(facts(id, 11)['Action Surge'], '+2 dagger attacks');
  assert.equal(taskFor(titan, titan.plans[0], 3).value, 'v22~alert');
  assert.equal(taskFor(titan, titan.plans[0], 4).value, 'v24~alert~SA-DEX');
  assert.equal(facts(id, 19)['Martial Arts'], 'd10');
  for (const label of ['Primal Rite · garb', 'Symbiotic Entity', 'Wolverine'])
    assert.ok(!(label in facts(id, 20)));
  assert.deepEqual(titan.plans.map((p) => p.id), ['alert', 'speedy']);
  for (const [i, key] of ['AL-DEX', 'SPEED-DEX'].entries()) {
    const b = plan(id, i);
    assert.deepEqual(b.feats.map((f) => f.level), [4, 12, 13, 16, 20]);
    assert.deepEqual([4, 11, 12, 13].map((n) => b.levels[n - 1].currentStats[1]), [18, 18, 19, 20]);
    assert.equal(b.feats[2].key, key);
    assert.match(b.levels[12].gain, /Second Wind/);
    assert.deepEqual(b.levels[19].counts, { Monk: 12, Barbarian: 4, Fighter: 4 });
    assert.deepEqual(b.stats.end, [8, 20, 14, 8, 20, 10]);
  }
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
  assert.equal(facts('laezel', 14)['Ward capacity'], 'Level 15');
  assert.equal(facts('laezel', 15)['Ward capacity'], 10);
  assert.equal(facts('laezel-ek', 15)['Ward capacity'], 9);
  assert.equal(facts('laezel-conquest', 17)['Save aura'], 'Level 18');
  assert.equal(facts('laezel-conquest', 18)['Save aura'], '+5 · 3 m');
  assert.equal(facts('laezel-clockwork', 13)['Sorcery points'], '—');
  assert.equal(facts('laezel-clockwork', 14)['Sorcery points'], 2);
  assert.equal(facts('laezel-clockwork', 15)['Sorcery points'], 3);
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
      const prior = b.base.previousRouteRevision ? b.base.previousRouteRevision + '~' : '';
      assert.equal(taskFor(b, p, level).value === prior + legacy, !(level >= b.base.revisedFrom), b.id);
    }
  }
});

test('all seven Lae’zel paths stay Fighter through the subclass upgrade and third attack', () => {
  const paths = builds.filter((b) => b.id.startsWith('laezel'));
  assert.equal(paths.length, 7);
  for (const b of paths) {
    const { id, base } = b;
    const giant = id === 'laezel-astral-giant';
    const n = giant ? 11 : 12;
    assert.deepEqual(
      base.levels.slice(0, n).map((l) => l.take),
      Array.from({ length: n }, (_, i) => 'Fighter ' + (i + 1)),
    );
    assert.ok(base.levels.slice(n).every((r) => r.counts.Fighter === n));
    assert.deepEqual(
      base.feats.map((f) => f.level),
      giant ? [4, 6, 8, 15, 19] : [4, 6, 8, 12, 16, 20],
    );
    assert.equal(step(id, 'Three attacks'), 11);
    assert.equal(step(id, base.levels[9].milestone), 10);
    assert.equal(base.levels[10].milestone, 'Third attack');
    for (const [i, p] of b.plans.entries()) {
      for (const [level, count] of [
        [4, 1],
        [5, 2],
        [10, 2],
        [11, 3],
        [20, 3],
      ])
        assert.equal(facts(id, level, i)[giant ? 'Attacks / action' : 'Attacks'], count, p.id);
    }
    if (id === 'laezel-witch-hunter') continue;
    assert.equal(base.routeRevision, 'v23');
    const from = base.revisedFrom;
    assert.ok(taskFor(b, b.plans[0], from).value.startsWith('v23~'));
    assert.ok(!taskFor(b, b.plans[0], from - 1).value.startsWith('v23~'));
  }
  assert.equal(step('laezel-ek', 'Eldritch Strike'), 10);
  assert.equal(at('laezel', 'Wizard 1'), 13);
  assert.equal(at('laezel-ek', 'Wizard 6'), 18);
  assert.equal(at('laezel-glamour', 'Bard 3'), 15);
  assert.equal(at('laezel-conquest', 'Paladin 2'), 14);
  assert.equal(at('laezel-clockwork', 'Sorcerer 6'), 18);
});
test('Banneret can reach all five allies at level 10 when Charisma is prioritized', () => {
  for (const id of ['laezel-glamour', 'laezel-conquest', 'laezel-clockwork']) {
    assert.equal(step(id, 'Rallying Surge'), 10);
    assert.equal(facts(id, 9)['Rallying Surge'], 'Level 10');
    assert.equal(facts(id, 10)['Rallying Surge'], '4 allies · 9 m');
    assert.equal(facts(id, 10, 1)['Rallying Surge'], '5 allies · 9 m');
    assert.equal(facts(id, 12)['Ally cap'], 5);
    assert.match(plan(id, 1).levels[9].gain, /5 eligible allies/);
  }
});
test('Astral Giant has a Strength opening and retains earlier Charisma presets', () => {
  const id = 'laezel-astral-giant';
  assert.equal(plan(id).defaultFeatPath, true);
  assert.equal(facts(id, 4)['Greatsword ability'], 'STR +4');
  assert.equal(step(id, 'Bind the greatsword'), 12);
  assert.equal(facts(id, 12)['Bound weapon ability'], 'CHA +4');
  assert.equal(step(id, 'Dreadful Step'), 17);
  assert.equal(facts(id, 20)['Pact slots'], '2 × 5');
  assert.deepEqual(plan(id).stats.end, [18, 10, 16, 8, 8, 20]);
  assert.equal(find(id).plans[1].id, 'default');
  assert.deepEqual(plan(id, 1).stats.end, [14, 12, 18, 8, 10, 20]);
  assert.match(plan(id, 1).levels[0].gain, /STR 13/);
});

test('Loaded Dice tracks each of the three independent crit reductions and the first four-shot turn', () => {
  const id = 'gnome-loaded-dice';
  assert.equal(facts(id, 4)['Attacks / action'], 1);
  assert.equal(facts(id, 5)['Attacks / action'], 2);
  assert.equal(step(id, 'Four-shot turn'), 10);
  for (const [level, weapon, spell] of [
    [6, 20, 20],
    [7, 19, 20],
    [10, 19, 20],
    [11, 18, 19],
    [16, 18, 19],
    [17, 17, 18],
    [20, 17, 18],
  ]) {
    const b = plan(id),
      counts = b.levels[level - 1].counts;
    assert.deepEqual(critThresholds(counts, 0, b.build), { weapon, spell });
    assert.deepEqual(critThresholds(counts, 1, b.build), { weapon: weapon - 1, spell: spell - 1 });
    assert.equal(facts(id, level)['Expected ranged crit'], weapon + '+');
  }
  assert.deepEqual(critThresholds({ Fighter: 12 }, 0, find('laezel').build), { weapon: 20, spell: 20 });
  assert.equal(facts(id, 20)['INT to saves vs creatures'], '+5');
  assert.equal(at(id, 'Monster Hunter 6'), at(id, 'Monster Hunter 5') + 1);
});

test('each alternate turns on at its own class ranks', () => {
  const psi = 'laezel-witch-hunter',
    storm = 'shadowheart-storm-thief',
    monk = 'ashlyn-kensei-first';
  assert.equal(at(psi, 'Monster Hunter 1'), 13);
  assert.equal(step(psi, 'Arcane Interference'), 15);
  assert.equal(step(psi, 'Guarded Mind'), 10);
  assert.equal(facts(psi, 17)['Expert Strike'], '+5 hit & damage');
  assert.equal(facts(psi, 18)['Weapon crit · before gear'], '19+');
  assert.equal(facts(psi, 19)['Mage Hunter'], 'Spell save advantage');
  assert.equal(facts(psi, 20)['Ward capacity'], undefined);
  assert.equal(step(storm, 'Throw, then Call Lightning'), 8);
  assert.equal(facts(storm, 7)['Fast Hands · Throw'], 'Level 8');
  assert.equal(facts(storm, 8)['Channel Divinity'], 2);
  assert.equal(facts(storm, 9)['Channel Divinity'], 3);
  assert.equal(step(storm, 'Line up Lightning Bolt'), 14);
  assert.equal(facts(storm, 18)['Heal'], 'Level 19');
  assert.equal(facts(monk, 11)['Primal Rite · garb'], 'Available');
  assert.equal(facts(monk, 15)['Flurry hits'], 2);
  assert.equal(facts(monk, 16)['Flurry hits'], 3);
  assert.equal(facts(monk, 17)['Martial Arts'], 'd10');
  assert.equal(facts(monk, 17)['Symbiotic Entity'], 'Level 18');
  assert.equal(facts(monk, 18)['Symbiotic Entity'], '12 temp HP');
  assert.equal(facts(monk, 19)['Symbiotic Entity'], '16 temp HP');
  assert.deepEqual(plan(monk).levels[19].counts, plan('ashlyn').levels[19].counts);
});
test('Quickened replaces Extended for Eldritch Knight and Dreadblade keeps legacy concentration order', () => {
  const ek = 'laezel-ek',
    ast = 'astarion-mh-965';
  for (const [i] of find(ek).plans.entries()) assert.equal(plan(ek, i).meta.second, 'Quickened');
  assert.equal(step(ek, 'Quickened Hold Person'), 10);
  assert.equal(step(ek, 'Surge against a held target'), 11);
  assert.equal(find(ast).plans[0].id, 'accuracy');
  assert.equal(find(ast).plans[1].id, 'default');
  assert.equal(plan(ast).feats[1].key, 'EA-INT');
  assert.equal(plan(ast).feats[1].level, 10);
  assert.equal(plan(ast).feats[2].key, 'WC-INT');
  assert.equal(plan(ast, 1).feats[1].key, 'WC-INT');
  assert.deepEqual(plan(ast).stats.end, plan(ast, 1).stats.end);
});

test('Karlach keeps Pact Smite and three independent dual-wield routes', () => {
  const k = party(data).find((c) => c.id === 'karlach');
  assert.deepEqual(k.builds.filter((b) => b.isDefault).map((b) => b.name), ['Pact Smite']);
  const [v, h, p] = ['karlach-valkyrie', 'karlach-hollow-queen', 'karlach-psychic-reaper'];
  assert.deepEqual(k.builds.slice(4, 7).map((b) => b.id), [v, h, p]);
  for (const id of [v, h, p]) {
    assert.equal(facts(id, 5)['Attacks / action'], 2);
    assert.equal(facts(id, 4)['Off-hand with Nick'], '1 free + 1 bonus action');
    assert.doesNotMatch(JSON.stringify(progression(find(id))), /Seal|Interdict|Smite|Warlock/);
  }
  assert.equal(step(v, 'Sanctify the axe'), 8);
  assert.equal(facts(v, 14)['Attacks / action'], 3);
  assert.equal(facts(v, 15)['Divine Points'], 5);
  assert.equal(facts(v, 15, 1)['Divine Points'], 6);
  assert.equal(step(h, 'Carry Spirit Guardians'), 9);
  assert.equal(facts(h, 12)['Symbiotic Entity'], '12 temp HP');
  assert.equal(facts(h, 20)['Symbiotic Entity'], '36 temp HP');
  assert.equal(facts(h, 20, 1)['Off-hand with Nick'], '1 free');
  assert.equal(step(p, 'Convert both blades'), 8);
  assert.equal(facts(p, 17)['Sneak Attack'], '5d6');
  assert.equal(facts(p, 18)['Sneak Attack'], '8d6');
  assert.equal(facts(p, 18)['Psionic dice'], '8d10');
});

test('Karlach’s Ilmater routes use their actual classes and 27-point starts', () => {
  const s = 'karlach-sanguine-saint', b = 'karlach-blood-confessor', m = 'karlach-martyr-of-the-holy-avenger';
  const routes = builds.filter(x => x.id.startsWith('karlach-') && x.base.collection === 'Ilmater');
  assert.deepEqual(routes.map(x => x.id), [s, b, m]);
  for (const route of routes) {
    for (const p of route.plans) {
      const start = p.start || route.base.stats.start;
      const cost = [0, 1, 2, 3, 4, 5, 7, 9];
      assert.ok(start.some((_, i) => start.some((_, j) => i !== j &&
        start.reduce((sum, n, k) => sum + cost[n - 8 - (k === i ? 2 : k === j ? 1 : 0)], 0) === 27)));
    }
    for (const [take] of route.base.combatSteps) assert.ok(at(route.id, take));
    assert.equal(facts(route.id, 11)['Attacks / action'], 2);
    assert.equal(facts(route.id, 11)['Off-hand with Nick'], undefined);
  }
  assert.deepEqual(plan(s).levels[10].currentStats, [8, 16, 14, 10, 8, 18]);
  assert.equal(facts(s, 8)['Add Doom Song'], undefined);
  assert.equal(facts(s, 11)['Add Doom Song'], '15+ projected');
  assert.equal(facts(s, 12)['Add Doom Song'], '14+ projected');
  assert.equal(facts(s, 18)['Add Doom Song'], '13+ projected');
  assert.equal(facts(s, 17, 1)['Expert Strike'], '+2 hit & damage');
  assert.equal(facts(b, 11)['Reaper · Decaying Blade'], 'Two targets');
  assert.equal(facts(b, 14)['Attacks / action'], 3);
  assert.equal(facts(m, 11)['Save aura'], '+5 · 3 m');
  assert.equal(facts(m, 18)['Attacks / action'], 2);
  assert.equal(facts(m, 18)['Cantrip substitution'], 'One attack');
});
