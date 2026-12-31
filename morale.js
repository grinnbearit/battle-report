// Rout, panic, fleeing, free hacks, pursuit and rallying (pp. 66–73).
function createMorale(env) {
  const {eps,wrap,offset,overlaps,gap,off,speed,obstruction,
    unit,live,own,enemies,round,fmt,engaged,opponents,disconnect,test,unform,
    emit,casualties,nextDecision,heroSlot,heroProfile,loseHero,profile,allocations,hooks,registerDecision}=env

  function clearPursuit(s,broken) {
    for(const f of live(s)) if(f.pursuing) {
      const target=unit(s,f.pursuing)
      if(broken.includes(f) || !target.n || gap(f,target)>.001) {
        f.pursuing=null
        if(!broken.includes(f)) unform(s,f)
      }
    }
  }
  const nearestEdge=(u,s)=>{
    const {width:w,height:h}=env.boardOf(s)
    return [u.y,w-u.x,h-u.y,u.x].map((d,i)=>({d,a:i*90})).sort((a,b)=>a.d-b.d)[0].a
  }
  function flee(s,u,a,e,pursuers=[],secondHack) {
    if(u.side===s.side && env.edition.weapons[u.weapon]?.stationary && u.shifted!==round(s)) {
      u.shifted=round(s)
      emit(e,{type:'stationary_shifted',unit:u.id,round:round(s)})
    }
    const origin={...u}
    u.a=wrap(a)
    let distance=0,spent=0
    while(spent<2*u.m-eps) {
      const d=Math.min(.05,(2*u.m-spent)*speed(u,s)/u.m)
      spent+=d*u.m/speed(u,s)
      distance+=d
      Object.assign(u,offset(origin,distance,a))
      if(off(u,s)) break
    }
    // Routers can pass through friends, but cannot finish on top of them.
    // When the straight lane ends inside a formation try a clear lane alongside.
    if(!off(u,s) && obstruction(s,u)) {
      let free=null
      for(let d=.1;d<=distance && !free;d+=.1) {
        for(const sign of [-1,1]) {
          const p={...u,...offset(u,d*sign,a+90)}
          if(!obstruction(s,p)) {free=p;break}
        }
      }
      for(let angle=5;angle<=180 && !free;angle+=5) {
        for(const sign of [-1,1]) {
          const dir=a+sign*angle
          const p={...u,...offset(origin,distance,dir),a:wrap(dir)}
          if(!obstruction(s,p)) {free=p;break}
        }
      }
      if(free) Object.assign(u,free)
    }
    const leaving=off(u,s)
    e.notes.push(u.name+' flee '+fmt(distance)+'.')
    // Advance the pursuers together, checking the swept footprints. If one
    // halts at the board edge it becomes an obstruction to the others.
    for(let step=0;step<distance-eps;step+=.05) {
      const moves=new Map()
      for(const f of pursuers) {
        if(!f.pursuing) continue
        const d=Math.min(.05,distance-step,2*f.m-step)
        if(d>eps) moves.set(f,{...f,...offset(f,d,a)})
      }
      let changed
      do {
        changed=false
        for(const [f,p] of moves) {
          if(off(p,s) || (!leaving && overlaps(u,p)) || env.terrainOf(s).some(t=>t.type==='ruin' && overlaps(t,p)) ||
             live(s).some(t=>t!==u && t!==f && overlaps(moves.get(t)??t,p))) {
            moves.delete(f)
            f.pursuing=null
            unform(s,f)
            changed=true
          }
        }
      } while(changed)
      if(!moves.size) break
      for(const [f,p] of moves) Object.assign(f,p)
    }
    if(secondHack) secondHack()
    for(const f of pursuers) {
      if(leaving || !u.n || gap(f,u)>.001 || overlaps(f,u)) {
        f.pursuing=null
        unform(s,f)
      }
    }
    if(leaving && u.n) {
      u.n=0
      emit(e,{type:'unit_destroyed',unit:u.id,side:u.side,fled:true})
      e.notes.push(u.name+' leave the field.')
    }
  }
  function nearbyPanic(s,e) {
    // Resolve turn-start panic together so a second rout cannot overwrite
    // the pursuit decisions from the first one.
    const routers=own(s).filter(u=>u.routing)
    const broken=own(s).filter(v=>!v.routing && !v.pursuing && routers.some(u=>gap(u,v)<=4) &&
      !test(s,e,v,'panic','cl'))
    if(broken.length) breakUnits(s,e,broken)
  }
  function breakUnits(s,e,broken,melee=false) {
    if(!broken.length) return
    // Test nearby troops at the original position, before any flight (p. 73).
    const mark=u=>{
      env.artillery.abandon(s,e,u)
      u.routing=true
      u.broke=round(s)
      u.done=true
      emit(e,{type:'unit_routed',unit:u.id,side:u.side})
    }
    broken.forEach(mark)
    hooks.run('onBreakUnits',s,e,broken,melee)
    for(const u of broken) {
      if(!engaged(u) || u.brawlRout) continue
      for(const friend of own(s,u.side)) {
        if(friend.routing || friend.pursuing || gap(u,friend)>12) continue
        if(!test(s,e,friend,'panic','cl',friend.n>=4*u.n?1:0)) {
          mark(friend)
          broken.push(friend)
        }
      }
    }

    if(s.standards) for(const u of broken) env.standards.rout(s,e,u,melee && engaged(u))
    // Snapshot all contacts before removing any. A model may make only one
    // free hack when two neighbours break together.
    const attacks=new Map(live(s).map(u=>[u.id,allocations(s,u)]))
    const routes=[]
    for(const v of broken) {
      const foes=opponents(s,v).sort((a,b)=>Math.abs(v.contacts[a.id])-Math.abs(v.contacts[b.id]))
      const direction=foes.length?wrap(v.a+v.contacts[foes[0].id]+180):nearestEdge(v,s)
      const route={id:v.id,direction,chasing:[],choices:[]}
      for(const u of foes) {
        const g=attacks.get(u.id).find(g=>g.id===v.id)
        const hero=g.bases.slice(0,g.front).includes(heroSlot(u))
        const standAside=v.brawlRout && u.leader && g.bases.slice(0,g.front).includes(env.centre(u))
        const count=g.front-Number(standAside || hero && u.refusedHack===round(s)),mounts=g.mountBases.length
        disconnect(u,v)
        u.done=true
        if(u.routing) continue
        if(engaged(u)) {
          freeHack(s,e,u,v,count,mounts,false,hero)
          e.notes.push(u.name+' stay in contact with '+opponents(s,u).map(f=>f.name).join(' and ')+'. No pursuit (p. 70).')
        } else if(u.engine) {
          freeHack(s,e,u,v,count,mounts,false,hero)
          e.notes.push(u.name+' crew stay with their engine.')
        } else if(v.n) route.choices.push({id:u.id,count,mounts,hero})
      }
      if(v.n) routes.push(route)
    }
    s.routes=routes
    advanceRoutes(s,e)
  }
  function freeHack(s,e,u,v,count,mounts=0,second=false,inContact=!u.hero?.rear) {
    if(u.hero?.wizard) u.hero.active=round(s)
    const hero=u.hero && count && inContact && u.refusedHack!==round(s)
    const defender=v.solo?{...v,n:v.hero.w}:v
    const extra=hero?env.strike(s,e,u,defender,u.hero.attacks,true,{attack:heroProfile(u)}):0
    const riders=env.strike(s,e,u,defender,count-Number(!!hero),true)
    const animals=mounts?env.strike(s,e,u,defender,mounts,true,{attack:profile(u,v,true,true)}):0
    const loss=riders+animals+extra
    let slain=Math.min(v.n-Number(!!v.hero),loss)
    if(v.solo) {
      if(loss) env.magic.wounded(s,v,true)
      v.hero.w=Math.max(0,v.hero.w-loss)
      if(!v.hero.w) {loseHero(s,v,e);slain=1}
    }
    casualties(v,slain,e)
    e.notes.push(u.name+' · '+(second?'second ':'')+'free hack against '+v.name+', '+(count+mounts+(hero?u.hero.attacks-1:0))+' automatic hits, '+slain+' slain.')
  }
  function advanceRoutes(s,e) {
    while(s.routes.length) {
      const route=s.routes[0],v=unit(s,route.id)
      if(route.choices.length) {
        const f=unit(s,route.choices[0].id)
        s.pending={kind:'pursuit',id:f.id,target:v.id,side:f.side}
        return
      }
      s.routes.shift()
      const chasers=route.chasing.map(c=>unit(s,c.id))
      if(!v.n) continue
      for(const f of chasers) f.pursuing=v.id
      flee(s,v,route.direction,e,chasers,()=>{
        for(const {id,count,mounts,hero} of route.chasing) {
          if(!v.n) break
          const f=unit(s,id)
          freeHack(s,e,f,v,count,mounts,true,hero)
        }
      })
    }
    delete s.routes
  }
  function pursuit(s,e,kind) {
    if(env.psychology.hates(s,unit(s,s.pending.id),unit(s,s.pending.target))) {
      if(kind!=='pursue') return 'Hatred makes pursuit compulsory.'
      e.hatred=true
      emit(e,{type:'hatred_pursuit',unit:s.pending.id,target:s.pending.target})
      e.notes.push('Hatred compels pursuit without a Leadership test (p. 73).')
    }
    const route=s.routes[0],choice=route.choices.shift()
    const u=unit(s,choice.id),v=unit(s,route.id)
    const chase=kind==='pursue' || !test(s,e,u,'restrain pursuit')
    freeHack(s,e,u,v,choice.count,choice.mounts,false,choice.hero)
    if(!v.n) route.choices=[]
    if(chase) route.chasing.push(choice)
    e.message=u.name+(chase?' pursue ':' decline pursuit of ')+v.name+'.'
    s.pending=null
    advanceRoutes(s,e)
    if(!s.pending) nextDecision(s,e)
  }
  function rally(s,e) {
    for(const u of own(s).filter(v=>v.routing)) {
      const support=own(s).filter(f=>f!==u && !f.routing && f.n>=5)
      const closest=Math.min(...enemies(s,u).map(v=>gap(u,v)))
      if(u.broke===round(s) || u.n<u.max/4 || !support.some(f=>gap(u,f)<closest) ||
        live(s).some(v=>v.pursuing===u.id)) {
        e.notes.push(u.name+' cannot rally this turn (p. 68).')
      } else if(u.brawlRout || test(s,e,u,'rally')) {
        if(u.brawlRout) {
          e.animosity=true
          e.notes.push(u.name+' rally automatically after an animosity rout (p. 206).')
          delete u.brawlRout
        }
        u.routing=false
        u.rallied=s.turn
        u.a=wrap(u.a+180)
        emit(e,{type:'unit_rallied',unit:u.id,side:u.side})
        if(env.edition.weapons[u.weapon]?.stationary && u.shifted!==round(s)) {
          u.shifted=round(s)
          emit(e,{type:'stationary_shifted',unit:u.id,round:round(s)})
        }
        e.notes.push(u.name+' re-form facing the enemy.')
      }
    }
  }

  registerDecision('pursuit',{
    handle:(s,e,cmd)=>['pursue','restrain'].includes(cmd.kind)?pursuit(s,e,cmd.kind):'Choose a response.',
    plan:(s,p)=>({id:p.id,kind:'pursue'})
  })

  return {clearPursuit,nearestEdge,flee,nearbyPanic,breakUnits,freeHack,advanceRoutes,pursuit,rally}
}
if(typeof module!=='undefined') module.exports=createMorale
