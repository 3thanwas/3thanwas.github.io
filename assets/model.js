import { array } from './rules.js';
export function party(data) {
  const chars = data.characters.map((c) => ({
    id: c.id,
    name: c.name,
    accent: c.accent,
    builds: [c, ...array(c.variants)].map((base, i) => ({
      id: base.id,
      isDefault: base.id === (c.defaultBuildId ?? c.id),
      tags: base.tags,
      path: '/builds/' + c.id + '/' + base.slug + '/',
      base,
      name: base.shortName || base.variantLabel || base.build,
      build: base.build,
      pitch: base.pitch || base.role,
      legacy: 'character-' + c.id + '-build-' + base.id + '-' + (base.uiBuildIndex ?? i),
      levels: base.levels.map((l) => [l.take, l.split, l.gain]),
      plans: base.featPlans.map((p) => ({ ...p, name: p.label })),
    }))
      // Reorder after assigning legacy keys so saved selections keep their original IDs.
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
  }));
  return chars;
}
