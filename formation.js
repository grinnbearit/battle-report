// Combat charts, weapons, mounts, edge allocation and rank closure.
function createFormation({edition,eps,sin,cos,offset,proj,extent,depthOf,obstruction,gap,centre,heroSlot,officer,opponents}) {
  const {toHit,toDamage,rankBonus,weapons}=edition
  const weaponOf=u=>weapons[u.weapon]||{}
  const defendsFlank=u=>!!u.mount && (u.mount.defendsFlank ?? u.mount.attack==='stomp')
  // Attack profiles depend on the opponent. In one joined engagement
  // the same spear unit can strike at different speeds on different edges.
  const lanceCharge=u=>!!weaponOf(u).lanceCharge && u.charged && !u.rounds
  function initiative(u,v) {
    const w=weaponOf(u)
    if(w.firstRoundInit) return u.i+Number(!u.rounds)*w.firstRoundInit+(w.antiMountInit && v?.mount && !u.yielded?w.antiMountInit:0)
    if(lanceCharge(u)) return u.i+(w.chargeInit||0)
    return u.i+(w.initMod||0)
  }
  function profile(u,v,animal=false,hack=false) {
    if(animal) return {...u.mount,bonus:0,pierce:0}
    const w=weaponOf(u),lance=!hack && lanceCharge(u)
    const bonus=Number(!!u.mount && !lance && !v.mount && !u.pushed)
    const str=u.str+(w.strMod||0)+(lance?(w.chargeStr||0):Number(!hack && !w.lanceCharge && !!w.chargeStr && u.charged)*(w.chargeStr||0))
    const pierce=(w.pierce||0)+(lance?(w.chargePierce||0):0)
    const label=lance?w.combatName:w.lanceCharge?'hand weapons':(w.combatName||'hand weapons')
    return {name:u.mount?u.name+' · '+label:u.name,i:initiative(u,v),ws:u.ws,str,bonus,pierce}
  }
  // Number bases in display order (front to back, then left to right).
  // Assign direct contact before supporting attacks. A corner base already
  // fighting to its front cannot also turn to face a new opponent (pp. 60,73).
  function edgeBases(u,v,face=u.contacts[v.id]??0) {
    const a=u.a+face
    const half=extent(v,a+90),centre=proj(u,v,a+90)
    const slots=[]
    const flank=Math.abs(face)===90
    const reach=(flank?u.base:depthOf(u))/2,span=(flank?depthOf(u):u.base)/2
    for(let i=0;i<u.n;i++) {
      const row=Math.floor(i/u.files),count=Math.min(u.files,u.n-row*u.files)
      const across=(i%u.files-(count-1)/2)*u.base
      const forward=u.h/2-(row+.5)*depthOf(u)
      const depth=forward*cos(face)+across*sin(face)
      const side=across*cos(face)-forward*sin(face)
      if(Math.abs(depth+reach-extent(u,a))>eps ||
         Math.abs(side-centre)>=half+span-eps) continue
      slots.push(i)
    }
    if(!face && u.stragglers) slots.splice(Math.max(1,slots.length-u.stragglers))
    return slots
  }
  function assign(u,foes) {
    const taken=new Set()
    const groups=foes.map(v=>({id:v.id,face:u.contacts[v.id]??0,exposed:edgeBases(u,v)}))
      .sort((a,b)=>Math.abs(a.face)-Math.abs(b.face))
    for(const g of groups) {
      g.bases=g.exposed.filter(i=>!taken.has(i))
      for(const i of g.bases) taken.add(i)
      g.front=g.bases.length
      g.leader=officer(u) && g.exposed.includes(centre(u))
    }
    for(const g of groups) {
      if(weaponOf(u).support) {
        const delta=g.face===0?u.files:Math.abs(g.face)===180?-u.files:g.face>0?-1:1
        const behind=g.bases.map(i=>i+delta).filter(i=>i>=0 && i<u.n && !taken.has(i))
        for(let j=1;j<behind.length;j+=2) {
          g.bases.push(behind[j])
          taken.add(behind[j])
        }
      }
      g.count=g.bases.length
      g.support=g.count-g.front
    }
    // Each rider and each mount has one attack. Stomps can guard the
    // other edge of a shared corner. Tusks can only reach the front.
    const used=new Set()
    for(const g of [...groups].reverse()) {
      const canReach=u.mount && (!g.face || defendsFlank(u))
      g.mountBases=canReach?g.exposed.filter(i=>i!==heroSlot(u) && !used.has(i)):[]
      for(const i of g.mountBases) used.add(i)
      g.total=g.count+g.mountBases.length
      if(g.bases.includes(heroSlot(u))) g.total+=g.bases.indexOf(heroSlot(u))<g.front?u.hero.attacks-1:-1
    }
    return groups
  }
  function canDefendBoth(s,v,u) {
    if(!defendsFlank(v)) return false
    const groups=allocations(s,v),edge=groups.find(g=>g.id===u.id)
    const front=new Set(groups.filter(g=>!g.face).flatMap(g=>g.bases))
    return edge.mountBases.filter(i=>front.has(i)).length>edge.exposed.length/2
  }
  // Re-seat neighbouring formations along their contact normals after losses
  // shorten a frontage or remove a whole rank. Preserve lateral offsets.
  function closeRanks(s,group) {
    const fixed=new Set()
    const anchors=group.filter(u=>u.n).sort((u,v)=>opponents(s,v).length-opponents(s,u).length)
    for(const root of anchors) {
      if(fixed.has(root)) continue
      fixed.add(root)
      const queue=[root]
      for(const u of queue) for(const v of opponents(s,u)) {
        if(fixed.has(v)) continue
        const a=u.a+u.contacts[v.id]
        const dist=extent(u,a)+extent(v,a)-proj(u,v,a)
        const side=proj(u,v,a+90)
        const limit=extent(u,a+90)+extent(v,a+90)-Math.min(u.base,v.base)/2
        const p=offset(offset(v,dist,a),Math.max(-limit,Math.min(limit,side))-side,a+90)
        // If the closing regiment would collide with a third unit, remove
        // casualties from the opposite end of the thinning line instead.
        if(obstruction(s,{...v,...p})) {
          // A narrow corner contact may already be legal. Do not widen
          // it through a neighbouring regiment when nobody needs to move.
          if(Math.abs(dist)<eps && !obstruction(s,v) && edgeBases(u,v).length && edgeBases(v,u).length) {
            fixed.add(v)
            queue.push(v)
            continue
          }
          // At a pinned corner the lateral adjustment can break the front
          // contact. Try just closing the gap along the flank normal too.
          const other=[{...u,x:u.x+v.x-p.x,y:u.y+v.y-p.y},{...u,...offset(u,-dist,a)}]
            .find(candidate=>!obstruction(s,candidate) && opponents(s,u).every(f=>
              gap(candidate,f)<eps && edgeBases(candidate,f).length && edgeBases(f,candidate).length))
          if(other) {
            Object.assign(u,other)
          } else Object.assign(v,p)
        } else Object.assign(v,p)
        // Casualties may uncover a corner of an incomplete rear rank.
        // Slide along the common edge to restore real base contact.
        if(obstruction(s,v) || !edgeBases(u,v).length || !edgeBases(v,u).length) {
          for(let shift=.05;shift<=limit*2;shift+=.05) {
            const correction=-(Math.sign(side)||1)*shift
            const moved={...v,...offset(v,correction,a+90)}
            if(!edgeBases(u,moved).length || !edgeBases(moved,u).length) continue
            if(!obstruction(s,moved)) {Object.assign(v,moved);break}
            const other={...u,...offset(u,-correction,a+90)}
            if(!obstruction(s,v) && !obstruction(s,other) && opponents(s,u).length===1) {Object.assign(u,other);break}
          }
        }
        fixed.add(v)
        queue.push(v)
      }
    }
  }
  function allocations(s,u) {
    const groups=assign(u,opponents(s,u))
    // Leaders step out of animosity fights (p. 206). Keep the occupied
    // footprint, but exclude their blows and frontage from both UI and combat.
    if(s.brawl?.includes(u.id) && officer(u)) for(const g of groups) {
      g.leader=false
      const i=g.bases.indexOf(centre(u))
      if(i<0) continue
      g.bases.splice(i,1)
      g.front--
      g.count--
      g.total--
    }
    return groups
  }
  const fighters=(u,v)=>assign(u,[v])[0]
  return {toHit,toDamage,initiative,profile,rankBonus,edgeBases,canDefendBoth,closeRanks,allocations,
    fighters}
}
if(typeof module!=='undefined') module.exports=createFormation
