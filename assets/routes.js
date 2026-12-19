// Every build owns a real page. Share just the selected path, level and optional picks.
// The section fragment is also a working anchor in the HTML reader.
export function guidePath(home, build, section, level, plan) {
  if (home) return '/#party/' + level;
  const params = new URLSearchParams({ level, plan: plan.id });
  if (plan.custom) params.set('picks', plan.choices.join(','));
  return build.path + '?' + params + '#' + section;
}
export function currentPath(loc) {
  return loc.pathname + loc.search + loc.hash;
}
export function readLocation(loc, chars) {
  const hash = loc.hash.slice(1);
  const [path, query = ''] = hash.split('?');
  const [c, b, t, n, f] = path.split('/');
  if (c === 'party' || c === 'overview') return { character: c, level: b };
  // Keep bookmarks and copied links from the single-file guide working.
  if (chars.some((x) => c === x.id || c === 'character-' + x.id)) {
    return {
      character: c,
      build: b,
      section: t,
      level: n,
      plan: f,
      picks: new URLSearchParams(query).get('picks')?.split(','),
    };
  }
  const pathname = loc.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  const params = new URLSearchParams(loc.search);
  for (const ch of chars) {
    const build = ch.builds.find((x) => x.path === pathname);
    if (build) {
      const lv = /^level-(\d+)$/.exec(hash);
      return {
        character: ch.id,
        build: build.id,
        section: hash,
        level: lv?.[1] || params.get('level'),
        plan: params.get('plan'),
        picks: params.get('picks')?.split(','),
      };
    }
  }
  if (hash === 'view' || hash === 'roster') return { character: 'party' };
  return {};
}
