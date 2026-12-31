# Working on Battle Report

Start with the [implementation index](COVERAGE.md). Find a topic by name or printed page, open its function and run the linked test file. [RULES.md](RULES.md) explains the tabletop rule, the simplifications and the decisions the game automates.

## Follow an order

```js
const B = require('./infantry')
const s = B.start({seed: 33, scenario: 'field'})
const result = B.play(s, {kind: 'end'})
if (result.error) throw Error(result.error)
console.log(B.phases[result.state.phase], result.entry.message)
```

1. [infantry-ui.js](infantry-ui.js) turns a selection into a command. The computer calls `plan(s)` and each tutorial step supplies a command. All three use `commit(cmd)`.
2. [infantry.js](infantry.js) exposes the same `Infantry` API in the browser and Node. `play(state, cmd)` clones the input, checks the current decision, then dispatches to a rule function. Rule functions can change that working copy and append notes and rolls to the report entry. A rejected order returns `{error}` and leaves the original position intact.
3. After a successful order, the engine updates machine status, checks victory and returns `{state, entry}`. The UI appends the pair to `records`. Selecting a past entry shows its snapshot. Replaying a log needs no new dice.
4. `s.side` owns the turn. `actor(s)` can change when a response is pending. For instance, a charge can give the defender a choice and then give the attacker a chance to redirect. Put unfinished choices in `s.pending` as plain data. Give each decision a UI control, validation in `play`, a computer response and a test that crosses a save or turn boundary.

## Where rules live

| File | Responsibility |
| --- | --- |
| [types.js](types.js) | Zero-build JSDoc `@typedef` contracts for `BattleState`, `Unit`, `Hero`, `PendingDecision`, `Command`, `LogEntry`, `Scenario`, `StartOptions` and `EditionConfig` (paired with [jsconfig.json](jsconfig.json)) |
| [editions/wfb3.js](editions/wfb3.js) | Data-driven Third Edition tables (`PHASE`, races, armour, weapons, mounts, generals, wizards, spells, artillery profiles, combat charts, psychology modifiers and victory scoring) |
| [infantry.js](infantry.js) | Regiment and cavalry construction, turn transitions, `play` command boundary, shared dice and casualties, scoring, save upgrades and `env` module wiring |
| [rule-runtime.js](rule-runtime.js) | Private rule hooks and decision registry shared by the command boundary and planner |
| [scenarios.js](scenarios.js) | `start`, board dimensions and terrain, preset rosters, turn limits, placements and contacts, side and scenario names, links, opening reports and save keys |
| [geometry.js](geometry.js) | Rotated footprints, gaps, scenario terrain, lines of sight and individual base positions |
| [characters.js](characters.js) | Foot generals, attached heroes, Leadership range, unit command and joining/leaving ranks |
| [standards.js](standards.js) | Preset bearers, legal positions, capture and recovery, carrier changes, rout drops and trophy points |
| [formation.js](formation.js) | Weapon and mount attack profiles, ranks, fighting-edge allocation and rank closure |
| [movement.js](movement.js) | Wheel and travel costs, manoeuvres, charge paths, declarations and charge reactions |
| [morale.js](morale.js) | Panic, rout, fleeing, free hacks, pursuit and rallying |
| [animosity.js](animosity.js) | Orc turn-start checks, compulsory movement, friendly combat and intervention |
| [psychology.js](psychology.js) | Dwarf hatred, compulsory targets, Cool checks and combat modifiers |
| [shooting.js](shooting.js) | Bow and crossbow sight, eligible files, reaction volleys and shooting into combat |
| [combat.js](combat.js) | Challenges, strike resolution, attack order, connected engagements, push-backs and results |
| [magic.js](magic.js) | Spells, targeting, casting, resistance, combat magic and wizard orders |
| [artillery.js](artillery.js) | Machine movement, trajectories, templates, heat, crew status and aiming orders |
| [planner.js](planner.js) | Ordinary computer orders and dispatch to registered decisions and specialist planners |
| [ui-board.js](ui-board.js) | SVG battlefield renderer, overlays, viewport zoom/pan and pointer interaction |
| [trial.js](trial.js) | Copy a recorded position, compare alternate orders and restore a trial in the current tab |
| [report.js](report.js) | Turning points and replay links from ordered domain events, with a read-only adapter for historical records |
| [ui-panels.js](ui-panels.js) | Inspector sidebar, order controls, modals, battle report, rules reference and field school views |
| [infantry-ui.js](infantry-ui.js) | Session state, saves, replay, tutorial lifecycle, AI scheduling and DOM input controller |

