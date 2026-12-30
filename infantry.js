// Third edition battle rules. References are printed pages in the supplied rulebook.
// Distances in tabletop inches. The position is the centre of the ranked bases.
const Infantry = (() => {
  const sides = ['Alderheim','Red Fang Clan']
  const phases = ['Charges','Movement','Combat','Reserves','Rallying','Shooting','Magic']
  // Phase IDs remain stable for existing saves and battle reports.
  const PHASE=Object.freeze({CHARGE:0,MOVE:1,COMBAT:2,RESERVE:3,RALLY:4,SHOOT:5,MAGIC:6})
  const {SHOOT,MAGIC}=PHASE
  const turnOrder=[PHASE.CHARGE,PHASE.MOVE,PHASE.SHOOT,PHASE.COMBAT,PHASE.RESERVE,PHASE.MAGIC,PHASE.RALLY]
  const width=36, height=24, turns=6
  const terrain=[
    [2,11,4.3,10],[4.45,10.5,2.4,5.5],[34,1,4,3],
    [2,22,4,4],[33.5,22,5.5,4.5],[32,11,5,4,'ruin']
  ].map(([x,y,w,h,type='wood'])=>({x,y,w,h,a:0,type}))
  const unit=(s,id)=>s.units.find(u=>u.id===id)
  const live=s=>s.units.filter(u=>u.n>0)
  const own=(s,side=s.side)=>live(s).filter(u=>u.side===side)
  const enemies=(s,u)=>own(s,1-u.side)
  const actor=s=>s.pending?.side??s.side
  const round=s=>(s.turn-1)*2+s.side
  const fmt=n=>+n.toFixed(2)+'″'
  function regiment(id,name,portrait,weapon,x,y,files,rows,armour,shield) {
    const side=Number(portrait>=4),n=files*rows
    const save=7-armour-Number(shield)
    const points=(side?5.5:5)+[0,2,3][armour]+Number(shield)+(weapon==='spear'?1:weapon==='great'?2:0)
    const gear=[{sword:'Swords',axe:'Axes',spear:'Spears',great:'Great axes'}[weapon],
      ['','light armour','heavy armour'][armour],shield?'shields':''].filter(Boolean).join(', ')
    return size({id,name,side,portrait,weapon,gear,x,y,a:side?180:0,files,n,max:n,base:(side?25:20)/25.4,
      m:4-Math.max(0,6-save)/2,points,save,shield,ws:3,bs:3,str:3,t:side?4:3,i:side?2:3,ld:7,cl:7,
      leader:true,contacts:{},follow:false,charged:false,unformed:false,routing:false,
      spent:0,man:0,done:false})
  }
  // pp. 40, 63, 83, 241, 250. Double the equipped rider cost and
  // add half the attacking animal. Natural hide adds no barding weight.
  function cavalry(orc,x,y) {
    const u=orc?regiment('boars','Boar Riders',7,'mountedSpear',x,y,6,1,1,true):
      regiment('knights','Knights',3,'lance',x,y,5,1,2,true)
    u.mount=orc?{name:'Boars',attack:'gore',m:7,i:3,ws:3,str:3}:
      {name:'Warhorses',attack:'stomp',m:8,i:3,ws:3,str:4}
    u.base=25/25.4
    u.depth=50/25.4
    u.points=2*(u.points+(orc?1:2))+3
    u.gear=orc?'Spears, light armour, shields':'Lances, heavy armour, shields'
    u.m=u.mount.m-(orc?1:1.5)
    u.save-=orc?2:1
    return size(u)
  }
  function start(seed=1,scenario="field",archers=true,mounted=archers,characters=mounted,books=characters?magic.defaults:null,engines=!!books && characters) {
    const s={scenario,seed,turn:1,side:0,phase:PHASE.CHARGE,pending:null,declarations:[],winner:null,units:[
      regiment('pike','Spearmen',0,'spear',12.25,16.9,6,3,1,true),
      regiment('guard','Swordsmen',1,'sword',23.65,18.2,6,3,1,true),
      regiment('orc','Orc Warriors',4,'axe',12.25,7.6,5,3,1,true),
      regiment('tusk','Black Tusks',5,'great',23.4,5.9,6,3,1,false)
    ]}
    if(scenario==='flank') {
      const [pike,guard,orc,tusk]=s.units
      Object.assign(orc,{x:14,y:11,rounds:1})
      Object.assign(pike,{x:14,y:orc.y+(orc.h+pike.h)/2,rounds:1})
      Object.assign(guard,{x:22.5,y:10.03,a:-90})
      Object.assign(tusk,{x:26.5,y:5.6})
      connect(pike,orc,0)
    }
    if(archers) {
      const bow=regiment('bow','Archers',2,'bow',18.2,20.6,8,1,1,false)
      const red=regiment('redbow','Orc Bowmen',6,'bow',18.2,3.1,8,1,1,false)
      if(scenario==='flank') {
        Object.assign(bow,{x:22,y:18})
        Object.assign(red,{x:9,y:3})
      }
      for(const u of [bow,red]) {
        u.range=24
        u.gear='Bows · 24″, S3 · Light armour'
        u.points+=2
        s.units.push(u)
      }
    }
    if(mounted) {
      const [pike,guard,orc,tusk]=s.units
      // Leave a clear lane between the west wood and the foot regiments.
      pike.x=orc.x=14.5
      if(scenario==='flank') {
        guard.x+=.5
        if(archers) unit(s,'redbow').x=18.5
      } else tusk.x=24.65 // keep a shooting lane between the two orc regiments
      s.units.push(cavalry(false,8.85,18.8),cavalry(true,8.85,6.25))
    }
    if(characters) {
      s.characters=true
      addHero(unit(s,'pike'),general(0))
      addHero(unit(s,'orc'),general(1))
    }
    if(books) {
      s.magic=true
      // Leave room for the Black Tusks’ partial fourth rank.
      if(archers && scenario!=='flank') unit(s,'redbow').y=1.95
      addHero(unit(s,'guard'),magic.wizard(0,books[0]))
      addHero(unit(s,'tusk'),magic.wizard(1,books[1]))
    }
    if(engines) artillery.deploy(s)
    return s
  }

  // A contact stores each regiment's own engaged edge. A whole connected
  // component fights once, whichever participant the player selects (p. 64).
  const engaged=u=>Object.keys(u.contacts).length>0
  const opponents=(s,u)=>s.units.filter(v=>v.id in u.contacts)
  function connect(u,v,face) {
    u.contacts[v.id]=0
    v.contacts[u.id]=face
  }
  function disconnect(u,v) {
    for(const [a,b] of [[u,v],[v,u]]) {
      delete a.contacts[b.id]
      if(!engaged(a)) Object.assign(a,{charged:false,follow:false,rounds:0,stragglers:0,pushed:false,yielded:false})
    }
  }
  function engagement(s,u) {
    const group=new Set([u])
    for(const f of group) for(const v of opponents(s,f)) group.add(v)
    return s.units.filter(f=>group.has(f))
  }
  function upgrade(s) {
    for(const u of s.units) {
      u.bs??=3
      if(u.contacts) continue
      u.contacts=u.foe?{[u.foe]:u.face}:{}
      delete u.foe
      delete u.face
    }
    if(s.pending?.kind==='pursuit' && !s.routes) {
      const {id,target}=s.pending, v=unit(s,target),u=unit(s,id)
      s.routes=[{id:target,direction:u.a+u.contacts[target],chasing:[],choices:[{id,count:fighters(u,v).front}]}]
      disconnect(u,v)
    }
    return s
  }

  // A fixed stream can be supplied to reproduce rulebook examples in tests.
  function die(s,sides=6) {
    if(s.dice?.length) return s.dice.shift()
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
    return 1+Math.floor(s.seed*sides/4294967296)
  }
  function test(s,e,u,name,stat='ld',bonus=0) {
    const nervous=u.mount?.attack==='gore' && ['rout','missile rout','panic'].includes(name)
    const base=stat==='ld'?testLeadership(s,u,name):stat==='cl' && u.hero?.leads?u.hero.cl:u[stat]
    if(base>leadership(u) && stat==='ld') e.notes.push('General within 12″ · +1 Leadership (p. 94).')
    const target=base+bonus-Number(!!u.unformed)-Number(nervous)
    if(nervous) e.notes.push('Boar Riders · −1 to '+name+' for an unruly mount (p. 241).')
    const rolls=[die(s),die(s)],pass=rolls[0]+rolls[1]<=target
    e.rolls.push({name:u.name+' · '+name+' ≤ '+target,rolls,pass})
    e.notes.push(u.name+' '+(pass?'pass':'fail')+' '+name+' ('+rolls.join(' + ')+' vs '+target+').')
    return pass
  }
  function reservable(s,u) {
    return !u.engine && !engaged(u) && !u.routing && !u.pursuing && !u.unformed && !u.noReserve && !rough(u) &&
      !live(s).some(v=>v!==u && (v.side!==u.side || v.routing) && gap(u,v)<=4+eps)
  }
  function ready(s,u) {
    if(!u?.n || s.winner!==null) return false
    if(s.pending) return u.id===s.pending.id
    if(s.phase===PHASE.MAGIC) return !magic.blocked(s,u)
    if(u.side!==s.side || u.done) return false
    if(s.phase===PHASE.COMBAT) return engaged(u)
    if(engaged(u) || u.routing || u.pursuing || u.unformed) return false
    if(u.engine) return s.phase===PHASE.MOVE || s.phase===PHASE.SHOOT && !artillery.blocked(s,u)
    if(s.phase===PHASE.SHOOT) return !!u.range && u.chargedTurn!==round(s)
    if(!u.m) return false
    if(s.phase===PHASE.CHARGE) return !u.evaded && (u.files>1 || u.solo) && !s.declarations.some(d=>d.id===u.id)
    if(s.phase===PHASE.RESERVE) return u.reserve
    return s.phase===PHASE.MOVE
  }
  function unform(s,u) {
    u.unformed=true
    u.recover=round(s)+(u.side===s.side?2:1)
    u.done=true
  }
  // Allocate every hit independently before casualties, including friendly fire.
  function scatter(s,e,group) {
    const smallest=Math.min(...group.map(f=>f.n))
    const weights=group.map(f=>Math.floor(f.n/smallest))
    const total=weights.reduce((a,b)=>a+b,0)
    let span=6
    while(span<total) span*=6
    const dice=[]
    let n
    do {
      n=0
      for(let size=1;size<span;size*=6) {
        const d=die(s)
        dice.push(d)
        n=6*n+d-1
      }
    } while(n>=span-span%total)
    let index=Math.floor(n/Math.floor(span/total))
    const target=group.find((f,i)=>(index-=weights[i])<0)
    e.rolls.push({name:'Hit → '+target.name,rolls:dice})
    return target
  }

  function pool(s,e,name,n,threshold,marked=false) {
    if(n<=0 || !Number.isFinite(threshold)) return 0
    const rolls=Array.from({length:n},()=>die(s))
    e.rolls.push({name,threshold,rolls,marked})
    return rolls.filter(d=>d>=threshold).length
  }
  function casualties(u,loss) {
    if(!loss) return
    const faces=Object.values(u.contacts)
    const a=u.a+(faces.includes(0)?0:faces[0]??(u.routing?180:0))
    const edge=extent(u,a)
    u.n=Math.max(0,u.n-loss)
    if(u.n===1 && u.hero && !u.solo) {
      // Keep the unit id and its outstanding contacts when the last
      // ordinary soldier falls. The survivor now fights alone.
      const f=single(u.hero)
      for(const k of ['name','weapon','ws','bs','str','t','ld','i','m','gear','save','shield','points','solo','max','leader']) u[k]=f[k]
      delete u.range
      delete u.mount
      delete u.depth
      u.base=f.base
      u.hero.rear=u.hero.leads=false
      delete u.hero.handover
    }
    size(u)
    if(u.n) Object.assign(u,offset(u,edge-extent(u,a),a))
  }
  function nextDecision(s,e) {
    s.pending=s.decisions?.shift()??null
    if(!s.pending && s.phase===PHASE.CHARGE && !s.turnStartPanic) nextDeclaration(s,e)
    if(!s.pending) delete s.turnStartPanic
  }

  function endPhase(s,e) {
    if(s.phase===PHASE.CHARGE) return nextDeclaration(s,e)
    if(s.phase===PHASE.MOVE) {
      for(const u of own(s)) {
        if(u.unformed && round(s)>=u.recover) {
          u.unformed=false
          e.notes.push(u.name+' re-form.')
        }
        u.done=false
      }
      s.phase=PHASE.SHOOT
      if(own(s).some(u=>ready(s,u))) {
        e.message=sides[s.side]+' · Shooting.'
        return
      }
    }
    if(s.phase===PHASE.SHOOT) {
      s.phase=PHASE.COMBAT
      for(const f of own(s)) f.done=false
      for(const f of live(s).filter(f=>f.pursuing && unit(s,f.pursuing).broke!==round(s))) {
        if(!f.pursuing) continue
        const v=unit(s,f.pursuing)
        const count=Math.min(f.files,v.files)
        freeHack(s,e,f,v,count,f.mount?count-Number(heroSlot(f)>=0 && heroSlot(f)<count):0)
        for(const chaser of enemies(s,v).filter(c=>c.pursuing===v.id)) {
          if(!v.n || gap(chaser,v)>.001) {chaser.pursuing=null;unform(s,chaser)}
        }
      }
    } else if(s.phase===PHASE.COMBAT) {
      if(own(s).some(u=>ready(s,u))) return 'Resolve outstanding combats first.'
      s.phase=PHASE.RESERVE
      for(const u of own(s)) {
        u.reserve=reservable(s,u)
        u.reserveTravel=0
        u.spent=u.man=0
        u.done=false
      }
    } else if(s.phase===PHASE.RESERVE || s.phase===PHASE.MAGIC) {
      if(s.phase===PHASE.RESERVE) {
        for(const u of own(s)) if(u.reserveTravel>6+eps) u.rapidTurn=round(s)+1
        const mage=magic.caster(s)
        if(mage && !mage.routing) {
          s.phase=PHASE.MAGIC
          e.message=magic.blocked(s,mage) || mage.hero.name+' · choose a spell.'
          return
        }
      }
      s.phase=PHASE.RALLY
      rally(s,e)
      e.message=e.notes.join(' ') || 'No units to rally.'
    } else {
      for(const u of own(s)) {
        u.evaded=u.noReserve=false
        if(u.engine==='cannon' && u.heat && !u.disabled && u.lastShot!==round(s)) {
          u.heat--
          e.notes.push('Cannon cools to '+u.heat+' heat.')
        }
      }
      if(s.turn===turns && s.side===1) {finish(s,true);e.message='The field falls silent.';return}
      s.side=1-s.side
      if(!s.side) s.turn++
      s.phase=PHASE.CHARGE
      for(const u of own(s)) {
        if(u.hero?.handover<=s.turn) {
          u.hero.leads=false
          delete u.hero.handover
          e.notes.push(u.hero.name+' hands command back to '+u.name+'.')
        }
        u.done=false
        u.man=u.spent=0
      }
      nearbyPanic(s,e)
      if(s.pending) s.turnStartPanic=true
    }
    e.message ||= sides[s.side]+' · '+phases[s.phase]+'.'
  }
  const strength=(s,side)=>own(s,side).reduce((n,u)=>n+(u.routing?0:u.n),0)
  // No scenery objectives or standards. Include the half-value final turn rally.
  const points=(s,side)=>own(s,side).reduce((n,u)=>{
    const value=u.points*(u.n-Number(!!u.hero))+(u.hero?.points||0)+artillery.value(u)
    return n+(u.routing?0:value*(u.rallied===turns ? .5 : 1))
  },s.slain?.[1-side]?50:0)
  function finish(s,forced=false) {
    const a=points(s,0),b=points(s,1)
    if(!s.pending && (forced || !strength(s,0) || !strength(s,1))) s.winner=Math.max(a,b)*10<=Math.min(a,b)*11?2:a>b?0:1
  }

  // All UI, hotseat, and computer actions pass through this command boundary.
  function play(state,cmd) {
    const s=structuredClone(state),{kind,id,target}=cmd
    const u=unit(s,id),v=unit(s,target)
    const e={kind,id,target,message:'',notes:[],rolls:[],side:actor(s)}
    let error
    if(s.winner!==null) return {error:'Battle complete.'}
    // Mark activity before an order can transfer the character to another host.
    if(u?.hero?.wizard && ['move','turn','reform','wheel','back','backWheel','pivot','join','leave',
      'declare','shoot','rear','front','evade','fire'].includes(kind)) u.hero.active=round(s)
    if(s.pending) {
      if(id!==s.pending.id) return {error:'Resolve the pending decision.'}
      if(s.pending.kind==='augment') error=magic.augment(s,e,cmd)
      else if(s.pending.kind==='battleMagic') {
        const {result}=s.pending
        if(kind!=='defer') error=magic.cast(s,e,u,cmd,result)
        if(error) return {error}
        if(e.message) e.notes.push(e.message)
        s.pending=null
        settleCombat(s,e,result)
      }
      else if(['challenge','answer'].includes(s.pending.kind)) error=challenge(s,e,cmd)
      else if(s.pending.kind==='response' && ['stand','evade','fire','spike'].includes(kind)) error=respond(s,cmd,e)
      else if(s.pending.kind==='redirect' && ['redirect','continue'].includes(kind)) error=redirect(s,e,cmd)
      else if(s.pending.kind==='pursuit' && ['pursue','restrain'].includes(kind)) pursuit(s,e,kind)
      else if(s.pending.kind==='expand' && ['expand','keep'].includes(kind)) {
        if(kind==='expand') {
          const extra=Math.min(4,u.n-u.files)
          const p=size({...u,files:u.files+extra})
          Object.assign(p,offset(u,(u.h-p.h)/2))
          if(obstruction(s,p,0)) return {error:'No space to expand. Keep the current frontage.'}
          Object.assign(u,p)
        }
        e.message=u.name+' follow up in '+u.files+' files.'
        nextDecision(s,e)
      } else return {error:'Choose a response.'}
    } else if(kind==='end') error=endPhase(s,e)
    else if(['lead','leave','handover','rear','front'].includes(kind)) error=command(s,u,kind,e)
    else if(!ready(s,u)) return {error:'That unit cannot act now.'}
    else if(u.engine && s.phase===PHASE.MOVE) error=artillery.move(s,e,u,cmd)
    else if(u.engine && s.phase===PHASE.SHOOT && kind==='bombard') error=artillery.fire(s,e,u,cmd)
    else if(s.phase===PHASE.MAGIC) error=magic.cast(s,e,u,cmd)
    else if(s.phase===PHASE.CHARGE && kind==='declare' && targets(s,u).includes(v)) {
      s.declarations.push({id,target})
      e.message=u.name+' declare a charge on the '+edgeName(faceOf(u,v))+' of '+v.name+'.'
    } else if(s.phase===PHASE.SHOOT && kind==='shoot') {
      if(!v || !shots(s,u,v,cmd.aimHero).length) return {error:'No clear shot in the forward arc.'}
      if(engaged(v) && !cmd.risk) return {error:'Confirm the risk of friendly fire.'}
      u.done=true
      volley(s,e,u,v,false,cmd.aimHero)
    } else if(s.phase===PHASE.COMBAT && kind==='fight') beginCombat(s,e,u)
    else if(kind==='join') error=join(s,u,v,e)
    else if(s.phase===PHASE.MOVE || s.phase===PHASE.RESERVE) error=manoeuvre(s,u,cmd,e)
    else error='That order is unavailable.'
    if(error) return {error}
    artillery.update(s,e)
    finish(s)
    return {state:s,entry:e}
  }

  // Wire the same rule factories for browser scripts and Node tests through a shared env.
  const env={
    sides,phases,PHASE,SHOOT,MAGIC,turnOrder,width,height,turns,terrain,
    unit,live,own,enemies,actor,round,fmt,regiment,cavalry,start,engaged,opponents,connect,
    disconnect,engagement,upgrade,die,test,reservable,ready,unform,scatter,pool,casualties,
    nextDecision,endPhase,strength,points,finish,play
  }
  const attach=factory=>Object.assign(env,factory(env))
  attach(typeof module!=='undefined'?require('./geometry'):createGeometry)
  attach(typeof module!=='undefined'?require('./characters'):createCharacters)
  attach(typeof module!=='undefined'?require('./formation'):createFormation)
  attach(typeof module!=='undefined'?require('./movement'):createMovement)
  attach(typeof module!=='undefined'?require('./morale'):createMorale)
  env.magic=(typeof module!=='undefined'?require('./magic'):createMagic)(env)
  env.artillery=(typeof module!=='undefined'?require('./artillery'):createArtillery)(env)
  attach(typeof module!=='undefined'?require('./shooting'):createShooting)
  attach(typeof module!=='undefined'?require('./combat'):createCombat)
  attach(typeof module!=='undefined'?require('./planner'):createPlanner)

  const {eps,offset,extent,gap,rough,obstruction,size,general,centre,heroSlot,officer,led,
    leadership,testLeadership,addHero,single,heroOrders,command,joinPath,join,toHit,toDamage,
    initiative,profile,rankBonus,allocations,fighters,remaining,wheel,travel,manoeuvre,targets,
    edgeName,faceOf,chargePath,nextDeclaration,respond,redirect,fireRestriction,nearbyPanic,
    freeHack,pursuit,rally,magic,artillery,shots,shotTargets,volley,beginCombat,challenge,
    settleCombat,plan,wrap,proj}=env

  return {artillery,magic,PHASE,MAGIC,heroSlot,heroOrders,joinPath,leadership,led,officer,centre,start,play,plan,SHOOT,turnOrder,shots,shotTargets,fireRestriction,upgrade,engaged,engagement,opponents,allocations,edgeName,faceOf,phases,sides,turns,actor,unit,own,enemies,ready,live,targets,remaining,
    width,height,offset,proj,wrap,gap,extent,terrain,rough,fmt,chargePath,initiative,profile,rankBonus,
    toHit,toDamage,fighters,strength,points,reservable,wheel,travel}
})()
if(typeof module!=='undefined') module.exports=Infantry
