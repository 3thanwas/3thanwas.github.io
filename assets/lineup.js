// Roster order is stable across saves and URLs. Only active membership changes.
export const slots = 6;

export function activeIds(chars, ids) {
  const matches = Array.isArray(ids) && ids.length === slots ? chars.filter((c) => ids.includes(c.id)) : [];
  return (matches.length === slots ? matches : chars.slice(0, slots)).map((c) => c.id);
}

export function orderParty(chars, ids) {
  const active = activeIds(chars, ids);
  return [...chars.filter((c) => active.includes(c.id)), ...chars.filter((c) => !active.includes(c.id))];
}

// A link carries only guide IDs for the active six. The fragment stays client-side.
// Older readers can still interpret the party level before the question mark.
export function partyLink(level, members) {
  const records = members.map(({ b, p, choices }) => [b.id, p.id, ...choices].join('~'));
  return '/#party/' + level + '?lineup=1.' + records.join('.');
}

// undefined means ordinary navigation. null means the entire snapshot is invalid.
export function readPartyLink(hash, chars, valid) {
  const [route, ...tail] = hash.split('?');
  if (!route.startsWith('#party/') || !tail.length) return;
  const params = new URLSearchParams(tail.join('?'));
  if (!params.has('lineup')) return;
  if (
    hash.length > 4096 ||
    params.getAll('lineup').length !== 1 ||
    !/^#party\/([1-9]|1[0-9]|20)$/.test(route)
  )
    return null;
  const [version, ...records] = params.get('lineup').split('.');
  if (version !== '1' || records.length !== slots) return null;
  const members = [];
  for (const record of records) {
    const [id, plan, ...choices] = record.split('~');
    const c = chars.find((c) => c.builds.some((b) => b.id === id));
    if (!c || members.some((m) => m.c === c)) return null;
    const b = c.builds.find((b) => b.id === id);
    const p = b.plans.find((p) => p.id === plan);
    if (!p || !valid(b, p, choices)) return null;
    members.push({ c, b, p, choices });
  }
  return { level: Number(route.slice(7)), members };
}

// A task only depends on choices up through this level. Changing a future feat
// should not invalidate progress, and different builds retain their own marks.
export function taskFor(b, plan, n) {
  if (!b.levels[n - 1]) return null;
  const taken = b.base.feats.filter((f) => f.level <= n).length;
  // Earlier saves can describe a different class at this same party level.
  const version = n >= b.base.revisedFrom ? b.base.routeRevision || 'v22' : b.base.previousRouteRevision;
  const revision = version ? version + '~' : '';
  return { key: b.id + '/' + n, value: revision + [plan.id, ...plan.choices.slice(0, taken)].join('~') };
}

export function restoreTasks(chars, saved) {
  const done = {};
  for (const c of chars)
    for (const b of c.builds)
      for (let i = 1; i <= b.levels.length; i++) {
        const key = b.id + '/' + i;
        const value = saved?.[key];
        if (typeof value === 'string' && /^[a-zA-Z0-9_~-]{1,256}$/.test(value)) done[key] = value;
      }
  return done;
}
