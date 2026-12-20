import { badges, tagsFor, countFor, heading, tacticGroups } from '../assets/catalog.js';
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
const hero = (label, title, subtitle, setup) =>
  '<div class="hero"><img alt="" aria-hidden="true" class="scenery" src="/assets/mountains.svg"><div class="heroContent">' +
  heading(label, setup) +
  '<h1>' +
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
  '<a class="readLogo" href="/">' +
  ic('die') +
  '<span><small>Baldur’s Gate 3</small>Tao’s party</span></a>';
const buildLink = (b) =>
  '<a class="readLink" href="' +
  b.path +
  '" aria-label="' +
  e(b.name + ' · ' + b.base.name) +
  '" aria-describedby="split-' +
  b.id +
  '"><span class="grow"><span class="buildNameLine"><strong>' +
  e(b.name) +
  '</strong>' +
  badges(b) +
  '</span><small id="split-' +
  b.id +
  '">' +
  e(b.build) +
  '</small>' +
  tagsFor(b) +
  '</span>' +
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
    '<footer class="footnote"><span>BG3 · V24 · Static guide</span><a href="#view">Back to top</a></footer></main></div>'
  );
}
export function overview(chars, data) {
  const count = chars.flatMap((c) => c.builds).length;
  const jumps = (list, title) =>
    '<div><div class="label groupTitle">' +
    title +
    '</div><div class="readShortcuts">' +
    tags(
      list,
      (c) =>
        '<a href="#' +
        c.id +
        '" style="--tint:' +
        c.accent +
        '"><span class="shortcutIcon">' +
        ic(c.id) +
        countFor(c) +
        '</span><span>' +
        e(c.name) +
        '</span></a>',
    ) +
    '</div></div>';
  const shortcuts =
    '<div class="jumpGroups">' +
    jumps(chars.slice(0, 6), 'Active party') +
    jumps(chars.slice(6), 'Reserve') +
    '</div>';
  const groups = tacticGroups(data);
  const tactics =
    '<section id="tactics"><h2>Party tactics</h2><nav aria-label="Tactic topics" class="readTopics">' +
    tags(groups, (g) => '<a href="#tactics-' + g.id + '">' + e(g.title) + '</a>') +
    '</nav>' +
    tags(
      groups,
      (g) =>
        '<section class="topicGroup" id="tactics-' +
        g.id +
        '"><h3>' +
        e(g.title) +
        '</h3><div class="paper">' +
        tags(
          g.items,
          (t) =>
            '<article class="readingRow" id="tactic-' +
            t.index +
            '"><h4>' +
            e(t.title) +
            '</h4><p>' +
            e(t.text) +
            '</p></article>',
        ) +
        '</div></section>',
    ) +
    '</section>';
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
        countFor(c) +
        '</h3>' +
        tags(c.builds, buildLink) +
        '</section>',
    ) +
    '</div>';
  return frame(
    hero(
      'BG3 · Field guide',
      'Party overview',
      '6 active · 2 in reserve · ' + count + ' builds',
      data.setup,
    ) +
      '<nav id="roster" aria-label="All builds">' +
      shortcuts +
      '<h2>Active party</h2>' +
      tiles(chars.slice(0, 6)) +
      '<h2>In reserve</h2>' +
      tiles(chars.slice(6)) +
      '</nav>' +
      tactics,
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
  const roadmap =
    '<div class="readingRow"><h3>Level roadmap</h3><p>' +
    e(r.routeNote) +
    '</p><ul class="readMarks">' +
    tags(
      r.levels.filter((l) => l.milestone),
      (l) =>
        '<li><a href="#level-' +
        l.level +
        '">Lv. ' +
        l.level +
        ' · ' +
        e(l.milestone) +
        '</a> <small>' +
        e(l.take) +
        '</small></li>',
    ) +
    '</ul></div>';
  const intro =
    '<article class="readIntro paper"><div class="buildNameLine">' +
    badges(b) +
    tagsFor(b) +
    '</div>' +
    (b.base.baseline || b.base.flag ? '<p>' + e(b.pitch) + '</p>' : '') +
    '<p>' +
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
    hero(c.name, b.name, b.build, data.setup) +
      nav +
      intro +
      block('levels', 'Level plan', roadmap + levels) +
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

export function missingPage(chars) {
  return frame(
    '<div class="hero"><img class="scenery" src="/assets/mountains.svg" alt="" aria-hidden="true"><div class="heroContent"><div class="label">BG3 · Error 404</div><h1>Page not found</h1><p class="classes">This link may be out of date. Choose a character below or return to the party overview.</p></div></div>' +
      '<a class="btn recoveryLink" href="/#roster">' +
      ic('party') +
      ' Party overview</a><h2>Default builds</h2><nav class="readGrid" aria-label="Default builds">' +
      tags(
        chars,
        (c) =>
          '<a class="readLink paper" href="' +
          c.builds[0].path +
          '">' +
          emblem(c) +
          '<span class="grow"><strong>' +
          e(c.name) +
          '</strong><small>' +
          e(c.builds[0].name) +
          '</small></span>' +
          ic('next') +
          '</a>',
      ) +
      '</nav>',
  );
}
