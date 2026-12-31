// Ordinary manoeuvres, movement costs, charge geometry, declarations and charge reactions.
function createMovement(env) {
  const {PHASE,sideNames,rad,eps,sin,cos,wrap,offset,bearing,proj,extent,unit,live,own,
    enemies,round,fmt,overlaps,gap,rough,speed,obstruction,size,led,engaged,connect,test,
    unform,edgeBases,canDefendBoth,emit,hooks,registerDecision}=env
  const remaining=u=>Math.max(0,u.m-u.spent)
  function wheel(u,angle,kind='wheel') {
    // One corner of the front rank stays fixed. Measure the opposite edge's arc.
    const sign=Math.sign(angle)*(kind==='backWheel'?-1:1)
    const radius=kind==='pivot'?0:sign*u.w/2
    const anchor=offset(offset(u,u.h/2),radius,u.a+90)
    const a=wrap(u.a+angle)
    return {...u,...offset(offset(anchor,-radius,a+90),-u.h/2,a),a}
  }
  // Sample the swept footprint, then bisect the last step at the stopping boundary.
  function travel(s,u,d,kind,budget,clearance,except=null,zones=[],rival=null) {
    const rotation=['wheel','backWheel','pivot'].includes(kind)
    const cost=rotation?Math.abs(d)*rad*u.w*(kind==='pivot'?.5:1):Math.abs(d)
    const multiplier=['back','backWheel','pivot'].includes(kind)?2:1
    const at=t=>rotation?wheel(u,d*t,kind):{...u,...offset(u,d*t)}
    let used=0,t=0,current=u,stop=''
    const blocked=p=>obstruction(s,p,clearance,except) ||
      (rival && gap(p,rival)<1-eps?'rival within 1″':'') ||
      (zones.some(zone=>overlaps(p,zone))?'protected 4″ zone':'')
    const steps=Math.max(1,Math.ceil(cost*24),rotation?Math.ceil(Math.abs(d)*1.5):1)
    for(let i=1;i<=steps;i++) {
      const rate=cost*multiplier*u.m/speed(current,s)
      const next=Math.min(i/steps,t+(budget-used)/rate)
      let p=at(next)
      stop=blocked(p)
      if(stop) {
        let low=t,high=next
        for(let j=0;j<16;j++) {
          const mid=(low+high)/2
          if(blocked(at(mid))) high=mid
          else low=mid
        }
        used+=(low-t)*rate
        current=at(low)
        t=low
        break
      }
      used+=(next-t)*rate
      current=p
      t=next
      if(used>=budget-eps) break
    }
    return {pose:current,used,stop,fraction:t,amount:t*d,distance:t*cost}
  }
  function manoeuvre(s,u,cmd,e) {
    if(u.solo && cmd.kind==='turn' && Number.isFinite(cmd.value)) {
      const a=wrap(u.a+cmd.value)
      if(obstruction(s,{...u,a},s.phase===PHASE.RESERVE?4:1)) return 'No room to turn.'
      u.a=a
      e.message=u.name+' turns freely.'
      return
    }
    if(u.solo && !['move','hold'].includes(cmd.kind)) return 'A lone character moves and turns freely.'
    const {kind,value}=cmd,complex=['back','backWheel','pivot'].includes(kind)
    const simple=['turn','reform','wheel'].includes(kind)
    const clearance=s.phase===PHASE.RESERVE?4:1
    if(kind==='hold') {u.done=true;e.message=u.name+' halt.';return}
    if(!Number.isFinite(value) || !value || !(complex || simple || kind==='move')) return 'Choose a valid order.'
    if((complex || simple) && (u.man>=3 || u.man>0 && (!led(u) || rough(u,s)))) return 'No further manoeuvres permitted.'
    if(complex && (u.man || !led(u) || u.files===1)) return 'A complex manoeuvre must be the first, with a leader and multiple files.'
    if(complex && kind!=='back' && u.spent>eps) return 'This wheel must be the only movement.'
    const original={...u}
    let p={...u},desc=''
    if(kind==='turn') {
      if(![-90,90,180].includes(value)) return 'Turn 90° or 180°.'
      if(Math.abs(value)===90) p.files=u.rows
      p.a=wrap(u.a+value)
      size(p)
      desc='turn '+(value===180?'about':value<0?'left':'right')
    } else if(kind==='reform') {
      if(rough(u,s)) return 'No frontage changes in woods.'
      if(!Number.isInteger(value) || Math.abs(value)>4 || u.files+value<2 || u.files+value>u.n) return 'Change frontage by up to four models.'
      p.files+=value
      size(p)
      Object.assign(p,offset(u,(u.h-p.h)/2))
      desc='form '+p.files+' files'
    } else {
      if(remaining(u)<eps) return 'Movement allowance spent.'
      if(['move','back'].includes(kind) && (value<0 || value>remaining(u)/(complex?2:1)+eps)) return 'Choose a shorter distance.'
      if(!['move','back'].includes(kind) && Math.abs(value)>180) return 'Wheel at most 180°.'
      const r=travel(s,u,kind==='back'?-value:value,kind,remaining(u),clearance)
      p=r.pose
      p.spent=u.spent+r.used
      if(s.phase===PHASE.RESERVE) p.reserveTravel=(u.reserveTravel||0)+r.distance
      if(r.stop || complex) p.done=true
      desc=(kind==='move'?'advance ':kind==='back'?'retire ':'wheel ')+
        (['move','back'].includes(kind)?fmt(Math.abs(r.amount)):Math.abs(r.amount).toFixed(1)+'° '+(value<0?'left':'right'))+
        (r.stop?' and halt at '+r.stop:'')
    }
    if(['turn','reform'].includes(kind)) {
      const error=obstruction(s,p,clearance)
      if(error) return 'Formation blocked by '+error+'.'
    }
    if(complex || simple) {
      if((complex || u.man) && !test(s,e,u,'manoeuvre')) {
        u.done=true
        if(complex) u.noReserve=true
        e.message=u.name+' fail to manoeuvre and halt.'
        return
      }
      p.man=complex?3:u.man+1
    }
    Object.assign(u,p)
    if(env.edition.weapons[u.weapon]?.stationary && (u.spent>eps || u.man)) {
      if(u.shifted!==round(s)) emit(e,{type:'stationary_shifted',unit:u.id,round:round(s)})
      u.shifted=round(s)
      e.notes.push(s.phase===PHASE.RESERVE?
        'Crossbows moved in reserves. No reaction fire next enemy turn (p. 87).':
        'Crossbows moved. No volley this turn or reaction fire next enemy turn (p. 87).')
    }
    if(Math.hypot(u.x-original.x,u.y-original.y)>.02) e.arrow=[original.x,original.y,u.x,u.y]
    e.message=u.name+' '+desc+'.'
    if(s.phase===PHASE.RESERVE && u.reserveTravel>6+eps) e.notes.push('Over 6″ in reserves. Enemy shooting suffers −1 next turn (p. 53).')
    e.notes.push(fmt(remaining(u))+' left · '+u.man+' of 3 manoeuvres used. See pp. 47–49.')
  }

  // Declarations are stored without checking the distance. The defender chooses a
  // response before the first charge moves. The shortest suitable wheel is automatic.
  function visible(s,u,v) {
    if(!u.solo && proj(u,v,u.a)<=0) return false
    const ray={...u,w:.005,h:Math.hypot(u.x-v.x,u.y-v.y),x:(u.x+v.x)/2,y:(u.y+v.y)/2,a:bearing(u,v)}
    return ![...env.terrainOf(s),...live(s)].some(t=>{
      if(t===u || t===v || !overlaps(ray,t)) return false
      if(t.type!=='wood') return true
      if(rough(u,s) && gap(u,v)<=2) return false
      const edge=offset(v,2,bearing(v,u))
      return !overlaps(t,v) || overlaps(t,{...edge,w:.01,h:.01,a:0})
    })
  }
  function targets(s,u) {
    if(u.engine || engaged(u)) return []
    return enemies(s,u).filter(v=>!v.routing && !v.pursuing && visible(s,u,v))
  }
  const edgeName=face=>Math.abs(face)===180?'rear':face?'flank':'front'
  // p. 59 diagrams. Check the whole wheel and advance, not just the start.
  function protectedZones(v,face) {
    if(!face) return []
    const rear=Math.abs(face)===180
    const front={...offset(v,v.h/2+2),a:v.a,w:v.w+(rear?8:0),h:4}
    if(!rear) return [front]
    return [front,...[-90,90].map(side=>({
      ...offset(v,v.w/2+2,v.a+side),a:v.a,w:4,h:v.h
    }))]
  }
  function faceOf(u,v) {
    // Which of v's edges is being approached? Protect the front and sides for 4″.
    const along=proj(v,u,v.a),across=proj(v,u,v.a+90)
    if(along>v.h/2 && Math.abs(across)<v.w/2+extent(u,v.a+90) && along-v.h/2-extent(u,v.a)<4) return 0
    if(Math.abs(across)>v.w/2 && Math.abs(along)<v.h/2+extent(u,v.a) && Math.abs(across)-v.w/2-extent(u,v.a+90)<4) return across>0?90:-90
    return wrap(90*Math.round(wrap(bearing(v,u)-v.a)/90))
  }
  function chargePath(u,v,s) {
    if(!u.m) return null
    if(v.solo && !engaged(v)) v={...v,a:bearing(v,u)}
    const face=v.solo && !engaged(v)?0:faceOf(u,v),normal=v.a+face,attack=wrap(normal+180)
    const sideWidth=extent(v,normal+90)*2,halfDepth=extent(v,normal)
    const zones=protectedZones(v,face)
    const limit=u.solo?180:2*u.m/u.w/rad
    let best=null
    for(let n=0;n<=Math.min(180,limit);n++) {
      for(const angle of n?[n,-n]:[0]) {
        const w=angle?(u.solo?{...u,a:wrap(u.a+angle)}:wheel(u,angle)):u
        const error=wrap(w.a-attack)
        if(Math.abs(error)>=85) continue
        const distance=(proj(v,w,normal)-halfDepth-u.h/2)/cos(error)
        if(distance< -eps) continue
        const dest={...w,...offset(w,Math.max(0,distance)),a:attack}
        const overlap=(sideWidth+u.w)/2-Math.abs(proj(v,dest,normal+90))
        if(overlap<.05 || zones.some(z=>overlaps(dest,z))) continue
        if(!edgeBases(v,dest,face).length) continue
        if(s && live(s).some(f=>f.id!==u.id && f.id!==v.id && overlaps(dest,f))) continue
        const cost=u.solo?0:Math.abs(angle)*rad*u.w
        const need=distance+cost
        const penalty=(Math.abs(error)>22.5?100:0)+Math.max(0,Math.min(sideWidth,u.w)-overlap)*.6+
          (need>2*u.m+eps?20:0)+cost
        if(!best || penalty<best.penalty) best={angle,face,dest,distance:Math.max(distance,0),error,need,penalty}
      }
      if(best?.penalty<eps) break
    }
    return best
  }
  function approach(s,u,v,e,evaded=false) {
    const r=evaded?null:chargePath(u,v,s)
    const face=r?.face??faceOf(u,v)
    const zones=evaded?[]:protectedZones(v,face)
    let budget=u.m*2,stop='',late=false
    if(r?.angle && u.solo) u.a=wrap(u.a+r.angle)
    else if(r?.angle) {
      const turn=travel(s,u,r.angle,'wheel',budget,0,null,zones)
      late=gap(u,v)<4 || gap(turn.pose,v)<4
      Object.assign(u,turn.pose)
      budget-=turn.used
      stop=turn.stop
      if(e) e.notes.push('Wheel '+r.angle+'° costs '+fmt(turn.used)+(late?' inside 4″. Charge bonus lost.':'.'))
    }
    let hit=false
    if(!stop) {
      const run=travel(s,u,r&&!evaded?r.distance:budget,'move',budget,0,r&&!evaded?v.id:null,zones)
      budget-=run.used
      Object.assign(u,run.pose)
      hit=!!r && !run.stop && run.fraction>=1-eps && !obstruction(s,r.dest,0,v.id)
    }
    return {r,face,zones,budget,stop,late,hit}
  }
  // Hatred checks use exactly the same path and terrain costs as a charge.
  // Only the scratch attacker moves. No contact, panic or dice in a preview.
  const canCharge=(s,u,v)=>gap(u,v)<=2*u.m+eps && approach(s,{...u},v).hit
  function charge(s,u,v,e,evaded) {
    u.chargedTurn=round(s)
    if(env.edition.weapons[u.weapon]?.stationary) emit(e,{type:'stationary_shifted',unit:u.id,round:round(s)})
    const initial={...u},pinned=Object.values(v.contacts).includes(0)
    u.done=true
    const {r,face,zones,budget,stop,late,hit}=approach(s,u,v,e,evaded)
    if(hit) {
      Object.assign(u,{x:r.dest.x,y:r.dest.y,a:r.dest.a,rounds:0})
      if(!engaged(v)) v.rounds=0
      if(v.solo && !engaged(v)) v.a=wrap(r.dest.a+180)
      connect(u,v,face)
      const short=Math.max(0,Math.abs(sin(r.error))*u.w/2-budget)
      const oblique=Math.abs(r.error)>22.5
      u.stragglers=short>eps?Math.min(u.files-1,Math.ceil(short/(u.base*Math.abs(sin(r.error))))):0
      u.unformed=oblique || !!u.stragglers
      u.charged=!late && !u.unformed
      if(u.unformed) e.notes.push(oblique?'Oblique impact beyond 22½°. Unformed.':'Incomplete alignment. '+u.stragglers+' straggle. Unformed.')
      if(face) e.notes.push(Math.abs(face)===180?'Rear attack. Shields ignored against this enemy.':'Flank attack. Only free models can turn to fight.')
    }
    if(!hit) {
      if(v.n && overlaps(u,v)) {
        const run=travel(s,initial,initial.m*2,'move',initial.m*2,0)
        Object.assign(u,run.pose)
      }
      if(stop || zones.length) e.notes.push('Charge blocked or short. Flank and rear routes must avoid the protected 4″ zones (p. 59).')
      unform(s,u)
      e.message=u.name+' fail the charge and become unformed.'
      e.notes.push('Halt until the end of their next movement phase. Losing the first round breaks them automatically (p. 60).')
    } else {
      e.message=u.name+' charge '+v.name+' in the '+edgeName(face)+'.'
      if(pinned && face) {
        if(Math.abs(r.error)>22.5) e.notes.push('Oblique impact. No flank panic test (p. 73).')
        else if(canDefendBoth(s,v,u)) e.notes.push('Warhorses can stomp sideways or behind while riders defend the front. No panic test (p. 73).')
        else {
          const held=test(s,e,v,'panic','cl')
          e.message+=held?' Panic passed.':' Panic! '+v.name+' rout.'
          if(!held) env.breakUnits(s,e,[v])
        }
      }
    }
    e.notes.push('Charge allowance '+fmt(initial.m*2)+' · spent '+fmt(initial.m*2-budget)+'.')
    e.arrow=[initial.x,initial.y,u.x,u.y]
  }
  function startMoves(s,e) {
    s.phase=PHASE.MOVE
    for(const u of own(s)) {
      u.done=!!(u.done || engaged(u) || u.unformed || u.routing || u.pursuing)
      u.spent=u.man=0
      if(u.routing && u.broke<round(s)) {
        const chasers=live(s).filter(f=>f.pursuing===u.id)
        env.flee(s,u,chasers.length?u.a:env.nearestEdge(u,s),e,chasers)
      }
    }
    hooks.run('onMoveStart',s,e)
    e.message ||= sideNames(s)[s.side]+' begin movement.'
  }
  function nextDeclaration(s,e) {
    while(s.declarations.length) {
      const target=unit(s,s.declarations[0].target)
      if(target.n && !target.routing && !target.evaded) break
      const attacker=unit(s,s.declarations.shift().id)
      charge(s,attacker,target,e,true)
    }
    const d=s.declarations[0]
    if(!d) {s.pending=null;startMoves(s,e);return}
    s.pending={kind:'response',id:d.target,target:d.id,side:1-s.side}
    const target=unit(s,d.target),attacker=unit(s,d.id)
    const block=reactionBlockReason(s,target,attacker)
    if(block) emit(e,{type:'reaction_blocked',unit:target.id,attacker:attacker.id,reason:block,round:round(s)-1})
    e.message ||= attacker.name+' declare against '+target.name+'.'
  }
  function respond(s,cmd,e) {
    const d=s.declarations.shift(),u=unit(s,d.id),v=unit(s,d.target)
    const evaded=cmd.kind==='evade'
    if(cmd.kind==='spike') {
      const error=env.artillery.spike(s,e,v)
      if(error) return error
    }
    if(evaded) {
      if(engaged(v)) return 'An engaged regiment cannot run from a new charge.'
      if(v.unformed) return 'An unformed unit must stand.'
      env.artillery.abandon(s,e,v)
      if(test(s,e,v,'evade')) v.evaded=true
      else {
        v.routing=true
        v.broke=round(s)
        emit(e,{type:'unit_routed',unit:v.id,side:v.side})
        env.standards.rout(s,e,v,false)
      }
      env.flee(s,v,bearing(u,v),e)
    }
    s.pending=null
    if(evaded && !d.redirected && led(u) && u.man<3) {
      const choices=targets(s,u).filter(t=>{
        if(t===v || t.evaded) return false
        const path=chargePath(u,t,s)
        return path && path.need<=u.m*2+eps
      }).map(t=>t.id)
      if(choices.length) {
        s.pending={kind:'redirect',id:u.id,target:v.id,side:u.side,choices}
        e.message=v.name+(v.routing?' rout.':' run away.')+' '+u.name+' can redirect.'
        return
      }
    }
    if(cmd.kind==='fire') {
      const error=fireRestriction(s,v,u)
      if(error) return error
      v.reacted=round(s)
      if(test(s,e,v,'stand and shoot')) {
        v.firedAtCharge=round(s)
        if(v.engine) {
          const error=env.artillery.fire(s,e,v,{x:u.x,y:u.y,risk:cmd.risk})
          if(error) return error
        } else env.volley(s,e,v,u,true)
      } else e.message=v.name+' fail to fire and stand.'
    }
    const fireMessage=e.message
    if(u.n && !u.routing) {
      charge(s,u,v,e,evaded || !v.n || v.routing)
      if(fireMessage) e.message=fireMessage+' '+e.message
    }
    if(!s.pending) nextDeclaration(s,e)
  }
  // p. 59. A new target receives its own reaction. The old declaration
  // remains spent if the charger fails the Leadership test.
  function redirect(s,e,cmd) {
    const {id,target,choices}=s.pending
    const u=unit(s,id)
    if(cmd.kind==='redirect' && !choices.includes(cmd.target)) return 'Choose an available redirect target.'
    s.pending=null
    if(cmd.kind==='redirect' && test(s,e,u,'redirect')) {
      s.declarations.unshift({id,target:cmd.target,redirected:true})
      e.message=u.name+' redirect towards '+unit(s,cmd.target).name+'.'
    } else charge(s,u,unit(s,target),e,true)
    nextDeclaration(s,e)
  }
  function reactionRestriction(s,u,v) {
    if(!(u?.range || u?.engine) || !v?.n || u.unformed || engaged(u)) return 'This unit cannot fire at chargers.'
    if(u.reacted===round(s)) return 'Already attempted reaction fire this turn.'
    if(gap(u,v)<=v.m+eps) return 'Too close. Chargers started within half their charge allowance.'
    return ''
  }
  // A previous shot or move matters only after the general reaction checks.
  function reactionBlockReason(s,u,v) {
    return reactionRestriction(s,u,v) || u.engine?null:env.missileBlock(s,u)
  }
  function fireRestriction(s,u,v) {
    const blocked=reactionRestriction(s,u,v)
    if(blocked) return blocked
    if(u.engine) return env.artillery.blocked(s,u) || env.artillery.aim(s,u,v).error || ''
    const restriction=env.missileRestriction(s,u)
    if(restriction) return restriction
    if(v.solo && !env.shots(s,u,v).some(l=>!l.sheltered || l.d<=u.range/2+eps)) return 'No eligible shot at the character.'
    if(!env.shots(s,u,v).length) return 'No clear shot in the forward arc. Turning prevents fire.'
    return ''
  }

  registerDecision('response',{
    handle:(s,e,cmd)=>['stand','evade','fire','spike'].includes(cmd.kind)?respond(s,cmd,e):'Choose a response.',
    plan(s,p) {
      const defender=unit(s,p.id),charger=unit(s,p.target)
      const stand=fireRestriction(s,defender,charger) || defender.engine && env.artillery.aim(s,defender,charger).risk
      return {id:p.id,kind:stand?'stand':'fire'}
    }
  })
  registerDecision('redirect',{
    handle:(s,e,cmd)=>['redirect','continue'].includes(cmd.kind)?redirect(s,e,cmd):'Choose a response.',
    plan:(s,p)=>({kind:'redirect',id:p.id,target:p.choices[0]})
  })

  return {remaining,wheel,travel,manoeuvre,visible,targets,edgeName,protectedZones,faceOf,chargePath,canCharge,
    charge,startMoves,nextDeclaration,respond,redirect,fireRestriction,reactionBlockReason}
}
if(typeof module!=='undefined') module.exports=createMovement
