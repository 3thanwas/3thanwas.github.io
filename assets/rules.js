// Shared by the build-time reader and the interactive planner.
export const array = (value) => (Array.isArray(value) ? value : []);
export function createRules(featCatalog) {
  const abilityNames = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const mod = (score) => Math.floor((score - 10) / 2);
  const deltaKey = (option) => abilityNames.map((a) => option.delta[a] || 0).join(',');
  const scoreAt = (start, slots, choices, level) => {
    const scores = [...start];
    slots.forEach((slot, index) => {
      if (slot.level <= level)
        Object.entries(featCatalog[choices[index]].delta).forEach(
          ([ability, amount]) => (scores[abilityNames.indexOf(ability)] += amount),
        );
    });
    return scores;
  };
  const scoreText = (scores) => scores.map((value, i) => abilityNames[i] + ' ' + value).join(' · ');
  function choicesValid(base, plan, choices) {
    if (!Array.isArray(choices) || choices.length !== plan.choices.length) return false;
    const used = new Set();
    for (let i = 0; i < choices.length; i++) {
      const choice = featCatalog[choices[i]];
      if (
        !choice ||
        !base.featOptions.includes(choices[i]) ||
        deltaKey(choice) !== deltaKey(featCatalog[plan.choices[i]])
      )
        return false;
      if (choice.group !== 'ASI' && used.has(choice.group)) return false;
      used.add(choice.group);
      if (base.featMetaRequired && featCatalog[plan.choices[i]].group === 'MM' && choice.group !== 'MM')
        return false;
      // Limit Metamagic to the original spellcasting role and designated path.
      if (choice.group === 'MM' && featCatalog[plan.choices[i]].group !== 'MM') return false;
    }
    const scores = scoreAt(plan.start || base.stats.start, base.feats, choices, 99);
    return scores.every((value) => value <= 20) && (!base.featMetaRequired || used.has('MM'));
  }
  function deriveBuild(base, plan, choices) {
    const b = { ...base, stats: { ...base.stats }, feats: [], levels: [] };
    const start = plan.start || base.stats.start;
    b.stats.start = [...start];
    b.stats.end = scoreAt(start, base.feats, choices, 99);
    const defaultPath = plan.id === 'default' && choices.every((k, i) => k === base.featBaseline[i]);
    b.selectedFeatPath = plan.label;
    b.defaultFeatPath = defaultPath;
    const groups = choices.map((k) => featCatalog[k].group);
    const mmIdx = groups.indexOf('MM');
    if (base.meta?.via) b.meta = { ...base.meta };
    else if (mmIdx >= 0) b.meta = { ...base.meta, level: base.feats[mmIdx].level };
    else delete b.meta;
    b.feats = base.feats.map((f, i) => {
      const option = featCatalog[choices[i]],
        now = scoreAt(start, base.feats, choices, f.level);
      let description = option.description;
      if (option.group === 'MM')
        description =
          'Choose Careful Spell and ' +
          (base.meta?.second || 'Distant') +
          ' Spell; two points per long rest.';
      if (option.group === 'EA' && base.id.startsWith('karlach'))
        description += ' Requires a racial prerequisite override for Karlach.';
      if (defaultPath) return { ...f, key: choices[i] };
      const result =
        abilityNames
          .filter((a) => option.delta[a])
          .map((a) => a + ' ' + now[abilityNames.indexOf(a)])
          .join(' / ') +
        '. ' +
        description;
      return { level: f.level, choice: option.label, result, key: choices[i] };
    });
    b.levels = base.levels.map((original) => {
      const item = { ...original };
      const level = item.level;
      const scores = scoreAt(start, base.feats, choices, level),
        int = mod(scores[3]),
        cha = mod(scores[5]);
      item.currentStats = scores;
      const feat = b.feats.find((f) => f.level === level);
      if (feat && !defaultPath)
        item.gain =
          feat.choice +
          '. ' +
          feat.result +
          (base.featLevelExtras?.[level] ? ' ' + base.featLevelExtras[level] : '');
      if (base.id === 'gale') {
        if (level === 6 && (!b.meta || level < b.meta.level))
          item.gain =
            'Learn Hypnotic Pattern. Keep allies out of its area until Careful Spell is available. Inspiration recharges on short rests.';
        if (level === 14 && groups.includes('WC'))
          item.gain =
            'Agonising Blast and a useful replacement invocation (e.g. a legal Lessons option); War Caster already supplies concentration advantage.';
        if (level === 17 && groups.includes('HEAL'))
          item.gain =
            'Third-level pact slots; Eldritch Smite and a different eligible Lessons invocation. Healer is already selected as a feat.';
      }
      let facts = array(original.facts).map(([label, value]) => {
        if (label === 'Charisma') value = scores[5];
        if (label === 'Ally cap' && level >= 3) value = Math.max(1, cha);
        if (label === 'Save aura' && level >= 18) value = '+' + cha + ' · 3 m';
        if (label === 'Careful Spell' && b.meta)
          value = level >= b.meta.level ? 'Available' : 'Level ' + b.meta.level;
        return [label, value];
      });
      if (base.id === 'astarion' || base.id.startsWith('astarion-mh-')) {
        const r = item.rogue || 0,
          w = item.wizard || 0,
          h = item.hunter || 0,
          dex = mod(scores[1]),
          str = mod(scores[0]),
          pb = 2 + Math.floor((level - 1) / 4),
          weapon = Math.max(dex, str),
          sing = w >= 3 && int > Math.max(dex, str) ? int : weapon,
          expert = h >= 5 ? int : 0;
        facts = [
          ['Intelligence', scores[3]],
          ['Dexterity', scores[1]],
          ['Sneak Attack', Math.ceil(r / 2) + 'd6'],
          [
            'Native Wizard spell level',
            ['None', '1st', '2nd', '3rd', '4th', '5th', '6th'][Math.ceil(w / 2)],
          ],
          ['Attack bonus · singing (no gear)', w >= 3 ? '+' + (sing + expert + pb) : '—'],
          ['Flat damage · singing (no gear)', w >= 3 ? '+' + (sing + expert) : '—'],
          ['Attack bonus · outside song', '+' + (weapon + expert + pb)],
          ['Weapon crit · before gear', (h >= 6 ? 19 : 20) + '+'],
          ['Expert Strike', h >= 5 ? '+' + int + ' hit & damage' : 'Hunter 5'],
          ['Attacks / action', w >= 6 ? 2 : 1],
          ['Strike Fear', r >= 9 ? 'Available' : '—'],
          ['Careful Spell', b.meta && level >= b.meta.level ? 'Available' : 'Not yet'],
        ];
        if (h >= 9)
          facts.push(
            ['Knowledgeable Defense', '+' + int + ' saves'],
            ['INT contribution to CON save (song)', '+' + (int + (w >= 3 ? int : 0))],
          );
      }
      if (!facts.length && b.meta) {
        facts = [
          ['Careful Spell', level >= b.meta.level ? 'Available' : 'Level ' + b.meta.level],
          ['Sorcery points', level >= b.meta.level ? '2 per long rest' : '—'],
        ];
        if (base.id.startsWith('shadowheart'))
          facts.push(['Wisdom', scores[4]], ['Channel Divinity', level >= 6 ? 3 : level >= 2 ? 2 : '—']);
        if (['laezel', 'laezel-ek', 'laezel-banneret'].includes(base.id))
          facts.push(
            ['Ward capacity', level < 15 ? 'Level 15' : (level - 12) * 2 + int],
            base.id === 'laezel-banneret'
              ? ['Ally cap', level < 3 ? '—' : cha]
              : ['Attacks', level < 5 ? 1 : level < 11 ? 2 : 3],
          );
      }
      if (base.hunterMetrics && item.counts) {
        const c = item.counts,
          a = c.Artificer || 0,
          g = c.Gunslinger || 0,
          m = c['Monster Hunter'] || 0;
        const dex = mod(scores[1]),
          str = mod(scores[0]),
          pb = 2 + Math.floor((level - 1) / 4);
        const weaponMod = a >= 3 && int >= Math.max(str, dex) ? int : dex;
        const crit = 20 - (g >= 2 ? 1 : 0) - (g >= 9 ? 1 : 0) - (m >= 6 ? 1 : 0);
        const bonus = weaponMod + (m >= 5 ? int : 0),
          archery = g >= 2 || m >= 2 ? 2 : 0;
        facts = [
          ['Physical attack bonus (no gear)', '+' + (bonus + pb + archery)],
          [
            'Flat weapon damage (no gear)',
            (a >= 3 || g >= 1 ? '+' + bonus : 'Check Firearm Expert') + (g >= 11 ? ' + 1d8' : ''),
          ],
          ['Expected ranged crit', crit + '+'],
          ['Attacks / action', a >= 5 || g >= 5 || m >= 11 ? 2 : 1],
          ['Risk dice', g < 2 ? '—' : (g >= 6 ? '5' : '4') + 'd' + (g >= 10 ? '10' : '8')],
          ['Ordinary reactions', '1 / round'],
        ];
        if (m >= 9) facts.push(['INT save bonus', '+' + int]);
        if (base.gsSubclass === 'White Hat')
          facts.push(
            ['Reach for the Skies', g >= 6 ? 'Available' : 'GS 6'],
            ['Lay Down the Law', g >= 3 ? '1 reaction + 1 Risk' : 'GS 3'],
          );
        if (base.gsSubclass === 'Spellslinger') facts.push(['Spellshot', g >= 6 ? 'Available' : 'GS 6']);
      }
      if (base.id === 'laezel-astral-giant' && item.counts) {
        const f = item.counts.Fighter || 0,
          w = item.counts.Warlock || 0,
          con = mod(scores[2]),
          pb = 2 + Math.floor((level - 1) / 4);
        facts = [
          ['Attacks / action', f >= 11 ? 3 : f >= 5 ? 2 : 1],
          ['Bound weapon ability', w >= 1 ? 'CHA +' + cha : 'STR +' + mod(scores[0])],
          ['Pact spell DC', w >= 1 ? 8 + pb + cha : '—'],
          ['Rune DC (current rules)', f >= 3 ? 8 + pb + con : '—'],
          ['Pact slots', w >= 1 ? (w >= 2 ? '2 × ' : '1 × ') + Math.min(5, Math.ceil(w / 2)) : '—'],
          ['Fey step charges (current rules)', w >= 3 ? Math.max(1, cha) : 'Warlock 3'],
          ['Dreadful Step', w >= 6 ? 'Available · verify version' : 'Warlock 6'],
          ['Careful Spell', b.meta && level >= b.meta.level ? 'Available' : 'Not yet'],
        ];
      }
      if (facts.length) item.facts = facts;
      else delete item.facts;
      return item;
    });
    return b;
  }
  function eligible(base, plan, choices, key, i) {
    const o = featCatalog[key];
    const currentKey = choices[i];
    if (key === currentKey) return true;
    if (deltaKey(o) !== deltaKey(featCatalog[plan.choices[i]])) return false;
    const test = [...choices];
    test[i] = key;
    if (!choicesValid(base, plan, test)) return false;
    const before = scoreAt(plan.start || base.stats.start, base.feats, choices, base.feats[i].level - 1);
    const g = o.group;
    if (g === 'GWM' && before[0] < 13) return false;
    if (['SHARP', 'DD'].includes(g) && before[1] < 13) return false;
    if (['DW', 'SENT', 'ATH'].includes(g) && Math.max(before[0], before[1]) < 13) return false;
    if (g === 'LEAD' && Math.max(before[4], before[5]) < 13) return false;
    // Resilient must improve a non-proficient save. The allowed stat-specific
    // selections are curated; additional armor, background and mod-granted feats
    // can be checked in the actual game.
    if (g === 'RES') {
      const first = base.levels[0].take.split(' ')[0];
      const proficient =
        {
          Fighter: ['STR', 'CON'],
          Rogue: ['DEX', 'INT'],
          Artificer: ['CON', 'INT'],
          Barbarian: ['STR', 'CON'],
          Cleric: ['WIS', 'CHA'],
          Bard: ['DEX', 'CHA'],
        }[first] || [];
      if (proficient.includes(Object.keys(o.delta)[0])) return false;
    }
    return true;
  }
  return { deriveBuild, choicesValid, eligible, scoreText };
}
