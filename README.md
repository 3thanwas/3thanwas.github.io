# 3thanwas.github.io

[Tao’s party](https://3thanwas.github.io/) is a Baldur’s Gate 3 field guide for a modded party. The roster and each of the 54 builds are complete HTML pages. JavaScript adds saved choices, level-aware routines, calculators, comparisons, search and palette switching.

Open Karlach and select **Ilmater** for Sanguine Saint, Blood Confessor or Martyr of the Holy Avenger. The default remains Pact Smite. Search by character to distinguish the two Sanguine Saints.

Open Gale and select **Ilmater** to compare the five prayer builds. **All builds** also includes his original Valor & Celestial default. The Ilmater routes use the optional `combatSteps` field to associate combat advice with class ranks.

## Run locally

Use Node.js 18 or newer to generate pages and Python 3 to run the local server. The generator has no npm dependencies.

```sh
npm run build
npm test
npm run serve
```

Open [the local guide](http://127.0.0.1:8080/). Serve from the repository root so the build paths, ES modules, fonts and data resolve correctly. Opening the HTML files directly from disk does not run the planner.

## Level plans

Set the party level on **Party overview**. Inside a build, the arrows, level plan, full progression, roadmap and feat links all preview levels. **Exit** returns to the original tab and reading position. **Set party to…** saves a level explicitly. When a link carries several changes, **Review changes** lets the recipient choose which to save. The party level starts unchecked. Undo is available until the next selection change or reload.

**All builds** previews a route before switching. Compare an option directly from its card, or follow the first differing class, feature or feat in the comparison. The feat comparison uses the current picks. Search for a character and number such as `Ashlyn 16`, or type `crit` to open the calculator for an eligible build.

The static guide links each milestone to its full entry. If a reader starts interacting before the planner loads, the page stays in place and offers **Open planner**.

Each build has a `routeNote` explaining the class order. Add a `milestone` to a level for its short roadmap label. Keep `counts`, `take`, `split`, feat slots and combat unlocks aligned. The progression tests check every route and preset. The checklist uses `routeRevision` (defaults to v22) from `revisedFrom` onward. Only change this version and boundary when the actual class order changes. Use `previousRouteRevision` to preserve existing checkmarks before that boundary if the earlier levels were already versioned. The first feat preset is the suggested leveling path. Existing preset IDs stay valid for saved picks and links.

## Alternate routes

Karlach defaults to Pact Smite. Her three dual-wield routes use BEYOND 4.11.16.2. Valkyrie sanctifies a Viking weapon, Hollow Queen combines fear and spores, and Psychic Reaper takes Soulknife 11 for the larger Sneak Attack. Check Nick and weapon conversions with the equipped items in game.

Loaded Dice, Psionic Witch Hunter, Storm Thief and Kensei First have independent build IDs, level plans and checklists. Kensei First and Kensei & Spores finish with the same class split but take different routes from level 12. Dreadblade retains its original `default` feat preset for existing links. New selections favor `accuracy`.

The ranged critical calculator estimates class reductions before adding gear. Pass the actual build to `critThresholds` so only Champion gets the Fighter 3 reduction. The Storm Thief bottle interaction and Quickened Spell costs need checking in the installed mod version.

## Party tools

* **Edit party** selects six active characters. Switching between active and reserve keeps each character’s build and feat picks. Search respects the active lineup. The static guide and tactics describe the default party.
* **Checklist** stores progress locally by build, level, feat path and feats taken so far. Changing future picks leaves past levels intact. Open a row to mark it done and continue to the next unfinished character. Plans ending before the current level are shown separately until a longer path is selected.
* **Share party** offers a link for the active six or a level-only link. The full version includes the level, build IDs, feat paths and feat IDs in the URL fragment. It excludes reserves, theme, checkmarks and calculator settings. Shared choices appear in a preview until explicitly applied. Undo is available in the current session until another lineup, level or build selection changes. Interactive party tools require JavaScript.

## Where to make changes

| Files | Purpose |
| --- | --- |
| `source/characters/*.json` | One source file per character, including variants, level plans, equipment and feat choices |
| `source/guide.json` | Roster order, mod setup, feat catalog, tactics and topic groups |
| `assets/rules.js`, `model.js`, `combat.js` | Shared calculations, build paths and level milestones |
| `assets/themes.js`, `guide.css`, `reader.css`, `art.js` | Palette registry, interactive and static styles, character symbols and landscape |
| `assets/catalog.js`, `assets/search.js` | Shared labels and topic groups, search index, matching and ranking |
| `assets/lineup.js`, `assets/party-ui.js` | Party selection, link validation, checklist state and party dialogs |
| `assets/start.js`, `app.js`, `routes.js` | Startup and recovery, interactive views, URL handling and browser history |
| `tools/reader.mjs`, `shell.html`, `build.mjs` | Reading view, interactive shell, metadata, links and page generation |

Edit the source files and run the build before committing. The generated output includes `index.html`, `404.html`, `builds/**/index.html`, `assets/guide.json`, `assets/defaults.css`, the SVGs, sitemap and robots file. The static pages use the default feat path and list alternatives. The interactive app uses each visitor’s saved choices. Keep character and build IDs, path IDs, slugs and storage keys stable so existing bookmarks and picks survive edits.

Each build has two tags for its role and signature feature. Add old names to `aliases` when renaming builds. Use `group` on tactics to assign them to a topic without changing their search targets. The first build for each character is the published default unless the character specifies `defaultBuildId`. This promotes a build without changing saved IDs or legacy indices. Ashlyn’s default is Storm Titan. Rui reaches Kensei 4 / Wildheart 3 / Rune Knight 3 at 10, then takes Monk 5 at 11, Barbarian 4 at 12 and Fighter 4 at 13 with Alert or Speedy. Visitors can select another build or preview one temporarily.

Each build has a canonical URL, such as [Critical Gambler](https://3thanwas.github.io/builds/gnome/critical-gambler/). Copy link adds the current level, plan, optional custom picks and section. Older hash links still open through the planner. Cards describe the build, independent of the recipient’s saved state.

## Preview cards and browser checks

To regenerate social images after changing a build name, class split, artwork or default palette, install Python Playwright and its Chromium browser. These are development tools only.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
npm run cards
npm test
python3 tests/browser.py
```

An existing Chromium binary can be selected with the CHROMIUM_PATH environment variable. The browser checks run on a temporary local server. They exercise all build URLs, mobile layouts, legacy links, search, saved previews and recovery when JavaScript or data fails.

## Publishing

GitHub Pages serves the committed files at the root of main with Jekyll disabled. Commit the source and generated output together after testing. No build server or runtime package installation is needed. The two local fonts are distributed with their licenses in `assets/fonts/`.
