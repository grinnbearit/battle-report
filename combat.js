// Challenges, attacks in Initiative order, strike resolution, settlement and push-backs.
function createCombat(env) {
  const {eps,sideNames,unit,live,round,fmt,offset,off,overlaps,rough,size,obstruction,gap,
    centre,heroSlot,officer,led,heroProfile,loseHero,engaged,opponents,disconnect,engagement,
    test,baseAt,toHit,toDamage,profile,rankBonus,allocations,fighters,pool,emit,casualties,
    nextDecision,closeRanks,magic,artillery,hasStandard,standards,hooks,registerDecision}=env
  function strike(s,e,u,v,count,hack=false,assignment=null) {
    if(count<=0) return 0
    const attack=assignment?.attack??profile(u,v,false,hack)
    const hitBonus=hack?0:hooks.sum('onHitBonus',s,e,u,v)
    const required=toHit(attack.ws,v.ws,Number(u.charged)+Number(u.follow)+attack.bonus+hitBonus)
    // One opponent directly facing a leader directs its blow at that model
    // (p. 75). Carry the marked die through hit, damage and armour.
    let marked=!hack && (assignment ? assignment.leader && v.leader : fighters(v,u).leader)
    const roll=(label,n,threshold)=>{
      const count=pool(s,e,label,n,threshold,marked)
      if(marked && e.rolls.at(-1).rolls[0]<threshold) marked=false
      return count
    }
    const label=assignment?.multiple?attack.name+' → '+v.name:attack.name
    const hit=hack?count:roll(label+' · hit',count,Math.min(required,6))
    const landed=!hack && required>6?roll('Confirm',hit,required-3):hit
    const damage=roll(attack.name+' · damage',landed,toDamage(attack.str,v.t))
    const save=v.save+attack.pierce+Number(v.shield && (hack || v.firedAtCharge===round(s) || Math.abs(v.contacts[u.id])===180))
    const saved=save<=6?pool(s,e,v.name+' · save',damage,save,marked):0
    if(marked && (save>6 || e.rolls.at(-1).rolls[0]<save)) {
      v.leader=false
      e.notes.push(v.name+' lose their leader. Only one simple manoeuvre is now permitted.')
    }
    return Math.min(v.n,damage-saved)
  }
  function advance(s,group,winner) {
    // Keep the engagement joined. Prefer an existing frontal fight to
    // establish the line of retreat when attacks come from different sides.
    const winners=group.filter(u=>u===winner || u.side===winner)
    const pairs=winners.flatMap(u=>opponents(s,u).map(v=>({u,v,
      priority:Math.abs(u.contacts[v.id])+Math.abs(v.contacts[u.id])})))
    const {u,v}=pairs.sort((a,b)=>a.priority-b.priority)[0]
    const a=u.a+u.contacts[v.id],origin={...v}
    const others=live(s).filter(f=>!group.includes(f))
    let d=0
    for(let i=1;i<=100;i++) {
      const step=i/50
      const blocked=group.some(f=>{
        const p={...f,...offset(f,step,a)}
        return off(p,s) || env.terrainOf(s).some(t=>t.type==='ruin' && overlaps(p,t)) || others.some(t=>overlaps(p,t))
      })
      if(blocked) break
      d=step
    }
    return {winners,u,v,a,origin,d}
  }
  function push(s,e,group,winner) {
    const {winners,u,v,a,origin,d}=advance(s,group,winner)
    for(const f of group) {
      if(d && !winners.includes(f)) artillery.abandon(s,e,f,true)
      if(!f.engine) Object.assign(f,offset(f,d,a))
    }
    e.arrow=[origin.x,origin.y,v.x,v.y]
    e.message+=' '+(winners.length>1?sideNames(s)[winner]:u.name)+' push back '+fmt(d)+'.'
    e.notes.push('Follow-up gives +1 to hit and +1 to combat result next round (pp. 62–65).')
    for(const f of group) if(!winners.includes(f)) f.pushed=f.yielded=true
    for(const f of winners) {
      if(f.engine) {
        for(const v of opponents(s,f)) disconnect(f,v)
        e.notes.push(f.name+' crew hold their ground instead of following up.')
        continue
      }
      f.follow=true
      if(led(f) && Object.values(f.contacts).includes(0) && f.files<f.n && !rough(f,s)) {
        const p=size({...f,files:Math.min(f.n,f.files+4)})
        Object.assign(p,offset(f,(f.h-p.h)/2))
        if(!obstruction(s,p,0)) s.decisions.push({kind:'expand',id:f.id,side:f.side})
      }
    }
  }
  // Personal combat (pp. 76, 94). Save the decisions as plain data so a
  // hotseat handoff, reload or replay never silently chooses an answer.
  const model=(u,role)=>({id:u.id,role,slot:role==='hero'?heroSlot(u):centre(u),
    name:role==='hero'?u.hero.name:u.name+' leader',side:u.side})
  const chief=u=>u.solo || u.hero?.leads?model(u,'hero'):u.leader?model(u,'leader'):null
  const same=(a,b)=>a.id===b.id && a.role===b.role
  function beginCombat(s,e,u) {
    if(!s.brawl?.includes(u.id)) emit(e,{type:'melee_started',unit:u.id,opponents:opponents(s,u).map(v=>v.id)})
    if(!s.characters) return combat(s,e,u)
    const group=engagement(s,u)
    const queue=[]
    for(const f of group.sort((a,b)=>Number(b.side===s.side)-Number(a.side===s.side))) {
      const targets=opponents(s,f).map(chief).filter(Boolean)
      const issuers=[chief(f)]
      if(f.hero && !f.hero.leads && !f.solo) issuers.push(model(f,'hero'))
      for(const from of issuers.filter(Boolean)) if(targets.length) queue.push({from,targets})
    }
    const heroes=group.filter(f=>f.hero).sort((a,b)=>b.hero.i-a.hero.i)
    for(const f of heroes) {
      const targets=opponents(s,f).filter(v=>v.hero && !v.hero.leads && !v.solo).map(v=>model(v,'hero'))
      if(targets.length) queue.push({from:model(f,'hero'),targets,personal:true})
    }
    s.contest={id:u.id,queue,duels:[],refused:[]}
    nextChallenge(s,e)
  }
  function nextChallenge(s,e) {
    const c=s.contest
    const free=m=>!c.duels.some(pair=>pair.some(f=>same(f,m))) && !c.refused.some(r=>same(r.to,m))
    while(c.queue.length) {
      const {from,targets,personal}=c.queue.shift()
      const choices=targets.filter(free)
      if(!free(from) || !choices.length) continue
      s.pending={kind:'challenge',id:from.id,side:from.side,from,choices,personal}
      e.message ||= from.name+' may issue a challenge.'
      return
    }
    s.pending=null
    const u=unit(s,c.id)
    delete s.contest
    if(e.message) e.notes.push(e.message)
    e.id=u.id
    combat(s,e,u,c)
  }
  function challenge(s,e,cmd) {
    const p=s.pending,c=s.contest,u=unit(s,p.id)
    if(p.kind==='challenge') {
      if(cmd.kind==='challenge') {
        const to=p.choices.find(f=>f.id===cmd.target)
        if(!to) return 'Choose an opposing leader or hero.'
        const v=unit(s,to.id)
        const substitute=to.role==='leader' && v.hero && !c.duels.some(pair=>pair.some(f=>same(f,model(v,'hero'))))
        s.pending={kind:'answer',id:to.id,side:to.side,from:p.from,to,substitute:!!substitute}
        e.message=p.from.name+' challenges '+to.name+'.'
        return
      }
      if(cmd.kind!=='pass') return 'Issue a challenge or pass.'
      e.message=p.from.name+' passes.'
    } else if(cmd.kind==='refuse') {
      const leader=chief(u)
      const losesFace=!!leader && same(p.to,leader) && !u.solo
      if(losesFace) {
        if(p.to.role==='hero') u.hero.ld=6
        else u.disgraced=true
      }
      c.refused.push({from:p.from,to:p.to,losesFace})
      e.message=p.to.name+' refuses and misses this round.'+(losesFace?' Leadership falls to 6.':'')
    } else if(cmd.kind==='accept' || cmd.kind==='defend' && p.substitute) {
      const defender=cmd.kind==='accept'?p.to:model(u,'hero')
      c.duels.push([p.from,defender])
      e.message=defender.name+' takes up the challenge from '+p.from.name+'.'
    } else return 'Accept or refuse the challenge.'
    nextChallenge(s,e)
  }
  // Rebuild the attack plan from the saved declarations. No dice are rolled
  // until both players have allocated every eligible pool (pp. 77, 294).
  function targetFlag(s,e,cmd) {
    const p=s.pending
    if(cmd.kind!=='targetFlag' || !Number.isInteger(cmd.value) || cmd.value<0 || cmd.value>p.max)
      return 'Choose how many eligible blows to direct at the bearer.'
    p.contest.aims.push(cmd.value)
    s.pending=null
    e.id=p.selected
    e.notes.push(p.attacker+' direct '+cmd.value+' of '+p.max+' blows at the '+standards.flag(s,p.owner).name+' standard.')
    combat(s,e,unit(s,p.selected),p.contest)
  }
  function combat(s,e,selected,contest={duels:[],refused:[]}) {
    const noteStart=e.notes.length
    let aim=0
    if(s.standards) contest.aims??=[]
    if(s.flagFight) e.notes.push('Extra round · an eligible charge and follow-up each give +1 to hit and +1 to the result (pp. 62, 64).')
    const group=engagement(s,selected),multiple=group.length>2
    const brawl=!!s.brawl && s.brawl.includes(selected.id)
    if(brawl) e.notes.push('Animosity · both leaders stand aside. Score each regiment separately (p. 206).')
    for(const f of group) if(f.hero?.wizard) f.hero.active=round(s)
    const plans=new Map(group.map(u=>[u,allocations(s,u)]))
    const casualtiesByUnit=new Map(group.map(u=>[u,new Set()]))
    const kills=new Map(group.map(u=>[u,0]))
    const reserved=new Map(group.map(u=>[u,new Set()]))
    const attacks=[]
    // A personal combat is isolated for the entire round. Keep both
    // slots reserved even when the faster combatant kills the slower one.
    function duel(a,b) {
      const u=unit(s,a.id),v=unit(s,b.id)
      reserved.get(u).add(a.slot)
      const foe=b.role==='hero'?{...v,mount:null}:v
      const profiles=a.role==='hero'?[heroProfile(u)]:[profile(u,foe)]
      if(a.role==='leader' && u.mount) profiles.push(profile(u,v,true))
      for(const attack of profiles) {
        attacks.push({u,v,attack:{...attack,name:attack.attack?attack.name:a.name},
          bases:[a.slot],repeat:a.role==='hero'?u.hero.attacks:1,target:b,personal:true})
      }
    }
    for(const [a,b] of contest.duels) {
      e.notes.push('Personal combat · '+a.name+' against '+b.name+'.')
      duel(a,b)
      duel(b,a)
    }
    for(const {to} of contest.refused) {
      reserved.get(unit(s,to.id)).add(to.slot)
      e.notes.push(to.name+' stands aside. The gap remains open this round.')
    }
    for(const u of group) for(const g of plans.get(u)) {
      const v=unit(s,g.id),defence=plans.get(v).find(f=>f.id===u.id)
      const free=i=>!reserved.get(u).has(i)
      const slot=heroSlot(u),enemy=heroSlot(v)
      const troops=defence.exposed.filter(i=>i!==enemy && !reserved.get(v).has(i))
      const exposed=enemy>=0 && defence.exposed.includes(enemy) && !reserved.get(v).has(enemy)
      const touches=i=>exposed && gap(baseAt(u,i),baseAt(v,enemy))<eps
      const leader=officer(v) && defence.leader && !reserved.get(v).has(centre(v))
      const add=(bases,attack,repeat=1)=>{
        if(!bases.length || s.pending) return
        for(const flag of standards.carried(s,v)) {
          const pos=standards.slot(flag,v)
          if(!defence.exposed.includes(pos)) continue
          const contact=bases.filter(i=>gap(baseAt(u,i),baseAt(v,pos))<eps)
          if(!contact.length) continue
          const max=contact.length*repeat
          if(aim===contest.aims.length) {
            s.pending={kind:'targetFlag',id:u.id,side:u.side,target:v.id,owner:flag.owner,
              attacker:attack.name,max,selected:selected.id,contest}
            return
          }
          const n=contest.aims[aim++]
          if(!n) continue
          // Multi-attack characters occupy one base. Other pools roll one die per base.
          const aimed=contact.slice(0,n)
          attacks.push({u,v,attack,bases:aimed,repeat:repeat>1?n:1,
            target:{role:'standard',slot:pos,name:standards.flag(s,flag.owner).name+' standard bearer'}})
          if(repeat>1) repeat-=n
          else bases=bases.filter(i=>!aimed.includes(i))
          if(!repeat || !bases.length) return
        }
        const directed=exposed?bases.filter(touches).slice(0,troops.length?1:bases.length):[]
        if(directed.length) {
          const aimed=v.mount && !attack.attack && !attack.wizard && repeat===1?profile(u,{...v,mount:null}):attack
          attacks.push({u,v,attack:aimed,bases:directed,repeat,target:model(v,'hero')})
        }
        const rest=bases.filter(i=>!directed.includes(i))
        if(troops.length && rest.length) attacks.push({u,v,attack,bases:rest,repeat,defence,leader,g})
      }
      if(g.bases.slice(0,g.front).includes(slot) && free(slot)) add([slot],heroProfile(u),u.hero.attacks)
      add(g.bases.filter(i=>free(i) && i!==slot),profile(u,v))
      if(g.mountBases.length) add(g.mountBases.filter(free),profile(u,v,true))
    }
    if(s.pending) {
      e.notes.length=noteStart
      e.message=s.pending.attacker+' can target the '+standards.flag(s,s.pending.owner).name+' standard.'
      return
    }
    // If an earlier wound broke Hammerhand, split declarations still have
    // to share the wizard's reduced number of surviving attacks.
    const spent=new Map()
    function resolve(list) {
      for(const item of list) {
        const {attack,u}=item
        item.priority=attack.i*4+Number(u.charged)*2+Number(u.follow)
      }
      list.sort((a,b)=>b.priority-a.priority)
      for(const speed of new Set(list.map(a=>a.priority))) {
        const band=list.filter(a=>a.priority===speed),blows=[]
        for(const item of band) {
          // A faster opponent may already have broken Hammerhand.
          if(item.attack.hammer && !item.u.hero?.hammer) {
            item.attack=heroProfile(item.u)
            const used=spent.get(item.u)||0
            item.repeat=Math.min(item.repeat,item.u.hero.attacks-used)
            spent.set(item.u,used+item.repeat)
            if(!item.repeat) continue
          }
          const {u,v,bases,attack,target,repeat,leader,g}=item
          const fallen=casualtiesByUnit.get(u)
          const count=bases.filter(i=>!fallen.has(i)).length*repeat
          if(target && casualtiesByUnit.get(v).has(target.slot)) continue
          const defender=target?{...v,...(target.role==='hero'?v.hero:{}),leader:false,
            n:target.role==='hero'?v.hero.w:1,name:target.name}:v
          const detail=attack.attack?bases.length+' '+attack.attack+' attacks':
            target || repeat>1?count+(count===1?' attack':' attacks'):bases.length+(bases.length===1?' blow':' blows')+(g.support?' including spear support':'')
          e.notes.push(attack.name+' → '+defender.name+' · I'+attack.i+', S'+attack.str+', '+detail+
            (bases.length*repeat>count?', '+(bases.length*repeat-count)+' attacks lost before striking':'')+
            (attack.bonus?' · +1 to hit foot':'')+(attack.pierce?' · −1 armour':'')+'.')
          const hadLeader=v.leader
          const loss=strike(s,e,u,defender,count,false,{leader,multiple:multiple||!!target,attack})
          blows.push({...item,loss,leaderSlain:hadLeader && !v.leader})
        }
        if(new Set(band.map(a=>a.u)).size>1) e.notes.push('Simultaneous blows.')
        for(const {u,v,loss,defence,leaderSlain,target} of blows) {
          if(!loss) continue
          const dead=casualtiesByUnit.get(v),before=dead.size
          if(target) {
            if(dead.has(target.slot)) continue
            if(target.role==='hero') {
              const wounds=Math.min(loss,v.hero.w)
              if(wounds) magic.wounded(s,v,true)
              v.hero.w-=wounds
              if(!v.hero.w) dead.add(target.slot)
              kills.set(u,kills.get(u)+wounds)
              e.notes.push(target.name+' suffers '+wounds+' wound'+(wounds===1?'':'s')+' · '+v.hero.w+'/2 left.')
              continue
            }
            if(target.role==='leader') v.leader=false
            dead.add(target.slot)
            e.notes.push(target.name+(target.role==='standard'?' falls. No bonus this round.':' is slain in personal combat.'))
          } else {
            const leaderIndex=centre(v)
            const slots=[...defence.bases.slice(0,defence.front),...defence.exposed,
              ...defence.bases,...Array.from({length:v.n},(_,i)=>i)]
            if(leaderSlain) slots.unshift(leaderIndex)
            const ordered=officer(v)?[...slots.filter(i=>i!==leaderIndex),leaderIndex]:slots
            const protectedSlots=standards.carried(s,v).map(f=>standards.slot(f,v))
            if(hasStandard(v)) protectedSlots.push(v.standardSlot)
            for(const i of ordered) {
              if(dead.size-before>=loss) break
              if(i!==heroSlot(v) && !reserved.get(v).has(i) && !protectedSlots.includes(i)) dead.add(i)
            }
          }
          kills.set(u,kills.get(u)+dead.size-before)
        }
      }
    }
    resolve(attacks)
    for(const {from,to,losesFace} of contest.refused) {
      const v=unit(s,to.id),dead=casualtiesByUnit.get(v)
      if(!losesFace || casualtiesByUnit.get(unit(s,from.id)).has(from.slot)) continue
      if(Array.from({length:v.files},(_,i)=>i).every(i=>i===to.slot || dead.has(i))) {
        e.notes.push(to.name+' is uncovered. Fight an immediate round of personal combat (p. 76).')
        const start=attacks.length
        duel(from,to)
        duel(to,from)
        resolve(attacks.slice(start))
      }
    }
    const totals=[0,0],fallen=[],charged=[]
    const before=s.standards?{units:group.map(f=>({id:f.id,files:f.files,standardSlot:f.standardSlot}))}:null
    for(const f of group) {
      const front=plans.get(f).filter(g=>!g.face).reduce((n,g)=>n+g.front,0)
      const gaps=contest.refused.filter(r=>r.to.id===f.id && r.to.slot<f.files).length
      const ranks=rankBonus(f,front-gaps)
      const wounds=kills.get(f)
      const total=wounds+ranks+Number(f.charged)+Number(f.follow)
      totals[brawl?group.indexOf(f):f.side]+=total
      e.notes.push(f.name+' · '+wounds+(wounds===1?' wound + ':' wounds + ')+ranks+' ranks'+(f.charged?' + 1 charge':'')+(f.follow?' + 1 follow-up':'')+' = '+total+'.')
      f.refusedHack=contest.refused.some(r=>r.to.id===f.id && r.to.role==='hero')?round(s):null
      if(f.hero?.w===0) loseHero(s,f,e)
      const dead=casualtiesByUnit.get(f)
      if(f.charged) charged.push(f.id)
      fallen.push(...standards.fallen(s,e,f,dead))
      const keepStandard=hasStandard(f) && !dead.has(f.standardSlot)
      const frontStandard=keepStandard && f.standardSlot<f.files
      if(dead.has(f.standardSlot)) delete f.standardSlot
      casualties(f,dead.size,e)
      if(!s.standards && keepStandard && !hasStandard(f)) {
        const free=Array.from({length:frontStandard?f.files:f.n},(_,i)=>i).filter(i=>i!==heroSlot(f))
        const slot=free.findLast(i=>!(officer(f) && i===centre(f))) ?? free.at(-1)
        if(slot!=null) f.standardSlot=slot
      }
      f.done=true
      f.pushed=f.charged=f.follow=false
      f.rounds=(f.rounds??0)+1
      f.stragglers=0
    }
    if(brawl) return env.animosity.settle(s,e,group,totals)
    // p. 148 permits casting into a fight before deciding its result.
    const result={ids:group.map(f=>f.id),totals,test:[]}
    if(s.standards) {
      standards.refresh(s,e,before)
      Object.assign(result,{fallen,charged})
    }
    const mage=magic.caster(s)
    if(mage && !magic.blocked(s,mage) && mage.hero.mp) {
      for(const f of group.filter(f=>!f.n)) for(const v of opponents(s,f)) disconnect(f,v)
      closeRanks(s,group)
      if(group.some(engaged) && mage.hero.spells.some(k=>magic.targets(s,mage,k,result.ids).length)) {
        s.pending={kind:'battleMagic',id:mage.id,side:s.side,result}
        e.message='Blows struck · '+totals.join('–')+'. Resolve magic before deciding the fight.'
        return
      }
    }
    settleCombat(s,e,result)
  }
  function settleCombat(s,e,result,before=null) {
    const {ids,totals}=result
    const group=ids.map(id=>unit(s,id)),multiple=group.length>2
    // Each regiment contributes its own flag once after blows and magic (pp. 77, 186).
    standards.refresh(s,e,before)
    for(const f of group) if(hasStandard(f) && f.standardSlot<f.files) {
      totals[f.side]++
      e.notes.push(f.name+' · +1 for the front-rank standard (p. 77).')
    }
    const names=side=>multiple?sideNames(s)[side]:group.find(f=>f.side===side).name
    e.message=names(0)+' '+totals[0]+'–'+totals[1]+' '+names(1)+'.'
    for(const f of group.filter(f=>!f.n)) {
      e.message+=' '+f.name+' destroyed.'
      for(const v of opponents(s,f)) disconnect(f,v)
    }
    closeRanks(s,group)
    const draw=totals[0]===totals[1],winner=Number(totals[1]>totals[0])
    result.winner=draw?null:winner
    result.claims=[]
    result.offers=[]
    result.replace=[]
    const extra=s.flagFight
    delete s.flagFight
    if(extra) {
      e.message='Fight for the standard · '+e.message
      for(const c of extra.claims) {
        const attacker=unit(s,c.claimant),defender=unit(s,c.defender)
        const won=winner===attacker.side
        const flag=standards.flag(s,c.owner)
        if(draw) standards.ground(s,e,flag)
        else {
          standards.give(s,e,flag,won?attacker:defender)
          const loser=won?defender:attacker
          if(loser.n && !loser.routing) {
            if(!result.test.includes(loser.id)) result.test.push(loser.id)
            e.notes.push(loser.name+' must test for rout even below 25% casualties (p. 296).')
          }
        }
      }
    } else s.decisions=[]
    for(const c of result.fallen||[]) {
      const holder=unit(s,c.defender),flag=standards.flag(s,c.owner)
      if(!draw && holder.n && engaged(holder) && advance(s,engagement(s,holder),winner).d>eps) {
        if(holder.side===winner) {
          result.replace.push(c)
          continue
        }
        const choices=opponents(s,holder).filter(u=>standards.available(s,u).length).map(u=>u.id)
        if(!extra && choices.length && !holder.unformed) {
          result.offers.push({...c,choices})
          continue
        }
      }
      standards.ground(s,e,flag)
    }
    offerFlag(s,e,result)
  }
  function offerFlag(s,e,result) {
    if(result.offers.length) {
      const {choices,owner,defender}=result.offers.shift()
      s.pending={kind:'capture',side:result.winner,id:choices[0],choices,owner,target:defender,result}
      e.message+=' Contest the '+standards.flag(s,owner).name+' standard?'
      return
    }
    completeCombat(s,e,result)
  }
  function claimFlag(s,e,cmd) {
    const {choices,owner,target,result}=s.pending
    if(cmd.kind==='capture' && choices.includes(cmd.target)) {
      result.claims.push({owner,defender:target,claimant:cmd.target})
      e.message=unit(s,cmd.target).name+' contest the '+standards.flag(s,owner).name+' standard.'
    } else if(cmd.kind==='decline') {
      standards.ground(s,e,standards.flag(s,owner))
      e.message='The '+standards.flag(s,owner).name+' standard stays on the ground.'
    } else return 'Choose an advancing regiment or decline the capture.'
    s.pending=null
    offerFlag(s,e,result)
  }
  function completeCombat(s,e,{ids,winner,claims,replace,charged,test:checks}) {
    const group=ids.map(id=>unit(s,id)),draw=winner===null
    const testRout=(list,skip)=>{
      const out=[]
      for(const f of list.filter(f=>f.n && !f.routing)) {
        if(skip.some(c=>c.defender===f.id)) continue
        const lost=!draw && f.side!==winner && (engaged(f) || claims.some(c=>c.defender===f.id))
        const interrupted=lost && f.interrupted===round(s)
        if(interrupted) {
          e.animosity=true
          e.notes.push(f.name+' rout automatically after the enemy interrupted their brawl (p. 206).')
        }
        const automatic=lost && (f.unformed || interrupted)
        const check=lost && f.max-f.n>=f.max/4 || checks.includes(f.id)
        if(automatic || check && !test(s,e,f,'rout','ld',lost?hooks.sum('onRoutBonus',s,e,f):0)) {
          out.push(f)
          e.message+=' '+f.name+' rout!'
          if(lost && f.unformed) e.notes.push('Unformed troops break automatically on losing the first round.')
        }
      }
      env.breakUnits(s,e,out,true)
      return out
    }
    let broken=testRout(group,claims)
    // If a claimant broke before the extra round, settle its claim and run any deferred rout test.
    const activeClaims=[],deferred=new Set()
    for(const c of claims) {
      const u=unit(s,c.claimant),v=unit(s,c.defender)
      if(u.n && !u.routing && v.n && !v.routing && engaged(u) && v.id in u.contacts) activeClaims.push(c)
      else {
        standards.give(s,e,standards.flag(s,c.owner),v.routing && u.n && !u.routing?u:null)
        if(v.n && !v.routing) deferred.add(v)
      }
    }
    if(deferred.size) broken=broken.concat(testRout([...deferred],activeClaims))
    if(draw) e.message+=broken.length?' Equal scores.':' Both hold.'
    else {
      const moved=new Set()
      for(const f of group) {
        if(!engaged(f) || moved.has(f)) continue
        const joined=engagement(s,f)
        push(s,e,joined,winner)
        joined.forEach(t=>moved.add(t))
      }
    }
    for(const f of group) f.unformed=false
    for(const c of replace) {
      const u=unit(s,c.defender)
      standards.give(s,e,standards.flag(s,c.owner),u.follow || (!u.routing && !engaged(u))?u:null)
    }
    // Resolve simultaneous claims in a single extra round per connected fight.
    // Expansion and any outstanding pursuit decisions still run first.
    const rounds=[]
    for(const c of activeClaims) {
      const u=unit(s,c.claimant),v=unit(s,c.defender)
      if(!u.follow || !engaged(u) || !(v.id in u.contacts)) {
        standards.give(s,e,standards.flag(s,c.owner),v.routing && u.n && !u.routing?u:null)
        continue
      }
      let fight=rounds.find(p=>engagement(s,u).some(t=>t.id===p.id))
      if(!fight) {
        fight={kind:'flagFight',side:u.side,id:u.id,claims:[],charged}
        rounds.push(fight)
      }
      fight.claims.push(c)
    }
    s.decisions.push(...rounds)
    if(!s.pending) nextDecision(s,e)
  }

  registerDecision('targetFlag',{
    handle:targetFlag,
    plan:(s,p)=>({kind:'targetFlag',id:p.id,value:p.max})
  })
  registerDecision('capture',{
    handle:claimFlag,
    plan:(s,p)=>({kind:'capture',id:p.id,target:p.choices[0]})
  })
  registerDecision('flagFight',{
    // Pursuit or another queued combat may already have settled a claim.
    prepare(s,e,next) {
      const active=[]
      for(const c of next.claims) {
        const u=unit(s,c.claimant),v=unit(s,c.defender)
        if(u?.n && v?.n && !u.routing && !v.routing && u.follow && engaged(u) && v.id in u.contacts) active.push(c)
        else standards.give(s,e,standards.flag(s,c.owner),v?.routing && u?.n && !u.routing?u:null)
      }
      if(!active.length) return false
      next.claims=active
      next.id=active[0].claimant
      next.side=unit(s,next.id).side
      return true
    },
    handle(s,e,cmd) {
      if(cmd.kind!=='fight') return 'Choose a response.'
      const u=unit(s,cmd.id),{claims,charged}=s.pending
      s.flagFight={claims}
      for(const f of engagement(s,u)) f.charged=charged.includes(f.id)
      s.pending=null
      beginCombat(s,e,u)
    },
    plan:(s,p)=>({kind:'fight',id:p.id})
  })
  registerDecision('challenge',{
    handle:challenge,
    plan(s,p) {
      const {id,from,personal,choices}=p,v=choices[0]
      const issue=personal || from.role==='hero' && (!unit(s,v.id).hero || v.role==='hero')
      return issue?{kind:'challenge',id,target:v.id}:{kind:'pass',id}
    }
  })
  registerDecision('answer',{
    handle:challenge,
    plan:(s,p)=>({id:p.id,kind:p.substitute && p.from.role==='hero'?'defend':'accept'})
  })
  registerDecision('expand',{
    prepare(s,e,next) {
      const u=unit(s,next.id)
      return Boolean(u?.n && !u.routing && engaged(u) && u.follow)
    },
    handle(s,e,cmd) {
      if(!['expand','keep'].includes(cmd.kind)) return 'Choose a response.'
      const u=unit(s,cmd.id)
      if(cmd.kind==='expand') {
        const extra=Math.min(4,u.n-u.files)
        const p=size({...u,files:u.files+extra})
        Object.assign(p,offset(u,(u.h-p.h)/2))
        if(obstruction(s,p,0)) return 'No space to expand. Keep the current frontage.'
        Object.assign(u,p)
      }
      e.message=u.name+' follow up in '+u.files+' files.'
      nextDecision(s,e)
    },
    plan:(s,p)=>({id:p.id,kind:'keep'})
  })

  return {strike,beginCombat,challenge,settleCombat,advance,push,targetFlag,claimFlag}
}
if(typeof module!=='undefined') module.exports=createCombat
