# Battle Report roadmap

[HANDOFF.md](HANDOFF.md) tracks work in progress. The items below are proposals in suggested order. Use an ID to assign one task to either model.

## Next candidates

| ID | Suggested lead | Task and completion criteria |
| --- | --- | --- |
| R1 | Neon | **Resume a wizard's defence.** Extend the `resist` case in [tests/magic.test.js](tests/magic.test.js). Save while `augment` is pending, reload through `upgrade` and verify the same actor, legal response, dice, remaining magic points and report as uninterrupted play. |
| R2 | Neon | **Review the UI split.** Check selection, replay and tutorial exit across [infantry-ui.js](infantry-ui.js), [ui-board.js](ui-board.js) and [ui-panels.js](ui-panels.js). Reproduce any defect in [tools/browser.cjs](tools/browser.cjs) before fixing it. If none surface, report the paths checked and stop. |
| R3 | Astra | **Separate scenario data.** Trace deployment setup, names, links and save keys for `field` and `flank`. Consolidate shared definitions while preserving seeded starting positions, existing URLs and independent saves. |

## Design decisions for later

- **R4 · Edition support.** Compare [editions/wfb3.js](editions/wfb3.js) with the remaining assumptions in the engine. Identify which values belong to editions, armies or scenarios before choosing a second edition.
- **R5 · Rules expansion.** Choose one mechanic from [current limits](README.md#current-rulings-and-limits), such as standards or animosity. Establish the printed rule, scenario limits and interactions before implementation.
- **R6 · Army selection.** Decide whether to start with preset rosters or configurable units. Define how points, deployment legality and older saves should work.

Move selected work into the handoff by ID. Remove completed items here and keep remaining IDs stable.
