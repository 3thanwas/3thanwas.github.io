import { ic, esc as e, sections } from '../assets/art.js';
import { createRules } from '../assets/rules.js';
import { progression } from '../assets/combat.js';

const tags = (list, render) => list.map(render).join('\n');
const emblem = (c) => '<span class="sigil" style="--tint:' + c.accent + '">' + ic(c.id) + '</span>';
const lines = (list) => tags(list, (text) => '<p>' + e(text) + '</p>');
const pairs = (list) =>
  tags(
    list,
    (item) =>
      '<article class="readingRow"><h3>' +
      e(item.title || item.name) +
      '</h3><p>' +
      e(item.text) +
      '</p></article>',
  );
const hero = (label, title, subtitle) =>
  '<div class="hero"><img alt="" class="scenery" src="/assets/mountains.svg"><div class="heroContent"><div class="label">' +
  e(label) +
  '</div><h1>' +
  e(title) +
  '</h1><p class="classes">' +
  e(subtitle) +
  '</p></div></div>';
const block = (id, title, content) =>
  '<section id="' +
  id +
  '" class="readBlock"><h2>' +
  e(title) +
  '</h2><div class="paper">' +
  content +
  '</div></section>';
const rootLink =
  '<a class="readLogo" href="/#roster">' +
  ic('die') +
  '<span><small>Baldur’s Gate 3</small>Tao’s party</span></a>';
const buildLink = (b) =>
  '<a class="readLink" href="' +
  b.path +
  '"><span><strong>' +
  e(b.name) +
  '</strong><small>' +
  e(b.build) +
  '</small></span>' +
  ic('next') +
  '</a>';
function frame(content, accent = 'var(--mint)') {
  return (
    '<div id="reader" style="--accent:' +
    accent +
    '"><a href="#view" class="skip">Skip to guide</a><header class="mast"><div class="row between readWidth">' +
    rootLink +
    '<a class="readBack" href="/#roster">' +
    ic('party') +
    ' All builds</a></div></header><main id="view" data-section="levels" tabindex="-1" class="readWidth">' +
    content +
    '<footer class="footnote"><span>BG3 · V19 · Reading view</span><a href="#view">Back to top</a></footer></main></div>'
  );
}
export function overview(chars, data) {
  const count = chars.flatMap((c) => c.builds).length;
  const shortcuts =
    '<div class="readShortcuts">' +
    tags(
      chars,
      (c) =>
        '<a href="#' +
        c.id +
        '" style="--tint:' +
        c.accent +
        '">' +
        ic(c.id) +
        e(c.id === 'gnome' ? 'Gnome' : c.name) +
        '</a>',
    ) +
    '</div>';
  const tiles = (list) =>
    '<div class="readGrid">' +
    tags(
      list,
      (c) =>
        '<section class="paper readGroup" id="' +
        c.id +
        '" style="--tint:' +
        c.accent +
        '"><h3 class="row">' +
        emblem(c) +
        e(c.name) +
        '</h3>' +
        tags(c.builds, buildLink) +
        '</section>',
    ) +
    '</div>';
  return frame(
    hero(
      'Baldur’s Gate 3 · Field guide',
      'Party overview',
      '6 active · 2 in reserve · ' + count + ' builds',
    ) +
      '<nav id="roster" aria-label="All builds">' +
      shortcuts +
      '<h2>Active party</h2>' +
      tiles(chars.slice(0, 6)) +
      '<h2>In reserve</h2>' +
      tiles(chars.slice(6)) +
      '</nav>' +
      block('tactics', 'Party tactics', pairs(data.overview.tactics)),
  );
}
export function buildReader(c, b, data) {
  const { deriveBuild, scoreText } = createRules(data.featCatalog);
  const plans = b.plans.map((p) => deriveBuild(b.base, p, p.choices)),
    r = plans[0];
  const nav =
    '<nav class="readNav" aria-label="Build sections">' +
    tags(Object.entries(sections), ([id, label]) => '<a href="#' + id + '">' + label + '</a>') +
    '</nav>';
  const others = c.builds.filter((x) => x !== b);
  const stats = (label, v) =>
    '<p class="readStats"><b>' +
    label +
    '</b> ' +
    tags(scoreText(v).split(' · '), (stat) => '<span>' + e(stat) + '</span>') +
    '</p>';
  const steps = progression(b);
  const levels = tags(r.levels, (l) => {
    const n = l.level,
      feat = r.feats.find((f) => f.level === n);
    const facts = l.facts?.length
      ? '<dl>' +
        tags(l.facts, ([k, v]) => '<div><dt>' + e(k) + '</dt><dd>' + e(v) + '</dd></div>') +
        '</dl>'
      : '';
    const newSteps = steps.filter((s) => s.at === n);
    return (
      '<article class="readingRow" id="level-' +
      n +
      '"><h3><span class="levelTag">Lv. ' +
      n +
      '</span>' +
      e(l.take) +
      '</h3><p class="sub">' +
      e(l.split) +
      '</p><p>' +
      e(l.gain) +
      '</p>' +
      (feat ? '<p><strong>' + e(feat.choice) + '</strong> · ' + e(feat.result) + '</p>' : '') +
      '<details><summary>Level ' +
      n +
      ' details' +
      ic('down') +
      '</summary>' +
      stats('Scores', l.currentStats) +
      facts +
      tags(newSteps, (s) => '<p><b>' + e(s.title) + '</b> · ' + e(s.text) + '</p>') +
      '</details></article>'
    );
  });
  const feats = tags(
    plans,
    (p, i) =>
      '<article class="readingRow"><h3>' +
      e(b.plans[i].name) +
      '</h3><p>' +
      e(b.plans[i].summary) +
      '</p>' +
      '<ol>' +
      tags(
        p.feats,
        (f) =>
          '<li><a href="#level-' +
          f.level +
          '">Lv. ' +
          f.level +
          '</a> ' +
          e(f.choice) +
          '<p>' +
          e(f.result) +
          '</p></li>',
      ) +
      '</ol>' +
      stats('Final scores', p.stats.end) +
      '</article>',
  );
  const intro =
    '<article class="readIntro paper"><p>' +
    e(r.summary || r.role) +
    '</p>' +
    stats('Starting scores', r.stats.start) +
    '</article>';
  const blade = r.blade
    ? '<article class="readingRow"><h3>' +
      e(r.blade.feature) +
      ' · Level ' +
      r.blade.at +
      '</h3><p>' +
      e(r.blade.tip) +
      '</p></article>'
    : '';
  const meta = r.meta?.usage
    ? '<article class="readingRow"><h3>Metamagic · Level ' +
      r.meta.level +
      '</h3><p>' +
      e(r.meta.usage) +
      '</p></article>'
    : '';
  return frame(
    hero(c.name, b.name, b.build) +
      nav +
      intro +
      block('levels', 'Level plan', levels) +
      block('feats', 'Feat paths', feats) +
      block('gear', 'Equipment', pairs(r.gear)) +
      block(
        'combat',
        'Combat routine',
        blade +
          pairs(r.rotation) +
          '<a class="readBack" href="#spells">Spells &amp; abilities ' +
          ic('down') +
          '</a>',
      ) +
      block('spells', 'Spells & abilities', meta + pairs(r.spells)) +
      block(
        'notes',
        'Build notes',
        '<div class="readingRow">' + lines([...r.why, ...r.notes]) + '</div>' + pairs(r.alternatives),
      ) +
      (others.length ? block('alternatives', 'Other builds for ' + c.name, tags(others, buildLink)) : ''),
    c.accent,
  );
}
