// Third edition battle rules. References are printed pages in the supplied rulebook.
// Distances in tabletop inches. The position is the centre of the ranked bases.
const Infantry = (() => {
  const edition = typeof module!=='undefined'?require('./editions/wfb3'):WFB3
  const {phases,PHASE,turnOrder,armour,weapons,mounts,scoring} = edition
  const {SHOOT,MAGIC}=PHASE
  const unit=(s,id)=>s.units.find(u=>u.id===id)
  const hasStandard=u=>Boolean(u && !u.solo && !u.engine && Number.isInteger(u.standardSlot) &&
    u.standardSlot>=0 && u.standardSlot<u.n && u.standardSlot!==heroSlot(u))
  const live=s=>s.units.filter(u=>u.n>0)
  const own=(s,side=s.side)=>live(s).filter(u=>u.side===side)
  const enemies=(s,u)=>own(s,1-u.side)
  const actor=s=>s.pending?.side??s.side
  const round=s=>(s.turn-1)*2+s.side
  const sideNames=s=>scenarioFor(s.scenario).sides
  const fmt=n=>+n.toFixed(2)+'″'
  function regiment(id,name,portrait,weapon,x,y,files,rows,armourTier,shield,{side,race:raceId}) {
    const race=edition.race(raceId)
    if(!race || (side!==0 && side!==1)) throw Error('Invalid race or side for '+id)
    const n=files*rows,w=weapons[weapon]||{},a=armour[armourTier]
    const save=7-armourTier-Number(shield)
    const points=race.points+a.cost+Number(shield)+(w.cost||0)
    const gear=w.range?[w.label+' · '+fmt(w.range)+', S'+w.missileStr,a.label&&a.label[0].toUpperCase()+a.label.slice(1),shield?'Shields':''].filter(Boolean).join(' · '):
      [w.label,a.label,shield?'shields':''].filter(Boolean).join(', ')
    const m=race.ignoreEncumbrance?race.m:race.m-Math.max(0,6-save)/2
    return size({id,name,side,race:race.id,portrait,weapon,gear,...(w.range?{range:w.range}:{}),x,y,a:side?180:0,files,n,max:n,base:race.base,
      m,points,save,shield,ws:race.ws,bs:race.bs,str:race.str,
      t:race.t,i:race.i,ld:race.ld,cl:race.cl,leader:true,contacts:{},follow:false,charged:false,
      unformed:false,routing:false,spent:0,man:0,done:false})
  }
  // pp. 40, 63, 83, 241, 250. Double the equipped rider cost and
  // add half the attacking animal. Natural hide adds no barding weight.
  function cavalry(orc,x,y) {
    const u=orc?regiment('boars','Boar Riders',7,'mountedSpear',x,y,6,1,1,true,{side:1,race:'orc'}):
      regiment('knights','Knights',3,'lance',x,y,5,1,2,true,{side:0,race:'human'})
    const mount=mounts[orc?'boar':'warhorse']
    u.mount={name:mount.name,attack:mount.attack,m:mount.m,i:mount.i,ws:mount.ws,str:mount.str}
    u.base=25/25.4
    u.depth=50/25.4
    u.points=2*u.points+mount.halfCost
    u.m=mount.m-mount.speedPenalty
    u.save-=mount.saveBonus
    return size(u)
  }
  // A contact stores each regiment's own engaged edge. A whole connected
  // component fights once, whichever participant the player selects (p. 64).
  const engaged=u=>Object.keys(u.contacts).length>0
  const opponents=(s,u)=>s.units.filter(v=>v.id in u.contacts)
  // A fight between two hostile regiments can scatter shots without hitting allies.
  const friendlyFire=(s,v)=>opponents(s,v).some(f=>f.side!==v.side)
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
  const limit=s=>Number.isSafeInteger(s.turnLimit) && s.turnLimit>=1?s.turnLimit:legacyTurns
  function upgrade(s) {
    s.turnLimit=limit(s)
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
    const base=stat==='ld'?testLeadership(s,u,name):stat==='cl' && u.hero?.leads?u.hero.cl:u[stat]
    if(stat==='ld' && u.standardLoss && !u.solo) e.notes.push(u.name+' · −'+u.standardLoss+' Leadership for the lost standard (p. 78).')
    if(base>leadership(u) && stat==='ld') e.notes.push('General within 12″ · +1 Leadership (p. 94).')
    const mods=edition.testModifiers(u,name)
    for(const m of mods) e.notes.push(m.note)
    const target=base+bonus-Number(!!u.unformed)+mods.reduce((sum,m)=>sum+m.mod,0)
    const rolls=[die(s),die(s)],pass=rolls[0]+rolls[1]<=target
    e.rolls.push({name:u.name+' · '+name+' ≤ '+target,rolls,pass})
    e.notes.push(u.name+' '+(pass?'pass':'fail')+' '+name+' ('+rolls.join(' + ')+' vs '+target+').')
    return pass
  }
  function reservable(s,u) {
    return !u.engine && !(weapons[u.weapon]?.stationary && u.lastShot===round(s)) &&
      !engaged(u) && !u.routing && !u.pursuing && !u.unformed && !u.noReserve && !rough(u,s) &&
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
    if(s.phase===PHASE.SHOOT) return !!u.range && u.chargedTurn!==round(s) && !env.missileRestriction(s,u)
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
  /** @param {LogEntry} e @param {DomainEvent} event */
  function emit(e,event) {
    e.events.push(event)
  }
  // Count enemies removed by the shot and its immediate routs. A crew may
  // abandon its machine during resolution, so retain the original profile.
  function beginShot(s,e,u) {
    const {id:unit,side,engine,weapon}=u
    const remaining=()=>own(s,1-side).reduce((n,f)=>n+f.n,0)
    const before=remaining()
    return ()=>emit(e,{type:'ranged_attack',unit,side,...(engine?{engine}:{weapon}),losses:before-remaining()})
  }
  function casualties(u,loss,e) {
    if(!loss) return
    const before=u.n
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
    if(u.standardSlot!=null && !hasStandard(u)) delete u.standardSlot
    if(u.n) Object.assign(u,offset(u,edge-extent(u,a),a))
    else if(before>0) emit(e,{type:'unit_destroyed',unit:u.id,side:u.side})
  }
  function nextDecision(s,e) {
    s.pending=null
    while(s.decisions?.length) {
      const next=s.decisions.shift()
      if(next.kind==='expand') {
        const u=unit(s,next.id)
        if(!u?.n || u.routing || !engaged(u) || !u.follow) continue
        s.pending=next
        break
      }
      if(next.kind==='flagFight') {
        const active=[]
        for(const c of next.claims) {
          const u=unit(s,c.claimant),v=unit(s,c.defender)
          if(u?.n && v?.n && !u.routing && !v.routing && u.follow && engaged(u) && v.id in u.contacts) active.push(c)
          else standards.give(s,e,standards.flag(s,c.owner),v?.routing && u?.n && !u.routing?u:null)
        }
        if(!active.length) continue
        next.claims=active
        next.id=active[0].claimant
        next.side=unit(s,next.id).side
        s.pending=next
        break
      }
      s.pending=next
      break
    }
    if(!s.pending && s.phase===PHASE.CHARGE && !s.turnStartPanic) nextDeclaration(s,e)
    if(!s.pending && s.turnStartPanic) {
      delete s.turnStartPanic
      animosity.startTurn(s,e)
    }
  }

  function endPhase(s,e,after) {
    if(psychology.check(s,e,after)) return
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
        e.message=sideNames(s)[s.side]+' · Shooting.'
        return
      }
    }
    if(s.phase===PHASE.SHOOT) {
      s.phase=PHASE.COMBAT
      for(const f of own(s)) f.done=false
      for(const f of live(s).filter(f=>f.pursuing && unit(s,f.pursuing).broke!==round(s))) {
        if(!f.pursuing) continue
        const v=unit(s,f.pursuing)
        const baseCount=Math.min(f.files,v.files)
        const count=v.brawlRout && officer(f) && centre(f)<baseCount?baseCount-1:baseCount
        freeHack(s,e,f,v,count,f.mount?count-Number(heroSlot(f)>=0 && heroSlot(f)<count):0)
        for(const chaser of live(s).filter(c=>c.pursuing===v.id)) {
          if(!v.n || gap(chaser,v)>.001) {chaser.pursuing=null;unform(s,chaser)}
        }
      }
      animosity.fight(s)
    } else if(s.phase===PHASE.COMBAT) {
      if(own(s).some(u=>ready(s,u))) return 'Resolve outstanding combats first.'
      s.phase=PHASE.RESERVE
      for(const u of own(s)) {
        u.reserve=reservable(s,u)
        u.reserveTravel=0
        u.spent=u.man=0
        u.done=false
      }
      emit(e,{type:'phase_entered',phase:PHASE.RESERVE,side:s.side,round:round(s)})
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
      if(s.turn>=limit(s) && s.side===1) {finish(s,e,true);e.message='The field falls silent.';return}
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
      else animosity.startTurn(s,e)
    }
    e.message ||= sideNames(s)[s.side]+' · '+phases[s.phase]+'.'
  }
  const strength=(s,side)=>own(s,side).reduce((n,u)=>n+(u.routing?0:u.n),0)
  // A bearer is included in n. Award the premium before halving and trophies after (pp. 83, 142).
  const points=(s,side)=>{
    const lastTurn=limit(s)
    return own(s,side).reduce((n,u)=>{
      const value=u.points*(u.n-Number(!!u.hero)+Number(hasStandard(u)))+(u.hero?.points||0)+artillery.value(u)
      return n+(u.routing?0:value*(u.rallied===lastTurn ? scoring.lateRallyFactor : 1))
    },s.slain?.[1-side]?scoring.generalBonus:0)+scoring.standardBonus*standards.trophyCount(s,side)
  }
  function finish(s,e,forced=false) {
    if(s.pending || s.winner!==null || !forced && strength(s,0) && strength(s,1)) return
    const a=points(s,0),b=points(s,1)
    s.winner=Math.max(a,b)<=Math.min(a,b)*(1+scoring.drawMargin)+1e-9?2:a>b?0:1
    standards.award(s,e)
  }

  /**
   * All UI, hotseat, and computer actions pass through this command boundary.
   * @param {BattleState} state
   * @param {Command} cmd
   * @returns {PlayResult}
   */
  function play(state,cmd) {
    const s=structuredClone(state),{kind,id,target}=cmd
    const u=unit(s,id),v=unit(s,target)
    const e={kind,id,target,message:'',notes:[],rolls:[],events:[],side:actor(s)}
    let error
    if(s.winner!==null) return {error:'Battle complete.'}
    // A failed Cool test narrows the normal order, including the usual
    // friendly-fire confirmation. Only then resume the committed phase end.
    const compelled=s.pending?.kind==='hatred'
    if(compelled) {
      const order=s.phase===PHASE.CHARGE?'declare':'shoot'
      if(id!==s.pending.id || kind!==order || !s.pending.choices.includes(target) || cmd.aimHero)
        return {error:'Hatred requires the nearest eligible enemy.'}
      s.pending=null
      e.hatred=true
      emit(e,{type:'hatred_order',unit:id,order,target})
      e.notes.push(u.name+' must '+(order==='shoot'?'shoot at ':'charge ')+v.name+' because of hatred (p. 72).')
    }
    // Mark activity before an order can transfer the character to another host.
    if(u?.hero?.wizard && ['move','turn','reform','wheel','back','backWheel','pivot','join','leave',
      'declare','shoot','rear','front','evade','fire'].includes(kind)) u.hero.active=round(s)
    if(s.pending) {
      if(id!==s.pending.id) return {error:'Resolve the pending decision.'}
      if(s.pending.kind==='brawl' && kind==='fight') {
        s.pending=null
        beginCombat(s,e,u)
      }
      else if(s.pending.kind==='targetFlag') error=env.targetFlag(s,e,cmd)
      else if(s.pending.kind==='capture') error=env.claimFlag(s,e,cmd)
      else if(s.pending.kind==='flagFight' && kind==='fight') {
        const {claims,charged}=s.pending
        s.flagFight={claims}
        for(const f of engagement(s,u)) f.charged=charged.includes(f.id)
        s.pending=null
        beginCombat(s,e,u)
      }
      else if(s.pending.kind==='augment') error=magic.augment(s,e,cmd)
      else if(s.pending.kind==='battleMagic') {
        const {result}=s.pending
        if(kind!=='defer') error=magic.cast(s,e,u,cmd,result)
        if(error) return {error}
        if(e.message) e.notes.push(e.message)
        s.pending=null
        settleCombat(s,e,result,state)
      }
      else if(['challenge','answer'].includes(s.pending.kind)) error=challenge(s,e,cmd)
      else if(s.pending.kind==='response' && ['stand','evade','fire','spike'].includes(kind)) error=respond(s,cmd,e)
      else if(s.pending.kind==='redirect' && ['redirect','continue'].includes(kind)) error=redirect(s,e,cmd)
      else if(s.pending.kind==='pursuit' && ['pursue','restrain'].includes(kind)) error=pursuit(s,e,kind)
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
    else if(kind==='positionFlag') error=standards.reposition(s,e,u,cmd)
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
      if(friendlyFire(s,v) && !cmd.risk) return {error:'Confirm the risk of friendly fire.'}
      u.done=true
      volley(s,e,u,v,false,cmd.aimHero)
    } else if(s.phase===PHASE.COMBAT && kind==='fight') beginCombat(s,e,u)
    else if(kind==='join') error=join(s,u,v,e)
    else if(s.phase===PHASE.MOVE || s.phase===PHASE.RESERVE) error=manoeuvre(s,u,cmd,e)
    else error='That order is unavailable.'
    if(error) return {error}
    // A compulsory volley can destroy a brawler before entering Combat.
    animosity.intervene(s,e)
    // A volley into melee may interrupt the phase end with pursuit decisions.
    const after=compelled?id:state.pending?.resumeAfter
    if(after) {
      if(s.pending) s.pending.resumeAfter=after
      else if(strength(s,0) && strength(s,1)) endPhase(s,e,unit(s,after))
    }
    artillery.update(s,e)
    standards.refresh(s,e,state)
    finish(s,e)
    return {state:s,entry:e}
  }

  // Wire the same rule factories for browser scripts and Node tests through a shared env.
  const env={
    edition,sideNames,phases,PHASE,SHOOT,MAGIC,turnOrder,
    unit,hasStandard,live,own,enemies,actor,round,fmt,regiment,cavalry,engaged,opponents,friendlyFire,connect,
    disconnect,engagement,upgrade,die,test,reservable,ready,unform,scatter,pool,emit,beginShot,casualties,
    nextDecision,endPhase,strength,points,finish,play
  }
  const attach=factory=>Object.assign(env,factory(env))
  attach(typeof module!=='undefined'?require('./geometry'):createGeometry)
  attach(typeof module!=='undefined'?require('./characters'):createCharacters)
  const standards=env.standards=(typeof module!=='undefined'?require('./standards'):createStandards)(env)
  attach(typeof module!=='undefined'?require('./formation'):createFormation)
  attach(typeof module!=='undefined'?require('./movement'):createMovement)
  attach(typeof module!=='undefined'?require('./morale'):createMorale)
  env.magic=(typeof module!=='undefined'?require('./magic'):createMagic)(env)
  env.artillery=(typeof module!=='undefined'?require('./artillery'):createArtillery)(env)
  attach(typeof module!=='undefined'?require('./scenarios'):createScenarios)
  attach(typeof module!=='undefined'?require('./shooting'):createShooting)
  const psychology=env.psychology=(typeof module!=='undefined'?require('./psychology'):createPsychology)(env)
  attach(typeof module!=='undefined'?require('./combat'):createCombat)
  const animosity=env.animosity=(typeof module!=='undefined'?require('./animosity'):createAnimosity)(env)
  attach(typeof module!=='undefined'?require('./planner'):createPlanner)

  const {eps,offset,extent,gap,rough,obstruction,size,scenarios,scenarioFor,boardOf,terrainOf,start,legacyTurns,centre,heroSlot,officer,led,
    leadership,testLeadership,single,heroOrders,command,joinPath,join,toHit,toDamage,
    initiative,profile,rankBonus,allocations,fighters,remaining,wheel,travel,manoeuvre,targets,
    edgeName,faceOf,chargePath,nextDeclaration,respond,redirect,fireRestriction,reactionBlockReason,nearbyPanic,
    freeHack,pursuit,rally,magic,artillery,shots,shotTargets,volley,beginCombat,challenge,
    settleCombat,plan,wrap,proj}=env

  // Preserve the original default-deployment aliases for existing callers.
  const {sides,width,height,terrain}=scenarioFor()
  return {edition,scenarios,scenarioFor,boardOf,terrainOf,standards,artillery,magic,PHASE,MAGIC,heroSlot,heroOrders,joinPath,leadership,led,officer,centre,hasStandard,friendlyFire,start,play,plan,SHOOT,turnOrder,shots,shotTargets,fireRestriction,reactionBlockReason,upgrade,engaged,engagement,opponents,allocations,edgeName,faceOf,phases,sides,turns:legacyTurns,round,actor,unit,own,enemies,ready,live,targets,remaining,
    psychology,sideNames,width,height,offset,proj,wrap,gap,extent,terrain,rough,fmt,chargePath,initiative,profile,rankBonus,
    toHit,toDamage,fighters,strength,points,reservable,wheel,travel}
})()
if(typeof module!=='undefined') module.exports=Infantry
