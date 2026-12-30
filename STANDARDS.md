# R5 · Regimental standards

**Third Edition · optional preset.** [Hold the line](index.html#lesson=standard) gives the Orc Warriors a standard. The flag stops a push-back even when nobody lands a blow. In [Seize the colours](index.html#lesson=colours) one directed attack changes the outcome. Enable **Fight for the colours** under **New battle** to try both deployments with standards. Default rosters and old saves stay unchanged.

## First example

The lesson reuses the position from [A wall of spears](index.html#lesson=fight) with fourteen fixed misses. The Spearmen have two supporting ranks and a charge. The Orc Warriors have two supporting ranks.

| Orc standard at resolution | Score | Expected outcome |
| --- | --- | --- |
| Absent | 3–2 | Spearmen push the orcs back 2″ and may expand. |
| Flying in front | 3–3 | Both hold. No push-back, follow-up or expansion. |
| In the rear | 3–2 | Same result as the unmarked formation. |

Run the three comparisons, the slain-bearer case and the save/resume checks in [the engagement tests](tests/engagements.test.js).

```sh
node --test tests/engagements.test.js tests/standards.test.js
```

The gold flag marks one of the 15 orcs beside the officer. The formation stays five files wide and three ranks deep. At 8½ points per ordinary orc, 14 ordinary troops plus a 17-point bearer cost 136 points. The report lists the flag’s contribution separately.

## Printed rules to preserve

Page references use the Third Edition book’s printed numbering.

| Pages | Effect |
| --- | --- |
| 43, 77, 83, 186 | The optional bearer counts toward unit strength, fights with the ordinary profile and costs twice the equipped trooper value. It may reposition at the start of its side’s turn while disengaged. |
| 77, 294 | Declare attacks on a bearer before rolling and resolve them separately. By default, no blows are directed at the bearer. |
| 64–65, 77, 186, 294 | A standard still flying in front at resolution adds one to the combat result. This causes no wound. A bearer killed that round earns no bonus, even if a survivor later retrieves the flag. |
| 66, 78, 186, 296 | Winners who follow up may replace a slain bearer with an ordinary survivor. If the bearer’s unit is pushed back, the advancing enemy may try to take the flag. An attempt replaces the usual pre-push rout test with an immediate combat round. Losing that contest independently triggers a rout test, even below 25% losses. A tied contest or declined attempt leaves the flag on the ground. |
| 78 | A captor assigns the trophy to an existing warrior, who may stand in the rear. Recapture uses the same procedure and normally requires an exposed carrier. The original regiment suffers −2 Leadership on capture until recapture, or −1 on loss without capture. |
| 78, 142, 296 | Routers drop their own flag and trophies. Flags dropped in the last combat round are automatically captured. Other drops go to the winning side after battle. Each captured enemy unit standard held scores 50 points. Routing troops score zero and final-turn rallies score half troop value. |
| 101–102, 185–186 | The army standard explicitly stacks with a unit standard and has separate command rules. Army standards, musicians and magic banners are outside R5. |

## How it works

1. **Fixed lesson.** [Field guide](field-guide.js) sets the optional [standardSlot](types.js) in the fixed formation and uses the existing fight command. In [combat.js](combat.js), `settleCombat` counts the flag after casualties and any [combat magic](magic.js). The bonus changes neither wounds nor attack dice. Only the front-rank case appears in the tutorial. Other positions are test fixtures.
2. **Placement and attacks.** [Standards](standards.js) keeps each bearer clear of the officer, hero and other carriers. After challenges, [combat](combat.js) offers each eligible attack group a choice of how many blows to direct at each exposed carrier. Ordinary melee casualties skip the carriers. The computer directs all eligible blows and attempts capture with the first eligible regiment.
3. **Loss and capture.** A flag keeps its identity even if the last survivor joins another regiment. The advancing player chooses a claimant before [morale](morale.js) disconnects opponents. The battle report preserves declarations, possession and deferred tests across saves and replay.
4. **Scoring.** [Characters](characters.js) applies the loss penalty to the regiment. [Scoring](infantry.js) halves eligible survivor values before awarding trophies. A white flag marks an enemy trophy or a flag recovered for a friendly regiment.

## Seven rulings for the preset

These are the agreed interpretations where the book leaves room for judgement.

### 1. Count each regiment’s own flag once

Page 77 describes the side’s bonus. Page 186 assigns the ordinary bonus to the unit, and p. 64 combines units into one engagement. The summary on p. 294 lists unit and army flags separately. No example explicitly resolves two friendly unit flags. **Count +1 per eligible regiment** regardless of how many enemies it faces. Captured trophies give no combat bonus.

In a temporary copy of the flank lesson with all attacks missing, Alderheim scored 5–2 without flags and 7–2 with flags on both the Spearmen and Swordsmen. One qualifying flag produces 6–2.

### 2. Decide who can claim a flag

Page 78 requires an advance but gives no priority among multiple attackers. **Let the advancing player nominate a regiment that fought the holder directly and follows up.** If several flags fall, declare attempts separately and resolve them in one extra round for the connected fight. Apply the special rout test once to each losing contestant. Other regiments use normal tests. Avoid a chain of extra rounds by leaving newly contested flags on the ground unless the rout rule settles them.

### 3. Separate an initial draw from a tied capture attempt

Page 65 leaves both formations in place after a draw. Page 78 covers a drawn contest but omits an initial draw with a dead bearer. **Leave the flag on the ground and apply −1 immediately.** No advance means no capture attempt. Treat a declined attempt the same way and run the normal rout check. Give the explicit ground result precedence over automatic capture if a flag was already abandoned before a later rout. Treat a surviving carrier dropping a flag when routed in melee as an automatic capture, even on an early game turn. Other rout drops wait for battle end.

### 4. Fight another round within the same turn

**Apply the push and follow-up, then fight again with the surviving ranks.** Pages 62 and 64 tie charge modifiers to the turn and follow-up to the previous round. Page 294 abbreviates follow-up to the previous turn. Prefer the detailed rules here. Retain eligible charge bonuses and add follow-up where earned. This can give a charging winner +2 to hit and +2 to resolution. First-round weapon effects such as lances and spear Initiative expire (p. 86).

Allow fresh challenges to eligible participants (pp. 76, 94). Keep wounds, refusals with lasting consequences and spell usage. A wizard gets only one casting attempt per turn, even on failure (pp. 147–148). If the claimant wins, it takes the flag. If the defender wins, it recovers the flag. Resolve possession before the loser’s rout test. A draw in the extra round triggers no test for losing the contest.

### 5. Keep the penalty on the regiment

Pages 66 and 93–94 use the troops’ Leadership plus an eligible command bonus. The general within 12″ can substitute their bonus for rout and rally. Page 102 separately describes penalties to characters for an army standard. **Reduce the troops’ Leadership once, then apply one applicable command bonus with the normal caps.** A unit with Leadership 7 and a +1 general tests at 6 after capture, 7 after uncaptured loss and 8 after recapture. The general’s own profile stays intact. Keep the capture penalty until friendly recapture even if the captor subsequently drops the flag.

### 6. Score the carrier and trophy separately

Page 78 lets a replacement carry on normally. Pages 83 and 186 price the bearer at double, but p. 142 gives no replacement example. **Restore the premium when an ordinary survivor takes up its regiment’s flag.** Fourteen surviving orcs with a replacement score 127½ points, versus 119 without the flag. A trophy carrier stays at ordinary cost. Friendly recovery clears the capture penalty and never scores 50. If another friendly regiment recovers the flag, reserve the combat and points premium for its return to its owner.

### 7. Determine who recovers abandoned flags

Pages 78 and 142 give the winner the abandoned flags while counting held trophies toward victory. They give no order for a close result. **Calculate a provisional result including held trophies and all other earned points.** Apply the normal draw margin of at most 10% above the lower score. On a draw leave ground flags unclaimed. Otherwise give them to the winner and add 50 for each enemy flag once, without reopening the result. For example, 105–100 with a loose enemy flag stays a draw. At 111–100 the winner claims it for 161–100.

### Preset scope

The Spearmen, Swordsmen, Orc Warriors and Black Tusks each start with one front-rank bearer. A replacement uses a free ordinary trooper. An allied regiment can recover a friendly flag without gaining the premium. This preset has no separate hand-back order. A flag without an eligible carrier stays on the ground.