The page works over `file://`. Edition tables live in `editions/` and each rules file defines a factory accepting the shared `env` context, exporting through CommonJS when available. Add edition and rule scripts before `infantry.js` (and UI view factories before `infantry-ui.js`) in [index.html](index.html). `infantry.js` wires the same factories in the browser and Node.

Factory order matters. Destructure helpers that already exist when the factory runs. For a dependency registered later, look it up on `env` inside the order handler. For example, `movement.respond` calls `env.volley` because shooting is attached after movement.

Keep DOM access in the UI. The [original prototype](prototype.html) has separate scripts, `engine.js` and `app.js`. It shares artwork and base styling.

## Rule hooks, decisions and continuations (A4)

Each engine creates one [registry](rule-runtime.js). Factories register listeners with `hooks.on` in wiring order. `beforeEndPhase` stops at the first interruption. `onHitBonus` and `onRoutBonus` sum modifiers. The other hooks run every listener.

- Turn-start panic precedes `onTurnStart`. Movement and combat use `onMoveStart` and `onCombatPhaseStart`. `onBreakUnits` runs after marking routers and before testing nearby friends.
- After an accepted order, `onOrderResolved` lets animosity end an interrupted brawl. The engine resumes deferred work, runs `afterOrder` (artillery, then standards) and checks victory.

Use `registerDecision(kind, {handle, plan})` in the rule module that owns a choice. Both `play` and the computer look up the same registration. Use `narrow` in place of `handle` when an ordinary order needs extra constraints. For example, hatred restricts the target and the normal shooting path still checks friendly fire. Queued decisions can supply `prepare` to refresh or skip a choice after earlier orders.

Save plain data only. `s.pending` identifies the current choice, `s.decisions` queues later choices and `s.routes` tracks pursuits. `s.continuations` holds deferred engine steps, newest first on resumption. Pop one frame at a time until another choice opens or the stack empties. `upgrade` converts `turnStartPanic` to a `turnStart` frame and `pending.resumeAfter` to an `endPhase` frame with the shooter's ID. Trial checkpoints and tails use the same migration.

See [runtime tests](tests/rule-runtime.test.js) for Field seed 24, [hatred tests](tests/hatred.test.js) for interrupted volleys and [trial tests](tests/trial.test.js) for replay saves.

## Button dispatch and type checks (A3)

Use `button` for a simple action and `actButton` for an action with arguments. For example, `actButton('join', {target: u.id}, 'Join')` renders a button with `data-act="join"` and a separate `data-target`. The click handler in [infantry-ui.js](infantry-ui.js) looks up the action and reads its fields from the button’s dataset. Keep `data-do` stable for CSS and Playwright. Different buttons can share that selector, so never parse it to recover an order.

Add parameterized actions to `ActionFields` in [types.js](types.js) and the corresponding handler to `actions`. Dataset values arrive as strings. Convert numeric and boolean arguments before calling `commit`. Use `directOrders` for commands that need only the selected unit and `dialogs` for buttons that open a panel. The engine still validates each command in `play`.

TypeScript checks the controller, panels, board, trial helpers, rule registry and Third Edition tables through `// @ts-check`. [browser.d.ts](browser.d.ts) describes the browser globals using the shared modules’ CommonJS exports. The independent prototype runs in its own page and is outside this project’s type checks. Neither TypeScript nor the declarations are loaded by the game.

With TypeScript 5.6.3 installed, run `tsc --noEmit -p jsconfig.json`. To run it through npm without adding project dependencies, use the following command.

```sh
npm exec --yes --package=typescript@5.6.3 -- tsc --noEmit -p jsconfig.json
```

## State conventions

