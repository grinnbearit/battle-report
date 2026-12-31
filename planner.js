// Deterministic computer orders. Speculative moves go through the same play boundary as user input.
function createPlanner({PHASE,eps,wrap,bearing,unit,own,enemies,round,gap,heroOrders,joinPath,friendlyFire,
  ready,remaining,targets,chargePath,shots,shotTargets,fireRestriction,play,magic,
  artillery}) {
  function plan(s) {
    const p=s.pending
    if(p?.kind==='hatred') {
      const target=p.choices.find(id=>!friendlyFire(s,unit(s,id)))||p.choices[0]
      return s.phase===PHASE.CHARGE?{kind:'declare',id:p.id,target}:
        {kind:'shoot',id:p.id,target,risk:friendlyFire(s,unit(s,target))}
    }
    if(p?.kind==='targetFlag') return {kind:'targetFlag',id:p.id,value:p.max}
    if(p?.kind==='capture') return {kind:'capture',id:p.id,target:p.choices[0]}
    if(p?.kind==='flagFight' || p?.kind==='brawl') return {kind:'fight',id:p.id}
    if(s.pending?.kind==='augment') return {kind:'augment',id:s.pending.id,value:Math.min(1,unit(s,s.pending.id).hero.mp)}
    if(s.pending?.kind==='battleMagic') return magic.plan(s,unit(s,s.pending.id),s.pending.result)
    if(!s.pending && s.phase===PHASE.MAGIC) {
      const u=magic.caster(s)
      return u?magic.plan(s,u):{kind:'end'}
    }
    if(s.pending?.kind==='challenge') {
      const {id,from,personal,choices}=s.pending
      const v=choices[0]
      const issue=personal || from.role==='hero' && (!unit(s,v.id).hero || v.role==='hero')
      return issue?{kind:'challenge',id,target:v.id}:{kind:'pass',id}
    }
    if(s.pending?.kind==='answer') return {id:s.pending.id,kind:s.pending.substitute && s.pending.from.role==='hero'?'defend':'accept'}
    if(s.pending?.kind==='redirect') return {kind:'redirect',id:s.pending.id,target:s.pending.choices[0]}
    if(s.pending?.kind==='response') {
      const {id,target}=s.pending
      const defender=unit(s,id),charger=unit(s,target)
      const stand=fireRestriction(s,defender,charger) || defender.engine && artillery.aim(s,defender,charger).risk
      return {id,kind:stand?'stand':'fire'}
    }
    if(s.pending) return {id:s.pending.id,kind:{pursuit:'pursue',expand:'keep'}[s.pending.kind]}
    if(s.phase===PHASE.CHARGE && !s.declarations.length) {
      const host=own(s).find(f=>heroOrders(s,f).includes('lead'))
      if(host) return {kind:'lead',id:host.id}
    }
    const u=own(s).find(f=>ready(s,f))
    if(!u) return {kind:'end'}
    const id=u.id
    if(s.phase===PHASE.SHOOT) {
      for(const f of own(s).filter(f=>ready(s,f))) {
        if(f.engine) {
          const shot=artillery.plan(s,f)
          if(shot) return shot
          continue
        }
        const v=shotTargets(s,f).filter(t=>!friendlyFire(s,t) && !t.routing && shots(s,f,t).some(l=>l.d<=f.range))
          .sort((a,b)=>gap(f,a)-gap(f,b))[0]
        if(v) return {kind:'shoot',id:f.id,target:v.id}
      }
      return {kind:'end'}
    }
    if(s.phase===PHASE.CHARGE) {
      for(const f of own(s).filter(f=>ready(s,f))) {
        if(f.range) continue
        for(const v of targets(s,f).sort((a,b)=>gap(f,a)-gap(f,b))) {
          const route=chargePath(f,v,s)
          if(route && route.need<=2*f.m+eps) return {kind:'declare',id:f.id,target:v.id}
        }
      }
      return {kind:'end'}
    }
    if(s.phase===PHASE.COMBAT) return {kind:'fight',id}
    const target=enemies(s,u).filter(f=>!f.routing&&!f.pursuing).sort((a,b)=>gap(u,a)-gap(u,b))[0]
    if(u.engine) {
      if(!u.disabled && !artillery.plan(s,u) && target && u.shifted!==round(s)) {
        const turn={kind:'turn',id,value:wrap(bearing(u,target)-u.a)}
        if(Math.abs(turn.value)>45 && !play(s,turn).error) return turn
      }
      return {kind:'hold',id}
    }
    if(u.solo) {
      const ally=own(s).find(f=>joinPath(s,u,f))
      if(ally) return {kind:'join',id,target:ally.id}
      if(!target || u.spent>0) return {kind:'hold',id}
      const a=wrap(bearing(u,target)-u.a)
      const turn={kind:'turn',id,value:a}
      if(Math.abs(a)>1 && !play(s,turn).error) return turn
      return {kind:'move',id,value:remaining(u)}
    }
    if(!target || remaining(u)<.05 || u.man>=2) return {kind:'hold',id}
    if(u.range && shotTargets(s,u).some(t=>!friendlyFire(s,t) && gap(u,t)<=u.range)) return {kind:'hold',id}
    const angle=wrap(bearing(u,target)-u.a)
    if(!u.man && Math.abs(angle)>12) {
      const cmd=Math.abs(angle)>75?{kind:'turn',id,value:Math.abs(angle)>140?180:Math.sign(angle)*90}:
        {kind:'wheel',id,value:angle}
      if(!play(s,cmd).error) return cmd
    }
    return {kind:'move',id,value:remaining(u)}
  }
  return {plan}
}
if(typeof module!=='undefined') module.exports=createPlanner
