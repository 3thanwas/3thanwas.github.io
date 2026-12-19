const icons = {
  die: 'M12 1 22 7v10l-10 6-10-6V7z M2 7l6 1 4-7 4 7 6-1-4 9 4 1M2 7l4 9-4 1m4-1 6 7 6-7H6l2-8h8l2 8M8 8l4 8 4-8',
  levels: 'm3 16 5-5 4 3 9-10M14 4h7v7M3 21h18',
  feats: 'M12 2l4 5 5 3-9 12-9-12 5-3z M3 10h18m-13-3 4 15 4-15M8 7h8',
  gear: 'M6 3l4 1c0 3 4 3 4 0l4-1 4 6-4 3-1 9H7L6 12 2 9zM6 12V8m12 4V8M7 16h10',
  combat:
    'M3 3l4 1 12 13-2 2L4 7zM14 20l6-6m-2 4 4 4M14 8l4-4 3-1-1 4-4 4M8 14l-3 3 2 2 3-3M4 14l6 6m-4-2-4 4',
  notes: 'M12 6Q6 2 2 4v15q4-2 10 2 6-4 10-2V4q-4-2-10 2v15M5 8l4 1M5 12l4 1M19 8l-4 1m4 3-4 1',
  compare: 'M12 2v19M4 5h16M4 6l-3 8q3 4 6 0L4 6m16 0-3 8q3 4 6 0l-3-8M1 14h6m10 0h6M7 21h10',
  builds: 'm2 7 10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
  party: 'M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21v-2q0-4 7-4t7 4v2m0-17a4 4 0 0 1 0 8m2 3q4 1 4 4v2',
  demo: 'M3 4h18v16H3zM3 9h18M9 9v11',
  audit: 'M8 5H4v16h16V5h-4M8 3h8v4H8zM8 11h8m-8 5h5',
  next: 'm9 5 7 7-7 7',
  prev: 'm15 5-7 7 7 7',
  down: 'm5 9 7 7 7-7',
  x: 'm6 6 12 12m0-12L6 18',
  check: 'm4 12 5 5L20 6',
  astarion: 'M18 2 8 12l-1 4 4-1L21 5l1-4zM5 10l8 8M3 21l5-6M2 18l4 4M13 10l6-6M4 2v5M2 4.5h4',
  gnome:
    'M12 5a7 7 0 1 1-.01 0M12 9a3 3 0 1 1-.01 0M12 1v6m0 10v6M1 12h6m10 0h6M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3',
  ashlyn:
    'M12 20C0 21 2 10 2 10s9 1 10 10c1-9 10-10 10-10s2 11-10 10ZM12 20C5 12 12 3 12 3s7 9 0 17ZM6 11 5 6l4 3m9 2 1-5-4 3',
  laezel: 'M12 1l3 5-2 11h-2L9 6zM12 17v6m-3-1h6M3 11q0 6 9 6t9-6M6 12 4 6l4 3m10 3 2-6-4 3',
  karlach:
    'M10 2c0 7-6 8-6 13a8 8 0 0 0 16 0c0-3-1-6-3-8 0 4-3 5-3 5s2-6-4-10ZM12 13s-6 8 0 10c5-2 3-6 0-10Z',
  shadowheart:
    'M17 20A10 10 0 0 1 11 2a9 9 0 0 0 6 18ZM17 3l1.2 4.8L23 9l-4.8 1.2L17 15l-1.2-4.8L11 9l4.8-1.2Z',
  gale: 'M12 1 15 9l7 3-7 3-3 8-3-8-7-3 7-3z M8 5a8 8 0 0 0-3 3m11-3a8 8 0 0 1 3 3M5 16a8 8 0 0 0 3 3m8 0a8 8 0 0 0 3-3M12 9v6',
  wyll: 'M2 3q18 1 19 19L2 3ZM4 20 21 3m-7 0h7v7M4 16v4h4',
};
function ic(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    icons[k] +
    '"/></svg>'
  );
}
function esc(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
const btn = (k, label, symbol, cl = '') =>
  '<button class="btn ' +
  cl +
  '" data-act="' +
  k +
  '">' +
  (symbol ? ic(symbol) : '') +
  esc(label) +
  '</button>';
const sections = { levels: 'Levels', feats: 'Feats', gear: 'Gear', combat: 'Combat', notes: 'Notes' };
function art() {
  let stars = '',
    rays = '',
    hills = '',
    seed = 39;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 78; i++) {
    let x = 200 + rand() * 500,
      y = rand() * 150;
    stars +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      (rand() * 0.95 + 0.3) +
      '" fill="var(--rp-rose)" opacity="' +
      (0.22 + rand() * 0.58) +
      '"/>';
  }
  for (let i = 0; i < 96; i++)
    rays +=
      '<path d="M548 36v' +
      (i % 12 === 0 ? 16 : i % 4 === 0 ? 10 : 4) +
      '" transform="rotate(' +
      i * 3.75 +
      ' 548 119)"/>';
  [
    [158, 139, 151, 124, 140, 134, 112, 148, 128, 131, 112, 95, 115, 125, 112, 108, 142, 125, 142, 98, 127],
    [
      178, 170, 142, 150, 153, 133, 150, 141, 172, 150, 131, 151, 143, 166, 147, 114, 127, 90, 124, 132,
      116,
    ],
    [
      192, 180, 178, 167, 161, 185, 150, 143, 182, 190, 166, 150, 161, 139, 158, 149, 175, 154, 139, 143,
      132,
    ],
    [
      198, 200, 180, 177, 192, 187, 183, 188, 202, 193, 182, 171, 176, 192, 180, 188, 172, 183, 162, 149,
      171,
    ],
  ].forEach((points, i) => {
    let path = 'M0 230 ',
      shade = '';
    for (let k = 0; k < points.length - 1; k++) {
      let y = points[k],
        d = points[k + 1] - y;
      for (let j = 0; j < 17; j++) {
        let x = k * 35 + (35 * j) / 17,
          z = y + (j * d) / 17 + (rand() - 0.45) * 7;
        path += 'L' + x + ' ' + z + ' ';
        if (d > 0 && rand() < 0.7)
          shade += 'M' + x + ' ' + (z + 1) + 'l' + (3 + rand() * 16) + ' ' + (4 + rand() * 25) + ' ';
      }
    }
    hills +=
      '<path d="' +
      path +
      'L710 230Z" fill="' +
      ['var(--ridge-far)', 'var(--ridge-mid)', 'var(--ridge-near)', 'var(--ridge-front)'][i] +
      '" stroke="var(--edge)" stroke-opacity=".38"/><path d="' +
      shade +
      '" fill="none" stroke="var(--rp-foam)" stroke-opacity=".14"/>';
  });
  return (
    '<svg aria-hidden="true" class="scenery" viewBox="0 0 700 220" preserveAspectRatio="xMaxYMid slice"><defs><radialGradient id="dawn"><stop stop-color="var(--rp-gold)" stop-opacity=".38"/><stop offset="1" stop-color="var(--rp-pine)" stop-opacity="0"/></radialGradient></defs><circle cx="548" cy="119" r="157" fill="url(#dawn)"/>' +
    stars +
    '<g stroke="var(--rp-gold)" fill="none" stroke-width=".8" opacity=".73"><circle cx="548" cy="119" r="91"/><circle cx="548" cy="119" r="86"/><circle cx="548" cy="119" r="62"/>' +
    rays +
    '<path d="M548 7v146M426 119h245M533 28l15-17 15 17-15 17z"/></g><circle fill="var(--sun)" cx="548" cy="119" r="52"/><circle fill="var(--sun-core)" cx="548" cy="119" r="46"/>' +
    hills +
    '</svg>'
  );
}
const engraving = art();
Object.assign(icons, {
  search: 'M10.5 3a7.5 7.5 0 1 0 .01 0M16 16l5 5',
  share: 'M9 8 4 8v13h16V8h-5M12 15V2m-5 5 5-5 5 5',
  up: 'M12 20V4m-7 7 7-7 7 7',
  book: 'M4 3h16v18H4zM8 3v18M11 8h6m-6 4h5',
  undo: 'M4 5v6h6M4 11a8 8 0 1 1 2 8',
  bolt: 'M14 2 4 14h7l-1 8L20 9h-7z',
  dice: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 8h.1M12 12h.1M16 16h.1M16 8h.1M8 16h.1',
});
export { engraving, esc, ic, btn, sections };