- Phase IDs are stored in saves and named in `PHASE` (`CHARGE: 0`, `MOVE: 1`, `COMBAT: 2`, `RESERVE: 3`, `RALLY: 4`, `SHOOT: 5`, `MAGIC: 6`). Follow `turnOrder` and `endPhase`. Empty phases can be skipped. `round(s)` counts individual side turns from zero.
- Positions are in inches from the top left of the scenario’s table. A formation rotates around its centre. Facing 0° points up and 90° points right. Use `gap` for edge distances and `baseAt` for individual models. A contact maps an opponent ID to the edge on this unit. Update both directions using `connect` and `disconnect`.
- Use `die` for rolls. Tests and lessons can supply `s.dice` in consumption order. The seeded generator takes over once that queue empties. Keep previews free of changes to the live position.
- `Infantry.scenarioFor(id)` resolves the `battle` query parameter and defaults to Thornford. Keep `Infantry.scenarios` in menu order and store only the ID in `s.scenario`. Place formations before attaching heroes so extra ranks preserve the front edge. [Scenario tests](tests/scenarios.test.js) cover both full and earlier deployments.
- Replay derives the highlighted unit from the current record. The live selection and aim stay in memory. Entering a lesson pauses the battle, including any replay position, until tutorial exit.
- Local storage holds `{records, computer}` under `thornford-3e-v1`, `thornford-flank-v1` and `bolt-pass-3e-v1`. Run `upgrade` on every restored snapshot. Preserve the roster of an older battle when adding a unit. `changeLesson` pauses the battle and `save` skips lessons. Only completion IDs go in `thornford-lessons-v1`.

### Alternate orders (R8b)

[Trials](trial.js) copy the history through the selected event, including its seed, pending actor and decision. The controller keeps the original session in memory, pauses automation and uses the normal command path for both players. **Computer order** issues one planner command. Withdrawal cannot remove an order from the copied history. A tutorial pauses the trial and restores it on exit.

Trial saves use `sessionStorage` under the scenario save key with a `-trial-v1` suffix. The original `localStorage` save stays unchanged. Resume checks the original length, selected event and latest event before appending the separately stored trial orders. If tab storage is unavailable, the trial runs in memory. Returning to the original report removes the trial save.

[Trial tests](tests/trial.test.js) cover deterministic replay, pending choices, score comparisons and stale saves. For comparison, the second opening caption counts as zero orders. Compare equal order counts when possible and use final results once both games finish.

### Turning points (R8a, A2)

Each successful `play` returns an ordered `entry.events` array. Emit a [DomainEvent](types.js) where a rule resolves, using unit IDs, scalar values and copies of any lists. Keep these facts out of `BattleState`. They describe the order for the report and never drive play or consume dice. Rejected commands discard the working entry.

[The report](report.js) reads each array in order. An empty array means the entry has no report events. Only records missing the array need `deriveLegacyEvents`, which reconstructs facts from consecutive snapshots without writing to a save. Leave older entries intact on reload, including when a trial adds new orders. A legacy snapshot can show which units routed together but may lack the order of the routs.

Use the incoming side for phase transitions and the recorded actor for orders, including reactions. The report keeps one turning point per replay position and uses zero-based replay indices. The UI displays event numbers starting at one. Crossbow reaction links use the same eligibility checks as the order itself. A fallen standard returned to its holder immediately stays out of the summary. A recovery on a later order gets a turning point.

[Report tests](tests/report.test.js) cover the two Bolt Pass playtests and partial histories. Keep actual brawl resolutions separate from their compulsory charges and from combat between armies. A link to a later order appears only once its snapshot exists.

### Orc animosity (R7b)

`rules.animosity` (legacy argument 10) enables `s.animosity` only in Bolt Pass. Omission keeps it off, including for saves with hatred enabled. [Animosity](animosity.js) rolls after turn-start panic and saves compulsory orders in `s.quarrel` until movement begins. Both rolls use the same position.

Only the pair in `s.brawl` may have friendly contacts. Keep ownership unchanged and score by regiment. A pending `brawl` uses the Orc player's `fight` order in either combat phase. [Formation](formation.js) excludes the leaders from attack counts. [Combat](combat.js) resolves ordinary blows, then animosity handles the winner's Leadership test. A Dwarf approach ends the brawl and stamps the current side-turn on both regiments. A rout from the brawl carries `brawlRout` until the first eligible rally. See [animosity tests](tests/animosity.test.js).

### Dwarf hatred (R7a)

Only Bolt Pass honours `rules.hatred` (legacy argument 9). Missing `s.hatred` means off. New regiments carry the edition race ID in `u.race`. Earlier snapshots need neither field.

When the player commits to ending declarations or shooting, `psychology.check` tests idle units in roster order. Charge reach uses a copy of the attacker and the normal approach path. A failed test stores the nearest eligible IDs in `pending.choices`. The regular `declare` or `shoot` order resumes the phase end after that unit. This preserves passed tests across reloads and lets later shots use the updated board. Compulsory pursuit uses the existing pursuit decision. See [hatred tests](tests/hatred.test.js).

