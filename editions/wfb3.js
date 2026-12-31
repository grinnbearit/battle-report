// @ts-check
// Third edition data tables, combat charts and edition-varying rule hooks.
// Keeping edition rules here allows later editions (4e–8e, TOW) to share the core engine.
/** @type {EditionConfig} */
const WFB3 = (() => {
  const PHASE = Object.freeze({CHARGE:0,MOVE:1,COMBAT:2,RESERVE:3,RALLY:4,SHOOT:5,MAGIC:6})
  const phases = ['Charges','Movement','Combat','Reserves','Rallying','Shooting','Magic']
  const turnOrder = [PHASE.CHARGE,PHASE.MOVE,PHASE.SHOOT,PHASE.COMBAT,PHASE.RESERVE,PHASE.MAGIC,PHASE.RALLY]
  // Basic race profiles (pp. 223, 229, 213).
  const races = [
    {id:'human',points:5,base:20/25.4,m:4,ws:3,bs:3,str:3,t:3,i:3,ld:7,cl:7},
    {id:'orc',family:'goblinoid',points:5.5,base:25/25.4,m:4,ws:3,bs:3,str:3,t:4,i:2,ld:7,cl:7},
    {id:'dwarf',hates:'goblinoid',points:8,base:20/25.4,m:3,ws:4,bs:3,str:3,t:4,i:2,ld:9,cl:9,ignoreEncumbrance:true}
  ]
  const armour = [
    {label:'',cost:0},
    {label:'light armour',cost:2},
    {label:'heavy armour',cost:3}
  ]
  // Melee and missile weapon modifiers (pp. 82–87).
  const weapons = {
    sword:{label:'Swords',combatName:'hand weapons',cost:0},
    axe:{label:'Axes',combatName:'hand weapons',cost:0},
    bow:{label:'Bows',missileName:'Bow',combatName:'hand weapons',cost:2,range:24,missileStr:3},
    crossbow:{label:'Crossbows',missileName:'Crossbow',combatName:'hand weapons',cost:3,range:30,missileStr:4,shortPierce:1,stationary:true},
    spear:{label:'Spears',combatName:'hand weapons',cost:1,firstRoundInit:1,antiMountInit:2,support:true},
    mountedSpear:{label:'Spears',combatName:'spears',cost:1,firstRoundInit:1,chargeStr:1},
    lance:{label:'Lances',combatName:'lances',cost:2,lanceCharge:true,chargeInit:2,chargeStr:2,chargePierce:1},
    great:{label:'Great axes',combatName:'hand weapons',cost:2,initMod:-1,strMod:1,pierce:1}
  }
  // Cavalry mount profiles (pp. 40, 63, 83, 241, 250).
  /** @satisfies {EditionConfig['mounts']} */
  const mounts = {
    warhorse:{id:'warhorse',name:'Warhorses',attack:'stomp',m:8,i:3,ws:3,str:4,
      halfCost:3,speedPenalty:1.5,saveBonus:1,defendsFlank:true,unruly:false},
    boar:{id:'boar',name:'Boars',attack:'gore',m:7,i:3,ws:3,str:3,
      halfCost:3,speedPenalty:1,saveBonus:2,defendsFlank:false,unruly:true}
  }
  // Standard level 10 generals (pp. 223, 229).
  const generals = [
    {race:'human',portrait:1,id:'konrad',name:'Konrad Vale',side:0,m:3.5,ws:5,bs:4,str:4,t:4,w:2,i:4,attacks:3,
      ld:8,cl:7,save:5,shield:true,points:61,weapon:'sword'},
    {race:'orc',portrait:4,id:'gruk',name:'Gruk Ironjaw',side:1,m:3.5,ws:5,bs:4,str:4,t:5,w:2,i:3,attacks:3,
      ld:8,cl:7,save:5,shield:true,points:67,weapon:'axe'}
  ]
  // Level 1 Battle Magic spells and preset wizards (pp. 145–156).
  const spells = {
    fireball:{name:'Fire Ball',cost:1,page:153,range:24,text:'D3 automatic S3 hits. Only riding animals give a 6+ save.'},
    dispirit:{name:'Dispirit',cost:2,page:153,range:24,save:true,text:'An enemy unit tests Will Power or loses 1 Leadership for the battle.'},
    enthuse:{name:'Enthuse',cost:2,page:153,range:24,text:'Give a friendly unit +1 Leadership for the battle.'},
    hammer:{name:'Hammerhand',cost:2,page:154,text:'Double your attacks at S5 until wounded.'},
    aura:{name:'Aura of Resistance',cost:1,page:153,text:'Gain a personal 5+ armour save.'},
    cure:{name:'Cure Light Injury',cost:1,page:153,text:'Heal one wound on yourself or a character in contact. Failure wounds the caster.'},
    leg:{name:'Leg Breaking',cost:1,page:155,range:24,save:true,text:'One T4 or weaker model tests Will Power. Remove a trooper or halve a character’s pace. A second break stops them.'}
  }
  const wizards = [
    {race:'human',portrait:1,id:'elsa',name:'Elsa Stern',side:0,wizard:true,m:4,ws:4,bs:3,str:4,t:3,w:2,i:4,attacks:1,
      ld:8,cl:8,int:9,wp:9,save:7,shield:false,points:85,weapon:'staff',level:1,power:10,mp:10,
      defaultSpells:['fireball','enthuse','dispirit']},
    {race:'orc',portrait:4,id:'murg',name:'Murg Ashfang',side:1,wizard:true,m:4,ws:4,bs:3,str:4,t:4,w:2,i:3,attacks:1,
      ld:8,cl:8,int:7,wp:9,save:7,shield:false,points:91,weapon:'staff',level:1,power:10,mp:10,
      defaultSpells:['fireball','hammer','leg']}
  ]
  // War machines (pp. 105–110).
  const engines = {
    cannon:{id:'cannon',name:'Cannon',race:'human',weapon:'sword',portrait:1,
      crewName:'Gunners',crewCount:3,crewBonusPoints:5,value:30,m:3,depth:1.55},
    stone:{id:'stone',name:'Stone Thrower',race:'orc',weapon:'axe',portrait:4,
      crewName:'Orc crew',crewCount:3,crewBonusPoints:5,value:15,m:3,depth:1.55}
  }
  const raceMap = new Map(races.map(r=>[r.id,r]))
  const race = id => raceMap.get(id)

  // Charts on pp. 62–63. 7, 8 and 9 denote a six followed by 4+, 5+ or 6+.
  const hitTable = [
    [5,5,6,6,7,7,8,8,9,9],[4,5,5,6,6,7,7,8,8,9],
    [4,4,5,5,6,6,7,7,8,8],[3,4,4,5,5,6,6,7,7,8],
    [3,3,4,4,5,5,6,6,7,7],[2,3,3,4,4,5,5,6,6,7],
    [2,2,3,3,4,4,5,5,6,6],[2,2,2,3,3,4,4,5,5,6],
    [2,2,2,2,3,3,4,4,5,5],[2,2,2,2,2,3,3,4,4,5]
  ]
  const toHit = (ws,def,bonus=0)=>Math.max(2,hitTable[ws-1][def-1]-bonus)
  const toDamage = (str,t)=>t-str>=4?Infinity:Math.max(2,Math.min(6,4+t-str))
  const rankBonus = (u,count)=>count>=4?Math.min(3,Math.floor(u.n/u.files)-1):0

  // Edition psychology / trait modifiers applied during Leadership or Cool tests.
  function testModifiers(u,name) {
    const mods=[]
    const unruly=u.mount && (u.mount.unruly ?? u.mount.attack==='gore')
    if(unruly && ['rout','missile rout','panic'].includes(name))
      mods.push({mod:-1,note:u.name+' · −1 to '+name+' for an unruly mount (p. 241).'})
    return mods
  }

  const scoring = Object.freeze({generalBonus:50,standardBonus:50,lateRallyFactor:.5,drawMargin:.1})

  return {id:'wfb3',name:'Third edition',PHASE,phases,turnOrder,
    races,race,armour,weapons,mounts,generals,spells,wizards,engines,
    hitTable,toHit,toDamage,rankBonus,testModifiers,scoring}
})()
if(typeof module!=='undefined') module.exports=WFB3
