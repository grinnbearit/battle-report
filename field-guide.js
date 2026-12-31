// Entries pair a tabletop rule with the choices this scenario makes for the player.
const FieldGuide=(()=>{
  const rules=[
    ['turn','The turn & measuring','37–38',
      'One army moves, shoots, fights, uses reserves, casts spells and rallies. Both armies fight in every combat phase. A full game turn ends after both sides have played. Commit to a charge or shot before measuring it.',
      'Charges have their own step at the start of movement. Magic comes after Reserves and before Rallying. Skip Magic if the active army has no surviving non-routing wizard. A dashed target outline indicates sight only. Click a battle log entry to inspect rolls and the board at that moment. The ruler unlocks in the finished report.'],
    ['profiles','Humans & orcs','37, 40, 55, 82–83, 223, 229',
      'Movement (M) is in inches. Weapon Skill (WS) and Ballistic Skill (BS) govern attacks. Strength (S) is compared with Toughness (T). Initiative (I) sets attack order. Sv is the armour roll. Leadership (Ld) and Cool (Cl) are tested on 2D6.',
      'Human infantry use 20 mm bases, T3 and I3. Orc infantry use 25 mm bases, T4 and I2. Both have one wound, one attack, WS3, BS3, Ld7 and Cl7. Light armour saves on 6+. A shield improves that to 5+ and the combination reduces M4 to 3½″. These are the ordinary troop profiles. A crown marks a general with a separate profile. Animosity is omitted.'],
    ['heroes','Heroes & generals','66, 71, 75, 90–94, 142, 223, 229',
      'A hero has a separate profile and can act alone. A general within 12″ can lend a Leadership bonus to rout and rally tests. A unit led directly by a character also uses the leader’s bonuses on other tests. The unit cannot exceed its leader’s score.',
      'Both generals are level 10 foot heroes with light armour, shield and a hand weapon. Konrad Vale costs 55 + 6 points and has T4 I4. Gruk Ironjaw costs 61 + 6 and has T5 I3. Each has M3½″, WS5, BS4, S4, two wounds, three attacks, Ld8, Cl7 and a 5+ save. The +1 Leadership bonus does not improve Cool. We use base centres for the 12″ check and automatically take a better bonus. A wounded survivor still scores full points. Each slain general awards the enemy 50 points.'],
    ['command','Joining, command & leaving','71, 74–76, 92–94',
      'A hero in contact can join one friendly unit, share its movement and psychology, and fight from the ranks. Higher Leadership permits taking command. A leader who hands back command must stay until the next friendly movement phase. A fighting or compulsorily moving hero cannot simply leave.',
      'Before declaring charges, select the regiment and open Hero orders. The crown starts next to the officer. Take command, move to the rear or leave. An unengaged independent hero turns freely, ignores the woods movement penalty and may charge alone. Select Join during movement or reserves to walk to a free friendly unit in reach. We keep the front in place, move one soldier back and use the slower pace and greater distance spent. The formation needs room. We allow one character per formation, including wizards. With cavalry a foot hero uses a full cavalry slot for clearance, slows the unit and gains no mount. Joining ongoing fights and breaking away from a rout are omitted.'],
    ['protection','Targeting a hero','55–56, 75, 92–93',
      'Five ordinary troops in the same formation protect a hero from aimed bow fire. With fewer troops, or within 5″ of a friendly unit of at least five, the hero can be singled out only within half range. A lone hero farther away is exposed. Aiming at a hero under ten feet tall gives −1 to hit.',
      'Aim at the named hero or shoot at the regiment. Range is checked per file after committing. Ordinary volleys do not transfer excess hits to attached heroes. Generals and wizards carry no bows. In melee, we automatically assign a facing attacker to an exposed hero and let the rest strike the troops. We keep hero saves and wounds separate.'],
    ['challenges','Challenges & personal combat','61–64, 75–76, 93–95',
      'Challenge leaders first. A free associated hero can answer for a leader, who remains free to fight. Uncommitted heroes then challenge one another in Initiative order, active side first on a tie. A refusal leaves a gap for this round. A refusing leader loses face and uses the troops’ Leadership minus one for the rest of the battle.',
      'Choose Begin combat and issue a challenge or pass for each eligible fighter. The other player accepts, refuses or steps in. We offer leader challenges to the active side first and pair opponents across touching units. The pair fight only each other this round. Count actual wounds, even nonfatal ones, in the shared result. No excess damage spills onto troops. A leader left exposed when the rest of the front rank falls fights the challenger immediately. We keep counters in place and reserve the slots of duellists and refusers.'],
    ['move','Moving in ranks','39–40, 43–49',
      'Move straight ahead up to M. A wheel pivots on the inside front corner and costs the distance travelled by the outside corner. Ordinary movement must stay 1″ away from enemies. Rough ground halves movement, rounded up to the next half inch.',
      'Advance by typing a distance or dragging the selected regiment. Wheel left or right by degrees. The engine samples each move with a rectangular footprint, including gaps in a partial rear rank. Woods slow the unit. The tower blocks it. The road is decorative. Show terrain bounds with the grid button.'],
    ['form','Manoeuvres & frontage','47–50, 75',
      'A first simple manoeuvre is free of tests. Further manoeuvres need Leadership. Failure halts movement. A complex manoeuvre takes all three slots and needs a test even on the first attempt. Failing it also costs the reserve move.',
      'Turn through 90° or 180°, wheel, or change frontage by up to four files. A quarter turn swaps ranks and files. Frontage changes keep the front centre fixed. Backward moves, back wheels and centre pivots end movement. Leaderless units get one simple manoeuvre. Flexible single-file movement is omitted.'],
    ['charge','Declaring charges','38, 57–60',
      'Declare first, then resolve reactions. Charge up to twice M. A late wheel within 4″ costs charge bonuses. An oblique impact beyond 22½° leaves the chargers unformed. Failure to reach the target leaves them exposed while they reform.',
      'Select a visible enemy or its order button. Withdraw the last declaration before finishing. The game uses centre-line sight for declarations and chooses a wheel and alignment. It resolves charges in declaration order. A failed charge halts the unit through its next movement phase. Losing its first fight while unformed breaks it.'],
    ['reaction','Receiving a charge','53, 55, 59–60',
      'Stand, run away or attempt to fire. Running requires Leadership. Success moves the unit directly away at double pace and bars charging on its next turn. Failure becomes a rout. To fire, the chargers must start farther away than half their maximum charge. Pass Leadership or simply stand.',
      'The game checks the starting gap against the attacker’s M. Archers need sight without turning. They shoot at the initial distance, capped at bow range, with −1 to hit, then fight normally. Firing gives up shields for the first combat round. One reaction volley is allowed per regiment per opposing turn. Engaged or reforming troops must stand. After an escape, the charger can test Leadership to redirect once to a visible enemy within reach. Otherwise it continues straight ahead.'],
    ['sight','Arcs, gaps & cover','51–53',
      'Foot archers have a 90° forward arc. Intervening troops, buildings and woods block sight. When shooting through a gap beside a possible enemy target the shot must clear each side by 2″. Models within 2″ of a wood’s edge can see out and be seen. Woods give soft cover.',
      'On this level field only the front rank fires. Each file looks for a clear line to a target base within 45° either side. We use base centres for sight, formation footprints for blockers and a 2″ sight limit through woodland. The ruined tower is solid. No elevated shooting or partial building-corner cover.'],
    ['shoot','Bows & shooting','38, 50–57, 66, 87',
      'A bow has range 24″ and Strength 3. BS3 needs 4+ to hit. Subtract one from the roll for each of movement (including a turn), range over 12″, soft cover, firing at chargers and a target moving over 6″ in its last reserve phase. A hit wounds T3 on 4+ or T4 on 5+. Roll armour for each wound. Rear shots ignore shields.',
      'Choose one target for the volley. We measure each visible shot from base to base after commitment. Long and short shots roll separately. Archers carry hand weapons in melee. Casualties come off the back and then the ends. The optional shot at a leader in a small unit is omitted. Losing a quarter of current strength to missiles in one side’s turn triggers Leadership, even during a charge.'],
    ['crossbows','Crossbows at Bolt Pass','55, 59, 87, 213',
      'Warhammer Fantasy Battle Third Edition (pp. 55, 59, 87) gives crossbows 30″ range and Strength 4. At 15″ or less, subtract 1 from the armour roll. Beyond 15″, subtract 1 from the hit roll instead. A crossbow unit cannot move and shoot in one turn. Turning, changing frontage and reserve movement count. To stand and shoot, it must have neither moved nor fired in its previous turn. The usual distance and Leadership tests still apply.',
      'Warhammer Armies gives Orc Boyz with light armour and shields 8½ points each (p. 93) and Dwarf Crossbowmen with light armour 13 each (p. 105). Hold both lines still and shoot straight ahead. Compare the western and eastern volleys in the report. We check penetration per file. Firing rules out a reserve move. Dwarf hatred and Orc animosity can be enabled separately or together.'],
    ['hatred','Dwarf hatred','71–73, 213, 293, 296',
      'Dwarfs hate goblinoids, including Orcs. To resist charging when possible, roll 2D6 equal to or below Cool. If unable to charge, test to withhold a possible shot. Failure forces an attack on the nearest eligible hated enemy. Choose between ties. Regardless of any test, hatred adds 1 to melee hit rolls and 1 to Leadership for a rout test when pushed back by the hated foe. Pursue a routing hated enemy (Warhammer Fantasy Battle Third Edition, pp. 71–73, 213, 293, 296).',
      'In Bolt Pass, tick Faction psychology under New battle. Finish declarations or end shooting to hold back. We test each idle regiment in roster order after that commitment. A voluntary attack on Orcs counts even if the estimate proves short. We check the charge path before reactions and require at least one file in range for a shot. Measure nearest by the gap between units. We test shooting separately after a resisted charge if a shot is still possible. Turning or moving can rule out a volley. A forced shot into melee still needs confirmation. Hatred does not compel reaction fire or modify missile rout, panic or rally tests. Mixed enemy formations are outside this preset.'],
    ['animosity','Orc animosity','205–206, 229, 293, 295–296',
      'At the start of the Orc turn, test each eligible unit once against the nearest friendly goblinoid within 12″. Skip the test in combat, with an enemy within 12″ or charge reach, or a hated enemy in sight. Roll a D6, subtract the leader’s Leadership bonus and add 1 each for a different race, no visible enemy, and a rival at least partly ahead of the front rank within charge reach. On 5 or less act normally. On 6, Boyz without missiles approach to 1″ if possible and trade insults. Neither unit can move in reserves. On 7 or more they charge if able, otherwise they approach and jeer. In the fight, leaders stand aside. After a win, passing Leadership stops follow-up and the loser falls back without testing for rout. Otherwise resolve the fight normally. An enemy approaching within 12″ or charge reach, or a hated enemy appearing in sight, ends the fight. The troops automatically rout if pushed back by an enemy that turn. A unit routed by animosity passes its first eligible rally test (Warhammer Fantasy Battle Third Edition, pp. 205–206, 229, 293, 295–296).',
      'In Bolt Pass, tick Orc animosity under New battle. The Boyz start 8.08″ apart. They have 7″ charge reach, no missiles, no leader bonus and no hated enemy. We check both rolls after panic, using the opening positions and normal charge sight for visibility. Routing, pursuing and engaged regiments sit out as testers and rivals. A possible charge takes priority over insults. If both charge, the first in roster order charges and the other stands. We move jeering units in roster order before ordinary moves, trying a simple turn or wheel and a straight advance. A passing rival can still make an ordinary move. Dwarf shots into a brawl scatter between the Boyz without risking friendly fire. Both sides fight each combat phase until separated. The winner always tries to stop the fight. The printed rules leave simultaneous failures and the precise approach path open.'],
    ['risk','Shooting into combat','56, 64',
      'Firing into a melee risks hitting your own troops. Roll to hit before assigning each hit among the units involved. With two comparable units, a D6 splits the risk equally.',
      'Confirm the risk before firing. The game includes every connected regiment, then rolls damage and saves against whoever was struck. The computer avoids this risk unless compelled by hatred. We divide hits equally unless a unit is at least twice the size of the smallest, then use whole multiples of that size as weights.'],
    ['flank','Flanks, rear & panic','59–60, 63, 73',
      'Avoid the 4″ zone in front throughout a flank charge. A rear charge must also avoid the sides. A unit fighting to its front can panic when charged in the flank or rear. Test Cool on 2D6. Failure means immediate rout. Only free models can turn to fight.',
      'We read the angle exception on p. 73 as exempting impacts beyond 22½°. A failed charge causes no test. Corner models fight to the front first, then flank, then rear. Rear attacks deny shields. A flank gives no flat combat score bonus.'],
    ['fight','Striking blows','60–63, 75, 85–86',
      'Models in contact strike by descending Initiative. Charging and previous victory break ties. Otherwise blows are simultaneous. At WS3 against WS3 a 5+ hits. Charging or following up improves the roll by one. Damage and saves follow.',
      'Foot spears gain one Initiative in the first round and one supporting attack per two available models behind the fighting edge. Great axes add one Strength, reduce Initiative by one and worsen saves by one. Earlier casualties remove attacks on the struck edge first. A gold ring tracks a blow allocated to a leader.'],
    ['cavalry','Cavalry, armour & movement','39–40, 43–46, 55, 63, 82–83, 103, 241, 250',
      'Use the mount’s pace with the rider’s equipment penalties. A rider and mount share a base. Roll against the rider’s WS in melee. Use the rider’s Toughness and save against both blows and missiles. An unsaved wound removes the pair. An attacking mount fights separately at its own Initiative.',
      'We field five Knights on unbarded warhorses and six Boar Riders, all on 25 × 50 mm bases. Both save on 3+. Heavy armour, shield and horse leave the Knights 6½″ of M8. Light armour, shield and the boar’s two-point hide bonus leave the orcs 6″ of M7. Charges reach 13″ and 12″. Double the equipped rider cost and add 3 for the animal, giving 25 and 22 points per base. Turning needs room for a rigid formation. We measure reserve travel along the ground, using the outside file on wheels.'],
    ['lances','Knights, lances & warhorses','61–63, 67–69, 73, 86–87, 250',
      'On a first-round charge with bonuses intact, a lance adds 2 to Initiative and Strength and worsens the enemy save by one. Otherwise use a hand weapon. A mounted hand weapon gets +1 to hit ordinary foot unless pushed back last round. A warhorse can stomp to the front, side or rear.',
      'Charging Knights strike at I5 S5. Each warhorse makes one WS3 I3 S4 attack. Both get the usual charge modifier to hit. Slower attacks disappear with their base. A rider and horse can each take a free hack, without lance bonuses. At a shared corner we send the rider forward and the stomp to the other edge. We waive flank panic when a majority on the threatened edge can fight both ways.'],
    ['boars','Boar Riders & braced spears','61–63, 73, 86–87, 241',
      'Mounted spears add 1 Initiative in the first round, 1 Strength when charging and +1 to hit ordinary foot unless pushed back last round. Foot spears gain 1 Initiative in round one and a further 2 against cavalry until pushed back in that combat. Boars gore only to the front.',
      'Spearmen start at I6 against cavalry. Charging Boar Riders strike at I3 S4 and need 3+ against WS3 infantry. Each surviving boar gores once at WS3 I3 S3. We let free riders turn on a flank but keep tusks facing forward. We apply the boar’s −1 for rout and psychology to Leadership for rout and Cool for panic, usually testing against 6. Manoeuvres and rallying still use normal Leadership.'],
    ['result','Combined combat & push-back','64–65, 70',
      'All regiments connected by contact share one result per round. A contested standard triggers an immediate extra round. Add wounds, one per eligible charge or follow-up and up to three complete supporting ranks per unit with at least four fighting to its front. Count ranks before losses. A draw holds. The loser normally gives ground 2″.',
      'Choose any active friendly participant. We move the joined group along the main frontal fight, stopping at obstructions. Winners follow and may widen their frontage if space allows. Losing units check rout individually. A unit still facing an enemy gets its free hack at a fleeing opponent and stays.'],
    ['standard','Regimental standards','43, 62, 64–66, 77–78, 83, 93–94, 142, 147–148, 186, 294, 296',
      'A front-rank standard adds one at resolution. Its bearer fights normally and costs double. Declare attacks on the bearer before rolling. If slain, the flag gives no bonus this round. Winners following up may replace a fallen bearer. An advancing enemy can fight another round to capture the flag. The loser tests for rout even below 25% losses. Losing a flag costs 1 Leadership, or 2 if captured, until recovered.',
      'Try Fight for the colours in New battle. Before declaring charges, move a gold flag within an unengaged regiment. Every regiment with its own flag in front earns +1. Choose how many blows to aim at an exposed bearer. If several flags fall, one extra round settles all claims in that fight. Charge and follow-up can both apply. A draw or declined attempt leaves the flag on the ground. A white flag marks a trophy or friendly recovery. Rout in melee hands flags to the enemy. Other drops await the winner.'],
    ['rout','Rout, panic & pursuit','66–70, 73',
      'A beaten unit missing at least a quarter of its original models tests Leadership before push-back. Broken troops flee at double pace. Nearby friends may panic on Cool. Victors get an automatic hit per eligible fighter against routers. Shields do not protect against these free hacks.',
      'Pursue for a second hack or test Leadership to restrain. Friendly panic checks use 12″ when a unit breaks in combat and 4″ around routers at turn start. Flight uses simplified straight paths and clear landing positions. Pursuit cannot be voluntarily halted later. Troops reaching an edge leave play.'],
    ['reserve','Reserves & rallying','67–71',
      'A free regiment can move again if it stays at least 4″ from enemies and routers. Engagement, rough ground, routing, pursuit or a failed complex manoeuvre can prevent a reserve move. A rally requires Leadership and support.',
      'Reserves get a fresh movement budget. The engine tries to rally automatically on a later turn with at least a quarter remaining, no pursuers and a friendly unit of five or more closer than the nearest enemy. A successful rally turns the formation about.'],
    ['magic','Wizards & casting','37, 145–149, 223, 229',
      'Choose spells before deployment. Each wizard gets one attempt per friendly turn. With at least 12 current magic points (MP) the cast succeeds automatically. Otherwise roll 2D6 at or below the higher of Intelligence and current MP before paying. The wizard must afford the spell and loses its cost even on a failed roll. A wizard who routes or takes a hand-to-hand wound this turn cannot cast.',
      'Stars mark Elsa Stern (Swordsmen, 85 points, T3 I4 Int9) and Murg Ashfang (Black Tusks, 91 points, T4 I3 Int7). Both are unarmoured level 10 characters with magic level 1, M4 WS4 BS3 S4 W2 A1 Ld8 Cl8 WP9. We use fixed power 10 and 10 starting MP. Open Prepare spells in New battle to choose three different spells each from seven level 1 Battle Magic spells. They may be reused on later turns. No pre-battle casting, specialist schools, magic items or armour penalties. The generals retain command of their armies.'],
    ['resistance','Magic saves & resting','147–148',
      'When a spell permits resistance, roll 2D6 at or below Will Power (WP). A unit rolls once for its ordinary members. A targeted character uses a personal save. The caster can spend extra points to lower the save by one per point. A wizard under attack may pay to raise their own save at the same rate. Both commitments are secret until the roll.',
      'Choose enhancement when selecting a target. Extra points are spent only if the spell reaches the saving throw. The defender sees the base WP and can augment without seeing the bid. The report reveals both amounts. Ordinary troops use WP7 and a wizard in command supplies WP9. Rest recovers one point up to power 10. Keep the wizard and host stationary and out of fighting, shooting and spellcasting for the entire turn, then choose Rest in Magic.'],
    ['fireball','Fire Ball & combat magic','51–56, 66, 92, 148, 153',
      'Spend 1 MP per ball up to magic level. Each inflicts D3 automatic S3 hits within 24″. Roll to damage. No magic or normal armour saves apply. A riding animal grants 6+. Missile targeting applies. In combat a front-rank wizard may single out an enemy character only in base contact. Rear ranks risk friendly fire. Magic wounds count towards the result.',
      'One ball per cast. We check sight from the wizard’s base, with a forward arc in formation, and measure after commitment. Five troops protect an attached character. A sheltered character needs half range. We use the early casting option after blows and before deciding the fight. Cast now or keep the attempt for another fight or Magic. Rear-rank hits have equal odds of hitting either unit. Outside fire uses the shooting allocation dice. A quarter lost to missiles and magic triggers a rout test, combined with any combat rout test. No flammable troops here.'],
    ['enchantment','Enthuse & Dispirit','148, 153',
      'Each costs 2 MP and reaches 24″. Enthuse gives a friendly unit +1 Leadership to a maximum of 10. Dispirit gives an enemy unit −1 unless it passes a magic save. Each can be cast on a given unit only once. Both last for the battle and exclude associated characters.',
      'Select the unit, including your own regiment for Enthuse. Both effects can coexist. A successful in-range cast uses up that spell for this target even when resisted. A character in command uses their own Leadership. Taking command can mask a penalty until command passes back.'],
    ['personal','Aura, Hammerhand & healing','148, 153–154',
      'Aura of Resistance (1 MP) gives an unarmoured wizard a 5+ save. Hammerhand (2 MP) doubles the wizard’s attacks at Strength 5 until wounded. Cure Light Injury (1 MP) restores one wound to the caster or a model in contact with exactly one wound missing. A failed cure wounds the caster without a save. A target fighting in melee cannot receive the cure.',
      'The aura lasts through the battle. There are no dispelling effects in this selection. Hammerhand changes the wizard’s own profile, including challenges. Healing targets living friendly characters because all ordinary models here have only one wound. Touch uses the occupied bases.'],
    ['leg','Leg Breaking','148, 155',
      'For 1 MP, pick an individual of Toughness 4 or less within 24″ regardless of normal missile protection. A successful magic save prevents injury. A failed save removes an ordinary soldier. A character moves at half speed after one break and cannot move after a second.',
      'Select the regiment for an ordinary casualty or the named character to injure them. T5 protects Gruk. A slower character limits the pace of the whole formation until they leave. Cavalry uses the rider as the target. Target a fighting trooper during the combat decision so a casualty counts towards the score. Character injuries cause no wounds and resolve in Magic.'],
    ['engines','War machines & crews','105–107, 109–110',
      'Three crew can drag a light stone thrower or wheeled cannon 1″ per crew member, up to 3″ in Movement only. Avoid difficult ground and obstacles. Losing one crew member still allows normal fire. Losing two means firing every other turn. With nobody left the machine falls silent.',
      'We field one three-crew machine per army. The cannon costs 30 plus three human gunners at 10 each. The stone thrower costs 15 plus three orcs at 10½ each. Each crew member has a hand weapon and no armour. The dots show crew left. Select Drag or Pivot during Movement. Both use 90° arcs and fire during Shooting. No reserves, charges, replacement crew, attached characters or batteries. We count an alternate shot from the last discharge, including a reaction.'],
    ['cannon','Cannon fire & heat','109–110',
      'Trace a 48″ line from the muzzle. Each rank crossed takes two hits. A flank shot can cross files instead. Stop after six ranks in total. Each inch of woods consumes two ranks of penetration. Buildings stop the ball. The three-crew cannon starts at S7 and loses one Strength per full 12″. Apply −3 to armour and D4 wounds per unsaved hit. Excess wounds never carry to another model.',
      'Tap an aim point or select a centre, then confirm Fire cannon. The ball continues through friends and enemies. We count occupied rows or files according to the dominant direction and measure Strength to the first contact with each regiment. Attached characters shelter behind the rank and file. No hills, walls or building damage. We allow the wheeled gun to fire after moving because the cannon entry has no move-and-fire ban.'],
    ['heat','Heat & explosions','110',
      'The first shot of the game adds no heat. Each later shot adds one. Before firing with heat, roll D6 and add one per heat point beyond the first. On a total of 6 or more the gun explodes and every crew member takes an automatic hit. Each turn without firing removes one heat point.',
      'The test uses heat before the attempt. Two consecutive shots leave one heat, so the third risks bursting on 6. To cool, finish a friendly turn without firing. Reaction shots count as discharges. The book gives no separate explosion Strength here, so we use muzzle Strength 7. A burst gun cannot fire again.'],
    ['stone','Stone thrower & scatter','92, 107–109',
      'Moving or turning the thrower prevents firing that turn. Aim 12–48″ away within the forward 90°. Place a 1″ radius circle even over a rear rank or a character. Roll D20. On 13–20 the stone lands on target. Results 1–12 give the clock direction from the firing line, with 12 long, 6 short and 3 right. Scatter 2D6″ up to half the measured range.',
      'In Shooting, tap the field or choose a unit centre, then confirm Loose stone. We show the minimum arc because the centre must be legal. Every base even partly under the final circle takes one S5 hit with −2 to armour and D4 wounds. Characters resolve separately. Troop hits can kill at most one model each. Both armies can be hit. A machine under the template is also disabled on a 6. The report shows the aim, landing and dice.'],
    ['blind','Speculative fire','108–109',
      'The crew may lob a stone at an unseen point. If the D20 indicates deviation, roll 2D12″ instead of 2D6″. The shot can fall inside minimum range but no closer than 4″ to the thrower.',
      'We trace sight to the selected point. An intervening formation, tower or blocking wood makes the shot speculative automatically. A speculative undershoot stops at least 4″ from the thrower. The normal half-range cap applies to visible shots only.'],
    ['spike','Defending an engine','59, 106–107, 110',
      'Gunners have soft cover against missiles (−1 to hit). The crew fight in contact and leave the engine behind if driven away. Victorious crew can stay with the machine. When charged, cannon crew can attempt to spike their weapon on 2+ instead of fleeing or shooting. A spiked gun cannot be used again.',
      'Stand, run away, try reaction fire or choose Spike & stand. Reaction fire needs Leadership, enough starting distance and a legal shot towards the charger. Automatic artillery hits have no hit roll to modify. Crew always stay with a winning engine. A push-back concedes the machine. Flight or a wipeout leaves a marker, captured on enemy contact. Only crew and usable manned engines score. No detaching guards, recapture, destruction rolls, hauling or reusing trophies.'],
    ['victory','Scoring the battle','82–83, 142',
      'Compare surviving troop points. Routers score nothing and a unit rallied on the last turn counts half. A lead of 10% or less is a draw.',
      'Alderheim moves first on a 36″ × 24″ table. The turn counter shows the scenario’s limit. Both Thornford deployments last six full turns unless an army breaks earlier. Each survivor scores its profile and equipment cost. Add 50 points for slaying the enemy general. Driving a general off the field earns no kill bonus. With Fight for the colours, count 50 per enemy flag held. Determine victory before awarding abandoned flags to the winner. A draw leaves them unclaimed. The computer knows distances and chooses its own shots.']
  ].map(([id,title,pages,rule,game])=>({id,title,pages,rule,game}))
  // A step is a real command. The same command boundary and dice log serve lessons and battles.
  const step=(text,label,kind,id,target,value)=>({text,label,cmd:{kind,id,target,value}})
  const cast=(text,label,id,spell,target,options={})=>({text,label,cmd:{kind:'cast',id,spell,target,...options}})
  const bombard=(text,label,id,x,y)=>({text,label,cmd:{kind:'bombard',id,x,y}})
  /** @type {Array<[string, string, string, string, string, Array<{text:string, label:string, cmd:Command}>, string]>} */
  const lessons=[
    ['move','The road to Thornford','move','steps','Spend movement on the advance and the wheel.',[
      step('Spearmen wear light armour and carry shields. That leaves 3½″. Advance 1″ along the road.','Advance 1″','move','pike',null,1),
      step('With 2½″ left, wheel right. Watch the inside corner stay put while the outer file travels along an arc.','Wheel right 20°','wheel','pike',null,20)],
      'The wheel cost 1.65″. The Spearmen have about 0.85″ left. A second manoeuvre would require Leadership.'],
    ['charge','Across the ford','charge','charge','Declare before measuring and receive a charge.',[
      step('The Spearmen can charge up to 7″. Estimate the gap to the Orc Warriors and commit.','Declare on Orc Warriors','declare','pike','orc'),
      step('The dashed arrow records intent. Finish declarations to hand the decision to the defender.','Finish declarations','end'),
      step('You now control the orcs. Stand to receive the charge without risking a failed escape.','Stand','stand','orc')],
      'The Spearmen reached the line. Look at their contact edge. They will receive +1 to hit and +1 to their result this round.'],
    ['fight','A wall of spears','fight','fight','Compare Initiative, spear support and casualties.',[
      step('Six Spearmen fight in front, with three supporting attacks. First-round spears strike at I4 before the I2 orcs. Resolve their blows.','Resolve combat','fight','pike'),
      step('The orcs give ground. Following up improves the next round. Keep six files to preserve two supporting ranks.','Keep ranks','keep','pike')],
      'Each attack used Weapon Skill, then Strength against Toughness, then armour. Select the combat entry in the log to follow the dice.'],
    ['standard','Hold the line','standard','army','See how a regimental standard can stop a push-back.',[
      step('Find the gold flag beside the orc officer. Both sides have two supporting ranks. The Spearmen get an extra point for charging. Can the orcs hold if every attack misses?','Resolve combat','fight','pike')],
      'All 14 blows missed. The orcs score 2 for ranks and 1 for their front-rank standard. At 3–3 both sides hold. Without the flag the orcs would give ground 2″.'],
    ['colours','Seize the colours','standard','army','Bring down the orc flag and fight for possession.',[
      step('Last time, the flag saved the orcs. This time, look for the gold flag beside their officer. How many Spearmen can reach it?','Check contact','fight','pike'),
      step('Two Spearmen can reach the bearer. Send one blow his way before rolling the dice. The rest of the regiment fights as usual.','Aim one blow','targetFlag','pike',null,1),
      step('The bearer falls. The orcs lose 4–2. You could leave the flag in the dirt, but taking it is worth 50 points if you hold it at the end.','Contest the flag','capture','pike','pike'),
      step('The orcs give ground. Keep six files so that two complete ranks still support the Spearmen.','Keep ranks','keep','pike'),
      step('Fight again in the same turn. The Spearmen retain their charge and add follow-up. The orcs have lost a supporting rank.','Fight again','fight','pike'),
      step('The Spearmen win 4–1. The orcs must test for rout despite losing only one model. Capture cuts their Leadership from 7 to 5. They roll 2 and hold.','Keep ranks','keep','pike')],
      'Find the white flag among the Spearmen. It is a trophy worth 50 points if held, with no combat bonus. In New battle, choose Fight for the colours to try both sides.'],
    ['flank','The exposed flank','flank','army','Join an existing fight and test Cool.',[
      step('The Spearmen pin the orcs. The Swordsmen approach from outside the protected frontal zone.','Charge the flank','declare','guard','orc'),
      step('Finish declarations. The orcs are already fighting and cannot run away voluntarily.','Finish declarations','end'),
      step('Receive the charge. The orcs must roll 7 or less on 2D6 to hold their nerve.','Receive charge','stand','orc'),
      step('They rolled 7 and held. Five face the Spearmen and two turn. The corner orc is already fighting.','End movement','end'),
      step('Both attacks belong to one connected engagement. Count each rank bonus once.','Resolve together','fight','guard')],
      'Both regiments pushed together. The Swordsmen contributed a charge bonus and their ranks. The flank itself adds no extra point.'],
    ['rout','The line breaks','rout','shield','See how a failed panic test leads to pursuit.',[
      step('The same flank charge is coming in. This time the orcs roll 8 against Cool 7.','Receive charge','stand','orc'),
      step('The orcs break immediately. The Spearmen can attempt to stay in place on a Leadership test.','Restrain Spearmen','restrain','pike'),
      step('They passed and still took their free hack. The Swordsmen have a separate choice.','Pursue with Swordsmen','pursue','guard')],
      'The Swordsmen followed the routers for a second free hack. The Spearmen stayed behind. Inspect both decisions in the log.'],
    ['shoot','The first volley','shoot','shoot','Trace sight, range, damage and saves.',[
      step('Eight archers face the Orc Bowmen. The shaded area shows their forward arc. Choose the target before measuring range.','Shoot Orc Bowmen','shoot','bow','redbow')],
      'At over 12″ the archers need 5+ instead of 4+. S3 wounds T4 on 5+. Light armour saves on 6+. Open the volley in the log to check each roll.'],
    ['reaction','Hold until they close','reaction','dice','Fire at chargers before they make contact.',[
      step('The Orc Warriors start farther than half their charge allowance away. Try to fire by rolling at or below Leadership 7.','Stand and shoot','fire','bow')],
      'The archers passed Leadership and fired at −1 to hit. The surviving orcs completed the charge. The archers can still fight with hand weapons.'],
    ['profiles','Men against orcs','profiles','army','See Initiative and Toughness in the same exchange.',[
      step('Neither unit charged this round. The Swordsmen have I3 against I2, so they strike first. Each side will roll a 4 and a 5 for damage.','Fight the second round','fight','guard'),
      step('T4 protects the orcs from the 4. T3 humans suffer both wounds. Armour saves failed, and equal ranks leave the orcs ahead by one. Follow up in five files.','Keep orc ranks','keep','orc')],
      'The humans struck first and removed one attack. The orcs won 4–3 through Toughness. Open the fight in the log to compare their damage rolls.'],
    ['lances','Lower the lances','lances','charge','Charge with Knights and track the warhorses’ blows.',[
      step('The Knights ride unbarded warhorses. Armour brings M8 down to 6½″, enough for a 13″ charge. Commit against the Boar Riders.','Charge the Boar Riders','declare','knights','boars'),
      step('Finish declarations to let the orcs respond. A straight charge preserves the lance bonuses.','Finish declarations','end'),
      step('Stand with the Boar Riders. Their spears give them +1 Initiative even when receiving a charge.','Stand','stand','boars'),
      step('The lances meet the orcs head on. Both sides normally save on 3+. End movement to see the attack order.','End movement','end'),
      step('The Knights strike at I5 S5. Their lances wound T4 on 3+ and worsen the save to 4+. The I3 warhorses win the tie against the orcs because they charged.','Resolve combat','fight','knights')],
      'A roll of 3 failed the lance save. One orc and his boar fell together. Open the log to see five riders and five boars return blows. The Knights will use hand weapons next round.'],
    ['boars','Brace for tusks','boars','shield','Use spear support to stop a boar charge.',[
      step('Six Boar Riders are charging the Spearmen. Stand and let the extra reach of the foot spears work for you.','Stand with the Spearmen','stand','pike'),
      step('Foot spears add 1 Initiative in the first round and 2 more against cavalry. The second bonus lasts until the Spearmen give ground.','End movement','end'),
      step('Nine spear attacks strike at I6. The surviving riders charge at I3 S4 with +1 to hit for charging and another +1 against foot. Their boars gore at I3 S3.','Resolve combat','fight','boars')],
      'The spears killed one pair before it attacked. Five riders needed 3+ to hit and five boars needed 4+. Two supporting ranks helped the Spearmen push back the charge.'],
    ['command','Change of guard','command','army','Leave the Spearmen and join another regiment.',[
      step('The crown beside the gold spear is Konrad Vale. He is attached, while the officer still commands. Leave before making any declarations.','Leave the Spearmen','leave','pike'),
      step('Konrad now stands alone. Finish declarations without charging. He can turn freely and move up to 3½″.','Finish declarations','end'),
      step('The Swordsmen are in reach. Join them and watch the crown take a front position as one soldier moves back.','Join the Swordsmen','join','konrad','guard')],
      'The Swordsmen now include Konrad. They share movement, panic and rout. Their officer still commands. Open Hero orders before declarations next turn to change that.'],
    ['duel','A clash of generals','challenges','fight','Take command and settle a challenge between generals.',[
      step('Gruk already commands the orcs. Take command of the Spearmen to raise their Leadership from 7 to 8. Watch the crown move to the centre.','Take command','lead','pike'),
      step('The two generals now lead their regiments. Charge the Orc Warriors.','Declare charge','declare','pike','orc'),
      step('Finish declaring to let Gruk respond.','Finish declarations','end'),
      step('Stand with Gruk and receive the charge.','Stand','stand','orc'),
      step('Both units are engaged. End movement to reach combat.','End movement','end'),
      step('Begin the fight. Challenges against leaders are offered before any dice are rolled.','Begin combat','fight','pike'),
      step('Konrad may call out Gruk because Gruk commands the opposing regiment. Neither will be able to strike ordinary troops if Gruk accepts.','Challenge Gruk','challenge','pike','orc'),
      step('Accept for Gruk. Konrad has three attacks at I4. Gruk is tougher but strikes later at I3.','Accept the challenge','accept','orc')],
      'Konrad wounded Gruk once. Gruk still struck back with all three attacks. His lost wound counted towards the combat result even though he survived. Inspect the combat log for their separate rolls.'],
    ['intervene','Answer for the officer','heroes','shield','Step in for a leader and see the cost of refusing.',[
      step('Both heroes are attached without commanding. The Spearmen’s officer may challenge the Orc Warriors’ officer.','Challenge the orc leader','challenge','pike','orc'),
      step('Gruk can step in for the officer. The challenger must fight Gruk instead.','Gruk steps in','defend','orc'),
      step('The orc officer is still free. Issue a second challenge with Konrad.','Call out the officer','challenge','pike','orc'),
      step('Gruk is already fighting. Refuse for the officer and watch the orcs’ Leadership fall to 6.','Refuse the challenge','refuse','orc')],
      'The officer lost face and missed his attacks. Gruk fought the first challenger. Konrad was free to attack the ordinary orcs. Only the officer’s Leadership penalty persists.'],
    ['fireball','A first Fire Ball','fireball','magic','Enter Magic and resolve an attack from the ranks.',[
      step('Elsa is the star in the Swordsmen. End Reserves to open the Magic phase before Rallying.','End reserves','end'),
      cast('At 10 MP Elsa needs 10 or less on 2D6. Aim at the Black Tusks. Fire Ball costs 1 MP and hits automatically if it reaches them.','Cast Fire Ball','guard','fireball','tusk')],
      'A 9 succeeds. The D3 yields three hits. Two wound T4 orcs, who get no armour or magic save. Open the log to inspect the dice. Elsa has 9 MP and has used her attempt.'],
    ['resist','A contest of wills','resistance','shield','Enhance an attack and answer with a personal save.',[
      cast('Murg can pick Elsa out of a full regiment with Leg Breaking. Commit two extra points in secret to reduce her save.','Enhance by 2 MP','tusk','leg','guard',{character:true,boost:2}),
      step('Now take Elsa’s side. She can raise her own WP9 save without seeing the attacker’s bid. Spend one point in defence.','Augment by 1 MP','augment','guard',null,1)],
      'Both bids are revealed. Elsa needed 9 − 2 + 1 = 8 or less. A 9 breaks her leg. Her M drops to 2″ and the Swordsmen slow down with her.'],
    ['recover','The price of failure','magic','book','Use Intelligence when magic points run low, then rest.',[
      cast('Elsa has only 4 MP. Her Intelligence of 9 sets the casting target. Try to inspire the Swordsmen for 2 MP.','Cast Enthuse','guard','enthuse','guard'),
      step('An 11 fails. The cost still comes out of her pool. End Magic to rally.','End magic','end'),
      step('End the turn. In this exercise the orcs have no orders.','End turn','end'),
      step('Keep the orcs in position for this exercise.','Finish declarations','end'),
      step('Let the orcs hold.','End movement','end'),
      step('Neither side is in contact.','End combat','end'),
      step('Murg also stays still.','End reserves','end'),
      step('Murg also started on 4 MP. His regiment spent the turn idle. Choose Rest in place of casting.','Rest · +1 MP','rest','tusk')],
      'Murg recovers one point, bringing him to 5 MP. Rest requires a turn without movement, fighting, shooting or magic and cannot raise his pool above 10.'],
    ['battle-magic','Fire in the front rank','fireball','fight','Change the result of a melee before the losing side gives ground.',[
      step('The Swordsmen and Black Tusks are locked in combat. Both wizards are in front. Resolve the ordinary blows first.','Resolve blows','fight','guard'),
      cast('The blows left the score level. Elsa was unharmed. Spend this turn’s casting attempt now to add Fire Ball wounds to her side’s score.','Cast into combat','guard','fireball','tusk')],
      'Two wounds turn a draw into a win. A wizard in a rear rank would risk hitting friends. Elsa will have no second attempt in Magic.'],
    ['cannon','Through the ranks','cannon','shoot','Drag a cannon and send one ball through two formations.',[
      step('Three gunners can drag the wheeled cannon up to 3″. Move it 1″ towards the orcs.','Drag 1″','move','cannon',null,1),
      step('This cannon may fire after moving. End Movement. No archers are needed for a Shooting phase.','End movement','end'),
      bombard('Aim down the centre. The line continues through the first unit. Each rank costs one of six and takes two automatic hits.','Fire cannon','cannon',18,14)],
      'Three ranks of Orc Warriors take six S7 hits. The remaining three ranks reach the Black Tusks at S6. Open the report for damage and D4 wound rolls.'],
    ['heat','A hot barrel','heat','fight','See how repeated shots can destroy the gun.',[
      bombard('The cannon already has two heat. Waiting a turn would cool it by one. Risk a shot now and a 5 or 6 will burst it.','Risk another shot','cannon',18,14)],
      'The heat die shows 5. The extra heat adds one, so the gun bursts before firing. All three gunners take hits. The surviving crew can still fight.'],
    ['stone','Under the template','stone','shoot','Drop a stone into the middle ranks of the Swordsmen.',[
      bombard('The orc crew held still. The aim point is beyond 12″, in sight and inside their arc. Roll D20 for a direct hit on 13 or more.','Loose stone','stone',18,17)],
      'A 16 lands the stone exactly on target. Every base touched by the 1″ radius circle takes an S5 hit. Each unsaved hit inflicts D4 wounds on that model alone.'],
    ['blind','Over friendly heads','blind','army','Fire at an unseen point and follow the clock-face scatter.',[
      bombard('Orc Warriors block sight of the Spearmen. The thrower can still try a speculative shot. A miss scatters 2D12″.','Fire blind','stone',18,17)],
      'A 6 means six o’clock, back towards the thrower. A 4 and 3 bring the stone 7″ short, onto the orcs themselves. The cross marks the aim and the circle shows the impact.'],
    ['spike','Spike the gun','spike','shield','Deny a cannon to charging orcs.',[
      step('The orcs have declared a charge. The gunners could risk reaction fire or abandon the gun. Instead try to disable it and stand.','Spike & stand','spike','cannon')],
      'A 4 spikes the cannon permanently. The crew stay to meet the charge. Their hand weapons are still available for the coming melee.'],
    ['grudge','An old grudge','hatred','charge','Try to keep the Dwarfs in line when Orcs close in.',[
      step('The Dwarfs want another volley. Finish declarations without charging. If the Boyz are in reach, the Dwarfs need 9 or less on 2D6 to hold back.','Hold the line','end'),
      step('West rolled 11 against Cool 9. Hatred forces the nearest charge. East is too far away to charge.','Charge Boyz West','declare','boltsWest','boyzWest'),
      step('Take the Orc side. Stand and receive the Dwarf charge.','Stand','stand','boyzWest'),
      step('The western Dwarfs have covered 5″. Leave the eastern line still so it can shoot.','End movement','end'),
      step('Try to save the eastern volley for a charge reaction. Ending shooting without firing tests Cool again, this time for Crossbows East.','Hold fire','end'),
      step('East rolled 9 and holds fire. In the west, hatred adds 1 to hit even without a failed test. With the charge bonus as well, the Dwarfs hit on 2+ instead of 3+.','Resolve combat','fight','boltsWest'),
      step('Four Boyz fall and the survivors rout. The Dwarfs cannot try to restrain pursuit against their hated foe.','Pursue','pursue','boltsWest')],
      'The western line has left its post. The eastern line kept its bolts ready. Open the report to compare the failed charge restraint with the successful test to hold fire.'],
    ['quarrel','Trouble in the ranks','animosity','fight','See how a friendly charge can break the Orc advance.',[
      step('The Dwarfs have finished their turn. The Boyz face each other just over 4″ apart, with the enemy more than 12″ away. Start the Orc turn.','Test animosity','end'),
      step('West rolled 6. East is in front and within 7″, adding 1. The total of 7 forces a charge. East rolled 1 and stands.','Finish declarations','end'),
      step('The Boyz are fighting each other. No one can advance on the Dwarf line.','End movement','end'),
      step('The leaders stand aside, leaving four blows each. Look for the charge point and the winner’s Leadership test in the report.','Resolve brawl','fight','boyzWest')],
      'All eight blows missed. West won 3–2 on the charge and rolled 7 against Leadership 7. East falls back 2″ without a rout test. Neither regiment can make a reserve move.']
  ]
  const chapters=lessons.map(([id,title,topic,glyph,summary,steps,result])=>({id,title,topic,glyph,summary,steps,result}))
  function setup(B,id) {
    if(id==='quarrel') {
      const s=B.start({seed:7,scenario:'crossbows',rules:{animosity:true}})
      s.phase=B.PHASE.RALLY
      Object.assign(B.unit(s,'boyzWest'),{x:10,y:4,a:90})
      Object.assign(B.unit(s,'boyzEast'),{x:17,y:4,a:-90})
      s.dice=[6,1,...Array(8).fill(1),3,4]
      return s
    }
    if(id==='grudge') {
      const s=B.start({seed:7,scenario:'crossbows',rules:{hatred:true}})
      B.unit(s,'boyzWest').y+=9
      // Two Cool tests, seven blows, four wounds, four saves, one reply, rout.
      s.dice=[5,6,4,5, 6,6,6,6,1,1,1, 6,6,6,6, 1,1,1,1, 1,6,6,...Array(32).fill(1)]
      return s
    }
    if(id==='colours') {
      const s=setup(B,'fight')
      // Leave space above the orcs for two push-backs and the board controls.
      for(const u of B.engagement(s,B.unit(s,'pike'))) u.y+=2
      B.standards.deploy(s,[B.unit(s,'orc')])
      s.dice=[6,6,1,...Array(32).fill(1)]
      return s
    }
    if(id==='standard') {
      const s=setup(B,'fight')
      const orcs=B.unit(s,'orc')
      orcs.standardSlot=B.centre(orcs)+1
      s.dice=Array(14).fill(1)
      return s
    }
    if(['cannon','heat','stone','blind','spike'].includes(id)) {
      const s=B.start({seed:9,archers:false,engines:true})
      const deployment=s.units
      const place=(id,y,a)=>Object.assign(deployment.find(f=>f.id===id),{x:18,y,a})
      const gun=place('cannon',22,0),orc=place('orc',14,180)
      const ones=Array(70).fill(1)
      s.units=[gun,orc,place('tusk',5,180)]
      s.phase=B.SHOOT
      s.dice=[2,2,1,1,1,1,3,1,2,2,1,1,1,1,2,4,...ones]
      if(id==='cannon') s.phase=1
      if(id==='heat') {
        s.turn=4
        gun.heat=2
        gun.lastShot=4
        s.dice=[5,4,1,1,3,...ones]
      }
      if(id==='stone' || id==='blind') {
        s.side=1
        const thrower=place('stone',3,180)
        const target=place(id==='stone'?'guard':'pike',17,0)
        s.units=[thrower,target]
        s.dice=[16,6,4,5,...ones]
        if(id==='blind') {
          orc.y=10
          s.units.push(orc)
          s.dice=[6,4,3,5,4,...ones]
        }
      }
      if(id==='spike') {
        gun.y=18
        orc.y=10
        s.phase=0
        s.side=1
        s.units=[gun,orc]
        s.dice=[4,...ones]
        s.declarations=[{id:'orc',target:'cannon'}]
        return B.play(s,{kind:'end'}).state
      }
      return s
    }
    if(['fireball','resist','recover','battle-magic'].includes(id)) {
      const s=B.start({seed:33,archers:false,books:B.magic.defaults})
      const a=B.unit(s,'guard'),b=B.unit(s,'tusk')
      s.units=[a,b]
      a.x=b.x=18
      s.phase=id==='fireball'?3:B.MAGIC
      s.dice=[4,5,5,6,5,1]
      if(id==='resist') {
        s.side=1
        s.dice=[3,4,4,5]
      } else if(id==='recover') {
        a.hero.mp=b.hero.mp=4
        s.dice=[6,5]
      } else if(id==='battle-magic') {
        s.phase=2
        a.y=12+a.h/2
        b.y=12-b.h/2
        a.contacts.tusk=b.contacts.guard=0
        s.dice=[...Array(12).fill(1),4,5,5,6,5,1]
      }
      return s
    }
    const s=B.start({seed:33,scenario:['flank','rout'].includes(id)?'flank':'field',
      archers:['shoot','reaction'].includes(id),mounted:['lances','boars'].includes(id),
      characters:['command','duel','intervene'].includes(id),books:null})
    const roll=Array(140).fill(1)
    s.dice=roll
    const play=(kind,id,target)=>B.play(s,{kind,id,target}).state
    if(s.characters) {
      s.units=s.units.filter(u=>['pike','orc'].includes(u.id) || id==='command' && u.id==='guard')
      for(const u of s.units) u.x=id==='command'?(u.id==='guard'?20:14):18
      if(id==='duel') {
        B.unit(s,'orc').hero.leads=true
        s.dice=[6,1,1,5,2,...roll]
      }
      if(id==='intervene') {
        s.declarations=[{id:'pike',target:'orc'}]
        const contact=B.play(play('end'),{kind:'stand',id:'orc'}).state
        const combat=B.play(contact,{kind:'end'}).state
        return B.play(combat,{kind:'fight',id:'pike'}).state
      }
    }
    if(id==='lances' || id==='boars') {
      const human=id==='lances'?'knights':'pike'
      s.units=s.units.filter(u=>[human,'boars'].includes(u.id))
      for(const u of s.units) u.x=18
      if(id==='boars') {
        s.side=1
        s.declarations=[{id:'boars',target:'pike'}]
        s.dice=[1,6,1,1,1,1,1,1,1,5,2,...roll]
        return play('end')
      }
      s.dice=[1,6,1,1,1,5,3,1,5,1,1,1,4,3,...roll]
    }
    if(id==='move') s.phase=1
    if(id==='profiles') {
      s.units=s.units.filter(u=>['guard','orc'].includes(u.id))
      const [men,orcs]=s.units
      Object.assign(men,{x:18,y:14,contacts:{orc:0},rounds:1})
      Object.assign(orcs,{x:18,y:men.y-(men.h+orcs.h)/2,contacts:{guard:0},rounds:1})
      s.phase=2
      s.dice=[1,5,5,1,1,1,4,5,1, 1,5,5,1,4,5,1,1,...roll]
    }
    if(id==='fight') {
      s.declarations=[{id:'pike',target:'orc'}]
      const pending=play('end')
      const contact=B.play(pending,{kind:'stand',id:'orc'}).state
      contact.dice=[6,6,1,1,1,1,1,1,1,5,5,2,6,...roll]
      return B.play(contact,{kind:'end'}).state
    }
    if(id==='flank') s.dice=[3,4,...roll]
    if(id==='rout') {
      s.declarations=[{id:'guard',target:'orc'}]
      s.dice=[4,4,2,3,...roll]
      return play('end')
    }
    if(id==='shoot' || id==='reaction') {
      s.units=s.units.filter(u=>['bow',id==='shoot'?'redbow':'orc'].includes(u.id))
      Object.assign(B.unit(s,'bow'),{x:18,y:19})
      if(id==='shoot') {
        Object.assign(B.unit(s,'redbow'),{x:18,y:4})
        s.phase=B.SHOOT
        s.dice=[2,5,6,4,1,5,6,3,5,2,6,4,6,3,...roll]
      } else {
        Object.assign(B.unit(s,'orc'),{x:18,y:11.5})
        s.side=1
        s.declarations=[{id:'orc',target:'bow'}]
        s.dice=[2,4,6,5,1,2,2,3,1,2,6,1,2,...roll]
        return play('end')
      }
    }
    return s
  }
  return {rules,chapters,setup}
})()
if(typeof module!=='undefined') module.exports=FieldGuide