### Fixed detachments (R6)

[Bolt Pass](index.html?battle=crossbows) supplies its own `roster()` and `sides`. It ignores the optional Thornford units, spells and standards. Use `sideNames(s)` to label the displayed snapshot, including when a tutorial temporarily replaces the battle. `Infantry.sides` remains the default pairing.

For stationary missile weapons, `shifted` and `lastShot` store side-turn numbers. These survive the reset of `spent` and `man` before reserves. Check the previous friendly turn for charge reactions and use `reacted` to prevent a second attempt. [Crossbow tests](tests/crossbows.test.js) cover reloads and volleys across the half-range boundary.

### Regimental standards (R5)

In Thornford and Flank attack `rules.standards` (legacy argument 8) enables the four preset standards. Leave `s.standards` absent on earlier saves and on ordinary deployments. The fixed lesson needs only `u.standardSlot`. In the preset, each flag records its original regiment name, ID and side even after that regiment disappears. A foreign carrier uses the flag’s `slot`. Only an owner with its own standard earns the bearer premium.

[Combat](combat.js) collects attack counts after challenges and before any dice. A `capture` response records the advancing regiment before rout tests. A queued `flagFight` waits for pursuit and frontage choices. The extra round uses `s.flagFight` to persist its claims through further decisions. See [the seven rulings](STANDARDS.md) and [their tests](tests/standards.test.js).

## Edition support (R4)

[Third Edition](editions/wfb3.js) is the only ruleset wired into [infantry.js](infantry.js). The table distinguishes the settings an edition controls from the choices made for an army or a battle.

| Owner | What belongs there | Current implementation |
| --- | --- | --- |
| Edition | Phase transitions, combat charts, weapon effects, test modifiers, spell rules and default scoring | `turnOrder` lists the phases, but `endPhase` decides the next phase, handles skips and applies effects. [Movement](movement.js) and the engine both check the 6″ reserve threshold. [Shooting](shooting.js) applies the edition’s missile strength and short-range penetration. |
| Army for a given edition | Troop and hero profiles, unit costs, base sizes, mounts, equipment choices and available spells | `WFB3` supplies reusable profiles. Each regiment takes an explicit side and race ID. A hero leaving the ranks gets its race and portrait from its profile ID. |
| Scenario | Side names, selected forces, deployment, dimensions, terrain, turn limit and save key | [Scenarios](scenarios.js) chooses the board, generals, wizards and artillery placements. Bolt Pass supplies a fixed roster. |
| Shared engine and UI | Seeded rolls, geometry, validation, history, replay and rendering | The engine and UI resolve the board and sides from the displayed snapshot’s scenario ID. |

### Scenario setup (A1)

```js
const battle = B.start({
  seed: 7,
  scenario: 'crossbows',
  rules: {hatred: true, animosity: true}
})
```

Use named options for new callers. The positional form still accepts the original ten arguments. For Thornford and Flank attack, `archers` defaults to true, `mounted` follows `archers`, and `characters` follows `mounted`. With characters enabled, the default spellbooks come from the selected wizards. Pass `books: null` to omit them. Engines default to enabled when both books and characters are present. [Scenario tests](tests/scenarios.test.js) cover smaller rosters and reassigned profiles.

Use `B.boardOf(s)` for dimensions and terrain, `B.terrainOf(s)` for obstacles, `B.rough(u, s)` for woods and `B.sideNames(s)` for labels. The legacy `B.width`, `B.height`, `B.terrain` and `B.sides` describe the default table. All current scenarios use the same 36 × 24 artwork. The [browser suite](tools/browser.cjs) also checks pointer coordinates, the ruler and the viewport on a temporary 48 × 30 table. Keep board geometry stable for saved scenario IDs because snapshots reference that definition.

### Configuring the turn limit

Set `turnLimit` on a deployment in [scenarios.js](scenarios.js) to a positive whole number of full turns. All three deployments use six. The [scenario tests](tests/scenarios.test.js) temporarily configure Thornford for two turns. [Browser checks](tools/browser.cjs) start that battle, reload during the second army’s final turn and finish it through the normal controls.

