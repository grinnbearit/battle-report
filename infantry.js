// Third edition battle rules. References are printed pages in the supplied rulebook.
// Distances in tabletop inches. The position is the centre of the ranked bases.
const Infantry = (() => {
  const sides = ['Alderheim','Red Fang Clan']
  const phases = ['Charges','Movement','Combat','Reserves','Rallying','Shooting','Magic']
  // Phase IDs remain stable for existing saves and battle reports.
  const SHOOT=5,MAGIC=6,turnOrder=[0,1,SHOOT,2,3,MAGIC,4]
  const width=36, height=24, turns=6
  const rad=Math.PI/180, eps=1e-6
  const sin=a=>Math.sin(a*rad),cos=a=>Math.cos(a*rad)
  const wrap=a=>((a%360)+540)%360-180
  const offset=(u,d,a=u.a)=>({x:u.x+sin(a)*d,y:u.y-cos(a)*d})
  const bearing=(u,v)=>Math.atan2(v.x-u.x,u.y-v.y)/rad
  const proj=(u,v,a)=>(v.x-u.x)*sin(a)-(v.y-u.y)*cos(a)
  const extent=(u,a)=>(Math.abs(cos(u.a-a))*u.h+Math.abs(sin(u.a-a))*u.w)/2
  const unit=(s,id)=>s.units.find(u=>u.id===id)
  const live=s=>s.units.filter(u=>u.n>0)
  const own=(s,side=s.side)=>live(s).filter(u=>u.side===side)
  const enemies=(s,u)=>own(s,1-u.side)
  const actor=s=>s.pending?.side??s.side
  const round=s=>(s.turn-1)*2+s.side
  const fmt=n=>+n.toFixed(2)+'″'
  const terrain=[
    [2,11,4.3,10],[4.45,10.5,2.4,5.5],[34,1,4,3],
    [2,22,4,4],[33.5,22,5.5,4.5],[32,11,5,4,'ruin']
  ].map(([x,y,w,h,type='wood'])=>({x,y,w,h,a:0,type}))

  // The separation is the Euclidean distance between oriented base edges.
  function corners(u) {
    return [-1,1].flatMap(i=>[-1,1].map(j=>offset(offset(u,i*u.h/2),j*u.w/2,u.a+90)))
  }
  function overlaps(u,v,pad=0) {
    return [u.a,u.a+90,v.a,v.a+90].every(a=>
      Math.abs(proj(u,v,a))<extent(u,a)+extent(v,a)+pad-eps)
  }
  function gap(u,v) {
    if(overlaps(u,v)) return 0
    const toBox=(p,b)=>Math.hypot(Math.max(0,Math.abs(proj(b,p,b.a))-b.h/2),
      Math.max(0,Math.abs(proj(b,p,b.a+90))-b.w/2))
    return Math.min(...corners(u).map(p=>toBox(p,v)),...corners(v).map(p=>toBox(p,u)))
  }
  function off(u) {
    return u.x<extent(u,90)-eps || u.x>width-extent(u,90)+eps ||
      u.y<extent(u,0)-eps || u.y>height-extent(u,0)+eps
  }
  const rough=u=>terrain.some(t=>t.type==='wood' && overlaps(u,t))
  const speed=u=>rough(u) && !u.solo?Math.ceil(u.m)/2:u.m // p.40, halve then round up to half-inches
  function obstruction(s,u,clearance=0,except=null) {
    if(off(u)) return 'field edge'
    if(terrain.some(t=>t.type==='ruin' && overlaps(u,t))) return 'ruins'
    for(const v of live(s)) {
      if(v.id===u.id || v.id===except) continue
      if(overlaps(u,v)) return v.name
      if(clearance && (v.side!==u.side || (clearance===4 && v.routing)) &&
        overlaps(u,v,clearance) && gap(u,v)<clearance-eps) return clearance+'″ from '+v.name
    }
    return ''
  }
  const depthOf=u=>u.depth??u.base
  function size(u) {
    u.files=Math.min(u.files,u.n)
    u.rows=u.n?Math.ceil(u.n/u.files):0
    u.w=u.files*u.base
    u.h=u.rows*depthOf(u)
    return u
  }
  function regiment(id,name,portrait,weapon,x,y,files,rows,armour,shield) {
    const side=Number(portrait>=4),n=files*rows
    const save=7-armour-Number(shield)
    const points=(side?5.5:5)+[0,2,3][armour]+Number(shield)+(weapon==='spear'?1:weapon==='great'?2:0)
    const gear=[{sword:'Swords',axe:'Axes',spear:'Spears',great:'Great axes'}[weapon],
      ['','light armour','heavy armour'][armour],shield?'shields':''].filter(Boolean).join(', ')
    return size({id,name,side,portrait,weapon,gear,x,y,a:side?180:0,files,n,max:n,base:(side?25:20)/25.4,
      m:4-Math.max(0,6-save)/2,points,save,shield,ws:3,bs:3,str:3,t:side?4:3,i:side?2:3,ld:7,cl:7,
      leader:true,contacts:{},follow:false,charged:false,unformed:false,routing:false,
      spent:0,man:0,done:false})
  }
  // pp. 40, 63, 83, 241, 250. Double the equipped rider cost and
  // add half the attacking animal. Natural hide adds no barding weight.
  function cavalry(orc,x,y) {
    const u=orc?regiment('boars','Boar Riders',7,'mountedSpear',x,y,6,1,1,true):
      regiment('knights','Knights',3,'lance',x,y,5,1,2,true)
    u.mount=orc?{name:'Boars',attack:'gore',m:7,i:3,ws:3,str:3}:
      {name:'Warhorses',attack:'stomp',m:8,i:3,ws:3,str:4}
    u.base=25/25.4
    u.depth=50/25.4
    u.points=2*(u.points+(orc?1:2))+3
    u.gear=orc?'Spears, light armour, shields':'Lances, heavy armour, shields'
    u.m=u.mount.m-(orc?1:1.5)
    u.save-=orc?2:1
    return size(u)
  }
  // Standard level 10 generals (pp. 223, 229). A joined model occupies
  // one real slot in n, but keeps its own wounds, weapons and points.
  function general(side) {
    return {id:side?'gruk':'konrad',name:side?'Gruk Ironjaw':'Konrad Vale',side,
      m:3.5,ws:5,bs:4,str:4,t:side?5:4,w:2,i:side?3:4,attacks:3,ld:8,cl:7,
      save:5,shield:true,points:side?67:61,weapon:side?'axe':'sword'}
  }
  const centre=u=>Math.floor((u.files-1)/2)
  const heroSlot=u=>!u.hero?-1:u.hero.rear?u.n-1:
    u.solo || u.hero.leads?centre(u):u.mount && u.files>1?u.files-1:Math.min(u.n-1,centre(u)+1)
  const officer=u=>u.leader && !u.solo && !u.hero?.leads
  const led=u=>u.leader || u.hero?.leads || u.solo
  const heroProfile=u=>({...u.hero,bonus:0,pierce:0})
  const leadership=u=>u.hero && (u.hero.leads || u.solo)?u.hero.ld:
    Math.min(10,u.ld-Number(!!(u.leader && u.disgraced))+Number(!!u.enthuse)-Number(!!u.dispirit))
  function testLeadership(s,u,name) {
    const ld=leadership(u)
    if(!['rout','missile rout','rally'].includes(name)) return ld
    const g=own(s,u.side).find(f=>f.hero && !f.hero.wizard)
    if(!g || g.hero.ld<=ld || g===u && (g.solo || g.hero.leads)) return ld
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
    const f=regiment(h.id,h.name,h.side?4:1,h.weapon,0,0,1,1,1,true)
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
    }
    if(!u.solo) u.m=u.pace
    delete u.hero
  }
  function heroOrders(s,u) {
    if(!u?.hero || u.solo || s.phase!==0 || s.side!==u.side || s.pending || s.declarations.length ||
       u.routing || u.pursuing || u.unformed || s.winner!==null) return []
    if(u.hero.leads) return u.hero.handover || u.hero.tookCommand===round(s)?[]:['handover']
    const orders=u.hero.ld>u.ld?['lead']:[]
    if(!engaged(u) || u.hero.rear && !allocations(s,u).some(g=>g.exposed.includes(heroSlot(u)))) orders.push('leave')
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
      e.message=h.name+' takes command of '+u.name+'. Leadership '+h.ld+'.'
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
      if(engaged(u)) closeRanks(s,engagement(s,u))
      e.message=h.name+' leaves '+u.name+' and may act independently.'
    } else {
      h.rear=kind==='rear'
      e.message=h.name+' moves to the '+kind+' rank.'
    }
  }
  function joinPath(s,u,v) {
    if(!u?.solo || !ready(s,u) || ![1,3].includes(s.phase) || !v?.n || v===u || v.side!==u.side ||
       v.hero || v.engine || v.routing || v.pursuing || v.unformed || engaged(v)) return
    const p={...v}
    addHero(p,u.hero)
    const clearance=s.phase===3?4:1
    if(obstruction(s,p,clearance,u.id)) return
    // Move to the nearest edge, then displace an ordinary model to the rear.
    const clamp=(x,max)=>Math.min(max,Math.max(-max,x))
    const q=offset(offset(v,clamp(proj(v,u,v.a),v.h/2)),clamp(proj(v,u,v.a+90),v.w/2),v.a+90)
    const a=bearing(u,q),d=Math.max(0,Math.hypot(u.x-q.x,u.y-q.y)-u.base/2)
    if(d>remaining(u)+eps) return
    const step=travel(s,{...u,a},d,'move',remaining(u),clearance,v.id)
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

  function start(seed=1,scenario="field",archers=true,mounted=archers,characters=mounted,books=characters?magic.defaults:null,engines=!!books && characters) {
    const s={scenario,seed,turn:1,side:0,phase:0,pending:null,declarations:[],winner:null,units:[
      regiment('pike','Spearmen',0,'spear',12.25,16.9,6,3,1,true),
      regiment('guard','Swordsmen',1,'sword',23.65,18.2,6,3,1,true),
      regiment('orc','Orc Warriors',4,'axe',12.25,7.6,5,3,1,true),
      regiment('tusk','Black Tusks',5,'great',23.4,5.9,6,3,1,false)
    ]}
    if(scenario==='flank') {
      const [pike,guard,orc,tusk]=s.units
      Object.assign(orc,{x:14,y:11,rounds:1})
      Object.assign(pike,{x:14,y:orc.y+(orc.h+pike.h)/2,rounds:1})
      Object.assign(guard,{x:22.5,y:10.03,a:-90})
      Object.assign(tusk,{x:26.5,y:5.6})
      connect(pike,orc,0)
    }
    if(archers) {
      const bow=regiment('bow','Archers',2,'bow',18.2,20.6,8,1,1,false)
      const red=regiment('redbow','Orc Bowmen',6,'bow',18.2,3.1,8,1,1,false)
      if(scenario==='flank') {
        Object.assign(bow,{x:22,y:18})
        Object.assign(red,{x:9,y:3})
      }
      for(const u of [bow,red]) {
        u.range=24
        u.gear='Bows · 24″, S3 · Light armour'
        u.points+=2
        s.units.push(u)
      }
    }
    if(mounted) {
      const [pike,guard,orc,tusk]=s.units
      // Leave a clear lane between the west wood and the foot regiments.
      pike.x=orc.x=14.5
      if(scenario==='flank') {
        guard.x+=.5
        if(archers) unit(s,'redbow').x=18.5
      } else tusk.x=24.65 // keep a shooting lane between the two orc regiments
      s.units.push(cavalry(false,8.85,18.8),cavalry(true,8.85,6.25))
    }
    if(characters) {
      s.characters=true
      addHero(unit(s,'pike'),general(0))
      addHero(unit(s,'orc'),general(1))
    }
    if(books) {
      s.magic=true
      // Leave room for the Black Tusks’ partial fourth rank.
      if(archers && scenario!=='flank') unit(s,'redbow').y=1.95
      addHero(unit(s,'guard'),magic.wizard(0,books[0]))
      addHero(unit(s,'tusk'),magic.wizard(1,books[1]))
    }
    if(engines) artillery.deploy(s)
    return s
  }

  // A contact stores each regiment's own engaged edge. A whole connected
  // component fights once, whichever participant the player selects (p. 64).
  const engaged=u=>Object.keys(u.contacts).length>0
  const opponents=(s,u)=>s.units.filter(v=>v.id in u.contacts)
  function connect(u,v,face) {
    u.contacts[v.id]=0
    v.contacts[u.id]=face
  }
  function disconnect(u,v) {
    for(const [a,b] of [[u,v],[v,u]]) {
      delete a.contacts[b.id]
      if(!engaged(a)) Object.assign(a,{charged:false,follow:false,rounds:0,stragglers:0,pushed:false,yielded:false})
    }
  }
  function engagement(s,u) {
    const group=new Set([u])
    for(const f of group) for(const v of opponents(s,f)) group.add(v)
    return s.units.filter(f=>group.has(f))
  }
  function upgrade(s) {
    for(const u of s.units) {
      u.bs??=3
      if(u.contacts) continue
      u.contacts=u.foe?{[u.foe]:u.face}:{}
      delete u.foe
      delete u.face
    }
    if(s.pending?.kind==='pursuit' && !s.routes) {
      const {id,target}=s.pending, v=unit(s,target),u=unit(s,id)
      s.routes=[{id:target,direction:u.a+u.contacts[target],chasing:[],choices:[{id,count:fighters(u,v).front}]}]
      disconnect(u,v)
    }
    return s
  }

  // A fixed stream can be supplied to reproduce rulebook examples in tests.
  function die(s,sides=6) {
    if(s.dice?.length) return s.dice.shift()
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
    return 1+Math.floor(s.seed*sides/4294967296)
  }
  function test(s,e,u,name,stat='ld',bonus=0) {
    const nervous=u.mount?.attack==='gore' && ['rout','missile rout','panic'].includes(name)
    const base=stat==='ld'?testLeadership(s,u,name):stat==='cl' && u.hero?.leads?u.hero.cl:u[stat]
    if(base>leadership(u) && stat==='ld') e.notes.push('General within 12″ · +1 Leadership (p. 94).')
    const target=base+bonus-Number(!!u.unformed)-Number(nervous)
    if(nervous) e.notes.push('Boar Riders · −1 to '+name+' for an unruly mount (p. 241).')
    const rolls=[die(s),die(s)],pass=rolls[0]+rolls[1]<=target
    e.rolls.push({name:u.name+' · '+name+' ≤ '+target,rolls,pass})
    e.notes.push(u.name+' '+(pass?'pass':'fail')+' '+name+' ('+rolls.join(' + ')+' vs '+target+').')
    return pass
  }
  function reservable(s,u) {
    return !u.engine && !engaged(u) && !u.routing && !u.pursuing && !u.unformed && !u.noReserve && !rough(u) &&
      !live(s).some(v=>v!==u && (v.side!==u.side || v.routing) && gap(u,v)<=4+eps)
  }
  function ready(s,u) {
    if(!u?.n || s.winner!==null) return false
    if(s.pending) return u.id===s.pending.id
    if(s.phase===MAGIC) return !magic.blocked(s,u)
    if(u.side!==s.side || u.done) return false
    if(s.phase===2) return engaged(u)
    if(engaged(u) || u.routing || u.pursuing || u.unformed) return false
    if(u.engine) return s.phase===1 || s.phase===SHOOT && !artillery.blocked(s,u)
    if(s.phase===SHOOT) return !!u.range && u.chargedTurn!==round(s)
    if(!u.m) return false
    if(s.phase===0) return !u.evaded && (u.files>1 || u.solo) && !s.declarations.some(d=>d.id===u.id)
    if(s.phase===3) return u.reserve
    return s.phase===1
  }
  const remaining=u=>Math.max(0,u.m-u.spent)
  function wheel(u,angle,kind='wheel') {
    // One corner of the front rank stays fixed. Measure the opposite edge's arc.
    const sign=Math.sign(angle)*(kind==='backWheel'?-1:1)
    const radius=kind==='pivot'?0:sign*u.w/2
    const anchor=offset(offset(u,u.h/2),radius,u.a+90)
    const a=wrap(u.a+angle)
    return {...u,...offset(offset(anchor,-radius,a+90),-u.h/2,a),a}
  }
  // Sample the swept footprint, then bisect the last step at the stopping boundary.
  function travel(s,u,d,kind,budget,clearance,except=null,zones=[]) {
    const rotation=['wheel','backWheel','pivot'].includes(kind)
    const cost=rotation?Math.abs(d)*rad*u.w*(kind==='pivot'?.5:1):Math.abs(d)
    const multiplier=['back','backWheel','pivot'].includes(kind)?2:1
    const at=t=>rotation?wheel(u,d*t,kind):{...u,...offset(u,d*t)}
    let used=0,t=0,current=u,stop=''
    const blocked=p=>obstruction(s,p,clearance,except) ||
      (zones.some(zone=>overlaps(p,zone))?'protected 4″ zone':'')
    const steps=Math.max(1,Math.ceil(cost*24),rotation?Math.ceil(Math.abs(d)*1.5):1)
    for(let i=1;i<=steps;i++) {
      const rate=cost*multiplier*u.m/speed(current)
      const next=Math.min(i/steps,t+(budget-used)/rate)
      let p=at(next)
      stop=blocked(p)
      if(stop) {
        let low=t,high=next
        for(let j=0;j<16;j++) {
          const mid=(low+high)/2
          if(blocked(at(mid))) high=mid
          else low=mid
        }
        used+=(low-t)*rate
        current=at(low)
        t=low
        break
      }
      used+=(next-t)*rate
      current=p
      t=next
      if(used>=budget-eps) break
    }
    return {pose:current,used,stop,fraction:t,amount:t*d,distance:t*cost}
  }
  function manoeuvre(s,u,cmd,e) {
    if(u.solo && cmd.kind==='turn' && Number.isFinite(cmd.value)) {
      const a=wrap(u.a+cmd.value)
      if(obstruction(s,{...u,a},s.phase===3?4:1)) return 'No room to turn.'
      u.a=a
      e.message=u.name+' turns freely.'
      return
    }
    if(u.solo && !['move','hold'].includes(cmd.kind)) return 'A lone character moves and turns freely.'
    const {kind,value}=cmd,complex=['back','backWheel','pivot'].includes(kind)
    const simple=['turn','reform','wheel'].includes(kind)
    const clearance=s.phase===3?4:1
    if(kind==='hold') {u.done=true;e.message=u.name+' halt.';return}
    if(!Number.isFinite(value) || !value || !(complex || simple || kind==='move')) return 'Choose a valid order.'
    if((complex || simple) && (u.man>=3 || u.man>0 && (!led(u) || rough(u)))) return 'No further manoeuvres permitted.'
    if(complex && (u.man || !led(u) || u.files===1)) return 'A complex manoeuvre must be the first, with a leader and multiple files.'
    if(complex && kind!=='back' && u.spent>eps) return 'This wheel must be the only movement.'
    const original={...u}
    let p={...u},desc=''
    if(kind==='turn') {
      if(![-90,90,180].includes(value)) return 'Turn 90° or 180°.'
      if(Math.abs(value)===90) p.files=u.rows
      p.a=wrap(u.a+value)
      size(p)
      desc='turn '+(value===180?'about':value<0?'left':'right')
    } else if(kind==='reform') {
      if(rough(u)) return 'No frontage changes in woods.'
      if(!Number.isInteger(value) || Math.abs(value)>4 || u.files+value<2 || u.files+value>u.n) return 'Change frontage by up to four models.'
      p.files+=value
      size(p)
      Object.assign(p,offset(u,(u.h-p.h)/2))
      desc='form '+p.files+' files'
    } else {
      if(remaining(u)<eps) return 'Movement allowance spent.'
      if(['move','back'].includes(kind) && (value<0 || value>remaining(u)/(complex?2:1)+eps)) return 'Choose a shorter distance.'
      if(!['move','back'].includes(kind) && Math.abs(value)>180) return 'Wheel at most 180°.'
      const r=travel(s,u,kind==='back'?-value:value,kind,remaining(u),clearance)
      p=r.pose
      p.spent=u.spent+r.used
      if(s.phase===3) p.reserveTravel=(u.reserveTravel||0)+r.distance
      if(r.stop || complex) p.done=true
      desc=(kind==='move'?'advance ':kind==='back'?'retire ':'wheel ')+
        (['move','back'].includes(kind)?fmt(Math.abs(r.amount)):Math.abs(r.amount).toFixed(1)+'° '+(value<0?'left':'right'))+
        (r.stop?' and halt at '+r.stop:'')
    }
    if(['turn','reform'].includes(kind)) {
      const error=obstruction(s,p,clearance)
      if(error) return 'Formation blocked by '+error+'.'
    }
    if(complex || simple) {
      if((complex || u.man) && !test(s,e,u,'manoeuvre')) {
        u.done=true
        if(complex) u.noReserve=true
        e.message=u.name+' fail to manoeuvre and halt.'
        return
      }
      p.man=complex?3:u.man+1
    }
    Object.assign(u,p)
    if(Math.hypot(u.x-original.x,u.y-original.y)>.02) e.arrow=[original.x,original.y,u.x,u.y]
    e.message=u.name+' '+desc+'.'
    if(s.phase===3 && u.reserveTravel>6+eps) e.notes.push('Over 6″ in reserves. Enemy shooting suffers −1 next turn (p. 53).')
    e.notes.push(fmt(remaining(u))+' left · '+u.man+' of 3 manoeuvres used. See pp. 47–49.')
  }

  // Declarations are stored without checking the distance. The defender chooses a
  // response before the first charge moves. The shortest suitable wheel is automatic.
  function visible(s,u,v) {
    if(!u.solo && proj(u,v,u.a)<=0) return false
    const ray={...u,w:.005,h:Math.hypot(u.x-v.x,u.y-v.y),x:(u.x+v.x)/2,y:(u.y+v.y)/2,a:bearing(u,v)}
    return ![...terrain,...live(s)].some(t=>{
      if(t===u || t===v || !overlaps(ray,t)) return false
      if(t.type!=='wood') return true
      if(rough(u) && gap(u,v)<=2) return false
      const edge=offset(v,2,bearing(v,u))
      return !overlaps(t,v) || overlaps(t,{...edge,w:.01,h:.01,a:0})
    })
  }
  function targets(s,u) {
    if(u.engine || engaged(u)) return []
    return enemies(s,u).filter(v=>!v.routing && !v.pursuing && visible(s,u,v))
  }
  const edgeName=face=>Math.abs(face)===180?'rear':face?'flank':'front'
  // p. 59 diagrams. Check the whole wheel and advance, not just the start.
  function protectedZones(v,face) {
    if(!face) return []
    const rear=Math.abs(face)===180
    const front={...offset(v,v.h/2+2),a:v.a,w:v.w+(rear?8:0),h:4}
    if(!rear) return [front]
    return [front,...[-90,90].map(side=>({
      ...offset(v,v.w/2+2,v.a+side),a:v.a,w:4,h:v.h
    }))]
  }
  function faceOf(u,v) {
    // Which of v's edges is being approached? Protect the front and sides for 4″.
    const along=proj(v,u,v.a),across=proj(v,u,v.a+90)
    if(along>v.h/2 && Math.abs(across)<v.w/2+extent(u,v.a+90) && along-v.h/2-extent(u,v.a)<4) return 0
    if(Math.abs(across)>v.w/2 && Math.abs(along)<v.h/2+extent(u,v.a) && Math.abs(across)-v.w/2-extent(u,v.a+90)<4) return across>0?90:-90
    return wrap(90*Math.round(wrap(bearing(v,u)-v.a)/90))
  }
  function chargePath(u,v,s) {
    if(!u.m) return null
    if(v.solo && !engaged(v)) v={...v,a:bearing(v,u)}
    const face=v.solo && !engaged(v)?0:faceOf(u,v),normal=v.a+face,attack=wrap(normal+180)
    const sideWidth=extent(v,normal+90)*2,halfDepth=extent(v,normal)
    const zones=protectedZones(v,face)
    const limit=u.solo?180:2*u.m/u.w/rad
    let best=null
    for(let n=0;n<=Math.min(180,limit);n++) {
      for(const angle of n?[n,-n]:[0]) {
        const w=angle?(u.solo?{...u,a:wrap(u.a+angle)}:wheel(u,angle)):u
        const error=wrap(w.a-attack)
        if(Math.abs(error)>=85) continue
        const distance=(proj(v,w,normal)-halfDepth-u.h/2)/cos(error)
        if(distance< -eps) continue
        const dest={...w,...offset(w,Math.max(0,distance)),a:attack}
        const overlap=(sideWidth+u.w)/2-Math.abs(proj(v,dest,normal+90))
        if(overlap<.05 || zones.some(z=>overlaps(dest,z))) continue
        if(!edgeBases(v,dest,face).length) continue
        if(s && live(s).some(f=>f.id!==u.id && f.id!==v.id && overlaps(dest,f))) continue
        const cost=u.solo?0:Math.abs(angle)*rad*u.w
        const need=distance+cost
        const penalty=(Math.abs(error)>22.5?100:0)+Math.max(0,Math.min(sideWidth,u.w)-overlap)*.6+
          (need>2*u.m+eps?20:0)+cost
        if(!best || penalty<best.penalty) best={angle,face,dest,distance:Math.max(distance,0),error,need,penalty}
      }
      if(best?.penalty<eps) break
    }
    return best
  }
  function unform(s,u) {
    u.unformed=true
    u.recover=round(s)+(u.side===s.side?2:1)
    u.done=true
  }
  function charge(s,u,v,e,evaded) {
    u.chargedTurn=round(s)
    const initial={...u},r=evaded?null:chargePath(u,v,s)
    const face=r?.face??faceOf(u,v)
    const zones=evaded?[]:protectedZones(v,face)
    const pinned=Object.values(v.contacts).includes(0)
    let budget=u.m*2,stop='',late=false
    u.done=true
    if(r?.angle && u.solo) u.a=wrap(u.a+r.angle)
    else if(r?.angle) {
      const turn=travel(s,u,r.angle,'wheel',budget,0,null,zones)
      late=gap(u,v)<4 || gap(turn.pose,v)<4
      Object.assign(u,turn.pose)
      budget-=turn.used
      stop=turn.stop
      e.notes.push('Wheel '+r.angle+'° costs '+fmt(turn.used)+(late?' inside 4″. Charge bonus lost.':'.'))
    }
    let hit=false
    if(!stop) {
      const run=travel(s,u,r&&!evaded?r.distance:budget,'move',budget,0,r&&!evaded?v.id:null,zones)
      budget-=run.used
      Object.assign(u,run.pose)
      if(r && !evaded && !run.stop && run.fraction>=1-eps &&
        !obstruction(s,r.dest,0,v.id)) {
        Object.assign(u,{x:r.dest.x,y:r.dest.y,a:r.dest.a,rounds:0})
        if(!engaged(v)) v.rounds=0
        if(v.solo && !engaged(v)) v.a=wrap(r.dest.a+180)
        connect(u,v,face)
        const short=Math.max(0,Math.abs(sin(r.error))*u.w/2-budget)
        const oblique=Math.abs(r.error)>22.5
        u.stragglers=short>eps?Math.min(u.files-1,Math.ceil(short/(u.base*Math.abs(sin(r.error))))):0
        u.unformed=oblique || !!u.stragglers
        u.charged=!late && !u.unformed
        if(u.unformed) e.notes.push(oblique?'Oblique impact beyond 22½°. Unformed.':'Incomplete alignment. '+u.stragglers+' straggle. Unformed.')
        if(face) e.notes.push(Math.abs(face)===180?'Rear attack. Shields ignored against this enemy.':'Flank attack. Only free models can turn to fight.')
        hit=true
      }
    }
    if(!hit) {
      if(v.n && overlaps(u,v)) {
        const run=travel(s,initial,initial.m*2,'move',initial.m*2,0)
        Object.assign(u,run.pose)
      }
      if(stop || zones.length) e.notes.push('Charge blocked or short. Flank and rear routes must avoid the protected 4″ zones (p. 59).')
      unform(s,u)
      e.message=u.name+' fail the charge and become unformed.'
      e.notes.push('Halt until the end of their next movement phase. Losing the first round breaks them automatically (p. 60).')
    } else {
      e.message=u.name+' charge '+v.name+' in the '+edgeName(face)+'.'
      if(pinned && face) {
        if(Math.abs(r.error)>22.5) e.notes.push('Oblique impact. No flank panic test (p. 73).')
        else if(canDefendBoth(s,v,u)) e.notes.push('Warhorses can stomp sideways or behind while riders defend the front. No panic test (p. 73).')
        else {
          const held=test(s,e,v,'panic','cl')
          e.message+=held?' Panic passed.':' Panic! '+v.name+' rout.'
          if(!held) breakUnits(s,e,[v])
        }
      }
    }
    e.notes.push('Charge allowance '+fmt(initial.m*2)+' · spent '+fmt(initial.m*2-budget)+'.')
    e.arrow=[initial.x,initial.y,u.x,u.y]
  }
  function startMoves(s,e) {
    s.phase=1
    for(const u of own(s)) {
      u.done=!!(u.done || engaged(u) || u.unformed || u.routing || u.pursuing)
      u.spent=u.man=0
      if(u.routing && u.broke<round(s)) {
        const chasers=enemies(s,u).filter(f=>f.pursuing===u.id)
        flee(s,u,chasers.length?u.a:nearestEdge(u),e,chasers)
      }
    }
    e.message ||= sides[s.side]+' begin movement.'
  }
  function nextDeclaration(s,e) {
    while(s.declarations.length) {
      const target=unit(s,s.declarations[0].target)
      if(target.n && !target.routing && !target.evaded) break
      const attacker=unit(s,s.declarations.shift().id)
      charge(s,attacker,target,e,true)
    }
    const d=s.declarations[0]
    if(!d) {s.pending=null;startMoves(s,e);return}
    s.pending={kind:'response',id:d.target,target:d.id,side:1-s.side}
    e.message ||= unit(s,d.id).name+' declare against '+unit(s,d.target).name+'.'
  }
  function respond(s,cmd,e) {
    const d=s.declarations.shift(),u=unit(s,d.id),v=unit(s,d.target)
    const evaded=cmd.kind==='evade'
    if(cmd.kind==='spike') {
      const error=artillery.spike(s,e,v)
      if(error) return error
    }
    if(evaded) {
      if(engaged(v)) return 'An engaged regiment cannot run from a new charge.'
      if(v.unformed) return 'An unformed unit must stand.'
      artillery.abandon(s,e,v)
      if(test(s,e,v,'evade')) v.evaded=true
      else {v.routing=true;v.broke=round(s)}
      flee(s,v,bearing(u,v),e)
    }
    s.pending=null
    if(evaded && !d.redirected && led(u) && u.man<3) {
      const choices=targets(s,u).filter(t=>{
        if(t===v || t.evaded) return false
        const path=chargePath(u,t,s)
        return path && path.need<=u.m*2+eps
      }).map(t=>t.id)
      if(choices.length) {
        s.pending={kind:'redirect',id:u.id,target:v.id,side:u.side,choices}
        e.message=v.name+(v.routing?' rout.':' run away.')+' '+u.name+' can redirect.'
        return
      }
    }
    if(cmd.kind==='fire') {
      const error=fireRestriction(s,v,u)
      if(error) return error
      v.reacted=round(s)
      if(test(s,e,v,'stand and shoot')) {
        v.firedAtCharge=round(s)
        if(v.engine) {
          const error=artillery.fire(s,e,v,{x:u.x,y:u.y,risk:cmd.risk})
          if(error) return error
        } else volley(s,e,v,u,true)
      } else e.message=v.name+' fail to fire and stand.'
    }
    const fireMessage=e.message
    if(u.n && !u.routing) {
      charge(s,u,v,e,evaded || !v.n || v.routing)
      if(fireMessage) e.message=fireMessage+' '+e.message
    }
    if(!s.pending) nextDeclaration(s,e)
  }

  // p. 59. A new target receives its own reaction. The old declaration
  // remains spent if the charger fails the Leadership test.
  function redirect(s,e,cmd) {
    const {id,target,choices}=s.pending
    const u=unit(s,id)
    if(cmd.kind==='redirect' && !choices.includes(cmd.target)) return 'Choose an available redirect target.'
    s.pending=null
    if(cmd.kind==='redirect' && test(s,e,u,'redirect')) {
      s.declarations.unshift({id,target:cmd.target,redirected:true})
      e.message=u.name+' redirect towards '+unit(s,cmd.target).name+'.'
    } else charge(s,u,unit(s,target),e,true)
    nextDeclaration(s,e)
  }

  // Shooting on a level table (pp. 50–57). Clip a sight segment against a
  // rotated box. A wholly intervening wood blocks even a grazing shot.
  function interval(from,to,box) {
    let lo=0,hi=1
    for(const a of [box.a,box.a+90]) {
      const x=proj(box,from,a),d=proj(from,to,a),r=extent(box,a)
      if(Math.abs(d)<eps) {
        if(Math.abs(x)>r-eps) return null
      } else {
        const t1=(-r-x)/d,t2=(r-x)/d
        lo=Math.max(lo,Math.min(t1,t2))
        hi=Math.min(hi,Math.max(t1,t2))
        if(hi-lo<eps) return null
      }
    }
    return [lo,hi]
  }
  function lane(u,p,q,blockers) {
    const d=Math.hypot(p.x-q.x,p.y-q.y),a=bearing(p,q)
    let cover=false
    const sides=[[],[]]
    const ray={x:(p.x+q.x)/2,y:(p.y+q.y)/2,h:d,w:0,a}
    for(const b of blockers) {
      const cut=interval(p,q,b)
      if(cut) {
        if(b.type!=='wood') return null
        const [lo,hi]=cut
        if(lo>eps && hi<1-eps || (hi-lo)*d>2+eps) return null
        if(hi>=1-eps) cover=true
        continue
      }
      const t=proj(p,b,a),span=extent(b,a)
      if(t+span<=eps || t-span>=d-eps) continue
      const side=proj(p,b,a+90)
      sides[Number(side>0)].push({b,lo:t-span,hi:t+span,clear:Math.abs(side)-extent(b,a+90)})
    }
    // Only paired obstacles straddling the shot form a gap (p. 51).
    for(const l of sides[0]) for(const r of sides[1]) {
      if(l.b.side!==1-u.side && r.b.side!==1-u.side) continue
      if(l.lo>r.hi || r.lo>l.hi) continue
      if([l,r].some(t=>t.clear<=2+eps && gap(ray,t.b)<=2+eps)) return null
    }
    return {cover}
  }
  function baseAt(u,i) {
    const row=Math.floor(i/u.files),n=Math.min(u.files,u.n-u.files*row)
    const centre=offset(offset(u,u.h/2-(row+.5)*depthOf(u)),(i%u.files-(n-1)/2)*u.base,u.a+90)
    return {...centre,w:u.base,h:depthOf(u),a:u.a}
  }
  function shots(s,u,v,aimHero=false) {
    if(!u?.range || !v?.n || !u.n || u.side===v.side || engaged(u) || u.routing || u.pursuing || u.unformed) return []
    const blockers=[...terrain,...live(s).filter(f=>f!==u && f!==v)]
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
  function fireRestriction(s,u,v) {
    if(!(u?.range || u?.engine) || !v?.n || u.unformed || engaged(u)) return 'This unit cannot fire at chargers.'
    if(u.reacted===round(s)) return 'Already attempted reaction fire this turn.'
    if(gap(u,v)<=v.m+eps) return 'Too close. Chargers started within half their charge allowance.'
    if(u.engine) return artillery.blocked(s,u) || artillery.aim(s,u,v).error || ''
    if(v.solo && !shots(s,u,v).some(l=>!l.sheltered || l.d<=u.range/2+eps)) return 'No eligible shot at the character.'
    if(!shots(s,u,v).length) return 'No clear shot in the forward arc. Turning prevents fire.'
    return ''
  }
  // Allocate every hit independently before casualties, including friendly fire.
  function scatter(s,e,group) {
    const smallest=Math.min(...group.map(f=>f.n))
    const weights=group.map(f=>Math.floor(f.n/smallest))
    const total=weights.reduce((a,b)=>a+b,0)
    let span=6
    while(span<total) span*=6
    const dice=[]
    let n
    do {
      n=0
      for(let size=1;size<span;size*=6) {
        const d=die(s)
        dice.push(d)
        n=6*n+d-1
      }
    } while(n>=span-span%total)
    let index=Math.floor(n/Math.floor(span/total))
    const target=group.find((f,i)=>(index-=weights[i])<0)
    e.rolls.push({name:'Hit → '+target.name,rolls:dice})
    return target
  }
  function volley(s,e,u,v,reaction=false,aimHero=false) {
    const group=engagement(s,v),lines=shots(s,u,v,aimHero)
    const moved=!reaction && (u.spent>eps || u.man>0)
    const shotsByType=new Map(),hitsByUnit=new Map()
    const inRange=lines.filter(l=>l.sheltered?l.d<=u.range/2+eps:reaction || l.d<=u.range+eps)
    if(lines.some(l=>l.sheltered)) e.notes.push('Troops shelter the character. Only shots within half range count (p. 92).')
    e.arrow=[u.x,u.y,v.x,v.y]
    e.notes.push(u.name+' · BS'+u.bs+' · '+lines.length+' with sight, '+inRange.length+' firing. Bow '+fmt(u.range)+', S3.')
    if(lines.length) e.notes.push('Ranges by file · '+lines.map(l=>fmt(reaction?Math.min(l.d,u.range):l.d)).join(', ')+'.')
    if(group.length>1) e.notes.push('Fire into combat · each hit is shared by lot among '+group.map(f=>f.name).join(', ')+'.')
    for(const l of inRange) {
      const reasons=[]
      if(v.solo || aimHero) reasons.push('character')
      if(moved) reasons.push('movement')
      if(v.rapidTurn===round(s)) reasons.push('rapid target')
      if(reaction) reasons.push('charging target')
      if(l.d>u.range/2+eps) reasons.push('long range')
      if(l.cover) reasons.push('woods')
      if(v.engine && v.disabled!=='Burst') reasons.push('engine cover')
      const key=reasons.join(', ')+l.rear
      if(!shotsByType.has(key)) shotsByType.set(key,{reasons,rear:l.rear,count:0})
      shotsByType.get(key).count++
    }
    for(const {count,reasons,rear} of shotsByType.values()) {
      const threshold=Math.max(2,7-u.bs+reasons.length)
      e.notes.push(count+' shot'+(count===1?'':'s')+' · '+threshold+'+ to hit'+(reasons.length?' · −1 '+reasons.join(', −1 '):'')+'.')
      let hits=pool(s,e,'Bow · hit',count,Math.min(6,threshold))
      if(threshold>6) hits=pool(s,e,'Confirm',hits,threshold-3)
      for(let i=0;i<hits;i++) {
        const target=group.length>1?scatter(s,e,group):v
        const noShield=(target===v && aimHero?target.hero:target).shield && (target===v?rear:Math.abs(wrap(bearing(target,u)-target.a))>=135)
        const key=target.id+noShield
        if(!hitsByUnit.has(key)) hitsByUnit.set(key,{target,noShield,count:0})
        hitsByUnit.get(key).count++
      }
    }
    const losses=new Map()
    for(const {target,noShield,count} of hitsByUnit.values()) {
      const victim=target===v && aimHero?target.hero:target
      const wounds=pool(s,e,victim.name+' · damage',count,toDamage(3,victim.t))
      const save=victim.save+Number(noShield)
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
        casualties(f,1)
      } else {
        const slain=Math.min(loss,f.n-Number(!!f.hero))
        casualties(f,slain)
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
    e.notes.push(e.message)
  }
  function clearPursuit(s,broken) {
    for(const f of live(s)) if(f.pursuing) {
      const target=unit(s,f.pursuing)
      if(broken.includes(f) || !target.n || gap(f,target)>.001) {
        f.pursuing=null
        if(!broken.includes(f)) unform(s,f)
      }
    }
  }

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
  const allocations=(s,u)=>assign(u,opponents(s,u))
  const fighters=(u,v)=>assign(u,[v])[0]
  function pool(s,e,name,n,threshold,marked=false) {
    if(n<=0 || !Number.isFinite(threshold)) return 0
    const rolls=Array.from({length:n},()=>die(s))
    e.rolls.push({name,threshold,rolls,marked})
    return rolls.filter(d=>d>=threshold).length
  }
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
  function casualties(u,loss) {
    if(!loss) return
    const faces=Object.values(u.contacts)
    const a=u.a+(faces.includes(0)?0:faces[0]??(u.routing?180:0))
    const edge=extent(u,a)
    u.n=Math.max(0,u.n-loss)
    if(u.n===1 && u.hero && !u.solo) {
      // Keep the unit id and its outstanding contacts when the last
      // ordinary soldier falls. The survivor now fights alone.
      const f=single(u.hero)
      for(const k of ['name','weapon','ws','bs','str','t','ld','i','m','gear','save','shield','points','solo','max','leader']) u[k]=f[k]
      delete u.range
      delete u.mount
      delete u.depth
      u.base=f.base
      u.hero.rear=u.hero.leads=false
      delete u.hero.handover
    }
    size(u)
    if(u.n) Object.assign(u,offset(u,edge-extent(u,a),a))
  }

  const nearestEdge=u=>[u.y,width-u.x,height-u.y,u.x]
    .map((d,i)=>({d,a:i*90})).sort((a,b)=>a.d-b.d)[0].a
  function flee(s,u,a,e,pursuers=[],secondHack) {
    const origin={...u}
    u.a=wrap(a)
    let distance=0,spent=0
    while(spent<2*u.m-eps) {
      const d=Math.min(.05,(2*u.m-spent)*speed(u)/u.m)
      spent+=d*u.m/speed(u)
      distance+=d
      Object.assign(u,offset(origin,distance,a))
      if(off(u)) break
    }
    // Routers can pass through friends, but cannot finish on top of them.
    // When the straight lane ends inside a formation try a clear lane alongside.
    if(!off(u) && obstruction(s,u)) {
      let free=null
      for(let d=.1;d<=distance && !free;d+=.1) {
        for(const sign of [-1,1]) {
          const p={...u,...offset(u,d*sign,a+90)}
          if(!obstruction(s,p)) {free=p;break}
        }
      }
      for(let angle=5;angle<=180 && !free;angle+=5) {
        for(const sign of [-1,1]) {
          const dir=a+sign*angle
          const p={...u,...offset(origin,distance,dir),a:wrap(dir)}
          if(!obstruction(s,p)) {free=p;break}
        }
      }
      if(free) Object.assign(u,free)
    }
    const leaving=off(u)
    e.notes.push(u.name+' flee '+fmt(distance)+'.')
    // Advance the pursuers together, checking the swept footprints. If one
    // halts at the board edge it becomes an obstruction to the others.
    for(let step=0;step<distance-eps;step+=.05) {
      const moves=new Map()
      for(const f of pursuers) {
        if(!f.pursuing) continue
        const d=Math.min(.05,distance-step,2*f.m-step)
        if(d>eps) moves.set(f,{...f,...offset(f,d,a)})
      }
      let changed
      do {
        changed=false
        for(const [f,p] of moves) {
          if(off(p) || (!leaving && overlaps(u,p)) || terrain.some(t=>t.type==='ruin' && overlaps(t,p)) ||
             live(s).some(t=>t!==u && t!==f && overlaps(moves.get(t)??t,p))) {
            moves.delete(f)
            f.pursuing=null
            unform(s,f)
            changed=true
          }
        }
      } while(changed)
      if(!moves.size) break
      for(const [f,p] of moves) Object.assign(f,p)
    }
    if(secondHack) secondHack()
    for(const f of pursuers) {
      if(leaving || !u.n || gap(f,u)>.001 || overlaps(f,u)) {
        f.pursuing=null
        unform(s,f)
      }
    }
    if(leaving && u.n) {
      u.n=0
      e.notes.push(u.name+' leave the field.')
    }
  }
  function nextDecision(s,e) {
    s.pending=s.decisions?.shift()??null
    if(!s.pending && s.phase===0 && !s.turnStartPanic) nextDeclaration(s,e)
    if(!s.pending) delete s.turnStartPanic
  }
  function nearbyPanic(s,e) {
    // Resolve turn-start panic together so a second rout cannot overwrite
    // the pursuit decisions from the first one.
    const routers=own(s).filter(u=>u.routing)
    const broken=own(s).filter(v=>!v.routing && !v.pursuing && routers.some(u=>gap(u,v)<=4) &&
      !test(s,e,v,'panic','cl'))
    if(broken.length) breakUnits(s,e,broken)
  }
  function breakUnits(s,e,broken) {
    if(!broken.length) return
    // Test nearby troops at the original position, before any flight (p. 73).
    const mark=u=>{artillery.abandon(s,e,u);u.routing=true;u.broke=round(s);u.done=true}
    broken.forEach(mark)
    for(const u of broken) {
      if(!engaged(u)) continue
      for(const friend of own(s,u.side)) {
        if(friend.routing || friend.pursuing || gap(u,friend)>12) continue
        if(!test(s,e,friend,'panic','cl',friend.n>=4*u.n?1:0)) {
          mark(friend)
          broken.push(friend)
        }
      }
    }

    // Snapshot all contacts before removing any. A model may make only one
    // free hack when two neighbours break together.
    const attacks=new Map(live(s).map(u=>[u.id,allocations(s,u)]))
    const routes=[]
    for(const v of broken) {
      const foes=opponents(s,v).sort((a,b)=>Math.abs(v.contacts[a.id])-Math.abs(v.contacts[b.id]))
      const direction=foes.length?wrap(v.a+v.contacts[foes[0].id]+180):nearestEdge(v)
      const route={id:v.id,direction,chasing:[],choices:[]}
      for(const u of foes) {
        const g=attacks.get(u.id).find(g=>g.id===v.id)
        const hero=g.bases.slice(0,g.front).includes(heroSlot(u))
        const count=g.front-Number(hero && u.refusedHack===round(s)),mounts=g.mountBases.length
        disconnect(u,v)
        u.done=true
        if(u.routing) continue
        if(engaged(u)) {
          freeHack(s,e,u,v,count,mounts,false,hero)
          e.notes.push(u.name+' stay in contact with '+opponents(s,u).map(f=>f.name).join(' and ')+'. No pursuit (p. 70).')
        } else if(u.engine) {
          freeHack(s,e,u,v,count,mounts,false,hero)
          e.notes.push(u.name+' crew stay with their engine.')
        } else if(v.n) route.choices.push({id:u.id,count,mounts,hero})
      }
      if(v.n) routes.push(route)
    }
    s.routes=routes
    advanceRoutes(s,e)
  }
  function freeHack(s,e,u,v,count,mounts=0,second=false,inContact=!u.hero?.rear) {
    if(u.hero?.wizard) u.hero.active=round(s)
    const hero=u.hero && count && inContact && u.refusedHack!==round(s)
    const defender=v.solo?{...v,n:v.hero.w}:v
    const extra=hero?strike(s,e,u,defender,u.hero.attacks,true,{attack:heroProfile(u)}):0
    const riders=strike(s,e,u,defender,count-Number(!!hero),true)
    const animals=mounts?strike(s,e,u,defender,mounts,true,{attack:profile(u,v,true,true)}):0
    const loss=riders+animals+extra
    let slain=Math.min(v.n-Number(!!v.hero),loss)
    if(v.solo) {
      if(loss) magic.wounded(s,v,true)
      v.hero.w=Math.max(0,v.hero.w-loss)
      if(!v.hero.w) {loseHero(s,v,e);slain=1}
    }
    casualties(v,slain)
    e.notes.push(u.name+' · '+(second?'second ':'')+'free hack against '+v.name+', '+(count+mounts+(hero?u.hero.attacks-1:0))+' automatic hits, '+slain+' slain.')
  }
  function advanceRoutes(s,e) {
    while(s.routes.length) {
      const route=s.routes[0],v=unit(s,route.id)
      if(route.choices.length) {
        const f=unit(s,route.choices[0].id)
        s.pending={kind:'pursuit',id:f.id,target:v.id,side:f.side}
        return
      }
      s.routes.shift()
      const chasers=route.chasing.map(c=>unit(s,c.id))
      if(!v.n) continue
      for(const f of chasers) f.pursuing=v.id
      flee(s,v,route.direction,e,chasers,()=>{
        for(const {id,count,mounts,hero} of route.chasing) {
          if(!v.n) break
          const f=unit(s,id)
          freeHack(s,e,f,v,count,mounts,true,hero)
        }
      })
    }
    delete s.routes
  }
  function pursuit(s,e,kind) {
    const route=s.routes[0],choice=route.choices.shift()
    const u=unit(s,choice.id),v=unit(s,route.id)
    const chase=kind==='pursue' || !test(s,e,u,'restrain pursuit')
    freeHack(s,e,u,v,choice.count,choice.mounts,false,choice.hero)
    if(!v.n) route.choices=[]
    if(chase) route.chasing.push(choice)
    e.message=u.name+(chase?' pursue ':' decline pursuit of ')+v.name+'.'
    s.pending=null
    advanceRoutes(s,e)
    if(!s.pending) nextDecision(s,e)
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
      casualties(f,casualtiesByUnit.get(f).size)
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
    breakUnits(s,e,broken)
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
  function rally(s,e) {
    for(const u of own(s).filter(v=>v.routing)) {
      const support=own(s).filter(f=>f!==u && !f.routing && f.n>=5)
      const closest=Math.min(...enemies(s,u).map(v=>gap(u,v)))
      if(u.broke===round(s) || u.n<u.max/4 || !support.some(f=>gap(u,f)<closest) ||
        enemies(s,u).some(v=>v.pursuing===u.id)) {
        e.notes.push(u.name+' cannot rally this turn (p. 68).')
      } else if(test(s,e,u,'rally')) {
        u.routing=false
        u.rallied=s.turn
        u.a=wrap(u.a+180)
        e.notes.push(u.name+' re-form facing the enemy.')
      }
    }
  }
  function endPhase(s,e) {
    if(s.phase===0) return nextDeclaration(s,e)
    if(s.phase===1) {
      for(const u of own(s)) {
        if(u.unformed && round(s)>=u.recover) {
          u.unformed=false
          e.notes.push(u.name+' re-form.')
        }
        u.done=false
      }
      s.phase=SHOOT
      if(own(s).some(u=>ready(s,u))) {
        e.message=sides[s.side]+' · Shooting.'
        return
      }
    }
    if(s.phase===SHOOT) {
      s.phase=2
      for(const f of own(s)) f.done=false
      for(const f of live(s).filter(f=>f.pursuing && unit(s,f.pursuing).broke!==round(s))) {
        if(!f.pursuing) continue
        const v=unit(s,f.pursuing)
        const count=Math.min(f.files,v.files)
        freeHack(s,e,f,v,count,f.mount?count-Number(heroSlot(f)>=0 && heroSlot(f)<count):0)
        for(const chaser of enemies(s,v).filter(c=>c.pursuing===v.id)) {
          if(!v.n || gap(chaser,v)>.001) {chaser.pursuing=null;unform(s,chaser)}
        }
      }
    } else if(s.phase===2) {
      if(own(s).some(u=>ready(s,u))) return 'Resolve outstanding combats first.'
      s.phase=3
      for(const u of own(s)) {
        u.reserve=reservable(s,u)
        u.reserveTravel=0
        u.spent=u.man=0
        u.done=false
      }
    } else if(s.phase===3 || s.phase===MAGIC) {
      if(s.phase===3) {
        for(const u of own(s)) if(u.reserveTravel>6+eps) u.rapidTurn=round(s)+1
        const mage=magic.caster(s)
        if(mage && !mage.routing) {
          s.phase=MAGIC
          e.message=magic.blocked(s,mage) || mage.hero.name+' · choose a spell.'
          return
        }
      }
      s.phase=4
      rally(s,e)
      e.message=e.notes.join(' ') || 'No units to rally.'
    } else {
      for(const u of own(s)) {
        u.evaded=u.noReserve=false
        if(u.engine==='cannon' && u.heat && !u.disabled && u.lastShot!==round(s)) {
          u.heat--
          e.notes.push('Cannon cools to '+u.heat+' heat.')
        }
      }
      if(s.turn===turns && s.side===1) {finish(s,true);e.message='The field falls silent.';return}
      s.side=1-s.side
      if(!s.side) s.turn++
      s.phase=0
      for(const u of own(s)) {
        if(u.hero?.handover<=s.turn) {
          u.hero.leads=false
          delete u.hero.handover
          e.notes.push(u.hero.name+' hands command back to '+u.name+'.')
        }
        u.done=false
        u.man=u.spent=0
      }
      nearbyPanic(s,e)
      if(s.pending) s.turnStartPanic=true
    }
    e.message ||= sides[s.side]+' · '+phases[s.phase]+'.'
  }
  const strength=(s,side)=>own(s,side).reduce((n,u)=>n+(u.routing?0:u.n),0)
  // No scenery objectives or standards. Include the half-value final turn rally.
  const points=(s,side)=>own(s,side).reduce((n,u)=>{
    const value=u.points*(u.n-Number(!!u.hero))+(u.hero?.points||0)+artillery.value(u)
    return n+(u.routing?0:value*(u.rallied===turns ? .5 : 1))
  },s.slain?.[1-side]?50:0)
  function finish(s,forced=false) {
    const a=points(s,0),b=points(s,1)
    if(!s.pending && (forced || !strength(s,0) || !strength(s,1))) s.winner=Math.max(a,b)*10<=Math.min(a,b)*11?2:a>b?0:1
  }

  // All UI, hotseat, and computer actions pass through this command boundary.
  function play(state,cmd) {
    const s=structuredClone(state),{kind,id,target}=cmd
    const u=unit(s,id),v=unit(s,target)
    const e={kind,id,target,message:'',notes:[],rolls:[],side:actor(s)}
    let error
    if(s.winner!==null) return {error:'Battle complete.'}
    // Mark activity before an order can transfer the character to another host.
    if(u?.hero?.wizard && ['move','turn','reform','wheel','back','backWheel','pivot','join','leave',
      'declare','shoot','rear','front','evade','fire'].includes(kind)) u.hero.active=round(s)
    if(s.pending) {
      if(id!==s.pending.id) return {error:'Resolve the pending decision.'}
      if(s.pending.kind==='augment') error=magic.augment(s,e,cmd)
      else if(s.pending.kind==='battleMagic') {
        const {result}=s.pending
        if(kind!=='defer') error=magic.cast(s,e,u,cmd,result)
        if(error) return {error}
        if(e.message) e.notes.push(e.message)
        s.pending=null
        settleCombat(s,e,result)
      }
      else if(['challenge','answer'].includes(s.pending.kind)) error=challenge(s,e,cmd)
      else if(s.pending.kind==='response' && ['stand','evade','fire','spike'].includes(kind)) error=respond(s,cmd,e)
      else if(s.pending.kind==='redirect' && ['redirect','continue'].includes(kind)) error=redirect(s,e,cmd)
      else if(s.pending.kind==='pursuit' && ['pursue','restrain'].includes(kind)) pursuit(s,e,kind)
      else if(s.pending.kind==='expand' && ['expand','keep'].includes(kind)) {
        if(kind==='expand') {
          const extra=Math.min(4,u.n-u.files)
          const p=size({...u,files:u.files+extra})
          Object.assign(p,offset(u,(u.h-p.h)/2))
          if(obstruction(s,p,0)) return {error:'No space to expand. Keep the current frontage.'}
          Object.assign(u,p)
        }
        e.message=u.name+' follow up in '+u.files+' files.'
        nextDecision(s,e)
      } else return {error:'Choose a response.'}
    } else if(kind==='end') error=endPhase(s,e)
    else if(['lead','leave','handover','rear','front'].includes(kind)) error=command(s,u,kind,e)
    else if(!ready(s,u)) return {error:'That unit cannot act now.'}
    else if(u.engine && s.phase===1) error=artillery.move(s,e,u,cmd)
    else if(u.engine && s.phase===SHOOT && kind==='bombard') error=artillery.fire(s,e,u,cmd)
    else if(s.phase===MAGIC) error=magic.cast(s,e,u,cmd)
    else if(s.phase===0 && kind==='declare' && targets(s,u).includes(v)) {
      s.declarations.push({id,target})
      e.message=u.name+' declare a charge on the '+edgeName(faceOf(u,v))+' of '+v.name+'.'
    } else if(s.phase===SHOOT && kind==='shoot') {
      if(!v || !shots(s,u,v,cmd.aimHero).length) return {error:'No clear shot in the forward arc.'}
      if(engaged(v) && !cmd.risk) return {error:'Confirm the risk of friendly fire.'}
      u.done=true
      volley(s,e,u,v,false,cmd.aimHero)
    } else if(s.phase===2 && kind==='fight') beginCombat(s,e,u)
    else if(kind==='join') error=join(s,u,v,e)
    else if(s.phase===1 || s.phase===3) error=manoeuvre(s,u,cmd,e)
    else error='That order is unavailable.'
    if(error) return {error}
    artillery.update(s,e)
    finish(s)
    return {state:s,entry:e}
  }
  function plan(s) {
    if(s.pending?.kind==='augment') return {kind:'augment',id:s.pending.id,value:Math.min(1,unit(s,s.pending.id).hero.mp)}
    if(s.pending?.kind==='battleMagic') return magic.plan(s,unit(s,s.pending.id),s.pending.result)
    if(!s.pending && s.phase===MAGIC) {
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
    if(s.pending) return {id:s.pending.id,kind:{response:'stand',pursuit:'pursue',expand:'keep'}[s.pending.kind]}
    if(s.phase===0 && !s.declarations.length) {
      const host=own(s).find(f=>heroOrders(s,f).includes('lead'))
      if(host) return {kind:'lead',id:host.id}
    }
    const u=own(s).find(f=>ready(s,f))
    if(!u) return {kind:'end'}
    const id=u.id
    if(s.phase===SHOOT) {
      for(const f of own(s).filter(f=>ready(s,f))) {
        if(f.engine) {
          const shot=artillery.plan(s,f)
          if(shot) return shot
          continue
        }
        const v=shotTargets(s,f).filter(t=>!engaged(t) && !t.routing && shots(s,f,t).some(l=>l.d<=f.range))
          .sort((a,b)=>gap(f,a)-gap(f,b))[0]
        if(v) return {kind:'shoot',id:f.id,target:v.id}
      }
      return {kind:'end'}
    }
    if(s.phase===0) {
      for(const f of own(s).filter(f=>ready(s,f))) {
        if(f.range) continue
        for(const v of targets(s,f).sort((a,b)=>gap(f,a)-gap(f,b))) {
          const route=chargePath(f,v,s)
          if(route && route.need<=2*f.m+eps) return {kind:'declare',id:f.id,target:v.id}
        }
      }
      return {kind:'end'}
    }
    if(s.phase===2) return {kind:'fight',id}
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
    if(u.range && shotTargets(s,u).some(t=>!engaged(t) && gap(u,t)<=u.range)) return {kind:'hold',id}
    const angle=wrap(bearing(u,target)-u.a)
    if(!u.man && Math.abs(angle)>12) {
      const cmd=Math.abs(angle)>75?{kind:'turn',id,value:Math.abs(angle)>140?180:Math.sign(angle)*90}:
        {kind:'wheel',id,value:angle}
      if(!play(s,cmd).error) return cmd
    }
    return {kind:'move',id,value:remaining(u)}
  }
  const magic=(typeof module!=='undefined'?require('./magic'):createMagic)({
    round,die,live,own,unit,gap,baseAt,heroSlot,engaged,engagement,opponents,lane,terrain,proj,scatter,
    pool,toDamage,casualties,loseHero,disconnect,closeRanks,breakUnits,test,clearPursuit})
  const artillery=(typeof module!=='undefined'?require('./artillery'):createArtillery)({
    width,height,round,die,live,own,regiment,size,baseAt,heroSlot,lane,interval,terrain,extent,
    offset,bearing,proj,wrap,gap,rough,obstruction,engaged,engagement,opponents,disconnect,closeRanks,
    clearPursuit,toDamage,pool,test,casualties,loseHero,breakUnits,magic,fmt})
  return {artillery,magic,MAGIC,heroSlot,heroOrders,joinPath,leadership,led,officer,centre,start,play,plan,SHOOT,turnOrder,shots,shotTargets,fireRestriction,upgrade,engaged,engagement,opponents,allocations,edgeName,faceOf,phases,sides,turns,actor,unit,own,enemies,ready,live,targets,remaining,
    width,height,offset,proj,wrap,gap,extent,terrain,rough,fmt,chargePath,initiative,profile,rankBonus,
    toHit,toDamage,fighters,strength,points,reservable,wheel,travel}
})()
if(typeof module!=='undefined') module.exports=Infantry
