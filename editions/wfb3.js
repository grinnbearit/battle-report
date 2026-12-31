// Third edition data tables, combat charts and edition-varying rule hooks.
// Keeping edition rules here allows later editions (4e–8e, TOW) to share the core engine.
/** @type {EditionConfig} */
const WFB3 = (() => {
  const PHASE = Object.freeze({CHARGE:0,MOVE:1,COMBAT:2,RESERVE:3,RALLY:4,SHOOT:5,MAGIC:6})
  const phases = ['Charges','Movement','Combat','Reserves','Rallying','Shooting','Magic']
  const turnOrder = [PHASE.CHARGE,PHASE.MOVE,PHASE.SHOOT,PHASE.COMBAT,PHASE.RESERVE,PHASE.MAGIC,PHASE.RALLY]
  const sides = ['Alderheim','Red Fang Clan']
  const width = 36, height = 24
  const terrain = [
    [2,11,4.3,10],[4.45,10.5,2.4,5.5],[34,1,4,3],
    [2,22,4,4],[33.5,22,5.5,4.5],[32,11,5,4,'ruin']
  ].map(([x,y,w,h,type='wood'])=>({x,y,w,h,a:0,type}))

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
  const mounts = {
    warhorse:{id:'warhorse',name:'Warhorses',attack:'stomp',m:8,i:3,ws:3,str:4,
      halfCost:3,speedPenalty:1.5,saveBonus:1,defendsFlank:true,unruly:false},
    boar:{id:'boar',name:'Boars',attack:'gore',m:7,i:3,ws:3,str:3,
      halfCost:3,speedPenalty:1,saveBonus:2,defendsFlank:false,unruly:true}
  }
  // Standard level 10 generals (pp. 223, 229).
  const generals = [
    {id:'konrad',name:'Konrad Vale',side:0,m:3.5,ws:5,bs:4,str:4,t:4,w:2,i:4,attacks:3,
      ld:8,cl:7,save:5,shield:true,points:61,weapon:'sword'},
    {id:'gruk',name:'Gruk Ironjaw',side:1,m:3.5,ws:5,bs:4,str:4,t:5,w:2,i:3,attacks:3,
      ld:8,cl:7,save:5,shield:true,points:67,weapon:'axe'}
  ]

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

  return {id:'wfb3',name:'Third edition',PHASE,phases,turnOrder,sides,width,height,
    terrain,races,armour,weapons,mounts,generals,hitTable,toHit,toDamage,rankBonus,
    testModifiers,scoring}
})()
if(typeof module!=='undefined') module.exports=WFB3
