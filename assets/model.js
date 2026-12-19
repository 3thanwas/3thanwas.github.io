import { array } from './rules.js';
export function party(data) {
  const chars = data.characters.map((c) => ({
    id: c.id,
    name: c.name,
    accent: c.accent,
    builds: [c, ...array(c.variants)].map((base, i) => ({
      id: base.id,
      isDefault: i === 0,
      tags: base.tags,
      path: '/builds/' + c.id + '/' + base.slug + '/',
      base,
      name: base.shortName || base.variantLabel || base.build,
      build: base.build,
      pitch: base.pitch || base.role,
      legacy: 'character-' + c.id + '-build-' + base.id + '-' + (base.uiBuildIndex ?? i),
      levels: base.levels.map((l) => [l.take, l.split, l.gain]),
      plans: base.featPlans.map((p) => ({ ...p, name: p.label })),
    })),
  }));
  return chars;
}
