// Combat charts, weapons, mounts, edge allocation and rank closure.
function createFormation({eps,sin,cos,offset,proj,extent,depthOf,obstruction,gap,centre,heroSlot,officer,opponents}) {
  // Charts on pp. 62–63. 7, 8 and 9 denote a six followed by 4+, 5+ or 6+.
  const hits=[
    [5,5,6,6,7,7,8,8,9,9],[4,5,5,6,6,7,7,8,8,9],
    [4,4,5,5,6,6,7,7,8,8],[3,4,4,5,5,6,6,7,7,8],
    [3,3,4,4,5,5,6,6,7,7],[2,3,3,4,4,5,5,6,6,7],
    [2,2,3,3,4,4,5,5,6,6],[2,2,2,3,3,4,4,5,5,6],
    [2,2,2,2,3,3,4,4,5,5],[2,2,2,2,2,3,3,4,4,5]
  ]
  const toHit=(ws,def,bonus=0)=>Math.max(2,hits[ws-1][def-1]-bonus)
  const toDamage=(str,t)=>t-str>=4?Infinity:Math.max(2,Math.min(6,4+t-str))
  // Attack profiles depend on the opponent. In one joined engagement
  // the same spear unit can strike at different speeds on different edges.
  const lanceCharge=u=>u.weapon==='lance' && u.charged && !u.rounds
  function initiative(u,v) {
    if(u.weapon==='spear') return u.i+Number(!u.rounds)+(v?.mount && !u.yielded?2:0)
    if(u.weapon==='mountedSpear') return u.i+Number(!u.rounds)
    if(lanceCharge(u)) return u.i+2
    return u.i-Number(u.weapon==='great')
  }
  function profile(u,v,animal=false,hack=false) {
    if(animal) return {...u.mount,bonus:0,pierce:0}
    const lance=!hack && lanceCharge(u),great=u.weapon==='great'
    const spear=u.weapon==='mountedSpear'
    const bonus=Number(!!u.mount && !lance && !v.mount && !u.pushed)
    const str=u.str+Number(great)+(lance?2:Number(!hack && spear && u.charged))
    const weapon=lance?'lances':spear?'spears':'hand weapons'
    return {name:u.mount?u.name+' · '+weapon:u.name,i:initiative(u,v),ws:u.ws,str,
      bonus,pierce:Number(great || lance)}
  }
  const rankBonus=(u,count)=>count>=4 ? Math.min(3,Math.floor(u.n/u.files)-1):0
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
      if(u.weapon==='spear') {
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
      const canReach=u.mount && (!g.face || u.mount.attack==='stomp')
      g.mountBases=canReach?g.exposed.filter(i=>i!==heroSlot(u) && !used.has(i)):[]
      for(const i of g.mountBases) used.add(i)
      g.total=g.count+g.mountBases.length
      if(g.bases.includes(heroSlot(u))) g.total+=g.bases.indexOf(heroSlot(u))<g.front?u.hero.attacks-1:-1
    }
    return groups
  }
  function canDefendBoth(s,v,u) {
    if(v.mount?.attack!=='stomp') return false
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
          const other={...u,x:u.x+v.x-p.x,y:u.y+v.y-p.y}
          if(!obstruction(s,other) && opponents(s,u).every(f=>
            gap(other,f)<eps && edgeBases(other,f).length && edgeBases(f,other).length)) {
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
  const allocations=(s,u)=>assign(u,opponents(s,u))
  const fighters=(u,v)=>assign(u,[v])[0]
  return {toHit,toDamage,initiative,profile,rankBonus,edgeBases,canDefendBoth,closeRanks,allocations,
    fighters}
}
if(typeof module!=='undefined') module.exports=createFormation
