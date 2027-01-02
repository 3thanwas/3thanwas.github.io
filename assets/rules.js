// Shared by the build-time reader and the interactive planner.
export const array = (value) => (Array.isArray(value) ? value : []);
// Critical Shot applies to ranged weapons. Hunter 6 also changes the
// predicted spell threshold, as does Champion 3. Keep the calculator and level details in sync.
export function critThresholds(counts, gear = 0, build = '') {
  const g = counts.Gunslinger || 0;
  const champion = build.includes('Champion Fighter') && counts.Fighter >= 3;
  const shared = 20 - (counts['Monster Hunter'] >= 6 ? 1 : 0) - (champion ? 1 : 0) - gear;
  return { weapon: Math.max(2, shared - (g >= 2 ? 1 : 0) - (g >= 9 ? 1 : 0)), spell: Math.max(2, shared) };
}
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
    const defaultPath =
      plan.id === base.featPlans[0].id && choices.every((k, i) => k === base.featBaseline[i]);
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
          ' Spell. Two points per long rest.';
      if (option.group === 'EA' && base.id.startsWith('karlach'))
        description += ' Requires a racial prerequisite override for Karlach.';
      if (defaultPath) return { ...f, key: choices[i] };
      const change = abilityNames
          .filter((a) => option.delta[a])
          .map((a) => a + ' ' + now[abilityNames.indexOf(a)])
          .join(' / ');
      const result = change ? change + '. ' + description : description;
      return { level: f.level, choice: option.label, result, key: choices[i] };
    });
    const unlock = (take) => 'Level ' + base.levels.find((row) => row.take === take)?.level;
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
        if (item.take === 'Bard 5' && (!b.meta || level < b.meta.level))
          item.gain =
            'Learn Hypnotic Pattern. Keep allies out of its area until Careful Spell is available. Inspiration recharges on short rests.';
        if (item.take === 'Warlock 2' && groups.includes('WC'))
          item.gain =
            'Agonising Blast and a useful replacement invocation (e.g. a legal Lessons option); War Caster already supplies concentration advantage.';
        if (item.take === 'Warlock 5' && groups.includes('HEAL'))
          item.gain =
            'Third-level pact slots; Eldritch Smite and a different eligible Lessons invocation. Healer is already selected as a feat.';
      }
      const ranks = item.counts || {};
      const {
        Rogue: r = 0,
        Wizard: w = 0,
        'Monster Hunter': h = 0,
        Fighter: f = 0,
        Cleric: c = 0,
        Paladin: pal = 0,
        Monk: monk = 0,
        Barbarian: barb = 0,
        Illrigger: ill = 0,
        Druid: druid = 0,
      } = ranks;
      let facts = array(original.facts).slice();
      if (base.collection === 'Ilmater' && base.id.startsWith('karlach-')) {
        const saint = base.id === 'karlach-sanguine-saint',
          martyr = base.id === 'karlach-martyr-of-the-holy-avenger',
          sorc = ranks.Sorcerer || 0,
          doom = c >= 3 && (saint || martyr);
        facts.push(
          ['Attacks / action', f >= 11 ? 3 : f >= 5 || pal >= 5 || sorc >= 6 ? 2 : 1],
          ['Cantrip substitution', level >= base.blade.at ? 'One attack' : 'Level ' + base.blade.at],
        );
        if (saint || martyr)
          facts.push(['Doom Song', doom ? 'Available' : unlock('Cleric 3')]);
        if (martyr) {
          facts.push(
            ['Save aura', pal >= 6 ? '+' + cha + ' · 3 m' : unlock('Paladin 6')],
            ['Healing Word', c >= 1 ? 'Available' : unlock('Cleric 1')],
          );
        } else {
          const crit = critThresholds(ranks, 0, base.build).weapon;
          // Assume the dagger wielder bleeds and the enemy is already blinded.
          // Doom Song is optional, so show its projected improvement separately.
          const blade = crit - 1 - 1 - 2;
          facts.push(
            ['Weapon crit · before gear', crit + '+'],
            ['Expert Strike', h >= 5 ? '+' + int + ' hit & damage' : unlock('Monster Hunter 5')],
          );
          if (saint || f >= 3) {
            facts.push(['Decaying Blade · dagger, gloves, helm, Bleeding & Blind', blade + '+ projected']);
            if (doom) facts.push(['Add Doom Song', blade - 1 + '+ projected']);
          }
          if (!saint)
            facts.push(['Reaper · Decaying Blade', c >= 3 ? 'Two targets' : unlock('Cleric 3')]);
        }
      } else if (base.collection === 'Ilmater') {
        const bard = ranks.Bard || 0;
        facts.push(['Attacks / action', bard >= 6 ? 2 : 1]);
        if (base.blade)
          facts.push(['Cantrip substitution', bard >= 6 ? 'One attack' : unlock('Bard 6')]);
        if (base.build.includes('Champion Fighter')) {
          const crit = critThresholds(ranks, 0, base.build).spell;
          const adept = base.feats[groups.indexOf('BLADE-ADEPT')]?.level;
          facts.push(['Crit before gear', crit + '+']);
          if (level >= adept)
            facts.push(['Decaying Blade · helm, blind, dagger, bleeding', crit - 3 + '+ projected']);
        }
        if (base.build.includes('Stars Druid'))
          facts.push(['Starry Form', druid >= 10 ? 'Twinkling' : druid >= 3 ? 'Available' : unlock('Druid 3')]);
        if (base.build.includes('Spores Druid'))
          facts.push(['Symbiotic Entity', druid >= 3 ? 4 * druid + ' temp HP' : unlock('Druid 3')]);
        const mass = base.levels.find((row) => row.take === 'Cleric 5' || row.take === 'Bard 5');
        facts.push(['Mass Healing Word', level >= mass.level ? 'Available' : 'Level ' + mass.level]);
      }
      if (base.id === 'astarion' || base.id.startsWith('astarion-mh-')) {
        const dex = mod(scores[1]),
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
          ...(base.levels.at(-1).counts['Monster Hunter']
            ? [['Expert Strike', h >= 5 ? '+' + int + ' hit & damage' : unlock('Monster Hunter 5')]]
            : []),
          ['Attacks / action', w >= 6 ? 2 : 1],
          ...(base.levels.at(-1).counts.Rogue >= 9
            ? [['Strike Fear', r >= 9 ? 'Available' : unlock('Rogue 9')]]
            : []),
          ['Careful Spell', b.meta && level >= b.meta.level ? 'Available' : 'Not yet'],
        ];
        if (h >= 9)
          facts.push(
            ['Knowledgeable Defense', '+' + int + ' saves'],
            ['INT contribution to CON save (song)', '+' + (int + (w >= 3 ? int : 0))],
          );
      }
      if (base.id.startsWith('ashlyn')) {
        facts.push(
          ['Attacks / action', monk >= 5 ? 2 : 1],
          ['Martial Arts', monk >= 11 ? 'd10' : monk >= 5 ? 'd8' : 'd6'],
          ['Flurry hits', monk >= 10 ? 3 : monk >= 2 ? 2 : unlock('Monk 2')],
          ['Rage', barb >= 3 ? 'Heart Rages' : barb ? 'Available' : unlock('Barbarian 1')],
        );
        if (base.levels.at(-1).counts.Druid)
          facts.push(
            ['Primal Rite · garb', druid >= 2 ? 'Available' : unlock('Druid 2')],
            ['Symbiotic Entity', druid >= 3 ? 4 * druid + ' temp HP' : unlock('Druid 3')],
          );
        else if (base.build.includes('Rune Knight'))
          facts.push(
            ['Two-Weapon Fighting', f >= 1 ? 'Fighting style' : unlock('Fighter 1')],
            ['Action Surge', f < 2 ? unlock('Fighter 2') : monk >= 5 ? '+2 dagger attacks' : '+1 dagger attack'],
            ['Giant’s Might', f >= 3 ? '1d6 · check trigger' : unlock('Fighter 3')],
            ['Rune charges', f >= 3 ? 3 : unlock('Fighter 3')],
          );
        else facts.push(['Wolverine', barb >= 6 ? 'Available' : unlock('Barbarian 6')]);
      }
      if (base.id.startsWith('shadowheart'))
        facts.push(['Wisdom', scores[4]], ['Channel Divinity', c >= 6 ? 3 : c >= 2 ? 2 : '—']);
      if (base.id === 'shadowheart-storm-thief')
        facts.push(
          ['Fast Hands · Throw', r >= 3 ? 'Bonus action · test bottle' : unlock('Rogue 3')],
          ['Lightning Bolt', druid >= 5 ? 'Available' : unlock('Druid 5')],
          ['Heal', c >= 11 ? 'Available' : unlock('Cleric 11')],
        );
      if (base.id === 'laezel-witch-hunter')
        facts.push(
          ['Arcane Interference', h >= 3 ? 'Reaction' : unlock('Monster Hunter 3')],
          ['Expert Strike', h >= 5 ? '+' + int + ' hit & damage' : unlock('Monster Hunter 5')],
          ['Weapon crit · before gear', h >= 6 ? '19+' : '20+'],
          ['Mage Hunter', h >= 7 ? 'Spell save advantage' : unlock('Monster Hunter 7')],
        );
      if (base.build.includes('Banneret')) {
        const limit = Math.min(5, Math.max(1, cha));
        facts.push(
          ['Charisma', scores[5]],
          ['Ally cap', f >= 3 ? limit : unlock('Fighter 3')],
          ['Rallying Surge', f >= 10 ? limit + ' allies · 9 m' : unlock('Fighter 10')],
        );
        if (item.take === 'Fighter 10')
          item.gain =
            'Rallying Surge shares Action Surge with up to ' +
            limit +
            ' eligible allies within 9 m at your current Charisma. Gather the group before spending it.';
      }
      if (base.id.startsWith('laezel') && base.id !== 'laezel-astral-giant')
        facts.push(['Attacks', f >= 11 ? 3 : f >= 5 ? 2 : 1]);
      if (['laezel', 'laezel-ek', 'gnome-abjurer'].includes(base.id))
        facts.push(
          ['Ward capacity', w >= 3 ? 2 * w + int : unlock('Wizard 3')],
          ['Projected Ward', w >= 6 ? 'Available' : unlock('Wizard 6')],
        );
      if (['karlach-valkyrie', 'karlach-hollow-queen', 'karlach-psychic-reaper'].includes(base.id)) {
        const ranger = ranks.Ranger || 0,
          wis = mod(scores[4]),
          dual = b.feats.some((f) => f.level <= level && featCatalog[f.key].group === 'DW');
        facts.push(
          ['Attacks / action', f >= 11 ? 3 : Math.max(f, ranger) >= 5 ? 2 : 1],
          ['Off-hand with Nick', dual ? '1 free + 1 bonus action' : '1 free'],
        );
        if (base.id === 'karlach-hollow-queen') {
          facts.push(
            ['Wrath AC', ranger >= 11 ? '+2' : ranger >= 3 ? '+1' : unlock('Ranger 3')],
            ['Spirit Guardians', ranger >= 9 ? 'Concentration' : unlock('Ranger 9')],
            ['Symbiotic Entity', druid >= 3 ? 4 * druid + ' temp HP' : unlock('Druid 3')],
            ['Damage vs frightened', ranger >= 11 ? '+' + wis : unlock('Ranger 11')],
          );
        } else {
          facts.push(['Sneak Attack', r ? (r >= 11 ? 8 : Math.ceil(r / 2)) + 'd6' : unlock('Rogue 1')]);
          if (base.id === 'karlach-valkyrie')
            facts.push(
              ['Viking weapon damage', f >= 3 ? '+' + (2 + Math.floor((level - 1) / 4)) : unlock('Fighter 3')],
              ['Divine Points', r >= 3 ? 1 + wis : unlock('Rogue 3')],
            );
          else
            facts.push(
              ['Psychic Blades', r >= 3 ? 'Both eligible hands' : unlock('Rogue 3')],
              ['Psionic dice', r >= 11 ? '8d10' : r >= 9 ? '8d8' : r >= 5 ? '6d8' : r >= 3 ? '4d6' : unlock('Rogue 3')],
              ['Dreadful Strikes', ranger >= 3 ? '1d4 per target' : unlock('Ranger 3')],
            );
        }
      }
      if (base.id === 'karlach-oath')
        facts.push(
          ['Seals', ill >= 7 ? 5 : ill >= 3 ? 4 : 3],
          ['Burn per seal', ill >= 10 ? '3d6' : ill >= 5 ? '2d6' : '1d6'],
          ['Divine Smite', pal >= 5 ? '3d8' : pal >= 2 ? '2d8' : unlock('Paladin 2')],
        );
      if (['karlach-oath', 'laezel-conquest'].includes(base.id))
        facts.push(['Save aura', pal >= 6 ? '+' + cha + ' · 3 m' : unlock('Paladin 6')]);
      if (base.id.startsWith('wyll')) {
        facts.push([
          'Attacks / action',
          f >= 11 ? 3 : f >= 5 || monk >= 5 || h >= 11 || w >= 6 || ranks.Warlock >= 5 ? 2 : 1,
        ]);
        if (r) facts.push(['Sneak Attack', Math.ceil(r / 2) + 'd6']);
        if (base.levels.at(-1).counts['Monster Hunter'])
          facts.push(
            ['Expert Strike', h >= 5 ? 'Available' : unlock('Monster Hunter 5')],
            ['Weapon crit · before gear', h >= 6 ? '19+' : '20+'],
          );
      }
      if (b.meta && !facts.some(([key]) => key === 'Careful Spell')) {
        facts.push(
          ['Careful Spell', level >= b.meta.level ? 'Available' : 'Level ' + b.meta.level],
          ['Sorcery points', level < b.meta.level ? '—' : b.meta.via ? ranks.Sorcerer : '2 per long rest'],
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
        const crit = critThresholds(c, 0, base.build).weapon;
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
        if (base.build.includes('Champion Fighter'))
          facts.push(['Action Surge', f >= 2 ? '4 shots with both actions' : unlock('Fighter 2')]);
        if (m >= 9) facts.push(['INT to saves vs creatures', '+' + int]);
        if (base.gsSubclass === 'White Hat')
          facts.push(
            ['Reach for the Skies', g >= 6 ? 'Available' : 'GS 6'],
            ['Lay Down the Law', g >= 3 ? '1 reaction + 1 Risk' : 'GS 3'],
          );
        if (base.gsSubclass === 'Spellslinger') facts.push(['Spellshot', g >= 6 ? 'Available' : 'GS 6']);
      }
      if (base.id === 'laezel-astral-giant' && item.counts) {
        if (item.take === 'Fighter 1' && start[0] < 16)
          item.gain =
            'This preset starts at STR ' +
            start[0] +
            '. Consider Fighter first for the first eleven levels and rebuild with this preset once you can bind the sword at 12. Start with Defence, Graze and heavy armor.';
        const f = item.counts.Fighter || 0,
          w = item.counts.Warlock || 0,
          con = mod(scores[2]),
          pb = 2 + Math.floor((level - 1) / 4);
        facts = [
          ['Attacks / action', f >= 11 ? 3 : f >= 5 ? 2 : 1],
          [
            w >= 1 ? 'Bound weapon ability' : 'Greatsword ability',
            w >= 1 ? 'CHA +' + cha : 'STR +' + mod(scores[0]),
          ],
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
          Monk: ['STR', 'DEX'],
          Wizard: ['INT', 'WIS'],
          Warlock: ['WIS', 'CHA'],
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
