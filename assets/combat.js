// Resolve class milestones against each build's actual progression. Later steps
// supersede earlier instructions in the same slot. Reference notes remain intact.
export function progression(b) {
  const id = b.id,
    build = b.build,
    rows = [];
  const step = (take, title, text, slot = 'choice') => {
    const at = typeof take === 'number' ? take : b.levels.findIndex((l) => l[0] === take) + 1;
    if (at && at <= b.levels.length) rows.push({ at, title, text, slot, key: take + '|' + title });
  };
  const open = (a, t, s) => step(a, t, s, 'opener'),
    guard = (a, t, s) => step(a, t, s, 'reaction');
  const has = (s) => build.includes(s);
  if (b.base?.combatSteps) {
    for (const [take, title, text, slot = 'opener'] of b.base.combatSteps)
      step(take, title, text, slot);
    return rows.sort((a, b) => a.at - b.at);
  }
  if (id.startsWith('astarion') || id === 'wyll-slayer') {
    const ast = id.startsWith('astarion');
    if (ast)
      open(
        1,
        'Set up Sneak Attack',
        'Use an ally’s position or advantage to land a qualifying weapon hit. Use a finesse weapon or a bow.',
      );
    open(
      'Wizard 1',
      ast ? 'Use Booming Blade' : 'Start under Mage Armour',
      ast
        ? 'Cast Mage Armour after resting. In melee, use Booming Blade against a target likely to move.'
        : 'Wear clothing, cast Mage Armour after resting and use a cantrip from safety.',
    );
    guard(
      'Wizard 1',
      'Keep Shield ready',
      'Save your reaction and a spell slot for a hit that Shield can turn aside.',
    );
    open(
      'Wizard 3',
      'Start Bladesong',
      'Use your bonus action for Bladesong, then attack.' +
        (ast
          ? ' Cast Hold Person instead if disabling a humanoid would give the party a better opening.'
          : ' Keep your armor and shield slots clear.'),
    );
    guard(
      'Wizard 5',
      'Shield or Counterspell',
      'Reserve the reaction for Counterspell against a dangerous caster. Otherwise keep Shield available.',
    );
    open(
      'Wizard 6',
      'Attack, then use a cantrip',
      'Start Bladesong if needed. Strike with ' +
        (ast ? 'Stellar Dance' : 'your weapon') +
        ' first, then replace one attack with an eligible cantrip. Keep the second weapon hit if the option is unavailable.',
    );
    if (ast) {
      step(
        'Rogue 2',
        'Move after the opening round',
        'Use Cunning Action to Hide before a ranged attack or Disengage after a melee hit.',
        'mobility',
      );
      step(
        'Rogue 3',
        'Watch for Bloodthirst',
        'When a visible enemy within 9 m survives a hit at half HP or less, consider teleporting in for a melee attack. Decline if the landing is unsafe or you need your reaction for defense.',
        'mobility',
      );
      guard(
        'Rogue 5',
        'Weigh Uncanny Dodge against Shield',
        'Halve a dangerous hit with Uncanny Dodge or spend a spell slot on Shield when it can stop several attacks. Keep Counterspell in mind against casters.',
      );
      step(
        'Rogue 9',
        'Use Terrify',
        'Choose the fear option when the party can exploit a frightened enemy.',
        'mobility',
      );
    }
    step(
      'Wizard 5',
      ast ? 'Speed up an ally' : 'Control a cluster',
      'Use ' +
        (ast ? 'Haste on an ally' : 'Hypnotic Pattern on enemies') +
        ' when control will do more than a weapon hit. Protect concentration.',
      'control',
    );
    step(
      'Wizard 6',
      'Control a cluster',
      'Consider Hypnotic Pattern instead of attacking. Focus your next attacks on unaffected enemies.',
      'control',
    );
    step(
      'Wizard 9',
      'Disable one threat',
      'Use Hold Monster on an eligible target that your melee allies can reach.',
      'control',
    );
  }
  if (id.startsWith('gnome') || id === 'wyll-double') {
    open(
      1,
      'Open with a cantrip',
      'Use an Intelligence cantrip from range. Keep a clear line to the target and stay behind the front line.',
    );
    step(
      'Artificer 2',
      'Check your replications',
      'Prepare support items before combat so the first action is free.',
      'setup',
    );
    if (id === 'gnome-abjurer') {
      open(
        'Artificer 3',
        'Choose the cannon',
        'Use the force cannon on a priority target, Flamethrower against a group or Protector if allies need a buffer.',
      );
      open(
        'Artificer 5',
        'Use the Arcane Firearm',
        'Cast through your Arcane Firearm. Choose Scorching Ray for focused damage and match the cannon to the group.',
      );
      step(
        'Wizard 3',
        'Maintain Arcane Ward',
        'Prepare the ward with an abjuration spell. Track its remaining points before taking a hit.',
        'setup',
      );
      guard('Wizard 5', 'Watch enemy casters', 'Keep Counterspell ready for a spell worth interrupting.');
      guard(
        'Wizard 6',
        'Protect an ally',
        'Use Projected Ward on an ally in reach unless Counterspell is likely to prevent more damage.',
      );
    } else {
      open(
        'Artificer 3',
        'Put Battle Ready to work',
        'Equip a qualifying weapon and check Intelligence on the attack roll. Position the Steel Defender near the front.',
      );
      open(
        'Artificer 5',
        'Make two weapon attacks',
        'Use both attacks on the priority enemy. Position the Steel Defender where it can help the front line.',
      );
      open(
        'Gunslinger 1',
        'Open with the firearm',
        'Take a clear firing lane. ' +
          (b.levels[4]?.[0] === 'Artificer 5'
            ? 'Use both Battle Smith attacks.'
            : 'Make a shot using Battle Ready.'),
      );
      step(
        'Gunslinger 2',
        'Use Archery from range',
        'Check Critical Shot on a ranged weapon attack and keep a Risk die available.',
        'setup',
      );
      open(
        'Gunslinger 5',
        'Fire twice',
        'Use the Attack action for two shots. Pick a durable target for Gut Shot.',
      );
      if (has('High Roller'))
        step(
          'Gunslinger 3',
          'Liar’s Dice',
          'Before shooting, use your bonus action and one Risk die to gamble on the next ranged weapon hit. Skip the gamble if a normal hit would finish the target.',
          'setup',
        );
      if (has('High Roller'))
        step(
          'Gunslinger 6',
          'Recover Risk selectively',
          'Risky Business trades accuracy for a Risk die. Use it on a low-priority shot and keep your best shot for Liar’s Dice.',
          'risk',
        );
      if (has('Champion Fighter')) {
        step(
          'Fighter 2',
          'Four-shot turn',
          'Take your two shots first. If the target is still dangerous, spend Action Surge for two more. Consider using Liar’s Dice just before the last shot to limit the downside.',
          'burst',
        );
        step(
          'Fighter 3',
          'Check the Champion reduction',
          'Look for an 18+ ranged crit before gear, then 17+ once you have Hunter 6. Compare ordinary firearm attacks in the log.',
          'crit',
        );
        step(
          'Monster Hunter 7',
          'Synchronized Response',
          'Consume a monster portion before a fight with likely reaction attacks. For the next minute, check for the extra 1d6 on those hits.',
          'hunter',
        );
      }
      if (has('White Hat'))
        guard(
          'Gunslinger 3',
          'Lay Down the Law',
          'Keep a Risk die and reaction available for a shot when an ally is attacked.',
        );
      if (has('Spellslinger')) {
        step(
          'Gunslinger 3',
          'Choose spell or shot',
          'Use a Wizard cantrip when it offers a better damage type than the firearm.',
          'setup',
        );
        open(
          'Gunslinger 6',
          'Pair a shot with Spellshot',
          'Take an ordinary firearm attack and replace the other attack with an eligible ranged Wizard cantrip. Check the cantrip prompt before committing.',
        );
      }
      step(
        'Artificer 9',
        'Spend Arcane Jolt',
        'Choose bonus force damage or healing on a qualifying hit. Both draw on the same resource.',
        'jolt',
      );
    }
  }
  if (id.startsWith('ashlyn')) {
    open(
      'Monk 1',
      'Open with a dagger',
      'Make a dagger attack and use your bonus action for a Martial Arts strike.',
    );
    open(
      'Monk 3',
      'Set up Agile Parry',
      'Use the Attack action with a Kensei dagger. Keep a reaction available for Deflect Attacks.',
    );
    open(
      'Barbarian 1',
      'Start Rage and attack',
      'Enter Rage for a sustained fight, then attack with the daggers. Use the Nick strike when available.',
    );
    open(
      'Barbarian 3',
      'Choose a Heart Rage',
      'Use Bear for survival or Wolf to support nearby melee allies, then attack with the daggers.',
    );
    if (has('Spores')) {
      step(
        'Druid 1',
        'Buff before Rage',
        'Cast lasting, non-concentration buffs such as Longstrider before entering Rage.',
        'setup',
      );
      open(
        'Druid 2',
        'Free the opening bonus action',
        'With Shaman’s Garb, spend a Wild Shape charge on Primal Rite when entering a Heart Rage. Now you can Flurry on the same turn.',
      );
      step(
        'Druid 3',
        'Protect Symbiotic Entity',
        'Activate Entity before combat if possible. Preserve the temporary HP and budget the remaining Wild Shape charge.',
        'setup',
      );
    } else if (has('Rune Knight')) {
      step(
        'Fighter 2',
        'Time Action Surge',
        'Surge adds one main-hand attack. Use it to finish a threat. Nick stays at one attack per turn.',
        'burst',
      );
      open(
        'Fighter 3',
        'Prepare Giant’s Might',
        'Activate Giant’s Might before a long fight. Open with Heart Rage and attack with both daggers using Nick. If caught unprepared, prioritize Rage and save the next bonus action for Flurry in a short fight.',
      );
      step(
        'Monk 5',
        'Surge with Extra Attack',
        'Action Surge now adds two main-hand attacks. Pair it with Flurry when the bonus action is free. Nick still triggers only once per turn.',
        'burst',
      );
      step(
        'Fighter 3',
        'Invoke Fire Rune',
        'Use a dagger hit to try to restrain a dangerous enemy. Keep a rune for defense if another threat is closing in.',
        'runes',
      );
      step(
        'Monk 11',
        'Sharpen the Blade',
        'When you have time before combat, sharpen the main-hand dagger before activating Giant’s Might. Each costs a bonus action.',
        'setup',
      );
    } else
      step(
        'Barbarian 6',
        'Use Wolverine',
        'Follow up on a bleeding or poisoned target to apply the movement penalty.',
        'setup',
      );
    step(
      'Monk 2',
      'Flurry on a free bonus action',
      'Spend Focus for two unarmed strikes when you have a bonus action left.',
      'bonus',
    );
    step(
      'Monk 10',
      'Three-hit Flurry',
      'Use the improved Flurry when your bonus action is free. Leave enough Focus for the next round.',
      'bonus',
    );
    guard('Monk 3', 'Deflect Attacks', 'Save the reaction for a dangerous incoming attack.');
    step('Monk 5', 'Extra Attack', 'Make two main-hand attacks. Add Nick when eligible.', 'extra');
    step(
      'Monk 5',
      'Stunning Strike',
      'Spend Focus on a priority enemy the party can reach before it recovers.',
      'control',
    );
  }
  if (id.startsWith('laezel')) {
    open(
      1,
      'Lead with the greatsword',
      'Use a regular greatsword attack with Graze. Keep Second Wind for damage you need to recover.',
    );
    step(
      'Fighter 2',
      'Save Action Surge',
      'Spend it when another action could remove an enemy before its turn.',
      'burst',
    );
    step('Fighter 5', 'Extra Attack', 'Make two attacks on an Attack action.', 'swings');
    step('Fighter 11', 'Three attacks', 'Use three attacks on the Attack action.', 'swings');
    if (has('Psi Warrior')) {
      step(
        'Fighter 10',
        'Guarded Mind',
        'You resist psychic damage and are immune to being charmed or frightened. Stay in reach to protect allies facing those threats.',
        'defense',
      );
      guard(
        'Wizard 1',
        'Shield or Protective Field',
        'Use Shield if it can turn aside several hits. Reserve Protective Field when an ally is in danger.',
      );
      open(
        'Fighter 3',
        'Choose a psionic hit',
        'Land the greatsword hit, then use Psionic Strike when the extra damage will matter.',
      );
      open(
        'Fighter 7',
        'Set up Telekinetic Thrust',
        'Follow Psionic Strike with prone for nearby allies or a push to move the enemy out of position.',
      );
      guard(
        'Fighter 3',
        'Reserve Protective Field',
        'Prevent a dangerous hit on an ally before spending the last psionic die on damage.',
      );
    }
    if (id === 'laezel-witch-hunter') {
      step(
        'Monster Hunter 3',
        'Pick the reaction',
        'Stay within weapon reach of enemy casters. Let a low-impact attack pass if you need your reaction for Arcane Interference or Protective Field.',
        'response',
      );
      step(
        'Monster Hunter 7',
        'Attack a concentrating caster',
        'Mage Hunter gives advantage against spells. Your damage forces concentration saves at disadvantage. Watch for the spell to drop before spending Action Surge.',
        'pressure',
      );
    }
    if (has('Banneret')) {
      open(
        'Fighter 3',
        'Check the formation',
        'Move within 9 m of allies who need Group Recovery. Otherwise press the nearest priority target with the greatsword.',
      );
      open(
        'Fighter 7',
        'Pass on Team Tactics',
        'Use Group Recovery before nearby recipients take important turns. If everyone is covered, attack instead.',
      );
      step(
        'Fighter 10',
        'Rallying Surge',
        'Move within 9 m of the allies who can use an extra action. Use Group Recovery first when available so Team Tactics helps their attacks.',
        'burst',
      );
      step(
        'Bard 1',
        'Inspire an ally',
        'Use Bardic Inspiration before an important roll or keep the bonus action for Healing Word.',
        'support',
      );
      step(
        'Bard 3',
        'Set up Beguiling Magic',
        'Use Mirror Image when you need defense and a chance to set up a target for Karlach.',
        'support',
      );
      step(
        'Bard 5',
        'Control a cluster',
        'Place Hypnotic Pattern clear of allies unless you already have Careful Spell available. Keep attacking unaffected enemies.',
        'control',
      );
      step(
        'Paladin 3',
        'Time Conquering Presence',
        'Move into the enemy group before applying fear. Use Guided Strike for a crucial hit.',
        'support',
      );
      step(
        'Paladin 7',
        'Hold the group in your aura',
        'Use Conquering Presence, then keep frightened targets inside Aura of Conquest.',
        'support',
      );
      guard('Sorcerer 1', 'Save Shield', 'Protect yourself when a hit would disrupt the formation.');
      guard(
        'Sorcerer 3',
        'Restore Balance',
        'Keep the reaction for an important roll with advantage or disadvantage.',
      );
      step(
        'Sorcerer 5',
        'Control a cluster',
        'Use Careful Spell with Hypnotic Pattern when allies are in the area.',
        'control',
      );
    }
    if (id === 'laezel-ek') {
      open(
        'Fighter 3',
        'Bind the greatsword',
        'Use Booming Blade against a target likely to move or Mind Sliver to help an ally land a spell.',
      );
      open(
        'Fighter 5',
        'Make two weapon attacks',
        'Use the greatsword twice. Casting a cantrip costs the action at this stage.',
      );
      open(
        'Fighter 7',
        'Weave in a cantrip',
        'Strike first, then replace the other attack with an eligible cantrip. Use Mind Sliver to set up a save.',
      );
      open(
        'Fighter 11',
        'Choose the third strike',
        'Make two greatsword attacks, then a cantrip or another weapon hit. Save Eldritch Strike for your own control spell.',
      );
      step(
        'Fighter 10',
        'Eldritch Strike',
        'Hit the target before asking it to save against your own spell. Avoid a saving-throw cantrip before Hold Person.',
        'setup',
      );
      step(
        'Fighter 10',
        'Quickened Hold Person',
        'After a weapon hit on a humanoid, spend a spell slot, both feat points and the bonus action on Hold Person. If the cost is higher on console, use your next action instead.',
        'burst',
      );
      step(
        'Fighter 11',
        'Surge against a held target',
        'Finish three attacks first. Quicken Hold Person on a humanoid you hit if you still have both points and the bonus action. If it lands, Action Surge for three attacks from within 3 m. Save Surge if the target resists.',
        'burst',
      );
    }
    if (id === 'laezel-astral-giant') {
      open(
        'Warlock 1',
        'Bind the greatsword',
        'Bind the psychic greatsword for Charisma attacks before combat. Use Giant’s Might when the extra damage or size will matter.',
      );
      open(
        'Fighter 3',
        'Activate Giant’s Might',
        'Use the psychic greatsword with Strength. Activate Giant’s Might when the extra damage or size will matter.',
      );
      step(
        'Fighter 10',
        'Great Stature',
        'Giant’s Might now adds a d8 once per turn. Save a rune for a dangerous enemy.',
        'runes',
      );
      step(
        'Warlock 3',
        'Steps of the Fey',
        'Keep a bonus action open for Misty Step if you need to reach another enemy.',
        'move',
      );
      step(
        'Warlock 6',
        'Dreadful Step',
        'Use the greatsword to apply Mental Fatigue, then teleport away from the group to trigger the psychic burst at your departure point. Check the area on your version.',
        'move',
      );
    }
    step(
      'Wizard 3',
      'Prepare Arcane Ward',
      'Build the ward with abjuration spells before taking the front line.',
      'ward',
    );
    guard(
      'Wizard 6',
      'Choose one reaction',
      'Use Projected Ward for a nearby ally or keep Counterspell for enemy magic.',
    );
  }
  if (id.startsWith('karlach') && has('Hellspeaker')) {
    open(
      1,
      'Mark a durable target',
      'Use Baleful Interdict and attack with a mastered weapon. Save seals against enemies about to fall.',
    );
    open(
      'Illrigger 2',
      'Attack with Lies',
      'Use Charisma for the weapon hit. Burn a seal with Bedevil when an ally needs help landing a saving throw effect.',
    );
    open(
      'Illrigger 3',
      'Seal, charm, then strike',
      'Use Place Seal, check for Charmed and attack before another ally damages the target. Set Honey-Sweet Blade to Ask.',
    );
    step(
      'Illrigger 5',
      'Follow up',
      'Use Extra Attack to finish the target or put the second hit into another enemy.',
      'swings',
    );
    step(
      'Warlock 1',
      'Bind your main hand',
      'Bind the equipped weapon before the fight. Use Eldritch Blast when melee is out of reach.',
      'bind',
    );
    step(
      'Warlock 3',
      'When charm fails',
      'Use Hex on a durable enemy when you have the bonus action to spare.',
      'fallback',
    );
  }
  if (['karlach-valkyrie', 'karlach-hollow-queen', 'karlach-psychic-reaper'].includes(id)) {
    open(1, 'Start with light blades', 'Lead with a Vex shortsword. Equip a Nick dagger or scimitar in the off hand and check for its free hit.');
    step(5, 'Extra Attack', 'Strike twice with the main hand. Add Nick once per turn. With Dual Wielder, use a spare bonus action for another off-hand hit.', 'swings');
    step('Rogue 1', 'Find an opening', 'Set Sneak Attack to Ask. Strike with advantage or use a melee ally to threaten the same enemy.', 'precision');
    if (id === 'karlach-valkyrie') {
      step('Fighter 2', 'Time Action Surge', 'Use the extra action while the target is exposed. Nick does not refresh with the action.', 'surge');
      open('Rogue 3', 'Sanctify the axe', 'With Dual Wielder, sanctify a battleaxe before combat and lead with Topple. Use a Light finesse blade if you skipped the feat.');
      step('Rogue 3', 'Rend or off-hand hit', 'Spend a Divine Point and your bonus action on Rend for accuracy, or save the point and use the extra off-hand hit with Dual Wielder.');
      guard('Rogue 3', 'Armor of the Faithful', 'Challenge a dangerous incoming attack with a Wisdom save. Keep a Divine Point for the reaction.');
      step('Fighter 11', 'Three attacks', 'Take three main-hand swings. Nick and a spare bonus action with Dual Wielder can bring the total to five.', 'swings');
      guard('Rogue 9', 'Choose a reaction', 'Prevent the hit with Armor of the Faithful, reduce it with Uncanny Dodge or answer a melee hit with Divine Retaliation.');
      step('Rogue 9', 'Single target or line', 'Use Chains to restrain one enemy. Line up Erupting Blades before spending the Sneak Attack charge.', 'divine');
    }
    if (id === 'karlach-hollow-queen') {
      open('Ranger 3', 'Raise the fear aura', 'Move within 3 m of the group. Activate Wrath of the Wild with your bonus action, then attack.');
      guard('Ranger 3', 'Prowling Retribution', 'Stay within reach of the attacker to react when it hits you or an ally.');
      step('Ranger 7', 'Heal while Bloodied', 'Land an attack during Wrath to recover 1d10 plus Wisdom once per turn while Bloodied.');
      open('Ranger 9', 'Carry Spirit Guardians', 'Against a crowd, activate Wrath and cast Spirit Guardians. Begin the weapon sequence next turn. Against a lone enemy, consider attacking immediately.');
      step('Druid 3', 'Prepare spores', 'Activate Symbiotic Entity before initiative. Check remaining temporary HP before counting on extra necrotic damage.', 'setup');
      guard('Druid 3', 'Retribution or Halo', 'Keep the reaction for a weapon hit in melee or use Halo of Spores if the enemy stays out of reach.');
      step('Ranger 11', 'Exploit fear', 'Focus attacks on frightened enemies for Wisdom damage. A failed aura save also denies healing and reactions.', 'fear');
    }
    if (id === 'karlach-psychic-reaper') {
      open('Ranger 3', 'Pick the first target', 'Finish a vulnerable enemy first. Hit a fresh target for another Dreadful Strikes trigger when you can.');
      step('Ranger 5', 'Cross a gap', 'Use Misty Step for elevation. Walk whenever possible to save the bonus action for a blade.', 'movement');
      open('Rogue 3', 'Convert both blades', 'Activate Psychic Blades on daggers, shortswords or scimitars. Check immunity before committing. Spread spare hits across fresh targets.');
      step('Rogue 3', 'Rescue a near miss', 'Set Homing Strikes to Ask. Spend a die if missing would cost your Sneak Attack.');
      guard('Rogue 5', 'Uncanny Dodge', 'Reduce one heavy hit. Keep the reaction if the next attacker looks more dangerous.');
      step('Rogue 9', 'Pick a teleport', 'Use Psychic Veil to approach unseen. Cross a gap with a spell slot or psionic die, leaving enough dice for Homing Strikes.', 'movement');
      step('Rogue 11', 'Secure the 8d6 hit', 'Set Sneak Attack to Ask and prioritize the exposed target. Use a d10 on a near miss if needed.', 'precision');
    }
  }
  if (id.startsWith('shadowheart')) {
    open(
      1,
      'Support or deal damage',
      'Start with Bless if the party needs it. Otherwise cast Sacred Flame or Toll the Dead and keep Healing Word ready.',
    );
    open(
      'Cleric 3',
      'Set up the storm',
      'Check which ally can apply Wet before your turn. Save Destructive Wrath for a strong lightning or thunder roll.',
    );
    open(
      'Cleric 5',
      'Start Call Lightning',
      'Let an ally apply Wet first if possible. Cast Call Lightning if the party is stable, or prioritize healing and a cantrip.',
    );
    step(
      'Cleric 6',
      'Choose the push',
      'Use Thunderbolt Strike only when pushing the target helps the next ally.',
      'control',
    );
    step(
      'Cleric 9',
      'When surrounded',
      'Use Destructive Wave and consider maximizing the thunder damage.',
      'control',
    );
    if (id === 'shadowheart-storm-thief') {
      open(
        'Rogue 3',
        'Throw, then Call Lightning',
        'Use bonus-action Throw on a water bottle beside the enemy. Confirm Wet and an available action. Cast or recast Call Lightning. Keep allies outside the splash and use an ally for Wet if Throw costs an action.',
      );
      step(
        'Rogue 3',
        'Budget the bonus action',
        'Throw, Cunning Action and Healing Word compete. Ask an ally to apply Wet if a party member needs a heal.',
        'bonus',
      );
    }
    if (has('Circle of the Sea')) {
      step(
        'Druid 3',
        'Wrath of the Sea',
        'Use a Wild Shape charge and a bonus action when you want to fight close.',
        'circle',
      );
      open(
        'Druid 5',
        'Line up Lightning Bolt',
        id === 'shadowheart-storm-thief'
          ? 'Use a bonus-action water bottle if Fast Hands works in your version, or have an ally apply Wet. Aim through enemies only. Keep Call Lightning for sustained damage.'
          : 'Ask an ally to apply Wet, then aim through the enemy line. Keep Call Lightning for a longer fight.',
      );
    }
    if (id === 'shadowheart-stars')
      step(
        'Druid 3',
        'Choose Starry Form',
        'Use Dragon to protect concentration or Chalice for an extended healing turn.',
        'circle',
      );
  }
  if (id === 'gale') {
    open(
      1,
      'Inspire a party member',
      'Give Inspiration before an important roll. Save Healing Word for a teammate who needs immediate help.',
    );
    open(
      'Warlock 1',
      'Support with a bound weapon',
      'Bind the flail before combat. Inspire an ally with the bonus action, then attack if it is safe to close.',
    );
    open(
      'Bard 6',
      'Attack while supporting',
      'Make a bound weapon attack, then replace one attack with an eligible cantrip. Keep the bonus action for Inspiration or Healing Word.',
    );
    step(
      'Bard 5',
      'Control a cluster',
      'Choose Hypnotic Pattern in place of attacks when disabling several enemies will help more.',
      'control',
    );
    step(
      'Bard 10',
      'Protect a companion',
      'Consider Warding Bond before combat if you can absorb the shared damage.',
      'ward',
    );
    guard('Bard 11', 'Save Counterspell', 'Hold the reaction when enemy magic is the bigger threat.');
    step(
      'Warlock 3',
      'Healing Light',
      'Use the bonus action for healing when an ally cannot wait for the next turn.',
      'healing',
    );
  }
  if (id.startsWith('wyll')) {
    if (['wyll', 'wyll-double', 'wyll-witch'].includes(id)) {
      open(
        'Fighter 1',
        'Take a clear lane',
        'Use a ranged weapon attack. Keep Second Wind ready for damage that would force you out of position.',
      );
      open(
        'Fighter 3',
        'Choose an Arcane Shot',
        'Use Beguiling Arrow when Karlach can reach the target, or choose an effect that controls the enemy’s next move.',
      );
      step(
        'Fighter 5',
        'Fire twice',
        'Use both attacks and keep Action Surge for a decisive round.',
        'swings',
      );
      step(
        'Fighter 11',
        'Fire three times',
        'Take three shots on the Attack action. Save Action Surge for a priority enemy.',
        'swings',
      );
    }
    if (has('Monk')) {
      open(
        1,
        'Lead with Martial Arts',
        'Make a Dexterity-based attack in melee. Use a bonus strike when the prompt is available.',
      );
      step(
        'Monk 2',
        'Flurry of Blows',
        'Spend Focus for two extra hits when the bonus action is free.',
        'flurry',
      );
      step(
        'Monk 10',
        'Flurry of Blows',
        'Use the improved three-hit Flurry when the bonus action is free.',
        'flurry',
      );
      step(
        'Monk 5',
        'Extra Attack',
        'Use two attacks and consider Stunning Strike against a priority target.',
        'swings',
      );
      if (id === 'wyll-pride')
        open(
          'Monk 3',
          'Fight through pressure',
          'Spend Ki on a useful technique to gain temporary HP. Keep enough for the next round.',
        );
      if (id === 'wyll-sun')
        open(
          'Monk 3',
          'Start at range',
          'Use Radiant Sun Bolt from a clear lane. Choose the extra bolts or close in for Flurry.',
        );
      if (id === 'wyll-mystic') {
        open(
          'Monk 3',
          'Choose fists or magic',
          'Use a Wisdom spell when the target is hard to reach. Otherwise strike and follow up with Flurry.',
        );
        open(
          'Monk 6',
          'Use War Magic',
          'Make a monk weapon attack and replace one attack with an eligible cantrip. Leave the bonus action for Flurry.',
        );
        step(
          'Cleric 3',
          'Test Decaying Blade',
          'If learned, check Reaper against two adjacent enemies. Verify the target count and Touch of Death separately.',
          'domain',
        );
      }
      step(
        'Cleric 5',
        'Against a group',
        'Cast Spirit Guardians when several enemies will stay close. Protect concentration.',
        'control',
      );
    }
    if (id === 'wyll-blade') {
      open(1, 'Aim for Sneak Attack', 'Use a qualifying weapon and attack a target threatened by an ally.');
      open(
        'Rogue 3',
        'Strike with the sanctified blade',
        'Set up Sneak Attack. Spend Divine Points on Rend when the extra damage matters.',
      );
      step(
        'Monster Hunter 11',
        'Extra Attack',
        'Make two attacks and check the stronger Close Quarters prompt.',
        'swings',
      );
    }
    if (id === 'wyll-infernal') {
      open(
        1,
        'Bind the pact weapon',
        'Bind the weapon before the fight and use Charisma for melee attacks.',
      );
      open(
        'Warlock 5',
        'Strike twice',
        'Bind the weapon before combat and use Thirsting Blade for two attacks.',
      );
    }
  }
  if (has('Devourer'))
    step(
      'Monster Hunter 3',
      'Prepare a mutation',
      'Test an Infused weapon against a Wet enemy if available. Choose a defensive mutation for a harder approach.',
      'hunter',
    );
  if (has('Occultist'))
    guard(
      'Monster Hunter 3',
      'Arcane Interference',
      'Stay in weapon reach of enemy casters. A qualifying spell can trigger a weapon attack. It does not automatically cancel the spell.',
    );
  if (has('Carver'))
    guard(
      'Monster Hunter 3',
      'Close Quarters',
      'Check the reaction prompt on a melee weapon hit before committing your reaction.',
    );
  step(
    'Monster Hunter 2',
    'Studied Response',
    'Keep a reaction for an enemy attacking an ally. Other reaction options compete for the same turn.',
    'response',
  );
  step(
    'Warlock 5',
    'Eldritch Smite',
    'Reserve a pact slot for a critical hit or an enemy that needs to fall immediately.',
    'pact',
  );
  step(
    'Paladin 2',
    'Divine Smite',
    'Leave your bonus action available for a critical Divine Smite when possible.',
    'smite',
  );
  step(
    'Paladin 6',
    'Cover allies with your aura',
    'Position within 3 m of allies facing dangerous saves. Check their bonuses before ending your turn.',
    'aura',
  );
  step(
    'Monster Hunter 5',
    'Check Expert Strike',
    'Check the extra Intelligence bonus on a weapon or unarmed hit before choosing which attack to repeat.',
    'expert',
  );
  step(
    'Monster Hunter 6',
    'Use the lower crit threshold',
    'Look for the extra criticals in the combat log. Use advantage and reaction attacks to get more qualifying rolls.',
    'expert',
  );
  if (has('Devotion'))
    step(
      'Paladin 3',
      'Sacred Weapon',
      'Use Sacred Weapon when accuracy matters and you can afford the setup.',
      'oath',
    );
  return rows.sort((a, b) => a.at - b.at);
}
