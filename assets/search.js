// Search an entry's own text first. The build and character can qualify
// a hit (e.g. "Astarion shield") but cannot turn every row into a hit.
export function norm(s) {
  return String(s || '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036f’']/g, '')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();
}
export function indexGuide(chars, plan, data) {
  const rows = [];
  function add(c, b, cat, title, text, tab, action = '', level = 0, aliases = [], topic = '') {
    const detail = b ? c.name + ' · ' + b.name : topic;
    const head = norm(title);
    const own = norm(
      [cat, title, text, ...aliases, level ? 'level ' + level + ' lv ' + level : '', topic].join(' '),
    );
    const context = b ? norm(detail + ' ' + c.id) : '';
    rows.push({
      c,
      b,
      cat,
      title,
      text,
      tab,
      action,
      level,
      detail,
      head,
      own,
      context,
      aliases: aliases.map(norm),
    });
  }
  for (const c of chars)
    for (const b of c.builds) {
      const r = b.base,
        p = plan(b).r;
      add(
        c,
        b,
        'Build',
        b.name,
        [b.build, b.pitch, ...b.tags, r.baseline].join(' '),
        'levels',
        '',
        0,
        r.aliases,
      );
      if (r.stormLoadout && r.hunterMetrics)
        add(
          c,
          b,
          'Tool',
          'Storm gear · Crit calculator',
          'Crit calculator, critical hit chance, odds, Force Resonance',
          'levels',
          'storm',
        );
      if (r.blade) add(c, b, 'Combat', 'Homebrew Blade Cantrips', r.blade.tip, 'spells', 'blades');
      for (const [cat, list, tab, prefix] of [
        ['Gear', r.gear, 'gear', 'gear'],
        ['Spell or ability', r.spells, 'spells', 'spell'],
        ['Combat', r.rotation, 'combat', 'step'],
        ['Notes', r.alternatives, 'notes', 'option'],
      ])
        (list || []).forEach((it, i) =>
          add(c, b, cat, it.title || it.name, it.text, tab, prefix + '-' + i),
        );
      add(c, b, 'Notes', r.subtitle, [r.role, r.summary, ...r.notes, ...r.why].join(' '), 'notes');
      for (const l of p.levels)
        add(
          c,
          b,
          'Level ' + l.level,
          l.take,
          [l.milestone, l.gain].filter(Boolean).join(' · '),
          'levels',
          '',
          l.level,
        );
      for (const f of p.feats)
        add(c, b, 'Feat · Lv. ' + f.level, f.choice, f.result, 'feats', 'feat-' + f.level, f.level);
    }
  data.overview.tactics.forEach((t, i) =>
    add(
      null,
      null,
      'Party',
      t.title,
      t.text,
      'tactics',
      'tactic-' + i,
      0,
      [t.alias],
      data.tacticGroups[t.group],
    ),
  );
  for (const [label, items, key] of [
    ['Milestones', data.overview.milestones, 'topic0'],
    ['Careful Spell', data.careful, 'topic1'],
    ['Fighter roles', data.fighter, 'topic2'],
  ]) {
    items.forEach((t, i) =>
      add(
        null,
        null,
        'Party',
        t.title || t.name || 'Level ' + t.level,
        t.text,
        'tactics',
        key + '-' + i,
        0,
        [],
        label,
      ),
    );
  }
  return rows;
}
function category(r) {
  if (r.party) return 'Party';
  if (r.cat === 'Build') return 'Builds';
  if (r.cat === 'Tool') return 'Tools';
  if (r.tab === 'tactics') return 'Party tactics';
  if (r.cat === 'Spell or ability') return 'Spells & abilities';
  if (r.tab === 'levels') return 'Levels';
  if (r.tab === 'feats') return 'Feats';
  return r.cat;
}
export function queryGuide(rows, value, { scope = 'all', chosen, chars, active, level }) {
  const q = norm(value);
  const isSelected = (r) => r.c && chosen(r.c) === r.b;
  const allowed = (r) =>
    scope === 'all' ||
    (scope === 'selected' && isSelected(r)) ||
    (scope === 'active' && isSelected(r) && chars.indexOf(r.c) < 6) ||
    r.c?.id === scope;
  const lvMatch = q.match(/^(?:level |lv |lvl )?(\d{1,2})$/);
  const lv = lvMatch ? +lvMatch[1] : 0,
    levelOnly = lv > 0 && lv <= 20;
  const character = chars.find((c) => norm(c.name) === q || c.id === q);
  const tokens = q
    .replace(/\blvl (?=\d)/g, 'level ')
    .split(' ')
    .filter(Boolean);
  const nameHits = q && rows.filter((r) => r.cat === 'Build' && (r.head === q || r.aliases.includes(q)));
  const named = nameHits?.length > 0;
  // Treat a role as a request for builds, including related roles like ranged support.
  const byRole = q && rows.some((r) => r.cat === 'Build' && norm(r.b.tags[0]) === q);
  const qualified = q.match(/(?:^| )(?:level|lv|lvl) (\d{1,2})(?: |$)/);
  const short = q.match(/^(.+?) (?:lv ?|level ?|lvl ?)?([0-9]{1,2})$/);
  const target = short && chars.find((c) => norm(c.name) === short[1] || c.id === short[1]);
  const candidates = rows.filter((r) => {
    if (!allowed(r)) return false;
    if (!q) return r.cat === 'Build' && (scope !== 'all' || isSelected(r));
    if (levelOnly) return r.tab === 'levels' && r.level === lv;
    if (character) return r.cat === 'Build' && r.c === character;
    if (named) return nameHits.includes(r);
    if (byRole) return r.cat === 'Build' && norm(r.b.tags[0]).includes(q);
    if (qualified && r.level !== +qualified[1]) return false;
    if (tokens.every((t) => r.own.includes(t))) return true;
    if (!tokens.every((t) => r.own.includes(t) || r.context.includes(t))) return false;
    return r.cat === 'Build' || tokens.some((t) => r.own.includes(t) && !r.context.includes(t));
  });
  function score(r) {
    return (
      (r.head === q
        ? 500
        : r.head.startsWith(q)
          ? 185
          : r.head.includes(q)
            ? 152
            : r.own.includes(q)
              ? 50
              : 0) +
      (r.cat === 'Build' ? 35 : 0) +
      (isSelected(r) ? 22 : 0) +
      (r.b === active ? 9 : 0) +
      (r.level === level ? 3 : 0) +
      (target && r.c === target && r.level === Number(short[2]) && r.tab === 'levels' ? 800 : 0) +
      (r.action === 'storm' &&
      (q.includes('calc') || ['crit', 'critical', 'critical hit', 'crit chance', 'crit odds'].includes(q))
        ? 700 + (r.b === active ? 50 : 0)
        : 0) +
      (q === 'wet' && r.tab === 'tactics' && r.head.includes('wet')
        ? 600 + (r.head.startsWith('apply') ? 100 : 0)
        : 0) +
      (r.tab === 'tactics' && r.aliases.includes(q) ? 400 : 0)
    );
  }
  if (q) candidates.sort((a, b) => score(b) - score(a));
  const seen = new Map(),
    buckets = new Map();
  for (const r of candidates) {
    const combine =
      r.c &&
      r.cat !== 'Build' &&
      (levelOnly || ['spells', 'gear', 'feats'].includes(r.tab) || r.cat === 'Combat' || r.cat === 'Tool');
    const key = combine ? [r.c.id, r.cat, levelOnly ? 'level' : r.head].join('|') : r;
    if (seen.has(key)) {
      seen.get(key).push(r);
      continue;
    }
    const group = [r],
      cat = category(r);
    seen.set(key, group);
    if (!buckets.has(cat)) buckets.set(cat, []);
    buckets.get(cat).push(group);
  }
  const groups = [...buckets.values()].flat();
  if (levelOnly && ['all', 'selected', 'active'].includes(scope))
    groups.unshift([
      {
        party: true,
        cat: 'Party level',
        title: 'Preview party level ' + lv,
        detail: 'See the selected builds together',
        level: lv,
      },
    ]);
  return { q, groups, category, matchCount: candidates.length };
}
