import { esc, ic, btn } from './art.js';
import { slots } from './lineup.js';

const sigil = (c) => '<span class="sigil" style="--tint:' + c.accent + '">' + ic(c.id) + '</span>';

export function partyTools(progress) {
  return (
    '<div class="partyTools" role="group" aria-label="Party tools">' +
    btn('lineup', 'Edit party', 'party') +
    '<button class="btn" data-act="checklist">' +
    ic('audit') +
    'Checklist <span class="countDone">' +
    progress +
    '/' +
    slots +
    '</span></button>' +
    btn('tactics', 'Tactics', 'notes') +
    '</div>'
  );
}

export function editParty(chars, chosen, ids) {
  return (
    '<p class="sub">Choose six active characters. Everyone keeps their build and feat picks, including those in reserve.</p>' +
    '<div class="lineupGrid">' +
    chars
      .map((c) => {
        const b = chosen(c);
        return (
          '<button class="lineupTile" style="--tint:' +
          c.accent +
          '" aria-pressed="' +
          ids.includes(c.id) +
          '" data-act="toggleMember:' +
          c.id +
          '">' +
          '<span class="row between">' +
          sigil(c) +
          '<span class="checkMark">' +
          ic('check') +
          '</span></span>' +
          '<strong>' +
          esc(c.name) +
          '</strong><span class="sub">' +
          esc(b.name) +
          '</span></button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="partyFoot"><div class="row between"><span id="lineupCount" role="status"></span>' +
    btn('defaultParty', 'Default six', 'undo', 'flat') +
    '</div>' +
    '<div class="partyButtons">' +
    btn('close', 'Cancel') +
    btn('saveParty', 'Save party', 'check', 'primary') +
    '</div></div>'
  );
}

export function taskList(tasks, level) {
  return (
    '<div class="taskMeter"><div role="status" id="taskCount"></div><progress id="taskProgress" max="' +
    slots +
    '" value="0" aria-label="Party level-up progress"></progress></div>' +
    '<div class="taskList">' +
    tasks
      .map(({ c, b, step, feat, task, done }) => {
        const text = step ? step.take : 'Choose a longer build';
        return (
          '<div class="taskRow" style="--tint:' +
          c.accent +
          '">' +
          (task
            ? '<label class="taskCheck"><input type="checkbox" data-task="' +
              c.id +
              '" ' +
              (done ? 'checked ' : '') +
              'aria-label="' +
              esc(c.name + ' level ' + level + ' complete') +
              '"><span class="checkMark">' +
              ic('check') +
              '</span></label>'
            : '<span class="taskMissing">' + ic('builds') + '</span>') +
          '<button class="taskOpen" data-act="char:' +
          c.id +
          '"><span class="grow">' +
          '<span class="row between"><strong>' +
          esc(c.name) +
          '</strong><span class="taskTake">' +
          esc(text) +
          '</span></span>' +
          '<span class="sub">' +
          esc(b.name) +
          '</span>' +
          (step?.milestone ? '<span class="taskFeat">' + esc(step.milestone) + '</span>' : '') +
          (feat
            ? '<span class="taskFeat">' +
              ic('feats') +
              esc(feat.choice.replace(/[:;] /g, ' · ')) +
              '</span>'
            : '') +
          '</span>' +
          ic('next') +
          '</button></div>'
        );
      })
      .join('') +
    '</div>' +
    '<p class="sub taskHint">Open a character for level details. Checkmarks stay on this device and follow the build and level.</p>'
  );
}

export function shareOptions(level) {
  return (
    '<div class="partyOptions">' +
    '<button data-act="copyParty" class="copyOption">' +
    ic('party') +
    '<span><strong>Copy party link</strong><span class="sub">Level ' +
    level +
    ', all six active builds and their feat picks. The other player can review them first.</span></span>' +
    ic('next') +
    '</button>' +
    '<button data-act="copyLevel" class="copyOption">' +
    ic('levels') +
    '<span><strong>Copy level only</strong><span class="sub">Preview level ' +
    level +
    ' with the other player’s own lineup.</span></span>' +
    ic('next') +
    '</button>' +
    '</div><div id="copyFeedback" role="status"></div>'
  );
}

export function reviewParty(snapshot, catalog, previousLevel) {
  if (!snapshot)
    return (
      '<p class="sub">This link is incomplete or uses a build or feat path this guide can’t read. Your party is unchanged.</p>' +
      btn('close', 'Return to my guide', 'prev')
    );
  const leave = snapshot.leaving;
  const reserve = leave.length
    ? esc(leave.join(' and ')) + (leave.length === 1 ? ' moves' : ' move') + ' to reserve. '
    : '';
  return (
    '<p class="sub">Review changes to your level ' +
    previousLevel +
    ' party. ' +
    reserve +
    'Open a character to see the shared feat picks.</p>' +
    '<div class="partyReview">' +
    snapshot.members
      .map(
        ({ c, b, p, choices, changes }) =>
          '<details><summary>' +
          sigil(c) +
          '<span class="grow"><strong>' +
          esc(c.name) +
          '</strong><span class="sub">' +
          esc(b.name) +
          '</span></span>' +
          (changes.length
            ? '<span class="reviewChanges">' +
              changes.map((t) => '<span>' + esc(t) + '</span>').join('') +
              '</span>'
            : '') +
          ic('down') +
          '</summary>' +
          '<div class="reviewBody"><p>' +
          esc(b.build) +
          '</p><p class="sub">' +
          esc(p.name) +
          '</p><ul>' +
          choices
            .map((key, i) => '<li>Lv. ' + b.base.feats[i].level + ' · ' + esc(catalog[key].label) + '</li>')
            .join('') +
          '</ul></div></details>',
      )
      .join('') +
    '</div>' +
    '<div class="partyFoot"><div class="partyButtons">' +
    btn('close', 'Keep mine') +
    btn('useParty', 'Use this party', 'check', 'primary') +
    '</div></div>'
  );
}
