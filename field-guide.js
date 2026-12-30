// Entries pair a tabletop rule with the choices this scenario makes for the player.
const FieldGuide=(()=>{
  const rules=[
    ['turn','The turn & measuring','37–38',
      'One army moves, shoots, fights, uses reserves and rallies. Both armies fight in every combat phase. A full game turn ends after both sides have played. Commit to a charge or shot before measuring it.',
      'Charges have their own step at the start of movement. Empty shooting phases and magic are skipped. A dashed target outline indicates sight only. Click a battle log entry to inspect rolls and the board at that moment. The ruler unlocks in the finished report.'],
    ['profiles','Humans & orcs','37, 40, 55, 82–83, 223, 229',
      'Movement (M) is in inches. Weapon Skill (WS) and Ballistic Skill (BS) govern attacks. Strength (S) is compared with Toughness (T). Initiative (I) sets attack order. Sv is the armour roll. Leadership (Ld) and Cool (Cl) are tested on 2D6.',
      'Human infantry use 20 mm bases, T3 and I3. Orc infantry use 25 mm bases, T4 and I2. Both have one wound, one attack, WS3, BS3, Ld7 and Cl7. Light armour saves on 6+. A shield improves that to 5+ and the combination reduces M4 to 3½″. These are the ordinary troop profiles. A crown marks a general with a separate profile. Animosity is omitted.'],
    ['heroes','Heroes & generals','66, 71, 75, 90–94, 142, 223, 229',
      'A hero has a separate profile and can act alone. A general within 12″ can lend a Leadership bonus to rout and rally tests. A unit led directly by a character also uses the leader’s bonuses on other tests. The unit cannot exceed its leader’s score.',
      'Both generals are level 10 foot heroes with light armour, shield and a hand weapon. Konrad Vale costs 55 + 6 points and has T4 I4. Gruk Ironjaw costs 61 + 6 and has T5 I3. Each has M3½″, WS5, BS4, S4, two wounds, three attacks, Ld8, Cl7 and a 5+ save. The +1 Leadership bonus does not improve Cool. We use base centres for the 12″ check and automatically take a better bonus. A wounded survivor still scores full points. Each slain general awards the enemy 50 points.'],
    ['command','Joining, command & leaving','71, 74–76, 92–94',
      'A hero in contact can join one friendly unit, share its movement and psychology, and fight from the ranks. Higher Leadership permits taking command. A leader who hands back command must stay until the next friendly movement phase. A fighting or compulsorily moving hero cannot simply leave.',
      'Before declaring charges, select the regiment and open Hero orders. The crown starts next to the officer. Take command, move to the rear or leave. An unengaged independent hero turns freely, ignores the woods movement penalty and may charge alone. Select Join during movement or reserves to walk to a free friendly unit in reach. We keep the front in place, move one soldier back and use the slower pace and greater distance spent. The formation needs room. With cavalry a foot hero uses a full cavalry slot for clearance, slows the unit and gains no mount. Joining ongoing fights and breaking away from a rout are omitted.'],
    ['protection','Targeting a hero','55–56, 75, 92–93',
      'Five ordinary troops in the same formation protect a hero from aimed bow fire. With fewer troops, or within 5″ of a friendly unit of at least five, the hero can be singled out only within half range. A lone hero farther away is exposed. Aiming at a hero under ten feet tall gives −1 to hit.',
      'Aim at the named hero or shoot at the regiment. Range is checked per file after committing. Ordinary volleys do not transfer excess hits to attached heroes. The generals have no bows. In melee, we automatically assign a facing attacker to an exposed hero and let the rest strike the troops. We keep hero saves and wounds separate.'],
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
    ['risk','Shooting into combat','56, 64',
      'Firing into a melee risks hitting your own troops. Roll to hit before assigning each hit among the units involved. With two comparable units, a D6 splits the risk equally.',
      'Confirm the risk before firing. The game includes every connected regiment, then rolls damage and saves against whoever was struck. The computer avoids this risk. We divide hits equally unless a unit is at least twice the size of the smallest, then use whole multiples of that size as weights.'],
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
      'All regiments connected by contact fight once for one result. Add wounds, one per eligible charge or follow-up and up to three complete supporting ranks per unit with at least four fighting to its front. Count ranks before losses. A draw holds. The loser normally gives ground 2″.',
      'Choose any active friendly participant. We move the joined group along the main frontal fight, stopping at obstructions. Winners follow and may widen their frontage if space allows. Losing units check rout individually. A unit still facing an enemy gets its free hack at a fleeing opponent and stays.'],
    ['rout','Rout, panic & pursuit','66–70, 73',
      'A beaten unit missing at least a quarter of its original models tests Leadership before push-back. Broken troops flee at double pace. Nearby friends may panic on Cool. Victors get an automatic hit per eligible fighter against routers. Shields do not protect against these free hacks.',
      'Pursue for a second hack or test Leadership to restrain. Friendly panic checks use 12″ when a unit breaks in combat and 4″ around routers at turn start. Flight uses simplified straight paths and clear landing positions. Pursuit cannot be voluntarily halted later. Troops reaching an edge leave play.'],
    ['reserve','Reserves & rallying','67–71',
      'A free regiment can move again if it stays at least 4″ from enemies and routers. Engagement, rough ground, routing, pursuit or a failed complex manoeuvre can prevent a reserve move. A rally requires Leadership and support.',
      'Reserves get a fresh movement budget. The engine tries to rally automatically on a later turn with at least a quarter remaining, no pursuers and a friendly unit of five or more closer than the nearest enemy. A successful rally turns the formation about.'],
    ['victory','Scoring the battle','82–83, 142',
      'Compare surviving troop points. Routers score nothing and a unit rallied on the last turn counts half. A lead of 10% or less is a draw.',
      'Alderheim moves first on a 36″ × 24″ table. Play six full turns or break the opposing army. Each survivor scores its profile and equipment cost. Add 50 points for slaying the enemy general. Driving a general off the field earns no kill bonus. No scenery objectives, trophies, standards or spellcasting. The computer knows distances and chooses its own shots.']
  ].map(([id,title,pages,rule,game])=>({id,title,pages,rule,game}))
  // A step is a real command. The same command boundary and dice log serve lessons and battles.
  const step=(text,label,kind,id,target,value)=>({text,label,cmd:{kind,id,target,value}})
  const chapters=[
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
      'The officer lost face and missed his attacks. Gruk fought the first challenger. Konrad was free to attack the ordinary orcs. Only the officer’s Leadership penalty persists.']
  ].map(([id,title,topic,glyph,summary,steps,result])=>({id,title,topic,glyph,summary,steps,result}))
  function setup(B,id) {
    const s=B.start(33,['flank','rout'].includes(id)?'flank':'field',['shoot','reaction'].includes(id),['lances','boars'].includes(id),['command','duel','intervene'].includes(id))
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
