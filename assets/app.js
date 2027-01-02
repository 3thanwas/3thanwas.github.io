import {
  activeIds,
  orderParty,
  partyLink,
  readPartyLink,
  taskFor,
  restoreTasks,
  slots,
} from './lineup.js?v=24';
import { editParty, taskList, partyTools, shareOptions, reviewParty } from './party-ui.js?v=25';
import { firstFeatDifference, heading, tagsFor, badges, tacticGroups } from './catalog.js?v=25';
import { indexGuide, queryGuide } from './search.js?v=25';
import { guideThemes } from './themes.js';
import { esc, ic, btn, sections, engraving } from './art.js';
import { createRules, array, critThresholds } from './rules.js?v=29';
import { party } from './model.js?v=21';
import { progression } from './combat.js?v=28';
import { readLocation, guidePath, currentPath } from './routes.js';

export function mount(data) {
  const $ = (id) => document.getElementById(id);
  const abilities = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const { featCatalog } = data;
  const { deriveBuild, choicesValid, eligible, scoreText } = createRules(featCatalog);
  const chars = party(data);
  function roster() {
    function group(title, list) {
      return (
        '<div class="roster"><div class="label groupTitle">' +
        title +
        '</div>' +
        list
          .map(
            (c) =>
              '<button class="navitem" style="--tint:' +
              c.accent +
              '" data-act="char:' +
              c.id +
              '" aria-current="' +
              (c === C() && !state.home) +
              '"><span class="sigil">' +
              ic(c.id) +
              '</span><span class="grow"><strong>' +
              esc(c.name) +
              '</strong><small>' +
              esc(chosen(c).name) +
              '</small></span>' +
              (c === C() && !state.home ? ic('next') : '') +
              '</button>',
          )
          .join('') +
        '</div>'
      );
    }
    return group('Active party', playing()) + group('In reserve', resting());
  }
  function stepper(n = N(), label = preview || !state.home ? 'Preview level' : 'Party level') {
    return (
      '<div class="stepper" role="group" aria-label="' +
      label +
      '"><button class="iBtn" data-act="minus" aria-label="Previous level" ' +
      (n <= 1 ? 'disabled' : '') +
      '>' +
      ic('prev') +
      '</button><select aria-label="' +
      label +
      '" data-choose="level">' +
      Array.from(
        { length: 20 },
        (_, i) =>
          '<option value="' +
          (i + 1) +
          '" ' +
          (i + 1 === n ? 'selected' : '') +
          '>Level ' +
          (i + 1) +
          '</option>',
      ).join('') +
      '</select><button class="iBtn" data-act="plus" aria-label="Next level" ' +
      (n >= 20 ? 'disabled' : '') +
      '>' +
      ic('next') +
      '</button></div>'
    );
  }
  function stats(v) {
    return (
      '<div class="stats">' +
      v
        .map(
          (val, i) =>
            '<div class="stat ' +
            (val === Math.max(...v) ? 'best' : '') +
            '"><div class="label">' +
            abilities[i] +
            '</div><strong>' +
            val +
            '</strong></div>',
        )
        .join('') +
      '</div>'
    );
  }

  const members = chars.flatMap((c) => c.builds);
  let preview = null,
    origin = null,
    taskMember = null;
  // Store a return location, never a second copy of saved selections.
  function rememberOrigin() {
    if (!preview)
      origin = { place: place(), scene: pop.open ? history.state?.scene : capture(), taskMember };
  }
  function viewLevel(n, focus = '', toLevels = false) {
    const wasPreview = !!preview;
    rememberOrigin();
    if (toLevels) state.tab = 'levels';
    startPreview(state.home ? null : B(), n, true);
    navigate(wasPreview && !toLevels, focus);
  }
  const N = () => preview?.n ?? state.n,
    C = () => chars.find((c) => c.id === state.c) || chars[1];
  const chosen = (c) => c.builds.find((b) => b.id === state.build[c.id]) || c.builds[0];
  const B = () => preview?.b || chosen(C());
  const pop = $('popup'),
    storageKey = 'bg3-field-guide:party-v17',
    v16 = 'bg3-field-guide:tao-s-new-party:';
  function read(k, json = false) {
    try {
      const v = localStorage.getItem(k);
      return json ? JSON.parse(v) : v;
    } catch {
      return null;
    }
  }
  function level(n) {
    return Math.min(20, Math.max(1, Math.round(Number(n)) || 1));
  }
  const old = read(storageKey, true);
  const state = {
    home: true,
    c: 'gnome',
    n: 1,
    tab: 'levels',
    build: {},
    plans: {},
    picks: {},
    storm: {},
    active: activeIds(chars, old?.active),
    done: restoreTasks(chars, old?.done),
    showFacts: true,
    spells: false,
  };
  let incoming = null;
  let canSave = true;
  const slot = (b, p) => b.id + '/' + p.id;
  const same = (a, b) => Array.isArray(a) && a.length === b.length && a.every((x, i) => x === b[i]);
  function valid(b, p, ch) {
    return (
      Array.isArray(ch) &&
      ch.every((x) => typeof x === 'string' && Object.hasOwn(featCatalog, x)) &&
      choicesValid(b.base, p, ch)
    );
  }
  function restore() {
    const active = old?.c || read(v16 + 'active')?.replace(/^character-/, '');
    for (const c of chars) {
      if (active === c.id) {
        state.home = old?.home === true;
        state.c = c.id;
      }
      const saved = old?.build?.[c.id] || read(v16 + 'character-' + c.id + ':variant');
      state.build[c.id] = (c.builds.find((b) => b.id === saved || b.legacy === saved) || c.builds[0]).id;
      for (const b of c.builds) {
        const legacy = old ? null : read(v16 + b.legacy + ':feat-plan-v9', true);
        const preset = b.plans.find((p) => p.id === (old?.plans?.[b.id] || legacy?.plan)) || b.plans[0];
        state.plans[b.id] = preset.id;
        for (const p of b.plans) {
          let picks = old?.picks?.[slot(b, p)] || (p === preset ? legacy?.choices : null);
          if (!old && !legacy && b.base.featDefault && p === preset) {
            const key = { rush: 'RUSH-CHA', accuracy: 'EA-CHA', fey: 'FEY-CHA' }[
              read(v16 + b.id + ':feat-4')
            ];
            if (key) picks = [key, ...p.choices.slice(1)];
          }
          if (valid(b, p, picks) && !same(picks, p.choices)) state.picks[slot(b, p)] = picks;
        }
        const st = old?.storm?.[b.id];
        if (st)
          state.storm[b.id] = {
            r: Math.min(3, Math.max(0, parseInt(st.r) || 0)),
            g: Math.min(5, Math.max(0, parseInt(st.g) || 0)),
            adv: !!st.adv,
          };
      }
    }
    state.n = level(old?.n || read(v16 + B().legacy + ':level'));
    if (!old && state.home) state.n = 1;
    if (Object.hasOwn(sections, old?.tab)) state.tab = old.tab;
    state.spells = old?.spells === true;
    state.showFacts = old?.showFacts !== false;
  }
  restore();
  const preset = (b) => b.plans.find((p) => p.id === state.plans[b.id]) || b.plans[0];
  const picksFor = (b, p) => state.picks[slot(b, p)] || p.choices;
  const derived = new Map();
  function P(b) {
    const external = incoming?.b === b;
    const plan = external ? incoming.p : preset(b),
      choices = external ? incoming.choices : picksFor(b, plan);
    const key = plan.id + ':' + choices.join(',');
    const cache = derived.get(b);
    if (cache?.key === key) return cache;
    const r = deriveBuild(b.base, plan, choices);
    const model = {
      ...plan,
      key,
      choices,
      plan,
      r,
      custom: !same(choices, plan.choices),
      start: r.stats.start,
      end: r.stats.end,
      feats: r.feats.map((f) => [f.level, f.choice, f.result, featCatalog[f.key].delta]),
    };
    derived.set(b, model);
    return model;
  }
  function applyPicks(b, p, choices) {
    if (!valid(b, p, choices)) return;
    state.plans[b.id] = p.id;
    if (!same(choices, p.choices)) state.picks[slot(b, p)] = [...choices];
    else delete state.picks[slot(b, p)];
    incoming = null;
  }
  function score(b, n) {
    return P(b).r.levels[n - 1]?.currentStats || P(b).end;
  }
  function gainAt(b, n) {
    const l = P(b).r.levels[n - 1];
    if (!l) return 'This plan ends at level ' + b.levels.length + '.';
    let t = l.gain;
    if (t.startsWith(l.take + ': ')) t = t.slice(l.take.length + 2);
    return esc(t);
  }
  function destination() {
    return guidePath(
      state.home,
      B(),
      state.spells && state.tab === 'combat' ? 'spells' : state.tab,
      N(),
      P(B()),
    );
  }
  let timer;
  function toast(s) {
    clearTimeout(timer);
    $('toast').textContent = s;
    timer = setTimeout(() => {
      $('toast').textContent = '';
    }, 2800);
  }
  function announce(s) {
    $('announce').textContent = s;
  }

  function themeSwitch() {
    return (
      '<div class="themeSwitch" role="group" aria-label="Color theme"><button type="button" id="cycleTheme" data-cycle-theme><span class="miniPalette" aria-hidden="true"><i></i><i></i><i></i></span><span class="themeName"></span></button><button id="chooseTheme" data-act="themes" aria-label="Choose a theme" title="Choose a theme" aria-haspopup="dialog" aria-controls="popup">' +
      ic('down') +
      '</button></div>'
    );
  }
  function themeCards() {
    const cards = guideThemes.entries
      .map((p) => {
        const paint = ['base', 'surface', 'overlay', 'gold', 'rose', 'iris', 'pine', 'foam', 'love', 'text']
          .map((k) => '--sw-' + k + ':' + p[k])
          .join(';');
        return (
          '<button type="button" class="paletteCard" style="' +
          paint +
          '" data-palette="' +
          esc(p.id) +
          '" aria-pressed="' +
          (p === guideThemes.current) +
          '">' +
          '<span class="paletteArt" aria-hidden="true"><svg viewBox="0 0 220 80" preserveAspectRatio="xMidYMid slice"><rect width="220" height="80" fill="var(--sw-base)"/>' +
          '<circle cx="160" cy="43" r="27" stroke="var(--sw-gold)" opacity=".58" fill="none"/><circle cx="160" cy="43" r="32" stroke="var(--sw-gold)" stroke-dasharray="1 3" opacity=".58" fill="none"/><path d="M160 6v8m-30 29h-7m67 0h7" stroke="var(--sw-gold)"/><circle cx="160" cy="43" r="20" fill="var(--sw-gold)"/>' +
          '<path d="M0 54 12 44 26 50 32 42 40 45 49 38 57 40 65 32 70 37 76 28 81 35 88 33 102 44 111 42 122 51 133 43 140 46 153 37 160 40 168 44 175 41 182 35 188 38 195 30 199 35 204 33 220 45V80H0Z" fill="var(--sw-iris)" opacity=".58"/>' +
          '<path d="M0 36 9 42 14 41 20 49 28 45 36 46 51 58 60 56 69 61 91 47 95 48 101 41 108 42 113 36 119 39 123 35 146 53 151 51 159 57 177 42 181 47 186 46 195 53 210 40 215 44 220 39V80H0Z" fill="var(--sw-pine)" opacity=".83"/>' +
          '<path d="M0 52 16 57 21 54 29 62 39 59 41 62 55 64 68 57 79 59 89 67 100 64 106 67 123 55 135 62 145 59 153 54 171 62 186 54 191 57 203 48 209 53 214 51 220 57V80H0Z" fill="var(--sw-overlay)"/>' +
          '<path d="M29 19h8m-4-4v8m23 5h4m-2-2v4m59-17h5m-2.5-2.5v5" stroke="var(--sw-rose)"/></svg>' +
          '<span class="paletteCheck">' +
          ic('check') +
          '</span></span>' +
          '<span class="paletteInfo"><strong>' +
          esc(p.name) +
          '</strong><span class="row between"><span class="sub">' +
          (guideThemes.isLight(p) ? 'Light' : 'Dark') +
          '</span><span class="colors" aria-hidden="true">' +
          ['love', 'gold', 'rose', 'pine', 'foam', 'iris']
            .map((k) => '<i style="background:var(--sw-' + k + ')"></i>')
            .join('') +
          '</span></span></span></button>'
        );
      })
      .join('');
    return (
      '<div class="paletteGrid">' +
      cards +
      '</div><div class="paletteFoot row between"><span class="sub" id="themeStatus" role="status">Tap the striped circle in the header to cycle themes.</span>' +
      btn('close', 'Done', '', 'primary') +
      '</div>'
    );
  }
  function syncThemeUI() {
    const p = guideThemes.current,
      n = guideThemes.next,
      cycle = $('cycleTheme');
    if (cycle) {
      cycle.title = 'Next theme · ' + n.name;
      cycle.setAttribute('aria-label', 'Current theme: ' + p.name + '. Switch to ' + n.name);
      cycle.querySelector('.themeName').textContent = p.name;
    }
    if (pop.open && pop.dataset.type === 'themes') {
      pop
        .querySelectorAll('[data-palette]')
        .forEach((b) => b.setAttribute('aria-pressed', b.dataset.palette === p.id));
    }
  }
  function switchTheme(id, store = true) {
    const saved = guideThemes.apply(id, store);
    syncThemeUI();
    const name = guideThemes.current.name;
    if (pop.open && pop.dataset.type === 'themes') {
      $('themeStatus').textContent = name + (saved ? ' · Saved in this browser' : ' · This tab only');
    } else toast(name + (saved ? '' : ' · This tab only'));
  }
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-palette],button[data-cycle-theme]');
    if (button) switchTheme(button.dataset.palette || guideThemes.next.id);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === guideThemes.preference || e.key === null) switchTheme(e.newValue, false);
  });

  function header() {
    const search =
      '<button class="btn quickSearch" data-act="search" aria-label="Search the guide" aria-keyshortcuts="Control+k Meta+k /">' +
      ic('search') +
      '<span>Search</span><kbd>/</kbd></button>';
    $('mast').innerHTML =
      '<button class="brand" data-act="home" aria-description="Party overview">' +
      ic('die') +
      '<span><small>Baldur’s Gate 3</small> Tao’s party</span></button>' +
      '<button class="btn mobile mobileMenu" data-act="party" aria-label="Party">' +
      ic('party') +
      '<span>Party</span></button>' +
      '<div class="nowViewing" aria-hidden="true"><strong>' +
      (state.home
        ? 'Tao’s party'
        : C().id === 'gnome'
          ? '<span class="fullName">Artificer gnome</span><span class="shortName">Gnome</span>'
          : esc(C().name)) +
      '<span class="shortLevel"> · ' +
      N() +
      '</span></strong><small><span class="longLevel">Level ' +
      N() +
      '</span><span class="nowBuild"><span class="longLevel"> · </span>' +
      esc(state.home ? 'Overview' : B().name) +
      '</span></small></div><div class="row tools">' +
      search +
      themeSwitch() +
      '<button class="btn share" data-act="share" aria-label="' +
      (state.home ? 'Share party or level' : 'Copy link to this build') +
      '">' +
      ic('share') +
      '<span>' +
      (state.home ? 'Share party' : 'Copy link') +
      '</span></button></div>';
    syncThemeUI();
    $('party').innerHTML =
      '<button class="row overviewLink" data-act="home" aria-current="' +
      state.home +
      '">' +
      ic('party') +
      'Party overview</button>' +
      roster() +
      '<div class="railFoot">' +
      btn('tactics', 'Party tactics', 'notes', 'flat') +
      '<div class="sub">6 active · 2 in reserve</div></div>';
  }

  // Links, lookups and alternative builds are a working view of the party.
  // Only the explicit actions below transfer their differences to saved choices.
  let lastPlace = place(),
    undoEdit = null,
    historyBusy = false;
  const lineup = () => orderParty(chars, state.active);
  const playing = () => lineup().slice(0, slots);
  const resting = () => lineup().slice(slots);
  let draftIds = [],
    sharedParty,
    undoParty = null;

  function tasks() {
    return playing().map((c) => {
      const b = chosen(c),
        p = P(b),
        task = taskFor(b, p, state.n);
      return {
        c,
        b,
        task,
        step: p.r.levels[state.n - 1],
        feat: p.r.feats.find((f) => f.level === state.n),
        done: !!task && state.done[task.key] === task.value,
      };
    });
  }
  const completed = () => tasks().filter((t) => t.done).length;
  function syncTasks() {
    const count = completed(),
      missing = tasks().filter((t) => !t.task).length;
    $('taskCount').textContent = missing
      ? count + ' complete · ' + missing + (missing === 1 ? ' needs a path' : ' need paths')
      : count === slots
        ? 'All six complete'
        : count + ' of ' + slots + ' complete';
    $('taskProgress').value = count;
    const badge = $('view').querySelector('.countDone');
    if (badge) badge.textContent = count + '/' + slots;
  }
  function syncDraft() {
    const count = draftIds.length,
      diff = slots - count;
    $('lineupCount').textContent =
      diff < 0 ? 'Remove ' + -diff + ' to save' : diff > 0 ? 'Choose ' + diff + ' more' : '6 of 6 active';
    for (const tile of pop.querySelectorAll('.lineupTile')) {
      tile.setAttribute('aria-pressed', String(draftIds.includes(tile.dataset.act.split(':')[1])));
    }
    pop.querySelector('[data-act="saveParty"]').disabled = !!diff;
  }
  function selection() {
    const { active, n, build, plans, picks } = state;
    return JSON.stringify({ active, n, build, plans, picks });
  }
  function setParty(snapshot) {
    const before = selection();
    state.active = activeIds(chars, snapshot ? snapshot.members.map((m) => m.c.id) : draftIds);
    if (snapshot) {
      clearPreview();
      taskMember = null;
      state.home = true;
      state.n = snapshot.level;
      expandedParty = showGains();
      for (const { c, b, p, choices } of snapshot.members) {
        state.build[c.id] = b.id;
        applyPicks(b, p, choices);
      }
      undoEdit = null;
    }
    const after = selection();
    if (before !== after) undoParty = { before, after, imported: !!snapshot };
    sharedParty = undefined;
    navigate(true, '[data-act="lineup"]');
    if (before === after) toast('Party already matches');
  }
  function undoPartyView() {
    if (!undoParty || (preview && !undoParty.partial)) return '';
    return (
      '<div class="undoBar row between" role="status"><span>' +
      (undoParty.label
        ? esc(undoParty.label)
        : undoParty.imported
          ? 'Shared party applied'
          : 'Active party updated') +
      '</span>' +
      btn('undoParty', 'Undo', 'undo') +
      '</div>'
    );
  }
  function packageParty() {
    return partyLink(
      N(),
      playing().map((c) => {
        const b = chosen(c),
          p = preset(b);
        return { b, p, choices: picksFor(b, p) };
      }),
    );
  }
  async function copyParty(full) {
    const url = new URL(full ? packageParty() : linkUrl(), location.origin).href;
    const feedback = $('copyFeedback');
    try {
      await navigator.clipboard.writeText(url);
      feedback.textContent = full ? 'Party link copied' : 'Level link copied';
      if (!feedback.isConnected) toast(feedback.textContent);
    } catch {
      feedback.innerHTML =
        '<label for="copyPartyText">Copy this link</label><textarea readonly id="copyPartyText" rows="3">' +
        esc(url) +
        '</textarea>';
      feedback.querySelector('textarea').select();
    }
  }
  // Preserve the shared fragment on reload. Opening it alone never writes a save.
  function openShared() {
    sharedParty = readPartyLink(location.hash, chars, valid);
    if (sharedParty === undefined) return false;
    if (sharedParty) {
      sharedParty.leaving = playing()
        .filter((c) => !sharedParty.members.some((m) => m.c === c))
        .map((c) => c.name);
      for (const member of sharedParty.members) {
        const { c, b, p, choices } = member;
        member.changes = [
          !state.active.includes(c.id) && 'Joining',
          chosen(c) !== b && 'New build',
          (p !== preset(b) || !same(choices, picksFor(b, p))) && 'New feats',
        ].filter(Boolean);
      }
    }
    render();
    dialogView('received');
    return true;
  }

  function place() {
    const { c, tab, spells, home } = state;
    return { c, tab, spells, home };
  }
  function persist() {
    if (undoParty && selection() !== undoParty.after) undoParty = null;
    if (!preview && !incoming) lastPlace = place();
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...state, ...lastPlace }));
      canSave = true;
    } catch {
      canSave = false;
    }
  }
  function clearPreview() {
    origin = null;
    preview = null;
    incoming = null;
  }
  function startPreview(b, n, force = false) {
    const next = level(n);
    preview = force || next !== state.n || (b && b !== chosen(C())) || incoming ? { b, n: next } : null;
  }
  function readRoute(inside = false) {
    const { character: c, build: b, section: t, level: n, plan: f, picks } = readLocation(location, chars);
    clearPreview();
    taskMember = history.state?.taskMember || null;
    if (!c) return;
    origin = history.state?.origin || { place: lastPlace };
    if (c === 'party' || c === 'overview') {
      state.home = true;
      startPreview(null, inside && !history.state?.look ? state.n : n || state.n, !!history.state?.look);
      return;
    }
    const ch = chars.find((x) => x.id === c || 'character-' + x.id === c);
    if (!ch) return;
    state.c = ch.id;
    state.home = false;
    state.spells = t === 'spells';
    state.tab = state.spells ? 'combat' : Object.hasOwn(sections, t) ? t : 'levels';
    const selected = ch.builds.find((x) => x.id === b) || chosen(ch);
    const plan = selected.plans.find((x) => x.id === f);
    if (plan) {
      const custom = picks || plan.choices;
      const choices = valid(selected, plan, custom) ? custom : plan.choices;
      if (plan !== preset(selected) || !same(choices, picksFor(selected, plan)))
        incoming = { b: selected, p: plan, choices };
    }
    startPreview(selected, n || state.n, !!history.state?.look);
  }
  function route(replace = false, save = true) {
    const url = destination();
    const record = { guide: true, look: !!preview, origin: preview ? origin : null, taskMember };
    try {
      if (replace || url !== currentPath(location) || history.state?.dialog)
        history[replace ? 'replaceState' : 'pushState'](record, '', url);
    } catch {}
    if (save) persist();
  }
  function previewChanges() {
    const changes = [];
    if (!state.home && chosen(C()) !== B())
      changes.push({
        id: 'adoptBuild',
        action: 'Use this build',
        title: C().name + '’s build',
        detail: chosen(C()).name + ' → ' + B().name,
      });
    if (incoming) {
      const b = B();
      const planned = P(b);
      const current = preset(b);
      const chosenKeys = picksFor(b, current);
      const changed = planned.r.feats.filter(
        (f, i) => f.key !== chosenKeys[i] || f.level !== b.base.feats[i]?.level,
      );
      changes.push({
        id: 'adopt',
        action: 'Save feat picks',
        title: 'Feats for ' + b.name,
        detail: [planned.name, ...changed.map((f) => 'Lv. ' + f.level + ' · ' + f.choice)].join(' / '),
      });
    }
    if (N() !== state.n)
      changes.push({
        id: 'adoptLevel',
        action: 'Set party to ' + N(),
        title: 'Party level',
        detail: 'Level ' + state.n + ' → ' + N() + ' for all six characters',
      });
    return changes;
  }
  function previewBar() {
    if (!preview) return '';
    const changes = previewChanges();
    const primary =
      changes.length > 1
        ? btn('changes', 'Review changes', '', 'primary')
        : changes.length === 1
          ? btn(changes[0].id, changes[0].action, '', 'primary')
          : '';
    return (
      '<aside class="previewBar" aria-label="Preview"><div class="previewCaption"><b class="label">Preview · Level ' +
      N() +
      '</b><span class="sub">Party level ' +
      state.n +
      '</span></div><div class="row previewActions">' +
      primary +
      btn('exitLook', primary ? 'Exit' : 'Exit preview') +
      '</div></aside>'
    );
  }
  function changeReview() {
    return (
      '<p class="sub">Choose what to save. Unchecked changes stay in preview.</p><div class="reviewChoices">' +
      previewChanges()
        .map(
          (x) =>
            '<label><input type="checkbox" value="' +
            x.id +
            '" ' +
            (x.id === 'adoptLevel' ? '' : 'checked') +
            '><span><strong>' +
            esc(x.title) +
            '</strong><span class="sub">' +
            esc(x.detail) +
            '</span></span></label>',
        )
        .join('') +
      '</div>' +
      (incoming ? btn('mine', 'Preview with my feat picks', '', 'flat') : '') +
      '<div class="modalFoot row wrap">' +
      btn('close', 'Cancel') +
      btn('commitPreview', 'Save choices', 'check', 'primary') +
      '</div>'
    );
  }
  function rememberSelection(before, label) {
    const after = selection();
    if (before !== after) {
      undoParty = { before, after, label };
      undoEdit = null;
    }
  }
  function finishPreview(action) {
    if (!preview) return;
    const b = B(),
      n = N();
    if (action === 'exitLook') {
      const back = origin || { place: lastPlace };
      clearPreview();
      Object.assign(state, back.place);
      taskMember = back.taskMember || null;
      showStorm = false;
      expandedParty = back.scene?.gains ?? showGains();
      pathOpen = false;
      navigate(true);
      restoreScene(back.scene);
      return;
    }
    const apply =
      action === 'commitPreview'
        ? [...pop.querySelectorAll('.reviewChoices input:checked')].map((el) => el.value)
        : [action];
    if (!apply.length) return;
    const before = selection();
    const saved = [];
    if (apply.includes('adoptLevel')) {
      state.n = n;
      saved.push('Party level ' + n);
    }
    if (apply.includes('adoptBuild')) {
      state.build[C().id] = b.id;
      saved.push(b.name + ' selected');
    }
    if (apply.includes('adopt') && incoming) {
      applyPicks(b, incoming.p, incoming.choices);
      saved.push('Feat picks saved');
    }
    if (action === 'mine') incoming = null;
    rememberSelection(before, saved.join(' · '));
    startPreview(state.home ? null : b, n);
    if (undoParty && saved.length) undoParty.partial = !!preview;
    if (!preview) origin = null;
    navigate(true);
    if (!saved.length) toast('Showing your picks');
  }
  function rememberPicks(b, plan) {
    undoEdit = { id: b.id, plan, previous: picksFor(b, plan).slice(), previousPlan: preset(b).id };
  }
  function updatePicks(b, plan, choices) {
    if (preview) {
      incoming =
        plan === preset(b) && same(choices, picksFor(b, plan))
          ? null
          : { b, p: plan, choices: choices.slice() };
    } else applyPicks(b, plan, choices);
  }
  function restorePicks() {
    if (!undoEdit || B().id !== undoEdit.id) return;
    const { plan, previous, previousPlan } = undoEdit;
    applyPicks(B(), plan, previous);
    state.plans[B().id] = previousPlan;
    undoEdit = null;
    navigate(true, '#preset', false);
    toast('Previous picks restored');
  }
  function undoBar(b) {
    if (!undoEdit || undoEdit.id !== b.id || preview) return '';
    return (
      '<div class="undoBar row between"><span>Previous picks · ' +
      esc(undoEdit.plan.name) +
      '</span>' +
      btn('undo', 'Undo', 'undo') +
      '</div>'
    );
  }
  function choosePath(id) {
    const p = B().plans.find((x) => x.id === id);
    if (!p) return;
    if (!preview && p !== preset(B())) rememberPicks(B(), p);
    if (!incoming || p !== incoming.p) updatePicks(B(), p, picksFor(B(), p));
    navigate(true, '#preset', false);
  }
  // Retain visible context in session history. Never put the party in history.

  function focusToken(el) {
    if (!el) return null;
    if (el.id) return { id: el.id };
    if (el.tagName === 'SUMMARY' && el.parentElement.id) return { summary: el.parentElement.id };
    if (el.dataset.act) return { action: el.dataset.act, rail: !!el.closest('#party') };
    return null;
  }
  function byToken(t) {
    if (!t) return null;
    if (t.id) return $(t.id);
    if (t.summary) return $(t.summary)?.querySelector('summary');
    if (!t.action) return null;
    const scope = t.rail ? $('party') : document;
    return [...scope.querySelectorAll('[data-act]')].find(
      (n) => n.dataset.act === t.action && n.getClientRects().length,
    );
  }
  function capture() {
    const main = $('view');
    return {
      gains: expandedParty,
      y: window.scrollY,
      focus: focusToken(document.activeElement),
      open: [...main.querySelectorAll('details[open][id]')].map((e) => e.id),
      track: main.querySelector('.tracklist')?.scrollTop,
    };
  }
  function replaceEntry(fields) {
    try {
      history.replaceState({ ...history.state, ...fields }, '', location.href);
    } catch {}
  }
  function holdPlace() {
    if (!historyBusy && !pop.open) replaceEntry({ scene: capture() });
  }
  function restoreScene(scene) {
    if (!scene) return;
    for (const el of $('view').querySelectorAll('details[id]')) el.open = scene.open.includes(el.id);
    const list = $('view').querySelector('.tracklist');
    if (list && scene.track != null) list.scrollTop = scene.track;
    byToken(scene.focus)?.focus({ preventScroll: true });
    window.scrollTo(0, scene.y);
  }
  function saveResults() {
    if (!pop.open || pop.dataset.type !== 'search') return;
    replaceEntry({
      dialog: 'search',
      search: {
        calc: calculatorBuild,
        q: $('query').value,
        scope: $('searchScope').value,
        groups: [...openGroups],
        limit: hitLimit,
        scroll: $('hits').scrollTop,
        top: pop.scrollTop,
        focus: document.activeElement?.dataset?.act || '',
      },
    });
  }
  function openDialogEntry(type) {
    if (historyBusy || type === 'received') return;
    if (type === 'search' || !pop.open || (type === 'compare' && pop.dataset.type === 'builds')) {
      holdPlace();
      try {
        history.pushState(
          {
            guide: true,
            dialog: type,
            look: !!preview,
            taskMember,
            origin: preview ? origin : null,
            scene: history.state?.scene,
          },
          '',
          location.href,
        );
      } catch {}
    }
  }
  function restoreHistory() {
    if (pop.open) {
      closeDialog();
      if (currentPath(location) === destination() && !history.state?.dialog) return;
    }
    historyBusy = true;
    try {
      if (openShared()) return;
      readRoute(true);
      const entry = history.state || {};
      if (state.home) expandedParty = preview ? (entry.scene?.gains ?? true) : showGains();
      render();
      if (entry.scene) restoreScene(entry.scene);
      else window.scrollTo(0, 0);
      if (entry.dialog === 'search') {
        dialogView('search');
        const s = entry.search;
        if (s) {
          calculatorBuild = s.calc;
          $('query').value = s.q;
          $('searchScope').value = s.scope;
          openGroups = new Set(s.groups);
          hitLimit = s.limit;
          searchFor(s.q, true);
          const f =
            [...pop.querySelectorAll('[data-act]')].find((x) => x.dataset.act === s.focus) || $('query');
          f.focus({ preventScroll: true });
          $('hits').scrollTop = s.scroll;
          pop.scrollTop = s.top;
        }
      } else if (entry.dialog === 'checklist') {
        dialogView('checklist');
        const target = [...pop.querySelectorAll('.taskOpen')].find(
          (el) => el.dataset.act === 'char:' + entry.taskId,
        );
        target?.focus();
      } else if (entry.dialog === 'builds') {
        dialogView('builds', '', entry.collection);
        byToken(entry.pickerFocus)?.focus({ preventScroll: true });
        pop.scrollTop = entry.pickerScroll || 0;
        pop.querySelector('.dialogBody').scrollTop = entry.pickerBody || 0;
      } else if (entry.dialog) dialogView(entry.dialog);
    } finally {
      historyBusy = false;
    }
  }

  const gainsKey = 'bg3-field-guide:gains';
  const showGains = () =>
    read(gainsKey) === null ? matchMedia('(min-width:941px)').matches : read(gainsKey) === 'yes';
  let expandedParty = showGains(),
    pathOpen = false;
  function partyView() {
    function memberGain(b, feat) {
      if (!feat) return gainAt(b, N());
      let body = gainAt(b, N());
      const prefix = esc(feat.choice) + '. ';
      if (body.startsWith(prefix)) body = body.slice(prefix.length);
      else if (
        /^[^.]*\+\d+ (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) to [0-9]+\.$/.test(body)
      )
        body = esc(feat.result);
      return (
        '<b class="featFlag">' +
        ic('feats') +
        ' ' +
        esc(feat.choice.replace(/[:;] /g, ' · ')) +
        '</b>' +
        body
      );
    }
    function rows(group) {
      return group
        .map((c) => {
          const b = chosen(c),
            p = P(b),
            step = p.r.levels[N() - 1],
            f = p.r.feats.find((f) => f.level === N());
          const next = step?.take || 'Choose a path';
          return (
            '<button class="member" data-act="char:' +
            c.id +
            '" style="--tint:' +
            c.accent +
            '"><span class="row"><span class="sigil">' +
            ic(c.id) +
            '</span><span class="grow"><strong>' +
            esc(c.name) +
            '</strong><span class="memberBuild">' +
            esc(b.name) +
            (b.base.baseline ? ' · Lv. 12 baseline' : '') +
            '</span></span><span class="pick">' +
            (f
              ? '<span class="gold" role="img" aria-label="Feat available">' + ic('feats') + '</span>'
              : '') +
            esc(next) +
            '</span>' +
            ic('next') +
            '</span>' +
            (expandedParty ? '<span class="memberGain">' + memberGain(b, f) + '</span>' : '') +
            '</button>'
          );
        })
        .join('');
    }
    return (
      '<div class="hero homeHero">' +
      engraving +
      '<div class="heroContent">' +
      heading('BG3 · Field guide', data.setup) +
      '<h1>Party overview</h1><div class="classes">6 active · 2 in reserve · ' +
      members.length +
      ' builds</div></div></div>' +
      '<div class="row between agenda"><h2>' +
      (preview ? 'Preview level' : 'Party level') +
      '</h2>' +
      stepper() +
      '</div>' +
      (preview ? '' : partyTools(completed()) + undoPartyView()) +
      '<div class="row between homeGroup"><h3>Active party <span class="takeCue">Take at ' +
      N() +
      '</span></h3><button class="row toggle" data-act="expand" aria-pressed="' +
      expandedParty +
      '">' +
      (expandedParty ? 'Hide' : 'Show') +
      ' level gains' +
      ic('down') +
      '</button></div><div class="memberGrid">' +
      rows(playing()) +
      '</div>' +
      '<div class="row between homeGroup"><h3>In reserve</h3></div><div class="memberGrid">' +
      rows(resting()) +
      '</div>' +
      '<div class="row wrap homeBottom">' +
      (preview ? btn('tactics', 'Party tactics', 'notes') : '') +
      '<span class="sub row">' +
      ic('feats') +
      ' Feat choice this level</span></div>'
    );
  }
  function buildHero() {
    const c = C(),
      b = B();
    return (
      '<div class="hero">' +
      engraving +
      '<div class="heroContent">' +
      heading(c.name, data.setup) +
      '<h1>' +
      esc(b.name) +
      '</h1><div class="classes"><strong class="planTag">' +
      esc(
        b.base.baseline || (b.base.flag ? b.base.flag + ' · ' : '') + 'Level ' + b.levels.length + ' plan',
      ) +
      '</strong> ' +
      b.build
        .split(' / ')
        .map((x) => '<span class="splitName">' + esc(x).replace(/ (\d+)$/, '&nbsp;$1') + '</span>')
        .join('<span class="midsep"> · </span><wbr>') +
      '</div>' +
      (b.base.baseline && state.tab === 'levels' && N() <= 12
        ? '<p class="baselineNote">Branch after Cleric 5 for Sea, Stars or Storm Thief. Already at Cleric 12? Add Druid 1–8 for Sea or Stars.</p>'
        : '') +
      '<div class="row wrap actions">' +
      (c.builds.length > 1
        ? btn('builds', 'All ' + c.builds.length + ' builds', 'builds') +
          (c.builds.some((x) => x.base.collection === 'Ilmater') ? btn('builds:Ilmater', 'Ilmater', 'gear') : '') +
          btn('compare', 'Compare', 'compare')
        : btn('tactics', 'Party tactics', 'notes')) +
      '</div></div></div><nav class="sections" aria-label="Build sections">' +
      Object.entries(sections)
        .map(
          ([id, label]) =>
            '<button data-act="tab:' +
            id +
            '" ' +
            (state.tab === id ? 'aria-current="page"' : '') +
            '>' +
            ic(id) +
            label +
            '</button>',
        )
        .join('') +
      '</nav>' +
      previewBar() +
      undoPartyView()
    );
  }
  function track() {
    return (
      '<div class="tracklist">' +
      B()
        .levels.map(
          ([take], i) =>
            '<button data-act="lv:' +
            (i + 1) +
            '" class="levelrow' +
            (preview && state.n === i + 1 ? ' savedRow' : '') +
            '" ' +
            (i + 1 === N() ? 'aria-current="step"' : '') +
            '><span class="num">' +
            String(i + 1).padStart(2, '0') +
            '</span><span class="grow">' +
            esc(take) +
            '</span>' +
            (P(B()).feats.some((f) => f[0] === i + 1)
              ? '<span class="featDot" role="img" aria-label="Feat">' + ic('feats') + '</span>'
              : '') +
            (i + 1 === N()
              ? '<span class="now">' + (preview ? 'Viewing' : 'Now') + '</span>'
              : preview && state.n === i + 1
                ? '<span class="now">Party</span>'
                : '') +
            '</button>',
        )
        .join('') +
      '</div>'
    );
  }
  function factsTable(facts) {
    return (
      '<dl class="facts">' +
      facts.map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') +
      '</dl>'
    );
  }
  function roadmap(b) {
    const marks = b.base.levels.filter((l) => l.milestone);
    if (!marks.length) return '';
    const next = marks.find((l) => l.level > N());
    const heading = next ? 'Next unlock · Lv. ' + next.level : 'Level roadmap';
    return (
      '<details class="roadmap" id="roadmap"><summary><span class="grow"><span class="label">' +
      heading +
      '</span><strong>' +
      esc(next?.milestone || 'Review key levels') +
      '</strong></span>' +
      ic('down') +
      '</summary><p>' +
      esc(b.base.routeNote) +
      '</p><p class="sub">Preview a level without changing your party.</p><ol>' +
      marks
        .map((l) => {
          const here = l.level === N();
          const inner =
            '<span class="markNum">' +
            l.level +
            '</span><span class="grow">' +
            esc(l.milestone) +
            '<small>' +
            esc(l.take) +
            '</small></span>';
          return (
            '<li>' +
            (here
              ? '<div aria-current="step">' + inner + '<span class="now">Now</span></div>'
              : '<button data-act="previewLevel:' +
                l.level +
                '" aria-label="' +
                esc('Preview level ' + l.level + ' · ' + l.milestone + ' · ' + l.take) +
                '">' +
                inner +
                ic('next') +
                '</button>') +
            '</li>'
          );
        })
        .join('') +
      '</ol></details>'
    );
  }
  function taskActions() {
    if (preview || state.home || taskMember !== state.c) return '';
    const list = tasks(),
      current = list.find((t) => t.c === C());
    if (!current) return '';
    const more = list.some((t) => t !== current && !t.done);
    return (
      '<div class="taskActions row wrap">' +
      btn('backTasks', 'Checklist · ' + completed() + '/6', 'audit') +
      (current.task
        ? btn(
            'doneNext',
            current.done ? (more ? 'Next character' : 'Finish') : more ? 'Done · next' : 'Mark done',
            'check',
            'primary',
          )
        : '') +
      '</div>'
    );
  }
  function levels() {
    const b = B(),
      l = b.levels[N() - 1],
      p = P(b),
      nf = p.feats.find((f) => f[0] >= N());
    const seal =
      '<div class="levelSeal" aria-hidden="true"><svg viewBox="0 0 54 64" fill="none" stroke="currentColor" stroke-width="1"><path d="M27 2 51 16v32L27 62 3 48V16Z" opacity=".6"/><path d="M27 7 47 19v26L27 57 7 45V19Z" opacity=".26"/><path d="M27 0l4 4-4 4-4-4zM27 56l4 4-4 4-4-4z" fill="currentColor"/></svg>' +
      N() +
      '</div>';
    let core =
      '<div class="blank copy"><h3>Tempest Cleric ends at level 12</h3><p>Your party is at level ' +
      N() +
      '. Sea and Stars branch at level 6. If you already have Cleric 12, keep those levels and follow the Druid ranks in order. Your pick at this level is Druid ' +
      (N() - 12) +
      '.</p><div class="actions row wrap">' +
      btn('builds', 'View options', 'builds') +
      btn('previewLevel:12', 'Preview level 12') +
      '</div></div>';
    if (l)
      core =
        '<div class="takeWrap"><div class="row">' +
        seal +
        '<div class="grow"><div class="label">Take this level</div><h3 class="take">' +
        esc(l[0]) +
        '</h3><p class="split">' +
        esc(l[1]) +
        '</p></div></div><p class="gain" id="gain">' +
        gainAt(b, N()) +
        '</p></div>' +
        taskActions() +
        roadmap(b) +
        '<div class="statsBlock"><div class="labelrow"><span class="label">Scores · Lv. ' +
        N() +
        '</span><button class="scoreLink" data-act="scores">Final scores ' +
        ic('next') +
        '</button></div>' +
        stats(score(b, N())) +
        '</div><button class="follow" data-act="tab:feats">' +
        ic('feats') +
        '<span class="grow"><span class="label">' +
        (nf ? (nf[0] === N() ? 'Feat this level' : 'Next feat · Level ' + nf[0]) : 'Feat path') +
        '</span><strong>' +
        esc(nf ? nf[1].replace(/[:;] /g, ' · ') : p.name) +
        '</strong></span>' +
        ic('next') +
        '</button>';
    const facts = p.r.levels[N() - 1]?.facts;
    let extra = '';
    extra +=
      '<details class="paper compactPlan"><summary>Full build &amp; mod setup' +
      ic('down') +
      '</summary><div class="detailBody"><b>' +
      esc(b.build) +
      '</b><p>' +
      esc(data.setup.text) +
      '</p></div></details>';
    if (facts?.length)
      extra +=
        '<details id="levelFacts" class="paper" ' +
        (state.showFacts ? 'open' : '') +
        '><summary>Level ' +
        N() +
        ' details' +
        ic('down') +
        '</summary>' +
        factsTable(facts) +
        '</details>';
    if (l && b.base.stormLoadout && b.base.hunterMetrics) extra += stormPanel(b);
    return (
      '<div class="panes"><section class="paper"><div class="row between headbar levelbar"><h2>Level up</h2>' +
      stepper() +
      '</div>' +
      core +
      (!l ? taskActions() : '') +
      '</section><section class="paper track"><div class="row between headbar"><h2>Level plan</h2><span class="row sub">' +
      ic('feats') +
      ' Feat</span></div>' +
      track() +
      '</section></div>' +
      '<div class="extras"><button class="btn fullPlan" data-act="timeline">' +
      ic('levels') +
      'Full progression · ' +
      b.levels.length +
      ' levels' +
      ic('next') +
      '</button>' +
      extra +
      '</div>'
    );
  }
  function timeline() {
    return (
      '<div class="paper">' +
      B()
        .levels.map(
          ([take, split], i) =>
            '<button class="entry timeRow" data-act="lv:' +
            (i + 1) +
            '" ' +
            (N() === i + 1 ? 'aria-current="step"' : '') +
            '><span class="num">' +
            (i + 1) +
            '</span><span class="grow"><strong>' +
            esc(take) +
            '</strong><span class="sub">' +
            esc(split) +
            '</span><span class="stepNote">' +
            gainAt(B(), i + 1) +
            '</span></span></button>',
        )
        .join('') +
      '</div>'
    );
  }
  let showStorm = false;
  function stormPanel(b) {
    const st = state.storm[b.id] || { r: 0, g: 0, adv: false };
    function dropdown(key, label, max) {
      return (
        '<label class="sub">' +
        label +
        '<select class="drop" data-choose="storm" data-prop="' +
        key +
        '">' +
        Array.from(
          { length: max + 1 },
          (_, n) =>
            '<option value="' +
            n +
            '" ' +
            (st[key] === n ? 'selected' : '') +
            '>' +
            (n ? '−' + n : 'Inactive') +
            '</option>',
        ).join('') +
        '</select></label>'
      );
    }
    return (
      '<details class="paper" id="storm" ' +
      (showStorm ? 'open' : '') +
      '><summary><span class="row">' +
      ic('bolt') +
      'Storm gear · Crit calculator</span>' +
      ic('down') +
      '</summary><div class="inset stormForm"><p class="sub">Level ' +
      N() +
      ' · These test values apply to both spell and weapon rolls. Confirm the effect of Force Resonance in your combat log.</p><div class="stormControls">' +
      dropdown('r', 'Force Resonance (test)', 3) +
      dropdown('g', 'Other gear reduction', 5) +
      '</div><label class="row adv"><input type="checkbox" data-choose="storm" data-prop="adv" ' +
      (st.adv ? 'checked' : '') +
      '>Assume advantage on every roll</label><div id="odds" aria-live="polite">' +
      odds() +
      '</div><p class="sub">Gunslinger reductions apply to ranged weapons. Champion 3 and Monster Hunter 6 affect both rolls in this model. Finger Guns uses special handling. Spells that only call for saving throws cannot crit. Reaction attacks depend on a trigger.</p></div></details>'
    );
  }
  function odds() {
    const b = B(),
      st = state.storm[b.id] || { r: 0, g: 0, adv: false },
      c = b.base.levels[N() - 1]?.counts || {};
    const g = c.Gunslinger || 0,
      m = c['Monster Hunter'] || 0,
      a = c.Artificer || 0;
    const { weapon, spell } = critThresholds(c, st.r + st.g, b.build);
    const miss = (t) => {
        const x = (t - 1) / 20;
        return st.adv ? x * x : x;
      },
      pc = (x) => (100 * x).toFixed(1) + '%';
    const attacks = a >= 5 || g >= 5 || m >= 11 ? 2 : 1;
    const values = [
      ['Weapon crit threshold', weapon + '+'],
      ['Spell crit threshold', spell + '+'],
      ['Crit per weapon roll', pc(1 - miss(weapon))],
      ['Crit per spell roll', pc(1 - miss(spell))],
      [
        'At least one crit · ' + attacks + ' weapon attack' + (attacks === 1 ? '' : 's'),
        pc(1 - miss(weapon) ** attacks),
      ],
      ['Critical miss per roll', st.adv ? '0.25%' : '5%'],
    ];
    if (c.Fighter >= 2)
      values.push([
        'Action Surge · at least one crit in ' + attacks * 2 + ' shots',
        pc(1 - miss(weapon) ** (attacks * 2)),
      ]);
    if (b.base.gsSubclass === 'Spellslinger' && g >= 6)
      values.push(['Cantrip + gun · at least one crit', pc(1 - miss(spell) * miss(weapon))]);
    if (m >= 2)
      values.push(['Weapon turn + reaction · at least one crit', pc(1 - miss(weapon) ** (attacks + 1))]);
    return factsTable(values);
  }

  function gearView(list) {
    const all = array(list).map((item, index) => ({ ...item, index }));
    const held = all.filter((item) => /· acquired$/i.test(item.title || item.name));
    if (!held.length) return '<div class="paper">' + entries(all, true, 'gear') + '</div>';
    const other = all.filter((item) => !held.includes(item));
    return (
      '<h3 class="gearHeading">Acquired</h3><div class="paper">' +
      entries(held, true, 'gear') +
      '</div>' +
      (other.length
        ? '<h3 class="gearHeading">Other gear &amp; interactions</h3><div class="paper">' +
          entries(other, false, 'gear') +
          '</div>'
        : '')
    );
  }
  function entries(list, expand = false, prefix = 'item') {
    return array(list)
      .map(
        (it, i) =>
          '<details id="' +
          prefix +
          '-' +
          (prefix === 'gear' ? it.index : i) +
          '" ' +
          (expand && !i ? 'open' : '') +
          '><summary>' +
          esc(it.title || it.name || 'Level ' + it.level) +
          ic('down') +
          '</summary><div class="detailBody">' +
          esc(it.text) +
          '</div></details>',
      )
      .join('');
  }
  function selectOpts(list, active) {
    return list
      .map(
        (x) =>
          '<option value="' +
          esc(x.id) +
          '" ' +
          (x.id === active ? 'selected' : '') +
          '>' +
          esc(x.name) +
          '</option>',
      )
      .join('');
  }
  function featTips(b, p) {
    let tips = [];
    if (!p.r.defaultFeatPath) tips.push(b.base.featContext);
    if (b.build.includes('Hellspeaker'))
      tips.push(
        'Elven Accuracy requires a racial prerequisite override for Karlach. Crusher assumes a bludgeoning weapon.',
      );
    if (b.id === 'gale' || (b.build.includes('Hellspeaker') && b.build.includes('Warlock')))
      tips.push(
        'If a feat duplicates Lessons of the First Ones or Eldritch Mind, choose a different eligible invocation.',
      );
    tips.push(
      'Origin feats, equipment, permanent bonuses and mod-specific prerequisites can affect your choices in game.',
    );
    return '<div class="sub footTips">' + tips.map((t) => '<p>' + esc(t) + '</p>').join('') + '</div>';
  }
  function featMeta(r) {
    const m = r.meta;
    return m
      ? '<article class="paper inset copy"><div class="eyebrow">Level ' +
          m.level +
          ' · Metamagic</div><h3>Careful + ' +
          esc(m.second || 'Distant') +
          ' Spell</h3><p>' +
          esc(m.via || 'Metamagic Adept · 2 points per long rest') +
          '</p><p class="sub">' +
          esc(m.usage) +
          '</p></article>'
      : '';
  }
  function available(b, p, i) {
    return [...new Set([p.choices[i], ...b.base.featOptions])].filter((key) =>
      eligible(b.base, p.plan, p.choices, key, i),
    );
  }
  function featSection(b, p) {
    const control =
      '<div class="paper inset"><label for="preset" class="label">Feat path · ' +
      b.plans.length +
      ' presets</label><select id="preset" class="drop" data-choose="preset">' +
      selectOpts(b.plans, p.id) +
      '</select>' +
      (p.custom || p.name.length > 26
        ? '<h3 class="pathChosen">' + esc(p.name) + (p.custom ? ' · Custom' : '') + '</h3>'
        : '') +
      '<p class="sub presetHint">' +
      (preview
        ? 'Changes stay in this preview until saved.'
        : 'Switching paths replaces the active feats and scores. Each path keeps your picks.') +
      '</p><p class="sub">' +
      esc(p.summary.replace('Choose another path or adjust compatible picks below.', '').trim()) +
      '</p>' +
      '<div class="row wrap featBtns">' +
      btn('paths', 'Compare paths', 'compare') +
      (p.custom && !preview ? btn('reset', 'Reset picks', 'undo') : '') +
      '</div>' +
      (p.plan.start ? '<div class="label">Revised starting scores</div>' + stats(p.start) : '') +
      '<div class="label endScores">Final scores · Level ' +
      b.levels.length +
      '</div>' +
      stats(p.end) +
      '</div>';
    const slots = p.feats.map(([n, name, result], i) => {
      const options = available(b, p, i),
        here = n === N(),
        custom = p.choices[i] !== p.plan.choices[i];
      const prev = score(b, n - 1 < 1 ? 1 : n - 1),
        now = score(b, n),
        change = abilities
          .flatMap((label, k) => (prev[k] === now[k] ? [] : [label + ' ' + prev[k] + ' → ' + now[k]]))
          .join(' · ');
      const upcoming = !here && p.feats.find((f) => f[0] >= N())?.[0] === n;
      const choose =
        options.length > 1
          ? '<label class="sub" for="pick-' +
            i +
            '">' +
            options.length +
            ' compatible picks</label><select class="drop pickSlot" id="pick-' +
            i +
            '" data-choose="feat" data-slot="' +
            i +
            '">' +
            selectOpts(
              options.map((key) => ({
                id: key,
                name:
                  featCatalog[key].label +
                  (b.id.startsWith('karlach') && featCatalog[key].group === 'EA'
                    ? ' · racial override only'
                    : ''),
              })),
              p.choices[i],
            ) +
            '</select>'
          : '<span class="sub">' +
            (featCatalog[p.choices[i]].group === 'MM' && b.base.featMetaRequired
              ? 'Required for Careful Spell'
              : 'Fixed by this path') +
            '</span>';
      return (
        '<div class="entry featEntry ' +
        (here ? 'chosenFeat' : '') +
        '" id="feat-' +
        n +
        '"><button class="pillnum" data-act="levelopen:' +
        n +
        '" aria-label="Lv. ' +
        n +
        ' · Preview level">Lv. ' +
        n +
        '</button><div class="grow">' +
        (here || upcoming || custom
          ? '<div class="eyebrow">' +
            [here ? 'This level' : upcoming ? 'Next feat' : '', custom ? 'Custom' : '']
              .filter(Boolean)
              .join(' · ') +
            '</div>'
          : '') +
        '<h3>' +
        esc(name) +
        '</h3>' +
        choose +
        (change ? '<p class="change">' + change + '</p>' : '') +
        '<p class="sub">' +
        esc(result) +
        '</p></div></div>'
      );
    });
    return compactFeats(b, p, control, slots);
  }
  function pathsView() {
    const b = B(),
      active = P(b);
    return (
      '<p class="sub">Choose a preset to update feats and level gains. Custom picks stay with their path.</p><div class="buildList">' +
      b.plans
        .map((p) => {
          const choices = active.id === p.id ? active.choices : picksFor(b, p),
            isCustom = !same(p.choices, choices);
          const r = deriveBuild(b.base, p, choices);
          return (
            '<button class="buildTile" data-act="path:' +
            p.id +
            '" aria-pressed="' +
            (p.id === active.id) +
            '"><span class="row between"><strong>' +
            esc(p.name) +
            '</strong>' +
            ic(p.id === active.id ? 'check' : 'next') +
            '</span><small class="sub">' +
            esc(p.summary.replace('Choose another path or adjust compatible picks below.', '')) +
            '</small><span class="sub gold">' +
            (isCustom ? 'Custom · ' : '') +
            esc(scoreText(r.stats.end)) +
            '</span><span class="pitch">' +
            r.feats
              .map((f) => '<span class="pathFeat">Lv. ' + f.level + ' · ' + esc(f.choice) + '</span>')
              .join('') +
            '</span></button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function notesView(b, p, r) {
    return (
      '<div class="paper inset copy"><div class="eyebrow">Role</div><h3>' +
      esc(r.subtitle) +
      '</h3><p>' +
      esc(r.role) +
      '</p><p>' +
      esc(r.summary) +
      '</p></div><div class="paper inset"><div class="label">Starting scores</div>' +
      stats(p.start) +
      '<div id="finalScores" class="label tabs-gap">Final scores · Level ' +
      b.levels.length +
      '</div>' +
      stats(p.end) +
      '<p class="sub smallprint">Planned scores before equipment and permanent bonuses.</p></div><div class="paper inset copy"><h3>Why this build works</h3><ul>' +
      r.why.map((x) => '<li>' + esc(x) + '</li>').join('') +
      '</ul></div>' +
      featMeta(r) +
      (r.notes?.length
        ? '<div class="paper inset copy"><h3>Original path</h3><ul>' +
          r.notes.map((x) => '<li>' + esc(x) + '</li>').join('') +
          '</ul></div>'
        : '') +
      (r.alternatives?.length
        ? '<h3 class="tabs-gap sectionHead">Optional changes</h3><div class="paper">' +
          entries(r.alternatives, false, 'option') +
          '</div>'
        : '')
    );
  }
  function tacticWarning(item) {
    const text = (item.title + ' ' + item.text).toLowerCase().replaceAll("'", '’');
    const changes = chars
      .slice(0, slots)
      .filter(
        (c) =>
          text.includes(c.id === 'gnome' ? 'gnome' : c.name.toLowerCase()) &&
          (!state.active.includes(c.id) || !chosen(c).isDefault),
      );
    return changes
      .map(
        (c) =>
          '<p class="tacticWarning">' +
          esc(
            c.name +
              (!state.active.includes(c.id)
                ? ' is in reserve.'
                : ' is using ' + chosen(c).name + '. Check that this tactic still applies.'),
          ) +
          '</p>',
      )
      .join('');
  }
  function tactics() {
    const groups = tacticGroups(data);
    const refs = [
      ['milestones', 'Milestones', data.overview.milestones],
      ['careful', 'Careful Spell', data.careful],
      ['fighter', 'Fighter roles', data.fighter],
    ];
    const nav = groups.map((g) => [g.id, g.title]).concat(refs.map(([id, name]) => [id, name]));
    const title = (id, name) =>
      '<h3 class="topicTitle" id="topic-' + id + '" tabindex="-1">' + esc(name) + '</h3>';
    return (
      '<div class="topicTools"><select class="drop" id="topicJump" aria-label="Jump to a topic"><option value="">Jump to topic</option>' +
      nav.map(([id, name]) => '<option value="' + id + '">' + esc(name) + '</option>').join('') +
      '</select><button class="btn" data-act="allTactics">Expand all</button></div>' +
      '<p class="sub topicIntro">Tactics assume the original six and their default builds.' +
      esc(
        chars
          .slice(0, slots)
          .map((c) =>
            !state.active.includes(c.id)
              ? ' ' + c.name + ' is in reserve.'
              : !chosen(c).isDefault
                ? ' ' + c.name + ' now uses ' + chosen(c).name + '.'
                : '',
          )
          .join(''),
      ) +
      '</p>' +
      groups
        .map(
          (g) =>
            title(g.id, g.title) +
            '<div class="paper">' +
            g.items
              .map(
                (item) =>
                  '<details id="tactic-' +
                  item.index +
                  '"><summary>' +
                  esc(item.title) +
                  ic('down') +
                  '</summary><div class="detailBody">' +
                  tacticWarning(item) +
                  esc(item.text) +
                  '</div></details>',
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '<p class="label refTitle">Reference</p>' +
      refs
        .map(
          ([id, name, items], i) =>
            title(id, name) + '<div class="paper">' + entries(items, false, 'topic' + i) + '</div>',
        )
        .join('') +
      '<p class="sub smallprint">' +
      esc(data.overview.reserveNote) +
      '</p>'
    );
  }
  function syncTopicToggle() {
    const toggle = pop.querySelector('[data-act="allTactics"]');
    if (toggle)
      toggle.textContent = pop.querySelector('details:not([open])') ? 'Expand all' : 'Collapse all';
  }
  function showTopic(el) {
    if (!el) return;
    const tools = pop.querySelector('.topicTools');
    const top =
      pop.getBoundingClientRect().top + pop.querySelector('.dialogHead').offsetHeight + tools.offsetHeight;
    pop.scrollTop += el.getBoundingClientRect().top - top - 10;
    (el.querySelector('summary') || el).focus({ preventScroll: true });
  }
  function bladeTip(b) {
    const info = b.base.blade;
    if (!info) return '';
    if (b.id === 'wyll-mystic' && N() < 7 && !state.spells) return '';
    const heading = N() < info.at ? 'Opens at level ' + info.at : info.feature + ' · From level ' + info.at;
    return (
      '<article id="blades" class="paper blade"><div class="eyebrow">' +
      esc(heading) +
      '</div><h3>Homebrew Blade Cantrips</h3><p>' +
      esc(info.tip) +
      '</p><details><summary>Check compatibility in combat' +
      ic('down') +
      '</summary><div class="detailBody">Use a fresh turn and a regular weapon hit first. See whether your learned blade is offered for the remaining attack without another action. Verify the attack stat and riders in the log. Your console version may differ. Ordinary Extra Attack alone doesn’t enable this. Blade Cantrip Adept adds a separate bonus-action follow-up. If the blade is unavailable, keep the remaining weapon attack.</div></details></article>'
    );
  }

  function combatNow(b, p) {
    const n = Math.min(N(), b.levels.length),
      steps = progression(b),
      slots = new Map();
    for (const s of steps) if (s.at <= n) slots.set(s.slot, s);
    const first = slots.get('opener');
    slots.delete('opener');
    const queued = steps.filter((s) => s.at > n);
    const setup = slots.get('setup');
    const gamble = setup?.title === 'Liar’s Dice';
    if (gamble) slots.delete('setup');
    const guidance = [gamble && setup, first, ...slots.values()].filter(Boolean);
    const feat = p.r.feats.filter((f) => f.level <= n && featCatalog[f.key].group !== 'ASI');
    const meta = p.r.meta;
    if (meta && meta.level <= n)
      guidance.push({
        title: 'Careful Spell',
        text: 'Before an area spell overlaps allies, check that it qualifies for Careful Spell. A successful save can still mean half damage.',
      });
    const rows = guidance
      .map(
        (s, i) =>
          '<article class="entry"><span class="num">' +
          String(i + 1).padStart(2, '0') +
          '</span><div class="grow"><h3>' +
          esc(s.title) +
          '</h3><p class="sub">' +
          esc(s.text) +
          '</p></div></article>',
      )
      .join('');
    return (
      '<div class="paper nowSteps"><div class="nowTitle label">Available at level ' +
      n +
      ' · ' +
      esc(b.levels[n - 1][1]) +
      '</div>' +
      rows +
      '</div>' +
      (feat.length
        ? '<details id="combatFeats" class="paper"><summary>Active feats · ' +
          feat.length +
          ic('down') +
          '</summary>' +
          feat
            .map(
              (f) =>
                '<div class="detailBody"><b>' + esc(f.choice) + '</b><p>' + esc(f.result) + '</p></div>',
            )
            .join('') +
          '</details>'
        : '') +
      (queued.length
        ? '<details class="paper" id="upcoming"><summary>Upcoming · Level ' +
          queued[0].at +
          ' · ' +
          esc(queued[0].title) +
          ic('down') +
          '</summary>' +
          queued
            .map(
              (s) =>
                '<div class="detailBody"><b>Level ' +
                s.at +
                ' · ' +
                esc(s.title) +
                '</b><p>' +
                esc(s.text) +
                '</p></div>',
            )
            .join('') +
          '</details>'
        : '')
    );
  }
  function compactFeats(b, p, control, slots) {
    const next = p.feats.findIndex((f) => f[0] >= N()),
      all = slots.join('');
    const list = '<div class="paper">' + all + '</div>';
    const tips =
      '<p class="sub smallprint">Open a level number to see its progression. Each feat path remembers its own picks.</p>' +
      featTips(b, p);
    const narrow = matchMedia('(max-width:780px)').matches;
    if (!narrow)
      return (
        '<div class="featGrid"><div>' +
        control +
        undoBar(b) +
        featMeta(p.r) +
        '</div><div>' +
        list +
        tips +
        '</div></div>'
      );
    const now =
      next < 0
        ? '<div class="paper complete inset"><h3>Feat path complete</h3><p class="sub">' +
          esc(p.name) +
          ' · ' +
          p.feats.length +
          ' feats</p>' +
          stats(p.end) +
          '</div>'
        : '<div class="paper">' + slots[next] + '</div>';
    const others = slots.filter((s, i) => i !== next).join('');
    return (
      '<div class="featGrid compactFeats">' +
      now +
      undoBar(b) +
      '<details class="paper" id="mobilePath" ' +
      (pathOpen ? 'open' : '') +
      '><summary><span><span class="label">Change path · ' +
      b.plans.length +
      ' presets</span><strong>' +
      esc(p.name) +
      (p.custom ? ' · Custom' : '') +
      '</strong></span>' +
      ic('down') +
      '</summary>' +
      control +
      '</details>' +
      (others
        ? '<div class="label sectionTitle">' +
          (next < 0 ? 'All feats' : 'Other levels') +
          '</div><div class="paper">' +
          others +
          '</div>'
        : '') +
      featMeta(p.r) +
      tips +
      '</div>'
    );
  }
  function section() {
    const b = B(),
      p = P(b),
      r = p.r,
      tab = state.tab;
    if (tab === 'levels') return levels();
    let body =
      '<div class="sectionHead row between"><h2>' +
      { feats: 'Feats', gear: 'Equipment', combat: 'Combat', notes: 'Build notes' }[tab] +
      '</h2>' +
      stepper() +
      '</div>';
    const caveat = !r.defaultFeatPath
      ? '<p class="compactNote sub">Full-build notes use the original path. Your selected feats and scores follow ' +
        esc(p.name) +
        (p.custom ? ' with custom picks' : '') +
        '.</p>'
      : '';
    if (tab === 'feats') return body + featSection(b, p);
    if (tab === 'gear')
      body += '<p class="reference sub">Full build · Equipment by slot</p>' + caveat + gearView(r.gear);
    if (tab === 'combat') {
      if (N() > b.levels.length)
        body +=
          '<p class="compactNote sub">Showing the last planned turn at level ' +
          b.levels.length +
          '. ' +
          btn('builds', 'View longer paths', 'builds') +
          '</p>';
      body +=
        '<div class="row subNav"><button class="btn" data-act="combat:routine" aria-pressed="' +
        !state.spells +
        '">Routine</button><button class="btn" data-act="combat:spells" aria-pressed="' +
        state.spells +
        '">Spells & abilities</button></div>';
      if (state.spells)
        body +=
          '<p class="reference sub">Full build · Includes later unlocks</p>' +
          caveat +
          bladeTip(b) +
          '<div class="paper">' +
          entries(r.spells, true, 'spell') +
          '</div>' +
          featMeta(r);
      else
        body +=
          combatNow(b, p) +
          (b.base.blade && N() >= b.base.blade.at ? bladeTip(b) : '') +
          '<details id="fullCombat" class="paper"><summary>Full build · Combat notes' +
          ic('down') +
          '</summary>' +
          caveat +
          (b.base.blade && N() < b.base.blade.at ? bladeTip(b) : '') +
          r.rotation
            .map(
              (t, i) =>
                '<div class="entry" tabindex="-1" id="step-' +
                i +
                '"><span class="num">' +
                String(i + 1).padStart(2, '0') +
                '</span><div class="grow"><h3>' +
                esc(t.title) +
                '</h3><p class="sub">' +
                esc(t.text) +
                '</p></div></div>',
            )
            .join('') +
          '</details>';
    }
    if (tab === 'notes')
      body +=
        '<p class="reference sub">Full build · Level ' +
        b.levels.length +
        ' plan</p>' +
        caveat +
        notesView(b, p, r);
    return body;
  }

  let alternative = null,
    compareLevel = 1,
    lastTrigger = null,
    results = [],
    searchRows = null;
  const fields = {
    party: 'Party',
    tactics: 'Party tactics',
    search: 'Search the guide',
    timeline: 'Full progression',
    compare: 'Compare builds',
    paths: 'Compare feat paths',
    share: 'Copy link',
  };
  function buildsList(c, b, collection) {
    const subset = c.builds.filter((x) => x.base.collection === 'Ilmater');
    const filtered = collection === 'Ilmater' && subset.length > 0;
    const tabs = subset.length
      ? '<div class="row subNav" role="group" aria-label="Build collection">' +
        '<button class="btn" data-act="collection:all" aria-pressed="' + !filtered + '">All builds</button>' +
        '<button class="btn" data-act="collection:Ilmater" aria-pressed="' + filtered + '">Ilmater · ' + subset.length + '</button></div>'
      : '';
    return (
      tabs +
      '<p class="sub">' +
      'Preview a build at level ' +
      N() +
      ' or compare it with ' +
      esc(b.name) +
      '. Each build keeps its own feat picks.</p><div class="buildList">' +
      (filtered ? subset : c.builds)
        .map(
          (x) =>
            '<div class="buildOption"><button class="buildTile" data-act="build:' +
            x.id +
            '" aria-pressed="' +
            (b === x) +
            '"><span class="row between"><strong>' +
            esc(x.name) +
            '</strong>' +
            ic(x === b ? 'check' : 'next') +
            '</span>' +
            badges(x, x === chosen(c), x === preview?.b) +
            '<small class="sub">' +
            esc(x.build) +
            '</small><span class="pitch">' +
            esc(x.pitch) +
            '</span>' +
            tagsFor(x) +
            '</button>' +
            (x === b
              ? ''
              : '<button class="compareWith" data-act="compareWith:' +
                x.id +
                '">' +
                ic('compare') +
                'Compare<span class="sr"> ' +
                esc(x.name) +
                ' with ' +
                esc(b.name) +
                '</span></button>') +
            '</div>',
        )
        .join('') +
      '</div>'
    );
  }
  function comparison(c, b) {
    const others = c.builds.filter((x) => x !== b),
      alt = others.find((x) => x.id === alternative) || (c.id === 'laezel' ? others.at(-1) : others[0]);
    if (!alt) return '';
    alternative = alt.id;
    const pair = [b, alt],
      n = compareLevel;
    const groups = [],
      common = [];
    function row(label, fn) {
      const [l, r] = pair.map(fn);
      if (!l && !r) return;
      if (l === r) common.push('<div><div class="label">' + label + '</div>' + l + '</div>');
      else
        groups.push(
          '<div class="pairLabel label' +
            (label === 'At level ' + n ? ' focusDecision' : '') +
            '" tabindex="-1">' +
            label +
            '</div><div class="pairText"><div>' +
            l +
            '</div><div>' +
            r +
            '</div></div>',
        );
    }
    const blade = (x) =>
      x.base.blade
        ? n >= x.base.blade.at
          ? x.base.blade.feature + ' available'
          : x.base.blade.feature + ' at level ' + x.base.blade.at
        : 'No substitution';
    const featDiff = firstFeatDifference(P(b).r, P(alt).r);
    const firstClass = b.levels.findIndex((a, i) => alt.levels[i] && a[0] !== alt.levels[i][0]);
    const fa = progression(b),
      fb = progression(alt);
    const featureAt = Array.from(
      { length: Math.min(b.levels.length, alt.levels.length) },
      (_, i) => i + 1,
    ).find(
      (i) =>
        fa
          .filter((x) => x.at <= i)
          .map((x) => x.key)
          .join('|') !==
        fb
          .filter((x) => x.at <= i)
          .map((x) => x.key)
          .join('|'),
    );
    const diff = firstClass < 0 ? featureAt : Math.min(featureAt || 99, firstClass + 1);
    row('Playstyle · full plan', (x) => esc(x.pitch));
    const flurry = pair.map((x) => progression(x).find((s) => s.title === 'Three-hit Flurry')?.at);
    if (flurry.every(Boolean) && flurry[0] !== flurry[1])
      row('Three-hit Flurry', (_, i) => 'Level ' + flurry[i]);
    if (pair.some((x) => x.base.blade)) row('Cantrip substitution', blade);
    row(
      'At level ' + n,
      (x) =>
        '<b>' +
        esc(x.levels[n - 1]?.[0] || 'Plan complete') +
        '</b><p class="sub">' +
        esc(x.levels[n - 1]?.[1] || 'Through level ' + x.levels.length) +
        '</p><p>' +
        gainAt(x, n) +
        '</p>',
    );
    row('Next feat', (x) => {
      const f = P(x).feats.find((f) => f[0] >= n);
      return f ? 'Lv. ' + f[0] + ' · ' + esc(f[1]) : 'All taken';
    });
    if (pair.every((x) => n <= x.levels.length)) {
      const a = score(b, n),
        z = score(alt, n);
      const changes = abilities.map((label, i) => ({ label, i })).filter(({ i }) => a[i] !== z[i]);
      if (changes.length)
        row('Ability differences', (_, side) =>
          changes
            .map(
              ({ label, i }) =>
                '<div class="row between"><span>' +
                label +
                '</span><b class="' +
                ((side ? z[i] > a[i] : a[i] > z[i]) ? 'accent' : '') +
                '">' +
                (side ? z : a)[i] +
                '</b></div>',
            )
            .join(''),
        );
      const rest = abilities.map((v, i) => (a[i] === z[i] ? v + ' ' + a[i] : '')).filter(Boolean);
      if (rest.length) row('Matching scores', () => rest.join(' · '));
    }
    row(
      'Feat path',
      (x) =>
        esc(P(x).name) +
        (P(x).custom ? ' · Custom' : '') +
        '<p>Levels ' +
        P(x)
          .feats.map((f) => f[0])
          .join(', ') +
        '</p>',
    );
    row('Final classes', (x) => esc(x.build));
    const endOfPlan =
      b.levels.length === alt.levels.length
        ? ''
        : btn(
            'diff:' + (Math.min(b.levels.length, alt.levels.length) + 1),
            'First level beyond the shorter plan · ' + (Math.min(b.levels.length, alt.levels.length) + 1),
            'levels',
          );
    const jumps = diff
      ? btn(
          'diff:' + diff,
          (firstClass === diff - 1
            ? featDiff === diff
              ? 'Class and feat differ'
              : 'First different class'
            : featDiff === diff
              ? 'Feature and feat differ'
              : 'First different feature') +
            ' · Level ' +
            diff,
          'levels',
        )
      : '';
    const jump2 =
      firstClass >= 0 && diff !== firstClass + 1
        ? btn(
            'diff:' + (firstClass + 1),
            (featDiff === firstClass + 1 ? 'Class and feat differ' : 'First different class') +
              ' · Level ' +
              (firstClass + 1),
            'levels',
          )
        : '';
    const featJump =
      featDiff && featDiff !== diff && featDiff !== firstClass + 1
        ? btn('diff:' + featDiff, 'First different feat · Level ' + featDiff, 'feats')
        : '';
    const links = [
      [diff, jumps],
      [firstClass + 1, jump2],
      [featDiff, featJump],
    ]
      .filter((x) => x[1])
      .sort((x, y) => x[0] - y[0])
      .map((x) => x[1])
      .join('');
    const heading =
      '<div class="comparePin"><div class="modalLv"><span class="sub">Preview level</span>' +
      stepper(n, 'Preview level') +
      '</div><div class="pairText names">' +
      pair
        .map(
          (x, i) =>
            '<div><span class="label">' +
            (i ? 'Alternative' : x === chosen(c) ? 'Selected' : 'Preview') +
            '</span><h3>' +
            esc(x.name) +
            '</h3></div>',
        )
        .join('') +
      '</div></div>';
    return (
      '<label class="label" for="alt">Alternative build</label><select data-choose="alt" id="alt" class="drop compareSelect">' +
      selectOpts(others, alt.id) +
      '</select>' +
      heading +
      '<div class="divergence row wrap">' +
      links +
      endOfPlan +
      '</div>' +
      groups.join('') +
      (common.length
        ? '<details id="commonRows"><summary>Shared details · ' +
          common.length +
          ic('down') +
          '</summary>' +
          common.join('') +
          '</details>'
        : '') +
      '<div class="modalFoot useBuild">' +
      btn('build:' + alt.id, 'Use ' + alt.name, 'check', 'primary') +
      (n !== state.n ? '<span class="sub">Party stays at level ' + state.n + '.</span>' : '') +
      '</div>'
    );
  }
  let calculatorBuild = null,
    hitLimit = 25,
    openGroups = new Set();
  function searchView() {
    return (
      '<div class="findBox"><label class="sr" for="query">Search builds, levels, gear, feats, tools and spells</label><input type="search" enterkeyhint="search" placeholder="Build, role, tactic, gear or level…" id="query" autocomplete="off" autofocus><div class="filterLine row between"><select id="searchScope" aria-label="Search within" class="drop"><option value="all">All builds</option><option value="active">Active party</option><option value="selected">Selected builds</option>' +
      selectOpts(chars, '') +
      '</select><span class="sub" id="resultCount" role="status"></span></div></div><div id="hits"></div>'
    );
  }
  function searchFor(value, keep = false) {
    const list = $('hits'),
      scope = $('searchScope').value;
    if (!keep) {
      hitLimit = 25;
      openGroups.clear();
      list.scrollTop = 0;
    }
    if (!searchRows) searchRows = indexGuide(chars, P, data);
    const { q, groups, category } = queryGuide(searchRows, value, {
      scope,
      chosen,
      chars: lineup(),
      active: state.home ? null : B(),
      level: N(),
    });
    results = [];
    const labels = groups.length;
    $('resultCount').textContent =
      !q && scope === 'all'
        ? 'Selected builds'
        : !labels
          ? 'No matches'
          : labels + ' result' + (labels === 1 ? '' : 's');
    const draw = (r, nested = false) => {
      const i = results.push(r) - 1,
        isBuild = r.cat === 'Build',
        isSelected = r.c && chosen(r.c) === r.b;
      const value = String(r.text || '').replace(/\s+/g, ' ');
      let excerpt = '';
      if (q && value && !r.head?.includes(q) && !isBuild) {
        const pos = value.toLowerCase().indexOf(q),
          begin = Math.max(0, pos - 27);
        excerpt =
          '<span class="excerpt">' +
          esc(
            (begin ? '…' : '') + value.slice(begin, begin + 110) + (value.length > begin + 110 ? '…' : ''),
          ) +
          '</span>';
      }
      const label = isBuild
        ? esc(r.c.name) + badges(r.b, isSelected, preview?.b === r.b)
        : esc(r.cat) + (isSelected ? ' · Selected' : '');
      return (
        '<button class="hit' +
        (nested ? ' nested' : '') +
        '" data-act="result:' +
        i +
        '"><span class="label hitLabel">' +
        label +
        '</span><span class="hitName">' +
        esc(r.title) +
        '</span><span class="sub">' +
        esc(isBuild ? r.b.build : r.detail) +
        '</span>' +
        (isBuild ? tagsFor(r.b) : excerpt) +
        '</button>'
      );
    };
    const related = (r) => {
      const links = [
        ['levels', 'Levels'],
        ['feats', 'Feats'],
        ['gear', 'Gear'],
        ['combat', 'Combat'],
        ['spells', 'Spells'],
        ['notes', 'Notes'],
      ];
      if (r.b.base.stormLoadout && r.b.base.hunterMetrics)
        links.push(['levels', 'Crit calculator', 'storm']);
      return (
        '<div class="relatedLinks">' +
        links
          .map(([tab, label, action = '']) => {
            const i = results.push({ ...r, tab, action }) - 1;
            return '<button data-act="result:' + i + '">' + label + '</button>';
          })
          .join('') +
        '</div>'
      );
    };
    let last = '',
      html = '';
    for (const [i, g] of groups.slice(0, hitLimit).entries()) {
      const r = g[0],
        cat = category(r);
      if (last !== cat) {
        html += '<h3 class="hitGroupTitle">' + esc(cat) + '</h3>';
        last = cat;
      }
      if (r.action === 'storm' && g.length > 1) {
        const pick = g.find((x) => x.b.id === calculatorBuild) || r;
        const row = draw({
          ...pick,
          title: 'Crit calculator · ' + g.length + ' builds',
          detail: 'Open for ' + pick.b.name,
        });
        html +=
          '<div class="groupHit toolHit" data-group-index="' +
          i +
          '">' +
          row +
          '<select class="drop" id="calculatorBuild" aria-label="Calculator build">' +
          selectOpts(
            g.map((x) => x.b),
            pick.b.id,
          ) +
          '</select></div>';
        continue;
      }
      let row = draw(r);
      const childLinks = r.cat === 'Build' && q;
      if (g.length > 1 || childLinks) {
        const open = openGroups.has(i);
        const label = childLinks
          ? open
            ? 'Hide sections'
            : 'Browse sections'
          : open
            ? 'Hide other builds'
            : 'Show ' + (g.length - 1) + ' more · ' + esc(r.c.name);
        row +=
          '<button class="groupLink row" aria-expanded="' +
          open +
          '" aria-controls="matches-' +
          i +
          '" data-act="group:' +
          i +
          '">' +
          ic('down') +
          label +
          (childLinks ? '<span class="sr"> for ' + esc(r.b.name) + '</span>' : '') +
          '</button>' +
          '<div id="matches-' +
          i +
          '" ' +
          (open ? '' : 'hidden') +
          '>' +
          (open
            ? childLinks
              ? related(r)
              : g
                  .slice(1)
                  .map((x) => draw(x, true))
                  .join('')
            : '') +
          '</div>';
      }
      html += '<div class="groupHit" data-group-index="' + i + '">' + row + '</div>';
    }
    list.innerHTML = labels
      ? html + (labels > hitLimit ? btn('more:' + hitLimit, 'Show more results', 'down') : '')
      : '<p class="sub blank">No matches here. Try a shorter name or choose All builds.</p>';
  }
  function changeHits(k, v) {
    const list = $('hits'),
      top = list.scrollTop;
    if (k === 'more') hitLimit += 25;
    else if (openGroups.has(v)) openGroups.delete(v);
    else openGroups.add(v);
    searchFor($('query').value, true);
    list.scrollTop = top;
    const t =
      k === 'more'
        ? list.querySelector('[data-group-index="' + v + '"] .hit')
        : list.querySelector('[data-act="group:' + v + '"]');
    t?.focus({ preventScroll: k !== 'more' });
    if (openGroups.has(v) && t) {
      const end = $('matches-' + v).getBoundingClientRect().bottom,
        edge = list.getBoundingClientRect().bottom;
      if (end > edge)
        list.scrollTop += Math.min(
          end - edge,
          Math.max(0, t.getBoundingClientRect().top - list.getBoundingClientRect().top - 12),
        );
    }
  }
  function goResult(r) {
    if (!r) return;
    saveResults();
    const n = r.level || N();
    if (r.tab === 'tactics') {
      try {
        history.pushState(
          {
            guide: true,
            dialog: 'tactics',
            look: !!preview,
            taskMember,
            origin: preview ? origin : null,
            scene: history.state?.scene,
          },
          '',
          location.href,
        );
      } catch {}
      dialogView('tactics');
      jump(r.action);
      return;
    }
    if (r.party) {
      rememberOrigin();
      incoming = null;
      state.home = true;
      startPreview(null, n, true);
      expandedParty = true;
      navigate();
      return;
    }
    rememberOrigin();
    if (r.b !== B()) incoming = null;
    state.c = r.c.id;
    state.home = false;
    state.spells = r.tab === 'spells';
    state.tab = state.spells ? 'combat' : r.tab;
    startPreview(r.b, n, r.b !== chosen(r.c) || n !== state.n || !!preview);
    navigate();
    if (r.action) jump(r.action);
  }
  function jump(id) {
    const el = $(id);
    if (!el) return;
    for (let item = el; item; item = item.parentElement) if (item.tagName === 'DETAILS') item.open = true;
    const focusEl = el.querySelector('summary,button,select') || el;
    if (focusEl === el && el.tabIndex < 0) el.tabIndex = -1;
    if (pop.open && pop.dataset.type === 'tactics' && pop.contains(el)) {
      showTopic(el);
      el.classList.add('chosenFeat');
      return;
    }
    el.scrollIntoView({ block: 'center' });
    focusEl.focus({ preventScroll: true });
    el.classList.add('chosenFeat');
  }
  function dialogView(type, focus = '', collection = '') {
    const c = C(),
      b = B(),
      wasOpen = pop.open;
    let label = c.name,
      title = fields[type],
      body = '';
    if (type === 'changes') {
      if (!preview) return;
      label = 'Preview · ' + b.name;
      title = 'Review changes';
      body = changeReview();
    }
    if (type === 'themes') {
      title = 'Choose a theme';
      label = 'Appearance';
      body = themeCards();
      focus = '[aria-pressed=true]';
    }
    if (type === 'lineup') {
      label = 'Active party';
      title = 'Edit party';
      draftIds = state.active.slice();
      body = editParty(chars, chosen, draftIds);
    }
    if (type === 'checklist') {
      label = 'Level ' + state.n;
      title = 'Level-up checklist';
      body = taskList(tasks(), state.n);
    }
    if (type === 'sendParty') {
      label = 'Level ' + N();
      title = 'Share party';
      body = shareOptions(N());
    }
    if (type === 'received') {
      label = 'Shared party';
      title = sharedParty ? 'Level ' + sharedParty.level + ' party preview' : 'Party unavailable';
      body = reviewParty(sharedParty, featCatalog, state.n);
    }
    if (type === 'party') {
      label = 'Tao’s party';
      title = 'Choose a character';
      body =
        '<div class="partyColumns">' +
        roster() +
        '</div><div class="row wrap partyLinks">' +
        btn('home', 'Overview', 'party') +
        btn('tactics', 'Tactics', 'notes') +
        '</div>';
    }
    if (type === 'tactics') {
      label = 'Tao’s party';
      body = tactics();
    }
    if (type === 'builds') {
      title = collection === 'Ilmater' ? 'Ilmater builds' : 'All ' + c.builds.length + ' builds';
      body = buildsList(c, b, collection);
    }
    if (type === 'compare') body = comparison(c, b);
    if (type === 'timeline') {
      label = b.name;
      body = timeline();
    }
    if (type === 'paths') {
      label = b.name;
      body = pathsView();
    }
    if (type === 'search') {
      label = 'Quick lookup';
      body = searchView();
      focus = '#query';
      searchRows = null;
      calculatorBuild = null;
    }
    if (type === 'share') {
      label = 'Share';
      body =
        '<p class="sub">Select and copy this address.</p><input id="copyText" aria-label="Guide link" readonly value="' +
        esc(linkUrl()) +
        '">';
      focus = '#copyText';
    }
    if (!wasOpen) lastTrigger = document.activeElement;
    openDialogEntry(type);
    if (type === 'builds' && !historyBusy) replaceEntry({ collection });
    pop.dataset.type = type;
    pop.innerHTML =
      '<div class="row between dialogHead"><div><div class="eyebrow">' +
      esc(label) +
      '</div><h2 id="dialogtitle">' +
      esc(title) +
      '</h2></div><button class="iBtn" aria-label="Close" data-act="close">' +
      ic('x') +
      '</button></div><div class="dialogBody">' +
      body +
      '</div>';
    if (!wasOpen) pop.showModal();
    pop.scrollTop = 0;
    if (type === 'lineup') syncDraft();
    if (type === 'checklist') syncTasks();
    if (type === 'search') searchFor('');
    if (type === 'tactics')
      pop.style.setProperty('--dialog-header', pop.querySelector('.dialogHead').offsetHeight + 'px');
    if (focus)
      (pop.querySelector(focus) || pop.querySelector('[data-act="close"]')).focus({ preventScroll: true });
    else if (wasOpen) pop.querySelector('[data-act="close"]').focus({ preventScroll: true });
    if (type === 'timeline')
      pop.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'center' });
    if (type === 'share') $('copyText').select();
  }
  function dismiss() {
    if (!pop.open) return;
    if (pop.dataset.type === 'received') {
      closeDialog();
      sharedParty = undefined;
      route(true, false);
      $('view').focus({ preventScroll: true });
      return;
    }
    if (history.state?.dialog) {
      history.back();
      return;
    }
    closeDialog();
  }
  function closeDialog() {
    if (pop.open) pop.close();
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
  }
  function linkUrl() {
    return new URL(destination(), location.origin).href;
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(linkUrl());
      toast(state.home ? 'Party level link copied' : 'Build and feat link copied');
    } catch {
      dialogView('share');
    }
  }

  function render() {
    const c = C(),
      b = B();
    document.title =
      (preview ? 'Preview · ' : '') +
      (state.home
        ? 'Tao’s party · Level ' + N() + ' · Baldur’s Gate 3'
        : c.name + ' · ' + b.name + ' · ' + sections[state.tab] + ' · ' + N());
    document.documentElement.style.setProperty('--accent', state.home ? 'var(--mint)' : c.accent);
    header();
    if (preview) {
      const target = $('mast').querySelector('.nowViewing'),
        jump = document.createElement('button');
      jump.className = 'nowViewing previewShortcut';
      jump.dataset.act = 'reviewPreview';
      jump.setAttribute('aria-label', 'Review preview changes at level ' + N());
      jump.innerHTML =
        '<strong>Preview · ' + N() + '</strong><small>' + esc(state.home ? 'Party' : B().name) + '</small>';
      target.replaceWith(jump);
    }
    $('view').dataset.section = state.home ? 'party' : state.tab;
    $('view').innerHTML =
      (state.home ? previewBar() + partyView() : buildHero() + section()) +
      '<footer class="footnote"><span>BG3 · V25 · ' +
      (preview ? 'Preview' : canSave ? 'Saved in this browser' : 'Session only') +
      '</span><button data-act="top">Back to top</button></footer>';
    const list = document.querySelector('.track .tracklist'),
      row = list?.querySelector('[aria-current=step]');
    if (row)
      list.scrollTop =
        row.getBoundingClientRect().top -
        list.getBoundingClientRect().top -
        (list.clientHeight - row.clientHeight) / 2;
    const nav = $('party').querySelector('[aria-current=true]');
    if (nav && nav.getBoundingClientRect().bottom > innerHeight) $('party').scrollTop = nav.offsetTop - 180;
    $('levelFacts')?.addEventListener('toggle', (e) => {
      if (e.target.isConnected && !preview) {
        state.showFacts = e.target.open;
        persist();
      }
    });
    $('storm')?.addEventListener('toggle', (e) => {
      if (e.target.isConnected) showStorm = e.target.open;
    });
    $('mobilePath')?.addEventListener('toggle', (e) => {
      if (e.target.isConnected) pathOpen = e.target.open;
    });
    updateUp();
  }
  function navigate(replace = false, focus = '', top = true) {
    const fromDialog = pop.open,
      keepDialog = fromDialog && ['search', 'checklist', 'builds'].includes(pop.dataset.type);
    if (!fromDialog && !replace) holdPlace();
    if (fromDialog) pop.close();
    if (incoming && (state.home || incoming.b !== B())) incoming = null;
    if (!state.home && state.tab === 'feats' && focus === '#preset') pathOpen = true;
    if (focus.startsWith('#pick-')) pathOpen = false;
    route(replace || (fromDialog && !keepDialog));
    render();
    if (top) window.scrollTo(0, 0);
    const el = (focus && document.querySelector(focus)) || $('view');
    el.focus({ preventScroll: true });
    if (
      !top &&
      el !== $('view') &&
      (el.getBoundingClientRect().top < 145 || el.getBoundingClientRect().bottom > innerHeight)
    )
      el.scrollIntoView({ block: 'center' });
    announce(
      (preview ? 'Preview. ' : '') +
        (state.home
          ? 'Party level ' + N()
          : C().name +
            ', ' +
            B().name +
            ', ' +
            sections[state.tab] +
            ', level ' +
            N() +
            (state.tab === 'levels' ? ' · ' + (B().levels[N() - 1]?.[0] || 'Plan complete') : '')),
    );
  }
  function adjust(n, source) {
    const next = level(n),
      focus =
        next === 20 || next === 1 || source === 'level' || source === 'diff'
          ? '[data-choose="level"]'
          : '[data-act="' + source + '"]';
    if (pop.open) {
      compareLevel = next;
      dialogView('compare', focus);
      if (source === 'diff') {
        const marker = pop.querySelector('.focusDecision');
        if (marker) {
          const pin = pop.querySelector('.comparePin');
          const y = pin.getBoundingClientRect().bottom;
          const r = marker.getBoundingClientRect();
          if (r.top > y + 8) pop.scrollTop += r.top - y - 8;
          marker.focus({ preventScroll: true });
        }
      }
      return;
    }
    if (!state.home || preview) {
      viewLevel(next, focus);
      return;
    }
    state.n = next;
    navigate(true, focus);
  }
  function updateUp() {
    $('up').hidden = window.scrollY < 420;
    document.body.classList.toggle('scrolled', window.scrollY > 150);
  }
  function topView() {
    $('view').focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    });
  }
  $('up').innerHTML = ic('up');
  $('up').onclick = topView;
  window.addEventListener('scroll', updateUp, { passive: true });
  document.querySelector('.skip').onclick = (e) => {
    e.preventDefault();
    topView();
  };
  pop.addEventListener('cancel', (e) => {
    e.preventDefault();
    dismiss();
  });
  document.addEventListener('click', (e) => {
    if (e.target === pop) {
      const rect = pop.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
        dismiss();
      return;
    }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const [k, v] = el.dataset.act.split(':');
    if (k === 'collection' && pop.open && pop.dataset.type === 'builds') {
      dialogView('builds', '[data-act="collection:' + v + '"]', v);
      return;
    }
    if (
      [
        'lineup',
        'checklist',
        'party',
        'tactics',
        'compare',
        'builds',
        'paths',
        'search',
        'timeline',
        'changes',
        'themes',
      ].includes(k)
    ) {
      alternative = null;
      compareLevel = N();
      dialogView(k, '', k === 'builds' ? v : '');
      return;
    }
    if ((k === 'compareWith' || k === 'build') && pop.open && pop.dataset.type === 'builds') {
      replaceEntry({
        pickerFocus: focusToken(el),
        pickerScroll: pop.scrollTop,
        pickerBody: pop.querySelector('.dialogBody').scrollTop,
      });
      if (k === 'compareWith') {
        alternative = v;
        compareLevel = N();
        dialogView('compare');
        return;
      }
    }
    if (k === 'close') {
      dismiss();
      return;
    }
    if (k === 'top') {
      topView();
      return;
    }
    if (k === 'reviewPreview') {
      const bar = $('view').querySelector('.previewBar');
      bar?.scrollIntoView({ block: 'center' });
      bar?.querySelector('button')?.focus({ preventScroll: true });
      return;
    }
    if (k === 'toggleMember') {
      draftIds = draftIds.includes(v) ? draftIds.filter((id) => id !== v) : [...draftIds, v];
      syncDraft();
      return;
    }
    if (k === 'defaultParty') {
      draftIds = activeIds(chars);
      syncDraft();
      return;
    }
    if (k === 'saveParty') {
      if (draftIds.length === slots) setParty();
      return;
    }
    if (k === 'useParty') {
      if (sharedParty) setParty(sharedParty);
      return;
    }
    if (k === 'backTasks' || k === 'doneNext') {
      const list = tasks(),
        index = list.findIndex((t) => t.c.id === state.c);
      if (preview || state.home || taskMember !== state.c || index < 0) return;
      const current = list[index];
      if (k === 'doneNext' && current.task) {
        state.done[current.task.key] = current.task.value;
        const next = [...list.slice(index + 1), ...list.slice(0, index)].find((t) => !t.done);
        if (next) {
          state.c = taskMember = next.c.id;
          state.tab = 'levels';
          state.spells = false;
          showStorm = false;
          pathOpen = false;
          navigate(true);
          return;
        }
      }
      const id = taskMember;
      taskMember = null;
      state.home = true;
      expandedParty = showGains();
      navigate(true);
      dialogView('checklist', '[data-act="char:' + id + '"]');
      pop.querySelector('[data-act="char:' + id + '"]')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (k === 'undoParty') {
      if (!undoParty || undoParty.after !== selection()) return;
      if (preview) clearPreview();
      Object.assign(state, JSON.parse(undoParty.before));
      undoParty = null;
      undoEdit = null;
      navigate(true, state.home ? '[data-act="lineup"]' : '#view [data-choose=level]');
      toast('Previous party restored');
      return;
    }
    if (k === 'copyParty' || k === 'copyLevel') {
      copyParty(k === 'copyParty');
      return;
    }
    if (k === 'share') {
      if (state.home) dialogView('sendParty');
      else share();
      return;
    }
    if (k === 'expand') {
      expandedParty = !expandedParty;
      try {
        localStorage.setItem(gainsKey, expandedParty ? 'yes' : 'no');
      } catch {}
      navigate(true, '[data-act=expand]', false);
      return;
    }
    if (k === 'allTactics') {
      const open = !!pop.querySelector('details:not([open])');
      for (const d of pop.querySelectorAll('details')) d.open = open;
      syncTopicToggle();
      return;
    }
    if (k === 'result') {
      goResult(results[+v]);
      return;
    }
    if (k === 'more' || k === 'group') {
      changeHits(k, +v);
      return;
    }
    if (k === 'plus' || k === 'minus' || k === 'diff') {
      adjust(k === 'diff' ? Number(v) : (pop.open ? compareLevel : N()) + (k === 'plus' ? 1 : -1), k);
      return;
    }
    if (['previewLevel', 'lv', 'levelopen'].includes(k)) {
      viewLevel(Number(v), '#view [data-choose="level"]', true);
      return;
    }
    if (k === 'path') {
      choosePath(v);
      return;
    }
    if (['adoptBuild', 'adoptLevel', 'adopt', 'mine', 'exitLook', 'commitPreview'].includes(k)) {
      finishPreview(k);
      return;
    }
    if (k === 'undo') {
      restorePicks();
      return;
    }
    if (k === 'reset' && !preview) {
      const b = B(),
        p = P(b);
      rememberPicks(b, p.plan);
      applyPicks(b, p.plan, p.plan.choices);
      navigate(true, '[data-act=undo]', false);
      toast('Preset restored · Undo available');
      return;
    }
    if (k === 'char') {
      taskMember = pop.open && pop.dataset.type === 'checklist' ? v : null;
      if (taskMember) replaceEntry({ taskId: v });
      const isPartyLevel = state.home && preview,
        requested = N();
      if (state.home) {
        state.tab = 'levels';
        state.spells = false;
      }
      if (isPartyLevel) incoming = null;
      else clearPreview();
      state.c = v;
      state.home = false;
      if (isPartyLevel) startPreview(chosen(C()), requested, true);
      pathOpen = false;
      showStorm = false;
    }
    if (k === 'home') {
      taskMember = null;
      clearPreview();
      state.home = true;
      expandedParty = showGains();
    }
    if (k === 'scores') {
      state.tab = 'notes';
      navigate();
      jump('finalScores');
      return;
    }
    if (k === 'tab') {
      state.tab = v;
      if (v === 'combat') state.spells = false;
      if (el.classList.contains('follow')) {
        const n = P(B()).feats.find((f) => f[0] >= N())?.[0];
        navigate();
        if (n) jump('feat-' + n);
        return;
      }
    }
    if (k === 'combat') {
      state.spells = v === 'spells';
      navigate(false, '[data-act="combat:' + v + '"]');
      return;
    }
    if (k === 'build') {
      const next = C().builds.find((x) => x.id === v);
      if (!next) return;
      if (pop.dataset.type === 'compare') {
        const before = selection();
        clearPreview();
        state.build[C().id] = v;
        rememberSelection(before, next.name + ' selected');
      } else {
        rememberOrigin();
        if (incoming?.b !== next) incoming = null;
        startPreview(next, N());
      }
      showStorm = false;
      pathOpen = false;
    }
    navigate(
      false,
      k === 'tab'
        ? '[data-act="tab:' + v + '"]'
        : k === 'char' && !window.matchMedia('(max-width:940px)').matches
          ? '#party [aria-current=true]'
          : '',
    );
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'query') {
      calculatorBuild = null;
      searchFor(e.target.value);
    }
  });
  pop.addEventListener(
    'toggle',
    (e) => {
      if (e.target.tagName === 'DETAILS' && pop.dataset.type === 'tactics') syncTopicToggle();
    },
    true,
  );
  document.addEventListener('change', (e) => {
    if (e.target.closest('.reviewChoices')) {
      pop.querySelector('[data-act=commitPreview]').disabled = !pop.querySelector(
        '.reviewChoices input:checked',
      );
      return;
    }
    if (e.target.dataset.task) {
      const task = tasks().find((x) => x.c.id === e.target.dataset.task)?.task;
      if (task) {
        if (e.target.checked) state.done[task.key] = task.value;
        else delete state.done[task.key];
        persist();
        syncTasks();
        if (!canSave) $('taskCount').textContent += ' · Session only';
      }
      return;
    }
    if (e.target.id === 'topicJump' && e.target.value) {
      showTopic($('topic-' + e.target.value));
      e.target.value = '';
      return;
    }
    const mode = e.target.dataset.choose,
      v = e.target.value;
    if (e.target.id === 'calculatorBuild') {
      calculatorBuild = e.target.value;
      const y = $('hits').scrollTop;
      searchFor($('query').value, true);
      $('hits').scrollTop = y;
      $('calculatorBuild')?.focus({ preventScroll: true });
    }
    if (e.target.id === 'searchScope') {
      calculatorBuild = null;
      searchFor($('query').value);
    }
    if (mode === 'level') adjust(Number(v), 'level');
    if (mode === 'alt') {
      alternative = v;
      dialogView('compare', '#alt');
    }
    if (mode === 'preset') choosePath(v);
    if (mode === 'feat') {
      const i = Number(e.target.dataset.slot),
        b = B(),
        p = P(b);
      if (!available(b, p, i).includes(v)) return;
      const choices = p.choices.slice();
      choices[i] = v;
      updatePicks(b, p.plan, choices);
      if (!preview && undoEdit?.id === b.id) undoEdit = null;
      navigate(true, '#pick-' + i, false);
      toast(
        (preview ? 'Preview · ' : '') + 'Level ' + b.base.feats[i].level + ' · ' + featCatalog[v].label,
      );
    }
    if (mode === 'storm') {
      const st = state.storm[B().id] || { r: 0, g: 0, adv: false };
      st[e.target.dataset.prop] = e.target.type === 'checkbox' ? e.target.checked : Number(v);
      state.storm[B().id] = st;
      persist();
      $('odds').innerHTML = odds();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if (e.target.id === 'query' && (e.key === 'Enter' || e.key === 'ArrowDown') && results.length) {
      e.preventDefault();
      if (e.key === 'Enter') goResult(results[0]);
      else pop.querySelector('.hit').focus();
      return;
    }
    if (
      e.target.closest('#hits') &&
      !e.target.matches('select') &&
      (e.key === 'ArrowDown' || e.key === 'ArrowUp')
    ) {
      const buttons = [...$('hits').querySelectorAll('button')],
        i = buttons.indexOf(e.target);
      e.preventDefault();
      (buttons[i + (e.key === 'ArrowDown' ? 1 : -1)] || (i === 0 ? $('query') : null))?.focus();
      return;
    }
    if (pop.open || e.target.closest('input,textarea,select,[contenteditable=true]')) return;
    if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      dialogView('search');
    }
    if (e.target.closest('.sections') && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
      const buttons = [...document.querySelectorAll('.sections button')],
        i = buttons.indexOf(e.target);
      const idx =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? buttons.length - 1
            : (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      e.preventDefault();
      buttons[idx].click();
    }
  });
  window.addEventListener('popstate', restoreHistory);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  matchMedia('(max-width:780px)').addEventListener('change', () => {
    if (!state.home && state.tab === 'feats') render();
  });
  if (!openShared()) {
    readRoute();
    render();
    route(true);
  }
}
