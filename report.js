// Read structured domain events emitted by the engine. Older saved snapshots
// without entry.events fall back to a small legacy adapter.
function createReport(B) {
  const P=B.PHASE
  // An end order belongs to the phase it opens. Other orders (including
  // reactions and pursuit) belong to the player who made the decision.
  function side({entry,state}) {
    return entry.kind==='end'?state.side:entry.side??B.unit(state,entry.id)?.side??state.side
  }

  // Reconstruct domain events for historical saves recorded before entry.events existed.
  function deriveLegacyEvents(before,s,e,actor) {
    const out=[],q=s.quarrel,p=s.pending
    if(q && !before.quarrel) {
      if(q.jeers) out.push({type:'animosity_jeers',units:q.jeers,round:B.round(s),
        involved:s.units.filter(u=>u.side===s.side && u.race==='orc' && u.noReserve).map(u=>u.id)})
      else if(q.charge) out.push({type:'animosity_charge',unit:q.charge,target:q.target})
    }
    if(before.phase!==P.RESERVE && s.phase===P.RESERVE)
      out.push({type:'phase_entered',phase:P.RESERVE,side:s.side,round:B.round(s)})
    if(before.pending?.kind==='hatred' && e.id===before.pending.id)
      out.push({type:'hatred_order',unit:e.id,order:e.kind,target:e.target})
    if(p?.kind==='hatred' && (before.pending?.kind!=='hatred' || before.pending.id!==p.id))
      out.push({type:'hatred_compelled',unit:p.id,action:s.phase===P.CHARGE?'charge':'shoot',choices:p.choices})
    if(e.kind==='pursue' && e.hatred)
      out.push({type:'hatred_pursuit',unit:e.id,target:before.pending?.target})
    if(e.kind==='fight' && before.pending?.kind==='brawl')
      out.push({type:'brawl_resolved'})
    else if(e.kind==='fight') {
      const u=B.unit(before,e.id)
      out.push({type:'melee_started',unit:e.id,opponents:u?B.opponents(before,u).map(v=>v.id):[]})
    }
    let losses=0
    for(const u of s.units) {
      const old=B.unit(before,u.id)
      if(!old?.n) continue
      if(u.side!==actor) losses+=Math.max(0,old.n-u.n)
      if(B.edition.weapons[u.weapon]?.stationary) {
        if(u.lastShot!==old.lastShot) out.push({type:'stationary_fired',unit:u.id,round:B.round(s)})
        else if(u.shifted!==old.shifted || u.chargedTurn!==old.chargedTurn) out.push({type:'stationary_shifted',unit:u.id,round:B.round(s)})
        if(p?.kind==='response' && p.id===u.id) {
          const reason=B.reactionBlockReason(s,u,B.unit(s,p.target))
          if(reason) out.push({type:'reaction_blocked',unit:u.id,attacker:p.target,reason,round:B.round(s)-1})
        }
      }
      if(!u.n) out.push({type:'unit_destroyed',unit:u.id,side:u.side})
      else if(!old.routing && u.routing) out.push({type:'unit_routed',unit:u.id,side:u.side})
      else if(old.routing && !u.routing && u.rallied===s.turn) out.push({type:'unit_rallied',unit:u.id,side:u.side})
      else if(!old.disabled && u.disabled) out.push({type:'engine_disabled',unit:u.id,engine:u.engine,reason:u.disabled})
    }
    for(const k of [0,1]) if(s.slain?.[k] && !before.slain?.[k]) out.push({type:'general_slain',side:k})
    for(const f of s.standards||[]) {
      const old=before.standards?.find(a=>a.owner===f.owner)
      if(old && f.holder && old.holder!==f.holder)
        out.push({type:'standard_taken',owner:f.owner,name:f.name,by:f.holder,friendly:B.unit(s,f.holder)?.side===f.side})
    }
    if(['shoot','fire','bombard'].includes(e.kind)) {
      const shooter=B.unit(before,e.id)
      if(shooter) out.push({type:'ranged_attack',unit:shooter.id,side:actor,weapon:shooter.weapon,engine:e.engine||shooter.engine,losses})
    }
    return out
  }

  /** @param {{state: BattleState, entry: LogEntry}[]} records */
  function summarize(records) {
    const pointsByIndex=new Map(),links=new Map(),volleys=new Map(),crossbows=new Map(),routOf=new Map()
    let firstFight=null,brawls=0,insults=null,forcedCharge=null,compulsion=null
    function link(i,to,label,topic) {
      if(!links.has(i)) links.set(i,[])
      links.get(i).push({to,label,topic})
    }
    // Several effects can share one replay position, e.g. a rout and
    // a captured standard. Give that position one jump in the summary.
    function add(i,title,text,topic) {
      const point=pointsByIndex.get(i)
      if(point) point.text+=' '+(topic==='crossbows' || topic==='standard'?text:title)
      else pointsByIndex.set(i,{i,title,text,topic})
    }
    for(let i=1;i<records.length;i++) {
      const before=records[i-1].state,{state:s,entry:e}=records[i]
      const name=id=>B.unit(s,id)?.name||B.unit(before,id)?.name
      const domain=Array.isArray(e.events)?e.events:deriveLegacyEvents(before,s,e,side(records[i]))
      if(!domain.length) continue
      // Prefer the final fate of a unit that routs or loses its engine and
      // leaves the field during the same order. Preserve causal order otherwise.
      const destroyed=new Set(),routed=new Set(),fallen=new Map()
      for(const ev of domain) {
        if(ev.type==='unit_destroyed') destroyed.add(ev.unit)
        if(ev.type==='unit_routed') routed.add(ev.unit)
        if(ev.type==='standard_fallen') fallen.set(ev.owner,ev.holder)
      }
      let brawl=false,disabled=false,slain=false
      const changes=[]

      for(const ev of domain) {
        switch(ev.type) {
          case 'animosity_jeers':
            insults={i,round:ev.round,involved:ev.involved}
            add(i,'The Boyz exchange insults',ev.units.map(name).join(' and ')+' must approach. Both regiments lose their reserve moves.','animosity')
            break
          case 'animosity_charge':
            forcedCharge=i
            add(i,'Animosity forces a charge',name(ev.unit)+' must charge '+name(ev.target)+'.','animosity')
            break
          case 'phase_entered':
            if(ev.phase!==P.RESERVE) break
            if(insults?.round===ev.round) {
              const lost=insults.involved.filter(id=>B.unit(s,id)?.n)
              if(lost.length) {
                link(insults.i,i,'See Reserves','animosity')
                link(i,insults.i,lost.map(name).join(' and ')+' lost reserve movement after exchanging insults.','animosity')
              }
            }
            for(const [id,source] of crossbows) {
              const u=B.unit(s,id)
              if(source.fired && source.round===ev.round && u?.n) {
                link(source.i,i,'See Reserves','crossbows')
                link(i,source.i,u.name+' fired and cannot move in reserves.','crossbows')
              }
            }
            break
          case 'stationary_fired':
          case 'stationary_shifted':
            crossbows.set(ev.unit,{i,round:ev.round,fired:ev.type==='stationary_fired'})
            break
          case 'reaction_blocked': {
            const source=crossbows.get(ev.unit)
            if(source?.round===ev.round) {
              const reason=name(ev.unit)+' '+ev.reason+' last turn and cannot stand and shoot against '+name(ev.attacker)+'.'
              link(source.i,i,'See charge response','crossbows')
              link(i,source.i,reason,'crossbows')
              add(source.i,'No reaction fire',reason,'crossbows')
            }
            break
          }
          case 'hatred_compelled': {
            compulsion={i,unit:ev.unit}
            const verb=ev.action==='charge'?'charge':'shoot at'
            add(i,'Hatred forces '+(ev.action==='charge'?'a charge':'a volley'),
              name(ev.unit)+' must '+verb+' '+ev.choices.map(name).join(' or ')+'.','hatred')
            break
          }
          case 'hatred_order':
            if(compulsion?.unit===ev.unit) {
              link(compulsion.i,i,ev.order==='declare'?'See declaration':'See volley','hatred')
              link(i,compulsion.i,'Hatred forced this order.','hatred')
              compulsion=null
            }
            break
          case 'hatred_pursuit': {
            const rout=routOf.get(ev.target)
            add(i,'Hatred forces pursuit',e.message,'hatred')
            if(rout===undefined) break
            link(rout,i,'See pursuit','hatred')
            link(i,rout,'See the rout','hatred')
            break
          }
          case 'brawl_resolved':
            brawl=true
            brawls++
            // A compulsory charge and its first combat are one story. Keep the
            // actual blows as the main replay jump, with the test one click away.
            if(forcedCharge!==null) {
              pointsByIndex.delete(forcedCharge)
              link(i,forcedCharge,'See forced charge','animosity')
              link(forcedCharge,i,'See brawl','animosity')
              forcedCharge=null
            }
            add(i,'Orc brawl',e.message,'animosity')
            break
          case 'melee_started':
            if(firstFight===null) {
              firstFight=i
              const clash=ev.opponents.map(name).join(' and ')
              add(i,'First melee between armies',
                clash && s.pending?.kind==='challenge'?name(ev.unit)+' against '+clash+'. '+e.message:e.message,'fight')
            }
            break
          case 'unit_destroyed':
            changes.push(name(ev.unit)+' leave the battle.')
            break
          case 'unit_routed':
            routOf.set(ev.unit,i)
            if(!destroyed.has(ev.unit)) changes.push(name(ev.unit)+' rout.')
            break
          case 'unit_rallied':
            routOf.delete(ev.unit)
            changes.push(name(ev.unit)+' rally.')
            break
          case 'engine_disabled':
            if(destroyed.has(ev.unit) || routed.has(ev.unit)) break
            disabled=true
            changes.push(name(ev.unit)+' disabled.')
            break
          case 'general_slain':
            slain=true
            changes.push(B.sideNames(s)[ev.side]+' lose their general.')
            break
          case 'standard_taken':
            // Replacing a bearer immediately is different from recovering
            // a flag that was still on the ground at the last replay position.
            if(fallen.get(ev.owner)===ev.by) break
            add(i,'Standard changes hands',name(ev.by)+(ev.friendly?' recover the ':' take the ')+ev.name+' standard.','standard')
            break
          case 'ranged_attack':
            if(ev.losses>(volleys.get(ev.side)?.losses||0)) {
              const topic=ev.engine||(ev.weapon==='crossbow'?'crossbows':'shoot')
              volleys.set(ev.side,{i,losses:ev.losses,title:'Most damaging shot',text:e.message,topic})
            }
            break
        }
      }
      if(changes.length && !brawl) {
        const topic=slain?'heroes':e.kind==='spike'?'spike':disabled?e.engine||'engines':s.phase===P.RALLY?'reserve':'rout'
        add(i,changes.join(' '),e.kind==='end' && e.notes?.length?e.notes.join(' '):e.message,topic)
      }
    }
    for(const volley of volleys.values()) if(!pointsByIndex.has(volley.i)) pointsByIndex.set(volley.i,volley)
    const points=[...pointsByIndex.values()].sort((a,b)=>a.i-b.i)
    return {points,links,firstFight,brawls}
  }
  return {side,summarize}
}
if(typeof module!=='undefined') module.exports=createReport