`start` copies the limit into each battle. Use `s.turnLimit` for the footer, scenario dialog, final-turn rally score and the end of the second army’s rally phase. A later edit to the deployment affects new games only. `upgrade` assigns six to snapshots that predate the setting. The original `Infantry.turns` export retains that historical value for compatibility.

### Future editions

Before supporting a second edition, bind an edition ID to new battles. Treat missing IDs in old snapshots as `wfb3` in `upgrade`, preserve stored rosters and keep pending decisions on their original rules. Use separate save keys for new editions. Test a mid-decision reload and replay before offering an edition selector.

## Local rulebook search

On a Mac with the private Third Edition index installed, Astra and Neon can use the same read-only lookups. These commands work from the checkout. The game and tests require none of these files.

```sh
book="$HOME/Library/Application Support/Battle Report/book"
"$book" status
"$book" audit
"$book" '"standard bearer"' 'rank*' -n 2
"$book" page 77 --near flying
"$book" pdf 78 --near flying
"$book" page 83 --near double
```

- `status` reports indexing coverage. `audit` identifies pages with missing or low-confidence OCR. Even pages with text can have errors.
- Search combines terms with AND. Keep the inner double quotes for a phrase and quote a prefix such as `'rank*'` to prevent shell expansion. Use `-n` to limit hits. Run `"$book"` alone or open `Search.command` for interactive search.
- `page` takes the printed number used in our citations. `pdf` takes the PDF page number. In this scan PDF pages 2–305 correspond to printed pages 1–304. The two searches for `flying` above show the same passage. Omit `--near` for the full page.
- If the command is unavailable, look beside it for `transcript/INDEX.md` and files named by PDF page, such as `transcript/pdf-078.md`. Verify wording, table columns, symbols and timing against the scan. Flag unresolved readings and cite printed pages in the game.

Keep the PDF, transcript, database and search utilities outside this public repository. Ordinary lookups need no rescan or export.

## Add or change a rule

1. Write a small example in the relevant [test suite](tests). Use a printed page in the test name. Include an illegal order or boundary case where possible.
2. Implement the rule and report its outcome. Check how orders are offered, resolved, replayed and selected by the computer.
3. Edit [field-guide.js](field-guide.js) for the explanation, limitations, chapter steps and fixed starting position in `setup`. Keep IDs stable for saved progress and deep links. Add the starting function and test suite to `coverage` in [export-rules.js](export-rules.js). Run `node export-rules.js` and check both generated documents into Git.
4. Run the checks below. Review the staged file list before pushing. GitHub Pages serves the repository root from `main`. Keep private reference material, transcripts, indexes and local utilities outside the checkout.

## Checks

Node 22 or later runs the engine and documentation tests without dependencies. From the project root use either a focused test or the full suite.

```sh
node --test tests/engagements.test.js
node --test --test-reporter=dot
node export-rules.js --check
node tools/simulate.js 300
node tools/simulate.js 300 --standards
node tools/simulate.js 300 --hatred
node tools/simulate.js 300 --animosity
node tools/simulate.js 300 --hatred --animosity
node tools/simulate.js 1 42 flank
```

The normal suite plays seeds 0–99 in all three deployments. The longer command plays 300 seeds per deployment. The standards run covers Thornford and Flank attack. The three faction runs cover Bolt Pass with each rule separately and both together. The simulator checks termination, field bounds, overlap, reciprocal fighting edges and pursuit after each order. Failures include a command to replay the seed. The last example plays only seed 42 in the flank scenario.

### Optional browser checks

Install Playwright locally and choose its Chromium browser or an existing Chrome installation. No browser packages ship with the game.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tools/browser.cjs
```

With Chrome installed, skip the Chromium download and run `BROWSER_CHANNEL=chrome node tools/browser.cjs`. Use `VERBOSE=1` for progress. On slow machines, `NAVIGATION_TIMEOUT_MS=90000` extends the default 30-second navigation timeout without changing control timeouts.

The browser runs in a fresh profile. It checks deployment links and independent saves, replay pauses for dialogs, an aimed shot across replay and tutorial exit, artillery, a saved charge reaction, rules search, tutorial commands against the Node engine, lesson progress, battle restoration, trial restarts, alternate orders and narrow screens.

After Pages finishes publishing, run `node tools/browser.cjs https://grinnbearit.github.io/battle-report/`. The trailing slash selects the project directory. This also compares the deployed game scripts, styles, board artwork and reference documents with the checkout.
