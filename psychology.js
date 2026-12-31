// Warhammer Fantasy Battle Third Edition, pp. 71–73, 213, 293, 296.
function createPsychology({edition,PHASE,unit,ready,targets,canCharge,shots,enemies,opponents,
  friendlyFire,gap,eps,test,emit,hooks,registerDecision,pushContinuation}) {
  function hates(s,u,v) {
    if(!s.hatred || !u || !v || u.side===v.side) return false
    const family=edition.race(u.race)?.hates
    return !!family && family===edition.race(v.race)?.family
  }

  // Check reach only after committing to end declarations or shooting.
  // Voluntary orders against the Boyz keep their chosen targets. Only a
  // failed test forces the closest eligible enemy, with a choice on ties.
  function nearest(s,u,charge) {
    const eligible=(charge?targets(s,u):enemies(s,u)).filter(v=>hates(s,u,v) &&
      (charge?canCharge(s,u,v):shots(s,u,v).some(l=>l.d<=u.range+eps)))
    const distances=eligible.map(v=>gap(u,v)),min=Math.min(...distances)
    return eligible.filter((v,i)=>distances[i]<=min+eps)
  }

  function check(s,e,after) {
    const charge=s.phase===PHASE.CHARGE
    if(!s.hatred || !(charge || s.phase===PHASE.SHOOT)) return false
    // Resolve in roster order. Continue after the previous compulsory order
    // so a reload cannot repeat a passed test or reuse a stale shot target.
    const first=after?s.units.indexOf(after)+1:0
    for(const u of s.units.slice(first)) {
      if(!ready(s,u) || !edition.race(u.race)?.hates) continue
      const options=nearest(s,u,charge)
      if(!options.length) continue
      const action=charge?'charge':'shoot'
      e.hatred=true
      if(test(s,e,u,'Cool to resist hatred ('+action+')','cl')) {
        if(!charge) u.done=true
        e.notes.push(u.name+(charge?' hold their ground.':' hold fire.'))
        continue
      }
      s.pending={kind:'hatred',side:u.side,id:u.id,choices:options.map(v=>v.id)}
      e.id??=u.id
      emit(e,{type:'hatred_compelled',unit:u.id,action,choices:options.map(v=>v.id)})
      const message=u.name+' must '+(charge?'charge ':'shoot at ')+options.map(v=>v.name).join(' or ')+' (p. 72).'
      e.notes.push(message)
      e.message=[e.message,message].filter(Boolean).join(' ')
      return true
    }
    return false
  }

  function hitBonus(s,e,u,v) {
    if(!hates(s,u,v)) return 0
    e.hatred=true
    e.notes.push(u.name+' · hatred of '+v.name+' gives +1 to hit in melee (p. 72).')
    return 1
  }
  function routBonus(s,e,u) {
    // Bolt Pass has no mixed enemy formations.
    const foes=opponents(s,u)
    if(!foes.length || !foes.every(v=>hates(s,u,v))) return 0
    e.hatred=true
    e.notes.push(u.name+' · +1 Leadership against rout after losing to a hated enemy (p. 73).')
    return 1
  }

  hooks.on('beforeEndPhase',check)
  hooks.on('onHitBonus',hitBonus)
  hooks.on('onRoutBonus',routBonus)
  registerDecision('hatred',{
    narrow(s,e,cmd) {
      const {kind,id,target}=cmd,order=s.phase===PHASE.CHARGE?'declare':'shoot'
      if(id!==s.pending.id || kind!==order || !s.pending.choices.includes(target) || cmd.aimHero)
        return 'Hatred requires the nearest eligible enemy.'
      const u=unit(s,id),v=unit(s,target)
      e.hatred=true
      emit(e,{type:'hatred_order',unit:id,order,target})
      e.notes.push(u.name+' must '+(order==='shoot'?'shoot at ':'charge ')+v.name+' because of hatred (p. 72).')
      pushContinuation(s,{kind:'endPhase',after:id})
    },
    plan(s,p) {
      const target=p.choices.find(id=>!friendlyFire(s,unit(s,id)))||p.choices[0]
      return s.phase===PHASE.CHARGE?{kind:'declare',id:p.id,target}:
        {kind:'shoot',id:p.id,target,risk:friendlyFire(s,unit(s,target))}
    }
  })

  return {hates,check,hitBonus,routBonus}
}
if(typeof module!=='undefined') module.exports=createPsychology
