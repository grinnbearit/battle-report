# Battle Report · original prototype

Open [index.html](prototype.html) in a modern browser. It runs offline, with no installation, bundler or server. The included Battle of Thornford uses **original prototype rules**, with invented profiles and a single fixed deployment. It does not implement a historical edition.

## First engagement

1. The King’s Guard starts selected. Choose **Charge**, then select the Black Tusks. This is the one opening charge available to the Guard. Try **Undo** and advance partway instead to compare the positions.
2. Select another blue formation. Click inside its forward arc to advance, or drag the selected formation for a short move. **Turn** pivots about the centre and uses that formation’s movement order.
3. **End movement** holds the remaining units. Select a highlighted target for the Longbowmen. **End shooting** skips any unused shots.
4. Choose **Fight** to resolve one engagement, or **End combat** to resolve the rest. Morale tests happen automatically. **End turn** passes command.
5. Select an entry in the **Battle log** to inspect a roll. Use the timeline to replay positions. **Return to battle** resumes the live game. Replay never rerolls dice.

Inflict more casualties in six turns to win. The computer controls the Red Fang Clan by default. **New battle** also offers two-player play on the same device. The browser keeps one autosave when local storage is available. Starting over replaces it. Use the same browser and file location to resume.

The map fills the available space by default. The four-corners control fits the 48″ × 32″ field with the same scale on both axes. Use the ruler for true tabletop distances in either view. The grid reveals the collision bounds of woods and ruins. The road and rocks are decorative.

## Implementation

- [engine.js](engine.js) owns the position, geometry, rules, seeded dice and computer orders. `Battle.play(position, command)` returns a new state and report entry, or a reason the order failed. Previous positions stay intact.
- [app.js](app.js) handles selection, SVG rendering, controls, autosave and replay. Every human and computer command uses the same rules function.
- [art.js](art.js) contains vector insignia and counter markings. The map and portrait sheet in [assets](assets) are original generated illustrations.
- Run `node --test` with Node 22 or later. The engine tests cover movement, engagement, archery, morale, turn limits and complete simulated games.

## Building toward several editions

Keep the tabletop, order history and replay controls common across editions. Start by checking two small opposing formations against the supplied edition’s movement and combat examples. Record each example as a starting position, a command, fixed dice, expected positions and losses, and a page reference. Mark ambiguous cases for a ruling.

Once those examples pass, separate edition rules from scenario and army data. Give saves an edition and rules revision so a replay keeps its original interpretation. Add reactions, formation changes, morale and unit-specific exceptions in small tested groups. Expand army lists, characters and magic after an ordinary infantry and cavalry encounter works from deployment to victory.

The prototype intentionally simplifies movement to a straight advance or a centre pivot, uses fixed rectangular footprints after casualties, allows only one enemy per melee and resolves routing by removing the formation. Archers can shoot over other units. The computer uses a short-range heuristic with no multi-turn planning. These choices are for testing the interface and should be revisited against the source material.
