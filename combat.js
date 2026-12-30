// Challenges, attacks in Initiative order, strike resolution, settlement and push-backs.
function createCombat(env) {
  const {eps,sides,unit,live,round,fmt,offset,off,overlaps,rough,terrain,size,obstruction,gap,
    centre,heroSlot,officer,led,heroProfile,loseHero,engaged,opponents,disconnect,engagement,
    test,baseAt,toHit,toDamage,profile,rankBonus,allocations,fighters,pool,casualties,
    nextDecision,closeRanks,magic,artillery,hasStandard}=env
  function strike(s,e,u,v,count,hack=false,assignment=null) {
    if(count<=0) return 0
    const attack=assignment?.attack??profile(u,v,false,hack)
    const required=toHit(attack.ws,v.ws,Number(u.charged)+Number(u.follow)+attack.bonus)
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
  function push(s,e,group,winner) {
    // Keep the engagement joined. Prefer an existing frontal fight to
    // establish the line of retreat when attacks come from different sides.
    const winners=group.filter(u=>u.side===winner)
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
        return off(p) || terrain.some(t=>t.type==='ruin' && overlaps(p,t)) || others.some(t=>overlaps(p,t))
      })
      if(blocked) break
      d=step
    }
    for(const f of group) {
      if(d && f.side!==winner) artillery.abandon(s,e,f,true)
      if(!f.engine) Object.assign(f,offset(f,d,a))
    }
    e.arrow=[origin.x,origin.y,v.x,v.y]
    e.message+=' '+(winners.length>1?sides[winner]:u.name)+' push back '+fmt(d)+'.'
    e.notes.push('Follow-up gives +1 to hit and +1 to combat result next round (pp. 62–65).')
    for(const f of group) if(f.side!==winner) f.pushed=f.yielded=true
    for(const f of winners) {
      if(f.engine) {
        for(const v of opponents(s,f)) disconnect(f,v)
        e.notes.push(f.name+' crew hold their ground instead of following up.')
        continue
      }
      f.follow=true
      if(led(f) && Object.values(f.contacts).includes(0) && f.files<f.n && !rough(f)) {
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
  function combat(s,e,selected,contest={duels:[],refused:[]}) {
    const group=engagement(s,selected),multiple=group.length>2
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
        if(!bases.length) return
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
            item.repeat=item.u.hero.attacks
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
            v.leader=false
            dead.add(target.slot)
            e.notes.push(target.name+' is slain in personal combat.')
          } else {
            const leaderIndex=centre(v)
            const slots=[...defence.bases.slice(0,defence.front),...defence.exposed,
              ...defence.bases,...Array.from({length:v.n},(_,i)=>i)]
            if(leaderSlain) slots.unshift(leaderIndex)
            const ordered=officer(v)?[...slots.filter(i=>i!==leaderIndex),leaderIndex]:slots
            for(const i of ordered) {
              if(dead.size-before>=loss) break
              if(i!==heroSlot(v) && !reserved.get(v).has(i)) dead.add(i)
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
    const totals=[0,0]
    for(const f of group) {
      const front=plans.get(f).filter(g=>!g.face).reduce((n,g)=>n+g.front,0)
      const gaps=contest.refused.filter(r=>r.to.id===f.id && r.to.slot<f.files).length
      const ranks=rankBonus(f,front-gaps)
      const wounds=kills.get(f)
      const total=wounds+ranks+Number(f.charged)+Number(f.follow)
      totals[f.side]+=total
      e.notes.push(f.name+' · '+wounds+(wounds===1?' wound + ':' wounds + ')+ranks+' ranks'+(f.charged?' + 1 charge':'')+(f.follow?' + 1 follow-up':'')+' = '+total+'.')
      f.refusedHack=contest.refused.some(r=>r.to.id===f.id && r.to.role==='hero')?round(s):null
      if(f.hero?.w===0) loseHero(s,f,e)
      const dead=casualtiesByUnit.get(f)
      const keepStandard=hasStandard(f) && !dead.has(f.standardSlot)
      const frontStandard=keepStandard && f.standardSlot<f.files
      if(dead.has(f.standardSlot)) delete f.standardSlot
      casualties(f,dead.size)
      if(keepStandard && !hasStandard(f)) {
        const free=Array.from({length:frontStandard?f.files:f.n},(_,i)=>i).filter(i=>i!==heroSlot(f))
        const slot=free.findLast(i=>!(officer(f) && i===centre(f))) ?? free.at(-1)
        if(slot!=null) f.standardSlot=slot
      }
      f.done=true
      f.pushed=f.charged=f.follow=false
      f.rounds++
      f.stragglers=0
    }
    // p. 148 permits casting into a fight before deciding its result.
    const result={ids:group.map(f=>f.id),totals,test:[]}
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
  function settleCombat(s,e,{ids,totals,test:checks}) {
    const group=ids.map(id=>unit(s,id)),multiple=group.length>2
    // The fixed lesson has one bearer. Count the flag after blows and combat magic (p. 77).
    for(const f of group) if(hasStandard(f) && f.standardSlot<f.files) {
      totals[f.side]++
      e.notes.push(f.name+' · +1 for the front-rank standard (p. 77).')
    }
    const names=side=>multiple?sides[side]:group.find(f=>f.side===side).name
    e.message=names(0)+' '+totals[0]+'–'+totals[1]+' '+names(1)+'.'
    for(const f of group.filter(f=>!f.n)) {
      e.message+=' '+f.name+' destroyed.'
      for(const v of opponents(s,f)) disconnect(f,v)
    }
    closeRanks(s,group)
    s.decisions=[]
    const draw=totals[0]===totals[1],winner=Number(totals[1]>totals[0])
    const broken=[]
    for(const f of group.filter(f=>f.n && !f.routing)) {
      const lost=!draw && f.side!==winner && engaged(f)
      if(lost && f.unformed || (lost && f.max-f.n>=f.max/4 || checks.includes(f.id)) && !test(s,e,f,'rout')) {
        broken.push(f)
        e.message+=' '+f.name+' rout!'
        if(lost && f.unformed) e.notes.push('Unformed troops break automatically on losing the first round.')
      }
    }
    env.breakUnits(s,e,broken)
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
    if(!s.pending) nextDecision(s,e)
  }
  return {strike,beginCombat,challenge,settleCombat,push}
}
if(typeof module!=='undefined') module.exports=createCombat
