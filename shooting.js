// Missile targeting and volleys for the shooting phase and charge reactions.
function createShooting(env) {
  const {edition,eps,wrap,bearing,proj,live,own,enemies,round,fmt,gap,heroSlot,loseHero,engaged,
    opponents,disconnect,engagement,test,lane,baseAt,clearPursuit,toDamage,pool,
    emit,casualties,breakUnits,closeRanks,magic,scatter}=env
  // Movement counters reset before reserves. Keep the side-turn stamps for
  // the whole of the enemy turn, even across a saved charge response (p. 87).
  function missileBlock(s,u) {
    if(!edition.weapons[u.weapon]?.stationary) return null
    const reaction=u.side!==s.side,turn=round(s)-Number(reaction)
    if(u.shifted===turn || u.chargedTurn===turn) return 'moved'
    return reaction && u.lastShot===turn?'fired':null
  }
  function missileRestriction(s,u) {
    const reason=missileBlock(s,u)
    if(!reason) return ''
    if(u.side===s.side) return 'Crossbows cannot move and shoot.'
    return reason==='moved'?'Crossbows moved last turn. They cannot stand and shoot.':
      'Crossbows fired last turn. They cannot stand and shoot.'
  }
  function shots(s,u,v,aimHero=false) {
    if(!u?.range || !v?.n || !u.n || u.side===v.side || engaged(u) || u.routing || u.pursuing || u.unformed) return []
    if(missileRestriction(s,u)) return []
    const blockers=[...env.terrainOf(s),...live(s).filter(f=>f!==u && f!==v)]
    const character=aimHero || v.solo
    if(character && (!v.hero || v.n-1>=5)) return []
    const sheltered=character && (!v.solo || own(s,v.side).some(f=>
      f!==v && f.n-Number(!!f.hero)>=5 && gap(v,f)<=5+eps))
    const bases=character?[baseAt(v,heroSlot(v))]:Array.from({length:v.n},(_,i)=>baseAt(v,i))
    const eligible=[]
    for(let i=0;i<u.files;i++) {
      if(heroSlot(u)===i) continue // Characters carry no bows.
      const p=baseAt(u,i)
      const candidates=bases.filter(q=>proj(p,q,u.a)+eps>=Math.abs(proj(p,q,u.a+90)))
        .map(q=>({q,d:gap(p,q)})).sort((a,b)=>a.d-b.d)
      for(const {q,d} of candidates) {
        const sight=lane(u,p,q,blockers)
        if(!sight) continue
        eligible.push({i,d,sheltered,cover:sight.cover,rear:Math.abs(wrap(bearing(v,p)-v.a))>=135})
        break
      }
    }
    return eligible
  }
  const shotTargets=(s,u)=>enemies(s,u).filter(v=>shots(s,u,v).length)
  function volley(s,e,u,v,reaction=false,aimHero=false) {
    const reportShot=env.beginShot(s,e,u)
    const group=engagement(s,v),lines=shots(s,u,v,aimHero)
    const weapon=edition.weapons[u.weapon],label=weapon.missileName
    if(weapon.stationary && !reaction) {
      u.lastShot=round(s)
      emit(e,{type:'stationary_fired',unit:u.id,round:round(s)})
      e.notes.push('Crossbows fired. No reserve move this turn or reaction fire next enemy turn (p. 87).')
    }
    const moved=!reaction && (u.spent>eps || u.man>0)
    const shotsByType=new Map(),hitsByUnit=new Map()
    const inRange=lines.filter(l=>l.sheltered?l.d<=u.range/2+eps:reaction || l.d<=u.range+eps)
    if(lines.some(l=>l.sheltered)) e.notes.push('Troops shelter the character. Only shots within half range count (p. 92).')
    e.arrow=[u.x,u.y,v.x,v.y]
    e.notes.push(u.name+' · BS'+u.bs+' · '+lines.length+' with sight, '+inRange.length+' firing. '+label+' '+fmt(u.range)+', S'+weapon.missileStr+'.')
    if(lines.length) e.notes.push('Ranges by file · '+lines.map(l=>fmt(reaction?Math.min(l.d,u.range):l.d)).join(', ')+'.')
    if(group.length>1) e.notes.push('Fire into combat · each hit is shared by lot among '+group.map(f=>f.name).join(', ')+'.')
    for(const l of inRange) {
      const reasons=[]
      if(v.solo || aimHero) reasons.push('character')
      if(moved) reasons.push('movement')
      if(v.rapidTurn===round(s)) reasons.push('rapid target')
      if(reaction) reasons.push('charging target')
      const long=l.d>u.range/2+eps
      if(long) reasons.push('long range')
      if(l.cover) reasons.push('woods')
      if(v.engine && v.disabled!=='Burst') reasons.push('engine cover')
      const key=reasons.join(', ')+l.rear
      if(!shotsByType.has(key)) shotsByType.set(key,{reasons,rear:l.rear,pierce:long?0:weapon.shortPierce||0,count:0})
      shotsByType.get(key).count++
    }
    for(const {count,reasons,rear,pierce} of shotsByType.values()) {
      const threshold=Math.max(2,7-u.bs+reasons.length)
      e.notes.push(count+' shot'+(count===1?'':'s')+' · '+threshold+'+ to hit'+(reasons.length?' · −1 '+reasons.join(', −1 '):'')+'.')
      if(pierce) e.notes.push('Half range or closer · −'+pierce+' to armour saves (p. 87).')
      let hits=pool(s,e,label+' · hit',count,Math.min(6,threshold))
      if(threshold>6) hits=pool(s,e,'Confirm',hits,threshold-3)
      for(let i=0;i<hits;i++) {
        const target=group.length>1?scatter(s,e,group):v
        const noShield=(target===v && aimHero?target.hero:target).shield && (target===v?rear:Math.abs(wrap(bearing(target,u)-target.a))>=135)
        const key=target.id+':'+noShield+':'+pierce
        if(!hitsByUnit.has(key)) hitsByUnit.set(key,{target,noShield,pierce,count:0})
        hitsByUnit.get(key).count++
      }
    }
    const losses=new Map()
    for(const {target,noShield,pierce,count} of hitsByUnit.values()) {
      const victim=target===v && aimHero?target.hero:target
      const wounds=pool(s,e,victim.name+' · damage',count,toDamage(weapon.missileStr,victim.t))
      const save=victim.save+Number(noShield)+pierce
      if(noShield) e.notes.push(target.name+' · rear shots ignore shields.')
      const saved=save<=6?pool(s,e,victim.name+' · save',wounds,save):0
      losses.set(target,(losses.get(target)||0)+wounds-saved)
    }
    const broken=[],results=[]
    for(const [f,loss] of losses) {
      if(!loss) continue
      if(f.missileTurn!==round(s)) {
        f.missileTurn=round(s)
        f.beforeMissiles=f.n
      }
      if(f.solo || f===v && aimHero) {
        if(loss) magic.wounded(s,f)
        f.hero.w=Math.max(0,f.hero.w-loss)
        results.push(f.hero.name+' · '+f.hero.w+'/2 wounds left')
        if(f.hero.w) continue
        loseHero(s,f,e)
        casualties(f,1,e)
      } else {
        const slain=Math.min(loss,f.n-Number(!!f.hero))
        casualties(f,slain,e)
        results.push(f.name+' lose '+slain)
      }
      if(!f.n) {
        for(const foe of opponents(s,f)) disconnect(f,foe)
        e.notes.push(f.name+' destroyed.')
      } else if(!f.routing && (f.beforeMissiles-f.n)*4>=f.beforeMissiles) {
        e.notes.push(f.name+' lose at least a quarter to shooting this turn (p. 66).')
        if(!test(s,e,f,'missile rout')) broken.push(f)
        f.beforeMissiles=f.n
      }
    }
    closeRanks(s,group)
    clearPursuit(s,broken)
    e.message=u.name+' fire at '+v.name+'. '+(!inRange.length?'Out of range.':
      results.length?results.join(', ')+'.':'No casualties.')
    if(broken.length) {
      e.message+=' '+broken.map(f=>f.name).join(' and ')+' rout!'
      breakUnits(s,e,broken)
    }
    reportShot()
    e.notes.push(e.message)
  }
  return {missileBlock,missileRestriction,shots,shotTargets,volley}
}
if(typeof module!=='undefined') module.exports=createShooting
