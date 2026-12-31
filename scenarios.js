// The two Thornford deployments share a roster. Place the regiments before adding heroes,
// whose extra ranks move their centres while keeping the front edges fixed.
function createScenarios({edition,PHASE,regiment,size,cavalry,connect,addHero,general,magic,artillery,standards}) {
  // Saves predating scenario limits always ran for six full turns.
  const legacyTurns=6
  /** @type {Scenario[]} */
  const scenarios=[
    {
      id:'field',name:'Thornford',turnLimit:6,saveKey:'thornford-3e-v1',
      href:'index.html',description:'Open the original deployment',
      deployment:'The armies deploy at Thornford.',
      opening:'Alderheim declares charges first.',
      place({pike,guard,orc,tusk,bow,redbow},mounted,books) {
        // Keep a shooting lane between the orcs and room for the wizard's extra rank.
        const x=mounted?14.5:12.25
        Object.assign(pike,{x,y:16.9})
        Object.assign(guard,{x:23.65,y:18.2})
        Object.assign(orc,{x,y:7.6})
        Object.assign(tusk,{x:mounted?24.65:23.4,y:5.9})
        if(bow) Object.assign(bow,{x:18.2,y:20.6})
        if(redbow) Object.assign(redbow,{x:18.2,y:books?1.95:3.1})
      }
    },
    {
      id:'flank',name:'Flank attack',turnLimit:6,saveKey:'thornford-flank-v1',
      href:'index.html?battle=flank',description:'Join a fight on the orcs’ flank',
      deployment:'The Spearmen pin the Orc Warriors to their front.',
      opening:'The Swordsmen have a clear flank.',
      place({pike,guard,orc,tusk,bow,redbow},mounted) {
        const x=mounted?14.5:14
        Object.assign(orc,{x,y:11,rounds:1})
        Object.assign(pike,{x,y:orc.y+(orc.h+pike.h)/2,rounds:1})
        Object.assign(guard,{x:mounted?23:22.5,y:10.03,a:-90})
        Object.assign(tusk,{x:26.5,y:5.6})
        if(bow) Object.assign(bow,{x:22,y:18})
        if(redbow) Object.assign(redbow,{x:mounted?18.5:9,y:3})
        connect(pike,orc,0)
      }
    },
    {
      id:'crossbows',name:'Bolt Pass',turnLimit:6,saveKey:'bolt-pass-3e-v1',
      href:'index.html?battle=crossbows',description:'Dwarf Crossbowmen against Orc Boyz',
      sides:['Dwarfs','Orc Boyz'],
      deployment:'Two lines of Dwarf Crossbowmen face two blocks of Orc Boyz.',
      opening:'Dwarfs act first. Hold both lines still and compare the opening volleys.',
      roster:boltPass
    }
  ]
  const scenarioFor=id=>scenarios.find(s=>s.id===id)||scenarios[0]

  // Warhammer Armies pp. 93, 105. Measure each lane between the front edges.
  function boltPass() {
    const dwarf=edition.races.find(r=>r.id==='dwarf')
    const units=[]
    for(const [lane,x,distance] of [['West',11,14],['East',24,16]]) {
      const line=regiment('bolts'+lane,'Crossbows '+lane,2,'crossbow',x,0,5,2,1,false,{side:0,race:dwarf})
      // Seven can fire. The three behind them replace casualties.
      line.files=7
      size(line)
      const block=regiment('boyz'+lane,'Boyz '+lane,4,'axe',x,0,5,3,1,true)
      line.y=20+line.h/2
      block.y=20-distance-block.h/2
      units.push(line,block)
    }
    return units
  }

  /** @returns {BattleState} */
  function start(seed=1,scenario='field',archers=true,mounted=archers,characters=mounted,books=characters?magic.defaults:null,engines=!!books && characters,withStandards=false,withHatred=false,withAnimosity=false) {
    const layout=scenarioFor(scenario)
    const {turnLimit}=layout
    if(!Number.isSafeInteger(turnLimit) || turnLimit<1) throw new RangeError('Expected a positive whole number of turns.')
    const s={scenario:layout.id,seed,turn:1,turnLimit,side:0,phase:PHASE.CHARGE,pending:null,declarations:[],winner:null,units:[]}
    if(layout.roster) {
      s.units=layout.roster()
      if(withHatred && layout.id==='crossbows') s.hatred=true
      if(withAnimosity && layout.id==='crossbows') s.animosity=true
      return s
    }
    const pike=regiment('pike','Spearmen',0,'spear',0,0,6,3,1,true)
    const guard=regiment('guard','Swordsmen',1,'sword',0,0,6,3,1,true)
    const orc=regiment('orc','Orc Warriors',4,'axe',0,0,5,3,1,true)
    const tusk=regiment('tusk','Black Tusks',5,'great',0,0,6,3,1,false)
    s.units=[pike,guard,orc,tusk]
    const bow=archers && regiment('bow','Archers',2,'bow',0,0,8,1,1,false)
    const redbow=archers && regiment('redbow','Orc Bowmen',6,'bow',0,0,8,1,1,false)
    layout.place({pike,guard,orc,tusk,bow,redbow},mounted,books)
    if(archers) s.units.push(bow,redbow)
    if(mounted) s.units.push(cavalry(false,8.85,18.8),cavalry(true,8.85,6.25))
    if(characters) {
      s.characters=true
      addHero(pike,general(0))
      addHero(orc,general(1))
    }
    if(books) {
      s.magic=true
      addHero(guard,magic.wizard(0,books[0]))
      addHero(tusk,magic.wizard(1,books[1]))
    }
    if(engines) artillery.deploy(s)
    if(withStandards) standards.deploy(s,[pike,guard,orc,tusk])
    return s
  }
  return {scenarios,scenarioFor,start,legacyTurns}
}
if(typeof module!=='undefined') module.exports=createScenarios
