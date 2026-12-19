/*
 * Palette registry. Add one record with a unique id, a display name and the
 * 15 six-digit sRGB colors below. The picker, mode, text contrast, artwork and
 * character swatches all follow this list. No extra CSS or markup is needed.
 * Rosé Pine colors from https://rosepinetheme.com/palette/
 * The first palette is the default. Keep existing ids stable across releases.
 */
export const guideThemes = (() => {
  const palettes = [
    {
      id: 'rose-pine',
      name: 'Rosé Pine',
      base: '#191724',
      surface: '#1f1d2e',
      overlay: '#26233a',
      muted: '#6e6a86',
      subtle: '#908caa',
      text: '#e0def4',
      love: '#eb6f92',
      gold: '#f6c177',
      rose: '#ebbcba',
      pine: '#31748f',
      foam: '#9ccfd8',
      iris: '#c4a7e7',
      highlightLow: '#21202e',
      highlightMed: '#403d52',
      highlightHigh: '#524f67',
    },
    {
      id: 'rose-pine-moon',
      name: 'Rosé Pine Moon',
      base: '#232136',
      surface: '#2a273f',
      overlay: '#393552',
      muted: '#6e6a86',
      subtle: '#908caa',
      text: '#e0def4',
      love: '#eb6f92',
      gold: '#f6c177',
      rose: '#ea9a97',
      pine: '#3e8fb0',
      foam: '#9ccfd8',
      iris: '#c4a7e7',
      highlightLow: '#2a283e',
      highlightMed: '#44415a',
      highlightHigh: '#56526e',
    },
    {
      id: 'rose-pine-dawn',
      name: 'Rosé Pine Dawn',
      base: '#faf4ed',
      surface: '#fffaf3',
      overlay: '#f2e9e1',
      muted: '#9893a5',
      subtle: '#797593',
      text: '#464261',
      love: '#b4637a',
      gold: '#ea9d34',
      rose: '#d7827e',
      pine: '#286983',
      foam: '#56949f',
      iris: '#907aa9',
      highlightLow: '#f4ede8',
      highlightMed: '#dfdad9',
      highlightHigh: '#cecacd',
    },
    {
      id: 'field-guide',
      name: 'Field Guide',
      base: '#0b121a',
      surface: '#101a24',
      overlay: '#192835',
      muted: '#738998',
      subtle: '#adbdc9',
      text: '#f1f1e9',
      love: '#f4a6b5',
      gold: '#ebc883',
      rose: '#ff927d',
      pine: '#558f9d',
      foam: '#78d7e8',
      iris: '#c1b7ff',
      highlightLow: '#14212d',
      highlightMed: '#2a3a48',
      highlightHigh: '#445665',
      // Optional character accents carried over from the original guide.
      accents: { laezel: '#b9d487', karlach: '#ffb074', gale: '#bdadff', wyll: '#e5a86c' },
    },
  ];
  const preference = 'bg3-field-guide:palette',
    root = globalThis.document?.documentElement;
  const roles = Object.keys(palettes[0]).filter((k) => !['id', 'name', 'accents'].includes(k));
  const entries = palettes.filter((p) => p.id && p.name && roles.every((k) => /^#[\da-f]{6}$/i.test(p[k])));
  const lookup = (id) => entries.find((p) => p.id === id) || entries[0];
  const rgb = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16));
  const hex = (nums) => '#' + nums.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
  function mix(fg, bg, ratio) {
    const a = rgb(fg),
      b = rgb(bg);
    return hex(a.map((x, i) => x * ratio + b[i] * (1 - ratio)));
  }
  function luminance(color) {
    const [r, g, b] = rgb(color)
      .map((n) => n / 255)
      .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(c1, c2) {
    const a = luminance(c1) + 0.05,
      b = luminance(c2) + 0.05;
    return Math.max(a, b) / Math.min(a, b);
  }
  const isLight = (p) => luminance(p.base) > luminance(p.text);
  const compiled = new Map();
  function compile(p) {
    if (compiled.has(p)) return compiled.get(p);
    const bright = isLight(p),
      ink = bright ? '#000000' : '#ffffff';
    const surfaces = [p.base, p.surface, p.overlay, p.highlightLow];
    // Preserve the 15 source roles. Only the foreground versions used for reading
    // get adjusted. Allow a little headroom for tinted selections and hover.
    function adjust(color, min = 5.25, backdrops = surfaces, toward = ink) {
      for (let step = 0; step <= 100; step += 2) {
        const candidate = step ? mix(toward, color, step / 100) : color;
        if (backdrops.every((bg) => contrast(bg, candidate) >= min)) return candidate;
      }
      return toward;
    }
    const vars = {};
    for (const role of roles)
      vars['--rp-' + role.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())] = p[role];
    const accents = {
      astarion: p.love,
      gnome: p.foam,
      ashlyn: p.rose,
      laezel: p.pine,
      karlach: mix(p.gold, p.love, 0.63),
      shadowheart: p.iris,
      gale: mix(p.iris, p.foam, 0.54),
      wyll: p.gold,
      ...p.accents,
    };
    for (const [id, v] of Object.entries(accents)) vars['--character-' + id] = adjust(v, 5.55);
    const actionInk = contrast(p.gold, '#000000') > contrast(p.gold, '#ffffff') ? '#000000' : '#ffffff';
    Object.assign(vars, {
      '--text': adjust(p.text, 6),
      '--muted': adjust(p.subtle, 5.75),
      '--dim': adjust(p.subtle, 5.3),
      '--gold': adjust(p.gold, 5.6),
      '--mint': adjust(p.foam, 5.55),
      '--focus': adjust(p.pine, 4.2),
      '--boundary': adjust(p.muted, 3.05),
      '--on-action': adjust(p.base, 6.3, [p.gold], actionInk),
      '--shade': bright ? mix(p.text, '#000000', 0.64) : mix(p.base, '#000000', 0.53),
    });
    compiled.set(p, vars);
    return vars;
  }
  let active;
  function apply(id, save = false) {
    active = lookup(id);
    const mode = isLight(active) ? 'light' : 'dark';
    root.dataset.theme = active.id;
    root.style.colorScheme = mode;
    document.querySelector('meta[name="theme-color"]').content = active.base;
    document.querySelector('meta[name="color-scheme"]').content = mode;
    for (const [key, value] of Object.entries(compile(active))) root.style.setProperty(key, value);
    if (save)
      try {
        localStorage.setItem(preference, active.id);
      } catch {
        return false;
      }
    return true;
  }
  let saved;
  try {
    saved = localStorage.getItem(preference);
  } catch {}
  if (root) apply(saved);
  return {
    entries,
    compile,
    preference,
    apply,
    isLight,
    get current() {
      return active;
    },
    get next() {
      return entries[(entries.indexOf(active) + 1) % entries.length];
    },
  };
})();
