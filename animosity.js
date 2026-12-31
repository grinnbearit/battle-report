// Warhammer Fantasy Battle Third Edition, pp. 205–206, 229, 293, 295–296.
// Bolt Pass has two same-race, hand-weapon regiments and no hero Ld bonuses.
function createAnimosity(env) {
  const {unit,own,enemies,engaged,disconnect,die,test,round,gap,eps,fmt,proj,extent,
    visible,canCharge,charge,travel,size,wrap,obstruction,closeRanks,breakUnits,emit,hooks,registerDecision}=env

  // Dwarfs are not hated by Orcs. Their presence within 12″ is enough even
  // behind the Boyz or a wood. The Boyz have only 7″ charge reach.
  const nearEnemy=(s,u)=>enemies(s,u).some(v=>gap(u,v)<=Math.max(12,2*u.m)+eps)
  function startTurn(s,e) {
    if(!s.animosity || s.side!==1 || s.brawl) return
    const pair=own(s).filter(f=>f.race==='orc')
    if(pair.length!==2) return
    const d=gap(...pair)
    e.animosity=true
    if(d>12+eps) {
      e.notes.push('Orc animosity · the Boyz are more than 12″ apart. No tests.')
      return
    }
    // Roll both tests against the same starting position before any moves.
    const charges=[],jeers=[]
    const before=e.rolls.length
    for(const u of pair) {
      const v=pair.find(f=>f!==u)
      const exempt=engaged(u)?'already fighting':u.routing || u.pursuing?'routing or pursuing':
        nearEnemy(s,u)?'enemy within 12″':v.routing || v.pursuing || engaged(v)?'rival unavailable':''
      if(exempt) {
        e.notes.push(u.name+' · no animosity test ('+exempt+').')
        continue
      }
      const front=d<=2*u.m+eps && proj(u,v,u.a)+extent(v,u.a)>u.h/2+eps
      const unseen=!enemies(s,u).some(t=>visible(s,u,t))
      const roll=die(s),total=roll+Number(front)+Number(unseen)
      const mods=(front?' +1 rival in front and in reach':'')+(unseen?' +1 no enemy in sight':'')
      const attack=total>=7 && u.files>1 && !u.unformed && !u.evaded && visible(s,u,v) && canCharge(s,u,v)
      const result=total<=5?'pass':attack?'charge':total>=7?'cannot charge, exchange insults':'exchange insults'
      e.rolls.push({name:u.name+' · animosity '+total+' · '+result,rolls:[roll],pass:total<=5})
      e.notes.push(u.name+' against '+v.name+' at '+fmt(d)+' · D6 '+roll+' (no leader bonus)'+mods+' = '+total+' · '+result+'.')
      if(attack) charges.push(u)
      else if(total>=6) jeers.push(u)
    }
    if(charges.length) {
      const u=charges[0],v=pair.find(f=>f!==u)
      s.quarrel={charge:u.id,target:v.id}
      emit(e,{type:'animosity_charge',unit:u.id,target:v.id})
      u.done=v.done=true
      e.message=u.name+' must charge '+v.name+' when movement begins.'
      if(charges.length>1) e.notes.push('Both would charge. Resolve one charge in roster order.')
    } else if(jeers.length) {
      s.quarrel={jeers:jeers.map(f=>f.id)}
      for(const u of jeers) u.done=true
      for(const u of pair) u.noReserve=true
      emit(e,{type:'animosity_jeers',units:[...s.quarrel.jeers],involved:pair.map(f=>f.id),round:round(s)})
      e.message=jeers.map(f=>f.name).join(' and ')+' must approach their rivals. Neither unit can make a reserve move.'
    } else if(e.rolls.length>before) e.message='The Boyz pass their animosity tests.'
    if(e.message) e.notes.push(e.message)
  }

  // Choose the closest legal endpoint after a single simple turn or wheel
  // and a straight advance. Use the movement engine for terrain and obstacles.
  function approach(s,e,u,v) {
    const initial=gap(u,v)
    let best=u,d=initial
    const tryMove=(p,budget)=>{
      if(obstruction(s,p,1) || gap(p,v)<1-eps) return
      const run=budget>eps?travel(s,p,budget,'move',budget,1,null,[],v).pose:p
      const left=gap(run,v)
      if(left<d-eps) {best=run;d=left}
    }
    if(initial>1+eps) {
      tryMove(u,u.m)
      for(const angle of [90,-90,180]) {
        const p=size({...u,a:wrap(u.a+angle),files:angle===180?u.files:u.rows})
        tryMove(p,u.m)
      }
      for(let a=5;a<=90 && d>1+eps;a+=5) {
        for(const angle of [a,-a]) {
          const r=travel(s,u,angle,'wheel',u.m,1,null,[],v)
          tryMove(r.pose,u.m-r.used)
        }
      }
    }
    Object.assign(u,best)
    u.done=true
    e.notes.push(u.name+' approach '+v.name+' · '+fmt(initial)+' to '+fmt(d)+'. Both exchange insults and lose their reserve moves (p. 206).')
  }
  function move(s,e) {
    const q=s.quarrel
    if(!q) return
    delete s.quarrel
    e.animosity=true
    if(q.charge) {
      const u=unit(s,q.charge),v=unit(s,q.target)
      charge(s,u,v,e,false)
      s.brawl=[u.id,v.id]
      e.notes.push(e.message+' Animosity starts a fight between friendly units.')
    } else {
      for(const id of q.jeers) {
        const rival=own(s).find(f=>f.id!==id)
        if(!rival || rival.routing || engaged(rival)) {
          e.notes.push('The rival is no longer available. The compulsory approach stops.')
          return
        }
        approach(s,e,unit(s,id),rival)
      }
      e.message='The Boyz exchange insults. Neither can move in reserves.'
    }
  }

  function intervene(s,e) {
    if(!s.brawl) return
    const pair=s.brawl.map(id=>unit(s,id))
    if(pair.every(f=>f.n && !f.routing) && !pair.some(f=>nearEnemy(s,f))) return
    delete s.brawl
    if(s.pending?.kind==='expand' && pair.some(f=>f.id===s.pending.id)) s.pending=null
    disconnect(...pair)
    if(pair.some(f=>!f.n || f.routing)) return
    for(const f of pair) {
      f.interrupted=round(s)
      f.unformed=false
    }
    e.animosity=true
    e.notes.push('Dwarfs within 12″ end the brawl. Either Orc unit automatically routs if pushed back by the enemy this turn (p. 206).')
  }
  function fight(s) {
    if(!s.brawl) return
    const [id,target]=s.brawl
    s.pending={kind:'brawl',side:unit(s,id).side,id,target}
  }
  // Score by regiment, never change ownership. The ordinary combat engine
  // has already resolved blows, saves, casualties and rank bonuses.
  function settle(s,e,group,totals) {
    e.animosity=true
    const [a,b]=group
    emit(e,{type:'brawl_resolved',units:[a.id,b.id],totals:[...totals]})
    e.message='Animosity · '+a.name+' '+totals[0]+'–'+totals[1]+' '+b.name+'.'
    if(!a.n || !b.n) {
      for(const u of group) if(!u.n) e.message+=' '+u.name+' destroyed.'
      disconnect(a,b)
      delete s.brawl
      return
    }
    closeRanks(s,group)
    if(totals[0]===totals[1]) {
      e.message+=' Both keep fighting.'
    } else {
      const [winner,loser]=totals[0]>totals[1]?[a,b]:[b,a]
      if(test(s,e,winner,'halt animosity')) {
        const {d,a:direction}=env.advance(s,group,winner)
        Object.assign(loser,env.offset(loser,d,direction))
        disconnect(winner,loser)
        delete s.brawl
        if(s.side===winner.side) winner.noReserve=loser.noReserve=true
        e.message+=' '+winner.name+' halt. '+loser.name+' fall back '+fmt(d)+' without a rout test.'
      } else if(loser.unformed || loser.max-loser.n>=loser.max/4 && !test(s,e,loser,'rout')) {
        delete s.brawl
        loser.brawlRout=true
        e.message+=' '+loser.name+' rout and will pass their first eligible rally test.'
        breakUnits(s,e,[loser],true)
      } else {
        s.decisions=[]
        env.push(s,e,group,winner)
        env.nextDecision(s,e)
      }
    }
    for(const u of group) u.unformed=false
  }

  hooks.on('onTurnStart',startTurn)
  hooks.on('onMoveStart',move)
  hooks.on('onCombatPhaseStart',fight)
  hooks.on('onBreakUnits',intervene)
  hooks.on('onOrderResolved',intervene)
  registerDecision('brawl',{
    handle(s,e,cmd) {
      if(cmd.kind!=='fight') return 'Choose a response.'
      s.pending=null
      env.beginCombat(s,e,unit(s,cmd.id))
    },
    plan:(s,p)=>({kind:'fight',id:p.id})
  })

  return {startTurn,move,intervene,fight,settle}
}
if(typeof module!=='undefined') module.exports=createAnimosity
