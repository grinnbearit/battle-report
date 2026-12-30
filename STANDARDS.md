# R5 · Regimental standards

**Guided lesson complete.** [Hold the line](index.html#lesson=standard) gives the Orc Warriors a standard. The flag stops a push-back even when nobody lands a blow. Both deployments, saved rosters and existing lesson IDs stay unchanged.

## First example

The lesson reuses the position from [A wall of spears](index.html#lesson=fight) with fourteen fixed misses. The Spearmen have two supporting ranks and a charge. The Orc Warriors have two supporting ranks.

| Orc standard at resolution | Score | Expected outcome |
| --- | --- | --- |
| Absent | 3–2 | Spearmen push the orcs back 2″ and may expand. |
| Flying in front | 3–3 | Both hold. No push-back, follow-up or expansion. |
| In the rear | 3–2 | Same result as the unmarked formation. |

Run the three comparisons, the slain-bearer case and the save/resume checks in [the engagement tests](tests/engagements.test.js).

```sh
node --test tests/engagements.test.js
```

The gold flag marks one of the 15 orcs beside the officer. The formation stays five files wide and three ranks deep. At 8½ points per ordinary orc, 14 ordinary troops plus a 17-point bearer cost 136 points. The report lists the flag’s contribution separately.

## Printed rules to preserve

Page references use the Third Edition book’s printed numbering.

| Pages | Effect |
| --- | --- |
| 43, 77, 83 | The optional bearer counts toward unit strength, fights with the ordinary profile and costs twice the equipped trooper value. It can reposition at the start of its side’s turn while disengaged. Resolve attacks directed at it separately. |
| 64–66, 77 | Add one to the side’s combat result if its standard is still flying in front at resolution. This causes no wound. A bearer killed that round earns no bonus, even if a survivor later retrieves the flag. |
| 78 | A winning unit that follows up may replace its fallen bearer. If the unit is pushed back, the advancing enemy can contest the flag. Defer the usual rout test and fight an immediate extra round. Its loser tests for rout. A draw or a declined attempt leaves the flag on the ground. |
| 78, 142 | Capture reduces the original unit’s Leadership by two until recapture. Uncaptured loss reduces it by one. Routing units drop their own and captured flags. A drop during the last combat round gives immediate possession to the enemy. Other dropped flags go to the eventual victor. Each enemy unit standard held is worth 50 victory points. |
| 101–102 | An army standard has a separate bearer and additional effects. Exclude army standards, musicians and magic banners from this exercise. |

## Implementation sequence

1. **Lesson only, implemented.** [Field guide](field-guide.js) sets the optional [standardSlot](types.js) in the fixed formation and uses the existing fight command. In [combat.js](combat.js), `settleCombat` counts the flag after casualties and any [combat magic](magic.js). The bonus changes neither wounds nor attack dice. Only the front-rank case appears in the tutorial. Other positions are test fixtures.
2. **Loss and capture.** Before enabling a standard in open play, distinguish the bearer from the officer and hero in [formation.js](formation.js). Track the original unit and current holder separately. Preserve the bearer’s identity through changes of frontage. Route capture or decline through `play` before [morale](morale.js) disconnects opponents. Save the affected engagement and deferred tests in `pending`. Give the advancing side the decision, controls and computer response. Check invalid orders and save/resume on both branches.
3. **Scoring.** Apply the loss penalty once in [characters.js](characters.js). Keep the bearer’s roster value separate from a captured trophy in [infantry.js](infantry.js). Test a rout, a recapture and a final-turn rally. Halve eligible survivor points before adding trophies. Confirm that a recaptured friendly flag awards no enemy trophy points.

## Rulings still needed for open play

- How many ordinary standards count when several friendly regiments share one engagement? Which advancing unit can claim a fallen flag?
- Who holds a flag after a tied initial round with a dead bearer? How should the second round handle charge bonuses, challenges and magic already used?
- How does the Leadership penalty interact with a general lending Leadership? Does a replacement bearer regain the extra roster value?
- Determine the battlefield winner from troops and held trophies before assigning abandoned flags, or use another tie-break? Letting abandoned flags determine who collects them would be circular.

The fixed lesson avoids these cases. Keep the open-play questions visible until they have explicit rulings.
