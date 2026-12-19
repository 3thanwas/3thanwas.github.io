import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { party } from '../assets/model.js';
import { createRules } from '../assets/rules.js';
import {
  activeIds,
  orderParty,
  partyLink,
  readPartyLink,
  taskFor,
  restoreTasks,
} from '../assets/lineup.js';

const data = JSON.parse(readFileSync(new URL('../assets/guide.json', import.meta.url), 'utf8'));
const chars = party(data);
const { choicesValid } = createRules(data.featCatalog);
const read = (hash) =>
  readPartyLink(
    hash,
    chars,
    (b, p, choices) =>
      choices.every((k) => Object.hasOwn(data.featCatalog, k)) && choicesValid(b.base, p, choices),
  );
const defaults = chars.slice(0, 6).map((c) => c.id);
const member = (c, b = c.builds[0], p = b.plans[0]) => ({ c, b, p, choices: p.choices });

test('earlier saves and invalid rosters fall back to the default six', () => {
  for (const ids of [
    null,
    undefined,
    {},
    ['gale'],
    [...defaults, 'wyll'],
    [...defaults.slice(0, 5), 'gnome'],
    [...defaults.slice(0, 5), 'missing'],
  ]) {
    assert.deepEqual(activeIds(chars, ids), defaults);
  }
  const newIds = [...defaults.slice(0, 4), 'gale', 'wyll'];
  const lineup = orderParty(chars, newIds);
  assert.deepEqual(
    lineup.slice(0, 6).map((c) => c.id),
    newIds,
  );
  assert.deepEqual(
    lineup.slice(6).map((c) => c.id),
    defaults.slice(4),
  );
  assert.deepEqual(activeIds(chars), defaults);
});
test('all six-member lineups and every preset round-trip by ID', () => {
  const verify = (members) => {
    const path = partyLink(20, members);
    assert.match(path, /^\/#party\/20\?lineup=1\.[a-zA-Z0-9_~.-]+$/);
    assert(path.length < 2000);
    assert.deepEqual(read(path.slice(1)), { level: 20, members });
  };
  for (const [i, c] of chars.entries()) {
    for (const d of chars.slice(i + 1))
      verify(chars.filter((x) => x !== c && x !== d).map((x) => member(x)));
    for (const b of c.builds)
      for (const p of b.plans)
        verify([
          member(c, b, p),
          ...chars
            .filter((x) => x !== c)
            .slice(0, 5)
            .map((x) => member(x)),
        ]);
  }
});
test('broken or unsupported links reject the whole party, standard links remain separate', () => {
  const records = chars.slice(0, 6).map((c) => member(c));
  const link = partyLink(7, records).slice(1);
  assert.equal(read('#party/7'), undefined);
  assert.equal(read('#spells'), undefined);
  for (const hash of [
    link.slice(0, -1),
    link.replace('/7?', '/40?'),
    link.replace('=1.', '=9.'),
    link.replace('astarion~', 'bad~'),
    link.replace('~default', '~bad'),
    link.replace('MM-INT', 'toString'),
    link + '&lineup=1',
    partyLink(1, [records[0], ...records.slice(0, 5)]).slice(1),
  ]) {
    assert.equal(read(hash), null);
  }
});
test('checkmarks depend only on build, level, path and feats already taken', () => {
  const b = chars[1].builds[0],
    p = b.plans[0],
    n = b.base.feats[0].level;
  const changed = { ...p, choices: ['another', ...p.choices.slice(1)] };
  assert.deepEqual(taskFor(b, p, n - 1), taskFor(b, changed, n - 1));
  assert.notDeepEqual(taskFor(b, p, n), taskFor(b, changed, n));
  assert.notDeepEqual(taskFor(b, p, n), taskFor(b, b.plans[1], n));
  assert.equal(taskFor(chars[5].builds[0], chars[5].builds[0].plans[0], 13), null);
  const { key, value } = taskFor(b, p, n);
  assert.deepEqual(
    restoreTasks(chars, { [key]: value, 'gnome/77': 'default', 'unknown/1': 'default', 'astarion/2': 42 }),
    { [key]: value },
  );
});
