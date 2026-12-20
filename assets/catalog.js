import { esc, ic } from './art.js';

// Shared by the generated HTML and the planner. The first build is the
// published default. Only the planner knows the visitor's saved selection.
export function badges(b, selected = false, preview = false) {
  const names = [
    b.isDefault && 'Default',
    selected && 'Selected',
    preview && 'Preview',
    b.base.baseline || b.base.flag,
  ].filter(Boolean);
  return names.length
    ? '<span class="markers">' +
        names
          .map(
            (name) =>
              '<span class="flag ' +
              (name === 'Selected' ? 'isSaved' : name === 'Preview' ? 'isPreview' : '') +
              '">' +
              esc(name) +
              '</span>',
          )
          .join('') +
        '</span>'
    : '';
}
export function tagsFor(b) {
  return (
    '<span class="traits"><span>' + esc(b.tags[0]) + '</span><span>' + esc(b.tags[1]) + '</span></span>'
  );
}
export function countFor(c) {
  return (
    '<span class="buildCount">' +
    c.builds.length +
    '<span class="sr"> ' +
    (c.builds.length === 1 ? 'build' : 'builds') +
    '</span></span>'
  );
}
export function heading(label, setup) {
  return (
    '<div class="heroTop"><div class="label">' +
    esc(label) +
    '</div><details class="modSetup" id="modSetup"><summary aria-label="' +
    esc(setup.summary) +
    ' · ' +
    esc(setup.title) +
    '">' +
    esc(setup.summary) +
    ic('down') +
    '</summary><div class="setupText"><b>' +
    esc(setup.title) +
    '</b><p>' +
    esc(setup.text) +
    '</p></div></details></div>'
  );
}
export function tacticGroups(data) {
  const tactics = data.overview.tactics.map((t, i) => ({ ...t, index: i }));
  return Object.entries(data.tacticGroups).map(([id, title]) => ({
    id,
    title,
    items: tactics.filter((t) => t.group === id),
  }));
}

// Match actual picks, including a customized path, up to the shorter build's cap.
export function firstFeatDifference(left, right) {
  const picks = (path) => new Map(path.feats.map((f) => [f.level, f.key]));
  const a = picks(left),
    b = picks(right);
  const cap = Math.min(left.levels.length, right.levels.length);
  for (let n = 1; n <= cap; n++) if (a.get(n) !== b.get(n)) return n;
  return null;
}
