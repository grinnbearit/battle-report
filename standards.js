// Regimental flags (pp. 77–78). Owner is permanent. A holder carries a trophy
// in a separate slot. Only the owner's own standardSlot earns a combat bonus.
function createStandards(env) {
  const {unit,centre,heroSlot,officer,opponents,engaged,PHASE,emit,hooks}=env
  // A lone hero may leave a destroyed regiment and join another, removing its unit ID.
  const flag=(s,id)=>s.standards.find(f=>f.owner===id)
  function carried(s,u) {
    return (s.standards||[]).filter(f=>f.holder===u.id)
  }
  const slot=(f,u)=>f.owner===u.id?u.standardSlot:f.slot
  function place(f,u,i) {
    f.holder=u.id
    if(f.owner===u.id) u.standardSlot=i
    else f.slot=i
  }
  function freeSlots(u) {
    if(!u.n || u.solo || u.engine || u.routing) return []
    return Array.from({length:u.n},(_,i)=>i).filter(i=>i!==heroSlot(u) && !(officer(u) && i===centre(u)))
  }
  function available(s,u,except) {
    const taken=carried(s,u).filter(f=>f!==except).map(f=>slot(f,u))
    return freeSlots(u).filter(i=>!taken.includes(i))
  }
  function deploy(s,regiments) {
    s.standards=[]
    for(const u of regiments) {
      const f={owner:u.id,name:u.name,side:u.side,holder:u.id}
      s.standards.push(f)
      place(f,u,centre(u)-1)
    }
  }
  function positions(s,u,f) {
    if(!f || f.holder!==u.id || u.side!==s.side || s.phase!==PHASE.CHARGE ||
       s.pending || s.winner!==null || engaged(u) || s.declarations.length || u.pursuing) return []
    return available(s,u).filter(i=>i!==slot(f,u))
  }
  function reposition(s,e,u,cmd) {
    const f=s.standards && flag(s,cmd.target)
    if(!u || !positions(s,u,f).includes(cmd.value)) return 'Choose a free trooper before declaring charges.'
    place(f,u,cmd.value)
    e.message=u.name+' move the '+f.name+' standard to rank '+(1+Math.floor(cmd.value/u.files))+'.'
  }
  function remove(f,u) {
    if(f.owner===u.id) delete u.standardSlot
    delete f.slot
    f.holder=null
  }
  function ground(s,e,f) {
    const owner=unit(s,f.owner)
    if(owner && !owner.solo) owner.standardLoss ||= 1
    e.notes.push(f.name+' standard left on the ground.'+(owner?.standardLoss?' −'+owner.standardLoss+' Leadership (p. 78).':''))
  }
  function give(s,e,f,u) {
    const owner=unit(s,f.owner)
    const spaces=u?available(s,u):[]
    if(!spaces.length) return ground(s,e,f)
    const friendly=u.side===f.side
    const i=u===owner?spaces[0]:spaces.at(-1)
    place(f,u,i)
    emit(e,{type:'standard_taken',owner:f.owner,name:f.name,by:u.id,friendly})
    if(owner && !owner.solo) {
      if(friendly) delete owner.standardLoss
      else owner.standardLoss=2
    }
    e.notes.push(u.name+(friendly?' recover ':' capture ')+f.name+' standard · '+
      (friendly?'no trophy points.':(owner?.standardLoss?'−2 Leadership for '+f.name+', ':'')+'50 points if held (pp. 78, 142).'))
  }
  // Re-seat surviving carriers after reforming, joining or losing troops.
  // Never silently turn an officer or a lone character into a bearer.
  function refresh(s,e,before) {
    if(!s.standards) return
    for(const u of s.units) {
      const held=carried(s,u)
      if(!held.length) continue
      const prev=before && unit(before,u.id)
      const free=freeSlots(u)
      held.sort((a,b)=>Number(b.owner===u.id)-Number(a.owner===u.id))
      for(const f of held) {
        const i=slot(f,u)
        const from=i??(prev?slot(f,prev):null)
        const front=from==null || from<(prev?.files??u.files)
        let next=free.includes(i) && (i<u.files)===front?i:
          front?free.findLast(j=>j<u.files):free.find(j=>j>=u.files)
        next??=free[0]
        if(next==null) {
          remove(f,u)
          ground(s,e,f)
        } else {
          place(f,u,next)
          free.splice(free.indexOf(next),1)
        }
      }
    }
  }
  function fallen(s,e,u,dead) {
    const losses=[]
    for(const f of carried(s,u)) if(dead.has(slot(f,u))) {
      losses.push({owner:f.owner,defender:u.id})
      emit(e,{type:'standard_fallen',owner:f.owner,holder:u.id})
      remove(f,u)
    }
    return losses
  }
  function rout(s,e,u,melee) {
    for(const f of carried(s,u)) {
      remove(f,u)
      const foe=melee && opponents(s,u).find(v=>available(s,v).length)
      give(s,e,f,foe)
    }
  }
  const trophyCount=(s,side)=>(s.standards||[]).filter(f=>f.side!==side &&
    (f.holder?unit(s,f.holder).side===side:f.awarded===side)).length
  function award(s,e) {
    if(!s.standards || s.winner===2) return
    for(const f of s.standards) if(!f.holder && f.awarded==null) {
      f.awarded=s.winner
      e.notes.push(env.sideNames(s)[s.winner]+' recover the abandoned '+f.name+' standard'+
        (f.side===s.winner?' (friendly).':' · +50 points after victory.'))
    }
  }

  hooks.on('afterOrder',refresh)

  return {flag,deploy,carried,slot,available,positions,reposition,refresh,fallen,ground,give,rout,trophyCount,award}
}
if(typeof module!=='undefined') module.exports=createStandards
