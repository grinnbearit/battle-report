// Read only the recorded snapshots. A report can include older entries without
// rule tags, or stop in the middle of a compulsory order.
function createReport(B) {
  const P=B.PHASE
  // An end order belongs to the phase it opens. Other orders (including
  // reactions and pursuit) belong to the player who made the decision.
  function side({entry,state}) {
    return entry.kind==='end'?state.side:entry.side??B.unit(state,entry.id)?.side??state.side
  }

  /** @param {{state: BattleState, entry: LogEntry}[]} records */
  function summarize(records) {
    const events=new Map(),links=new Map(),volleys=new Map(),crossbows=new Map(),routOf=new Map()
    let firstFight=null,brawls=0,insults=null,forcedCharge=null
    function link(i,to,label,topic) {
      if(!links.has(i)) links.set(i,[])
      links.get(i).push({to,label,topic})
    }
    // Several effects can share one replay position, e.g. a rout and
    // a captured standard. Give that position one jump in the summary.
    function add(i,title,text,topic) {
      const point=events.get(i)
      if(point) point.text+=' '+(topic==='crossbows'?text:title)
      else events.set(i,{i,title,text,topic})
    }
    // Follow movement and firing restrictions only as far as the snapshots
    // actually go. A player may have saved before reserves or during a charge.
    function traceCrossbow(i,u,old) {
      const s=records[i].state,before=records[i-1].state,p=s.pending
      if(u.lastShot!==old.lastShot || u.shifted!==old.shifted)
        crossbows.set(u.id,{i,round:B.round(s),fired:u.lastShot!==old.lastShot})
      const source=crossbows.get(u.id)
      if(source?.fired && source.round===B.round(s) && u.n && s.phase===P.RESERVE && before.phase!==P.RESERVE) {
        link(source.i,i,'See Reserves','crossbows')
        link(i,source.i,u.name+' fired and cannot move in reserves.','crossbows')
      }
      if(p?.kind==='response' && p.id===u.id && source?.round===B.round(s)-1 &&
        B.fireRestriction(s,u,B.unit(s,p.target)).includes('last turn')) {
        const reason=u.name+(source.fired?' fired':' moved')+' last turn and cannot stand and shoot against '+B.unit(s,p.target).name+'.'
        link(source.i,i,'See charge response','crossbows')
        link(i,source.i,reason,'crossbows')
        add(source.i,'No reaction fire',reason,'crossbows')
      }
    }
    for(let i=1;i<records.length;i++) {
      const before=records[i-1].state,{state:s,entry:e}=records[i]
      const name=id=>B.unit(s,id)?.name||B.unit(before,id)?.name
      const q=s.quarrel,p=s.pending
      if(before.turn!==s.turn || before.side!==s.side) insults=null
      if(q && !before.quarrel) {
        if(q.jeers) {
          insults=i
          add(i,'The Boyz exchange insults',q.jeers.map(name).join(' and ')+' must approach. Both regiments lose their reserve moves.','animosity')
        } else if(q.charge) {
          forcedCharge=i
          add(i,'Animosity forces a charge',name(q.charge)+' must charge '+name(q.target)+'.','animosity')
        }
      }
      if(insults!==null && before.phase!==P.RESERVE && s.phase===P.RESERVE) {
        const lost=s.units.filter(u=>u.side===s.side && u.race==='orc' && u.n && u.noReserve)
        if(lost.length) {
          link(insults,i,'See Reserves','animosity')
          link(i,insults,lost.map(u=>u.name).join(' and ')+' lost reserve movement after exchanging insults.','animosity')
        }
      }
      if(p?.kind==='hatred' && (before.pending?.kind!=='hatred' || before.pending.id!==p.id)) {
        const action=s.phase===P.CHARGE?'charge':'shoot at'
        add(i,'Hatred forces '+(action==='charge'?'a charge':'a volley'),name(p.id)+' must '+action+' '+p.choices.map(name).join(' or ')+'.','hatred')
      }
      if(before.pending?.kind==='hatred' && e.id===before.pending.id) {
        link(i-1,i,e.kind==='declare'?'See declaration':'See volley','hatred')
        link(i,i-1,'Hatred forced this order.','hatred')
      }
      if(e.kind==='pursue' && e.hatred) {
        const rout=routOf.get(before.pending?.target)??i-1
        add(i,'Hatred forces pursuit',e.message,'hatred')
        link(rout,i,'See pursuit','hatred')
        link(i,rout,'See the rout','hatred')
      }
      const brawl=e.kind==='fight' && before.pending?.kind==='brawl'
      if(brawl) {
        brawls++
        // A compulsory charge and its first combat are one story. Keep the
        // actual blows as the main replay jump, with the test one click away.
        if(forcedCharge!==null) {
          events.delete(forcedCharge)
          link(i,forcedCharge,'See forced charge','animosity')
          link(forcedCharge,i,'See brawl','animosity')
        }
        add(i,'Orc brawl',e.message,'animosity')
      } else if(firstFight===null && e.kind==='fight') {
        firstFight=i
        const u=B.unit(before,e.id)
        const clash=u && B.opponents(before,u).map(v=>v.name).join(' and ')
        add(i,'First melee between armies',clash && p?.kind==='challenge'?u.name+' against '+clash+'. '+e.message:e.message,'fight')
      }
      if(brawl || before.brawl && !s.brawl || before.quarrel?.charge && !s.brawl) forcedCharge=null

      const actor=side(records[i])
      let losses=0,disabled=false
      const changes=[]
      for(const u of s.units) {
        const old=B.unit(before,u.id)
        if(!old?.n) continue
        if(u.side!==actor) losses+=Math.max(0,old.n-u.n)
        if(u.weapon==='crossbow') traceCrossbow(i,u,old)
        if(!u.n) changes.push(u.name+' leave the battle.')
        else if(!old.routing && u.routing) {
          routOf.set(u.id,i)
          changes.push(u.name+' rout.')
        }
        else if(old.routing && !u.routing && u.rallied===s.turn) changes.push(u.name+' rally.')
        else if(!old.disabled && u.disabled) {
          disabled=true
          changes.push(u.name+' disabled.')
        }
      }
      const slain=B.sideNames(s).filter((_,k)=>s.slain?.[k] && !before.slain?.[k])
      for(const army of slain) changes.push(army+' lose their general.')
      for(const f of s.standards||[]) {
        const old=before.standards?.find(a=>a.owner===f.owner)
        if(old && f.holder && old.holder!==f.holder)
          add(i,'Standard changes hands',name(f.holder)+' take the '+f.name+' standard.','standard')
      }
      if(changes.length && !brawl) {
        const topic=slain.length?'heroes':e.kind==='spike'?'spike':disabled?e.engine||'engines':s.phase===P.RALLY?'reserve':'rout'
        add(i,changes.join(' '),e.kind==='end' && e.notes?.length?e.notes.join(' '):e.message,topic)
      }
      // Keep just the most damaging ranged attack per side, taking the
      // earliest on ties. Hits on friendly units do not increase the count.
      if(['shoot','fire','bombard'].includes(e.kind)) {
        const shooter=B.unit(before,e.id)
        if(shooter && losses>(volleys.get(actor)?.losses||0)) {
          const topic=e.engine||shooter.engine||(shooter.weapon==='crossbow'?'crossbows':'shoot')
          volleys.set(actor,{i,losses,title:'Most damaging shot',text:e.message,topic})
        }
      }
    }
    for(const volley of volleys.values()) if(!events.has(volley.i)) events.set(volley.i,volley)
    const points=[...events.values()].sort((a,b)=>a.i-b.i)
    return {points,links,firstFight,brawls}
  }
  return {side,summarize}
}
if(typeof module!=='undefined') module.exports=createReport
