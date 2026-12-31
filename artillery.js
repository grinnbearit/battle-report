// Printed pp. 105–110. Coordinates are tabletop inches, clockwise from north.
// The same geometry drives the aiming overlay, computer orders and shot report.
function createArtillery(env) {
  const {edition,round,die,live,own,regiment,size,baseAt,heroSlot,
    lane,interval,extent,offset,bearing,proj,wrap,gap,rough,obstruction,engaged,engagement,
    opponents,disconnect,closeRanks,clearPursuit,toDamage,pool,test,emit,casualties,loseHero,breakUnits,magic,fmt,hooks}=env
  const profiles=edition.engines
  function deploy(s,placements=env.scenarioFor(s.scenario).engines) {
    if(!placements?.length) return
    s.emplacements=[]
    for(const {engine,side,x,y,a,id=engine} of placements) {
      const spec=profiles[engine]
      if(!spec) throw Error('Unknown engine profile: '+engine)
      const u=regiment(id,spec.name,spec.portrait,spec.weapon,x,y,spec.crewCount,1,0,false,{side,race:spec.race})
      Object.assign(u,{engine,leader:false,points:u.points+spec.crewBonusPoints,m:spec.m,depth:spec.depth,a,
        gear:'Hand weapons · Unarmoured crew',heat:0})
      s.units.push(size(u))
    }
  }
  const value=u=>!u.engine || u.disabled?0:(profiles[u.engine]?.value??0)
  const origin=u=>u.engine==='cannon'?offset(u,u.h/2):{x:u.x,y:u.y}
  const inside=(s,p)=>{
    const {width,height}=env.boardOf(s)
    return Number.isFinite(p?.x) && Number.isFinite(p.y) && p.x>=0 && p.y>=0 && p.x<=width && p.y<=height
  }
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
  const contains=(v,p,r=0)=>Math.hypot(...[v.a,v.a+90].map(a=>Math.max(0,Math.abs(proj(v,p,a))-extent(v,a))))<=r+1e-6
  function blocked(s,u) {
    if(!u?.engine || !u.n || u.routing || u.unformed || u.pursuing || engaged(u)) return 'Crew unavailable.'
    if(u.disabled) return u.disabled+' · cannot fire.'
    if(u.lastShot===round(s)) return 'Already fired this turn.'
    if(u.n===1 && round(s)-u.lastShot<4) return 'One crew member needs an extra turn to reload.'
    if(u.engine==='stone' && u.shifted===round(s)) return 'Moving or turning prevents the thrower from firing.'
    return ''
  }
  function move(s,e,u,cmd) {
    const {kind,value}=cmd
    if(kind==='hold') {u.done=true;e.message=u.name+' holds position.';return}
    if(!Number.isFinite(value) || !value || !['move','turn'].includes(kind)) return 'Choose a drag or pivot.'
    const turn=kind==='turn'
    if(turn?Math.abs(value)>180:value<0 || value>u.m-u.spent+1e-6) return 'Outside the crew’s movement allowance.'
    const steps=Math.ceil(Math.abs(value)*(turn?1:24))
    for(let i=1;i<=steps;i++) {
      const part=value*i/steps
      const p=turn?{...u,a:wrap(u.a+part)}:{...u,...offset(u,part)}
      if(rough(p,s) || obstruction(s,p,1)) return 'The engine needs a clear path on open ground.'
    }
    if(turn) u.a=wrap(u.a+value)
    else {
      const p=offset(u,value)
      e.arrow=[u.x,u.y,p.x,p.y]
      Object.assign(u,p)
      u.spent+=value
    }
    u.shifted=round(s)
    e.message=u.name+(turn?' pivots '+value+'°.':' moves '+fmt(value)+'.')
    if(u.engine==='stone') e.notes.push('The thrower cannot fire this turn (p. 107).')
  }
  // Distinct ranks along the line of fire. At a flank the files become
  // ranks. Test real bases so a gap in an incomplete rear row stays open.
  function trace(s,u,p) {
    const start=origin(u),a=bearing(start,p),end=offset(start,48,a)
    const events=[],woods=[]
    for(const t of env.terrainOf(s)) {
      const cut=interval(start,end,t)
      if(!cut) continue
      const [d,exit]=cut.map(n=>n*48)
      if(t.type==='wood') woods.push({d,exit})
      else events.push({d,stop:true})
    }
    let last
    for(const w of woods.sort((a,b)=>a.d-b.d)) {
      if(last && w.d<=last.exit) last.exit=Math.max(last.exit,w.exit)
      else {last=w;events.push(w)}
    }
    for(const v of live(s)) {
      if(v===u) continue
      const flank=Math.abs(proj(start,end,v.a))<Math.abs(proj(start,end,v.a+90))
      const ranks=new Map()
      for(let i=0;i<v.n;i++) {
        const b=baseAt(v,i)
        const hit=interval(start,end,{...b,w:b.w+.00001,h:b.h+.00001})
        if(!hit) continue
        const index=flank?Math.round(proj(v,b,v.a+90)/v.base+(v.files-1)/2):Math.floor(i/v.files)
        ranks.set(index,Math.min(ranks.get(index)??48,hit[0]*48))
      }
      for(const d of ranks.values()) events.push({d,v})
    }
    let energy=6,limit=48
    const hits=new Map(),notes=[]
    for(const f of events.sort((a,b)=>a.d-b.d)) {
      if(f.d>limit) break
      if(f.stop) {limit=f.d;notes.push('The ruin stops the ball.');break}
      if(f.exit) {
        const length=Math.min(f.exit-f.d,energy/2)
        energy-=2*length
        notes.push(fmt(length)+' of woods absorb '+Number((2*length).toFixed(2))+' ranks.')
        if(energy<1-1e-6) {limit=f.d+length;break}
      } else {
        const hit=hits.get(f.v) || {v:f.v,d:f.d,ranks:0}
        hit.ranks++
        hits.set(f.v,hit)
        if(--energy<1-1e-6) {limit=f.d;notes.push('Six-rank penetration limit reached.');break}
      }
    }
    return {start,end:offset(start,limit,a),hits:[...hits.values()],notes}
  }
  function template(s,p) {
    return live(s).filter(v=>contains(v,p,1)).map(v=>{
      const bases=Array.from({length:v.n},(_,i)=>i).filter(i=>contains(baseAt(v,i),p,1))
      return {v,bases}
    }).filter(t=>t.bases.length)
  }
  function aim(s,u,p) {
    if(!inside(s,p)) return {error:'Choose a point on the battlefield.'}
    const start=origin(u),d=distance(start,p)
    if(!d || Math.abs(wrap(bearing(start,p)-u.a))>45.000001) return {error:'Choose a point inside the 90° arc.'}
    if(u.engine==='cannon') {
      const path=trace(s,u,p)
      return {...path,risk:path.hits.some(t=>t.v.side===u.side)}
    }
    if(d<12-1e-6 || d>48) return {error:'Aim between 12″ and 48″ from the thrower.'}
    const blockers=[...env.terrainOf(s),...live(s).filter(v=>v!==u && !contains(v,p))]
    const blind=!lane(u,start,p,blockers)
    const hits=template(s,p)
    return {start,d,blind,hits,risk:hits.some(t=>t.v.side===u.side)}
  }
  function roll(s,e,name,sides,n=1) {
    const rolls=Array.from({length:n},()=>die(s,sides))
    e.rolls.push({name:name+' · '+(n>1?n:'')+'D'+sides,rolls})
    return rolls.reduce((a,b)=>a+b,0)
  }
  function scatter(s,e,p,shot) {
    const clock=roll(s,e,'Impact · 13+ on target',20)
    if(clock>=13) {e.notes.push('Direct hit.');return p}
    const direction=bearing(shot.start,p)+clock*30
    const rolled=roll(s,e,shot.blind?'Speculative scatter':'Scatter',shot.blind?12:6,2)
    // Only six o’clock points back through the 4″ exclusion circle
    // at a legal range of 12″ or more.
    const limit=shot.blind?(clock===6?shot.d-4:Infinity):shot.d/2
    const d=Math.min(rolled,limit)
    e.notes.push(clock+' o’clock · '+fmt(d)+(d<rolled?' after limiting deviation.':'.'))
    return offset(p,d,direction)
  }
  // Wounds are rolled per unsaved hit. Only one model can die from each.
  function damage(s,e,v,count,str,pierce,character=false) {
    if(!count) return 0
    const wounds=pool(s,e,v.name+' · S'+str+' damage',count,toDamage(str,v.t))
    const saved=v.save+pierce<=6?pool(s,e,v.name+' · save',wounds,v.save+pierce):0
    const unsaved=wounds-saved
    if(!unsaved) return 0
    const total=roll(s,e,v.name+' · wounds per hit',4,unsaved)
    return character?Math.min(v.w,total):Math.min(v.n-Number(!!v.hero),unsaved)
  }
  function resolve(s,e,hits,stone) {
    const broken=[],group=new Set(),results=[]
    for(const {v,bases,d,ranks,burst} of hits) {
      for(const f of engagement(s,v)) group.add(f)
      const str=stone?5:7-Math.floor((d+1e-5)/12),pierce=stone?2:3
      const count=burst?v.n:stone?bases.length:2*ranks
      const aimed=v.solo?count:Number(stone && bases.includes(heroSlot(v)))
      const detail=burst?count+' crew hit':stone?count+' bases touched':fmt(d)+' · '+ranks+' ranks × 2'
      e.notes.push(v.name+' · '+detail+' · S'+str+', −'+pierce+' save.')
      if(stone && v.engine && !v.disabled && roll(s,e,'Disable '+v.name+' on 6',6)===6) {
        v.disabled='Disabled'
        emit(e,{type:'engine_disabled',unit:v.id,engine:v.engine,reason:v.disabled})
        e.notes.push(v.name+' disabled by the stone.')
      }
      const before=v.n
      if(v.missileTurn!==round(s)) {v.missileTurn=round(s);v.beforeMissiles=v.n}
      let lost=damage(s,e,v,count-aimed,str,pierce)
      if(aimed) {
        const h=v.hero,loss=damage(s,e,h,aimed,str,pierce,true)
        if(loss) {
          magic.wounded(s,v)
          h.w-=loss
          e.notes.push(h.name+' suffers '+loss+' wound(s).')
          if(!h.w) {loseHero(s,v,e);lost++}
        }
      }
      casualties(v,lost,e)
      if(!v.solo) results.push(v.name+(v.engine?' crew':'')+' lose '+(before-v.n))
      else results.push(v.name+(v.n?' survives':' is slain'))
      if(!v.n) for(const f of opponents(s,v)) disconnect(f,v)
      else if(lost && !v.routing && (v.beforeMissiles-v.n)*4>=v.beforeMissiles) {
        if(!test(s,e,v,'missile rout')) broken.push(v)
        v.beforeMissiles=v.n
      }
    }
    e.message+=results.length?' '+results.join(', ')+'.':' No models hit.'
    closeRanks(s,[...group])
    clearPursuit(s,broken)
    if(broken.length) {
      e.message+=' '+broken.map(f=>f.name).join(' and ')+' rout!'
      breakUnits(s,e,broken)
    }
  }
  function fire(s,e,u,cmd) {
    const reason=blocked(s,u)
    if(reason) return reason
    const p={x:cmd.x,y:cmd.y},shot=aim(s,u,p)
    if(shot.error) return shot.error
    if(shot.risk && !cmd.risk) return 'Confirm the risk to friendly troops.'
    const first=u.lastShot==null
    u.lastShot=round(s)
    u.done=true
    const reportShot=env.beginShot(s,e,u)
    e.engine=u.engine
    if(u.engine==='stone') {
      const end=scatter(s,e,p,shot)
      e.shot={start:shot.start,aim:p,end,stone:true}
      e.message=(shot.blind?'Speculative shot':'Stone Thrower')+(end===p?' · direct hit.':' · scattered '+fmt(distance(p,end))+'.')
      e.notes.push('Aim '+fmt(shot.d)+' · 1″ radius. Every touched base is hit once.')
      resolve(s,e,template(s,end),true)
    } else {
      if(u.heat && roll(s,e,'Heat · +'+(u.heat-1)+' · bursts on 6+',6)+u.heat-1>=6) {
        u.disabled='Burst'
        e.message='Cannon explodes. Each gunner takes one hit.'
        e.notes.push('Explosion resolved at muzzle strength (S7).')
        emit(e,{type:'engine_disabled',unit:u.id,engine:u.engine,reason:u.disabled})
        resolve(s,e,[{v:u,d:0,burst:true}],false)
        return reportShot()
      }
      if(!first) u.heat++
      e.shot={start:shot.start,aim:p,end:shot.end}
      e.message='Cannon fires · heat '+u.heat+'.'
      e.notes.push(...shot.notes)
      resolve(s,e,shot.hits,false)
    }
    reportShot()
  }
  function spike(s,e,u) {
    if(u.engine!=='cannon' || u.disabled || engaged(u)) return 'No available cannon to spike.'
    const spiked=roll(s,e,'Spike cannon · 2+',6)>=2
    if(spiked) {
      u.disabled='Spiked'
      emit(e,{type:'engine_disabled',unit:u.id,engine:u.engine,reason:u.disabled})
    }
    e.message=spiked?'Gunners spike the cannon and stand.':'Spiking fails. The gunners stand.'
  }
  function abandon(s,e,u,captured=false) {
    if(!u.engine) return
    if(!u.disabled) {
      s.emplacements.push({x:u.x,y:u.y,a:u.a,w:u.w||u.base,h:u.h||u.depth,engine:u.engine,side:u.side,captured})
      e.notes.push(u.name+(captured?' captured.':' abandoned.'))
    }
    if(u.n) u.name=profiles[u.engine].crewName
    u.m=edition.race(u.race)?.m??4
    delete u.engine
  }
  function update(s,e) {
    if(!s.emplacements) return
    for(const u of s.units) if(u.engine) {
      if(!u.n) abandon(s,e,u)
      else u.m=u.n
    }
    for(const t of s.emplacements) if(!t.captured && own(s,1-t.side).some(v=>!v.routing && gap(t,v)<1e-5)) {
      t.captured=true
      e.notes.push(profiles[t.engine].name+' captured by the enemy.')
    }
  }
  function plan(s,u) {
    const orders=[]
    for(const v of own(s,1-u.side)) {
      if(v.routing) continue
      const p={x:v.x,y:v.y},shot=aim(s,u,p)
      if(shot.error || shot.risk || !shot.hits.length) continue
      const score=shot.hits.reduce((n,t)=>n+(t.ranks?2*t.ranks:t.bases.length),0)
      orders.push({score:shot.blind?score*.35:score,cmd:{kind:'bombard',id:u.id,...p}})
    }
    return orders.sort((a,b)=>b.score-a.score)[0]?.cmd
  }

  hooks.on('afterOrder',update)

  return {deploy,value,origin,blocked,move,trace,template,aim,fire,spike,abandon,update,plan}
}
if(typeof module!=='undefined') module.exports=createArtillery
