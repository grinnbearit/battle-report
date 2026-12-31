// Foot generals, attached heroes, unit command, leadership and joining/leaving ranks (pp. 71, 74–76, 90–94).
function createCharacters(env) {
  const {PHASE,eps,own,round,regiment,offset,bearing,proj,extent,obstruction,size,baseAt,
    engaged,engagement,ready,emit}=env

  // Standard level 10 generals (pp. 223, 229). A joined model occupies
  // one real slot in n, but keeps its own wounds, weapons and points.
  function general(id,side) {
    const template=env.edition.generals.find(h=>h.id===id)
    if(!template) throw Error('Unknown general profile: '+id)
    const {portrait,race,...profile}=template
    return {...profile,side:side??profile.side}
  }
  const centre=u=>Math.floor((u.files-1)/2)
  const heroSlot=u=>!u.hero?-1:u.hero.rear?u.n-1:
    u.solo || u.hero.leads?centre(u):u.mount && u.files>1?u.files-1:Math.min(u.n-1,centre(u)+1)
  const officer=u=>u.leader && !u.solo && !u.hero?.leads
  const led=u=>u.leader || u.hero?.leads || u.solo
  const heroProfile=u=>({...u.hero,bonus:0,pierce:0})
  function leadership(u) {
    if(u.solo) return u.hero?.ld??u.ld
    const loss=u.standardLoss||0
    if(u.hero?.leads) return u.hero.ld-loss
    return Math.min(10,u.ld-loss-Number(!!(u.leader && u.disgraced))+Number(!!u.enthuse)-Number(!!u.dispirit))
  }
  function testLeadership(s,u,name) {
    const ld=leadership(u)
    if(!['rout','missile rout','rally'].includes(name)) return ld
    const g=own(s,u.side).find(f=>f.hero && !f.hero.wizard)
    if(!g || g.hero.ld<=ld || g===u && (g.solo || g.hero.leads)) return ld
    if(u.standardLoss && u.hero?.leads) return ld
    const a=baseAt(g,heroSlot(g)),b=baseAt(u,centre(u))
    return Math.hypot(a.x-b.x,a.y-b.y)<=12+eps?Math.max(ld,Math.min(g.hero.ld,ld+1)):ld
  }
  function addHero(u,h) {
    const old=u.h
    // A foot character at the end of a cavalry line occupies a full
    // file for clearance, but contributes no mount or mounted attacks.
    if(u.mount && u.rows===1) u.files++
    u.hero=h
    u.max++
    u.n++
    u.pace=u.m
    u.m=Math.min(u.m,h.m)
    size(u)
    Object.assign(u,offset(u,(old-u.h)/2))
  }
  function single(h) {
    // Recover the profile by ID so older saves need no new hero fields.
    const profiles=h.wizard?env.edition.wizards:env.edition.generals
    const template=profiles.find(p=>p.id===h.id)
    if(!template) throw Error('Unknown hero profile: '+h.id)
    const {portrait,race}=template
    const f=regiment(h.id,h.name,portrait,h.weapon,0,0,1,1,1,true,{side:h.side,race})
    const {m,ws,bs,str,t,i,ld,cl,save,shield,points}=h
    return {...f,m,ws,bs,str,t,i,ld,cl,save,shield,points,hero:h,solo:true,
      gear:h.wizard?'Staff · Unarmoured':'Hand weapon, light armour, shield'}
  }
  function loseHero(s,u,e) {
    if(u.hero.wizard) e.notes.push(u.hero.name+' is slain.')
    else {
      e.notes.push(u.hero.name+' is slain. The enemy earns 50 points (p. 142).')
      s.slain??=[false,false]
      s.slain[u.side]=true
      emit(e,{type:'general_slain',side:u.side,name:u.hero.name})
    }
    if(!u.solo) u.m=u.pace
    delete u.hero
  }
  function heroOrders(s,u) {
    if(!u?.hero || u.solo || s.phase!==PHASE.CHARGE || s.side!==u.side || s.pending || s.declarations.length ||
       u.routing || u.pursuing || u.unformed || s.winner!==null) return []
    if(u.hero.leads) return u.hero.handover || u.hero.tookCommand===round(s)?[]:['handover']
    const orders=u.hero.ld>u.ld?['lead']:[]
    if(!engaged(u) || u.hero.rear && !env.allocations(s,u).some(g=>g.exposed.includes(heroSlot(u)))) orders.push('leave')
    if(!engaged(u) && u.rows>1) orders.push(u.hero.rear?'front':'rear')
    return orders
  }
  function command(s,u,kind,e) {
    if(!heroOrders(s,u).includes(kind)) return 'Command changes must precede declarations. A fighting hero cannot leave.'
    const h=u.hero
    if(kind==='lead') {
      h.rear=false
      h.leads=true
      h.tookCommand=round(s)
      e.message=h.name+' takes command of '+u.name+'. Leadership '+leadership(u)+'.'
    } else if(kind==='handover') {
      h.handover=s.turn+1
      e.message=h.name+' will relinquish command at the start of the next friendly turn.'
    } else if(kind==='leave') {
      const f=single(h),p={...u,n:u.n-1,max:u.max-1,m:u.pace}
      delete p.hero
      size(p)
      Object.assign(p,offset(u,(u.h-p.h)/2))
      // Keep the front in place and find an open position beside the ranks.
      const a=u.a
      f.a=a
      f.evaded=u.evaded
      const clear=[180,90,-90,0].some(angle=>{
        Object.assign(f,offset(p,extent(p,a+angle)+f.w*Math.SQRT1_2+.02,a+angle))
        return !obstruction(s,f,1,u.id)
      })
      if(!clear) return 'No clear space to leave the ranks.'
      delete u.hero
      Object.assign(u,p)
      h.rear=false
      s.units.push(f)
      if(engaged(u)) env.closeRanks(s,engagement(s,u))
      e.message=h.name+' leaves '+u.name+' and may act independently.'
    } else {
      h.rear=kind==='rear'
      e.message=h.name+' moves to the '+kind+' rank.'
    }
  }
  function joinPath(s,u,v) {
    if(!u?.solo || !ready(s,u) || ![PHASE.MOVE,PHASE.RESERVE].includes(s.phase) || !v?.n || v===u || v.side!==u.side ||
       v.hero || v.engine || v.routing || v.pursuing || v.unformed || engaged(v)) return
    const p={...v}
    addHero(p,u.hero)
    const clearance=s.phase===PHASE.RESERVE?4:1
    if(obstruction(s,p,clearance,u.id)) return
    // Move to the nearest edge, then displace an ordinary model to the rear.
    const clamp=(x,max)=>Math.min(max,Math.max(-max,x))
    const q=offset(offset(v,clamp(proj(v,u,v.a),v.h/2)),clamp(proj(v,u,v.a+90),v.w/2),v.a+90)
    const a=bearing(u,q),d=Math.max(0,Math.hypot(u.x-q.x,u.y-q.y)-u.base/2)
    if(d>env.remaining(u)+eps) return
    const step=env.travel(s,{...u,a},d,'move',env.remaining(u),clearance,v.id)
    if(step.stop || step.fraction<1-eps) return
    p.spent=Math.max(p.spent,u.spent+d)
    if(p.spent>p.m+eps) return
    return p
  }
  function join(s,u,v,e) {
    const p=joinPath(s,u,v)
    if(!p) return 'Move closer to a free friendly regiment with room in its ranks.'
    Object.assign(v,p)
    s.units.splice(s.units.indexOf(u),1)
    e.id=v.id
    e.message=u.name+' joins '+v.name+'. The officer retains command.'
    e.arrow=[u.x,u.y,v.x,v.y]
  }
  return {general,centre,heroSlot,officer,led,heroProfile,leadership,testLeadership,
    addHero,single,loseHero,heroOrders,command,joinPath,join}
}
if(typeof module!=='undefined') module.exports=createCharacters
