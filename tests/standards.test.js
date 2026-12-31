const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const G=require('../field-guide')
const {simulate}=require('../tools/simulate')
const get=B.unit
const ones=n=>Array(n).fill(1),sixes=n=>Array(n).fill(6)
const restore=s=>B.upgrade(JSON.parse(JSON.stringify(s)))
function order(s,kind,id=s.pending?.id,args={}) {
  const cmd={kind,id,...args},before=structuredClone(s)
  const r=B.play(s,cmd)
  assert.ifError(r.error)
  assert.deepEqual(s,before)
  if(s.pending) assert.deepEqual(B.play(restore(s),cmd),r)
  return r
}
const step=(...args)=>order(...args).state
const aim=(s,value=1)=>step(s,'targetFlag',s.pending.id,{value})
const claim=(s,target='pike')=>step(s,'capture',s.pending.id,{target})
function fight() {
  const s=G.setup(B,'fight')
  B.standards.deploy(s,[get(s,'orc')])
  // One aimed hit, wound and failed save. Every other attack misses.
  s.dice=[6,6,1,...ones(80)]
  return s
}
const fall=(s=fight())=>aim(step(s,'fight','pike'))
const extra=()=>step(claim(fall()),'keep')
function flank() {
  let s=G.setup(B,'flank')
  for(const {cmd} of G.chapters.find(c=>c.id==='flank').steps.slice(0,4)) s=B.play(s,cmd).state
  s.dice=ones(80)
  return s
}

test('pp. 43, 77, 83 · preset equips four regiments without changing deployments or legacy saves',()=>{
  for(const {id} of B.scenarios.filter(layout=>!layout.roster)) {
    const plain=B.start(33,id),s=B.start(33,id,true,true,true,B.magic.defaults,true,true)
    assert.equal(restore(plain).standards,undefined)
    assert.deepEqual(s.standards.map(f=>f.owner),['pike','guard','orc','tusk'])
    for(const side of [0,1]) {
      assert.equal(B.strength(s,side),B.strength(plain,side))
      const bearers=B.own(s,side).filter(B.hasStandard)
      assert.equal(B.points(s,side)-B.points(plain,side),bearers.reduce((a,u)=>a+u.points,0))
    }
    for(const u of s.units) delete u.standardSlot
    delete s.standards
    assert.deepEqual(s,plain)
  }
})
test('p. 77 · bearer moves only before declarations, clear of heroes and officers',()=>{
  const s=B.start(4,'flank',true,true,true,B.magic.defaults,true,true)
  const move=(id,value)=>({kind:'positionFlag',id,target:id,value})
  for(const cmd of [move('pike',8),move('tusk',6),move('guard',2),move('guard',3),move('guard',-1)])
    assert.ok(B.play(s,cmd).error)
  const rear=B.play(s,move('guard',8)).state
  assert.equal(get(rear,'guard').standardSlot,8)
  assert.equal(get(s,'guard').standardSlot,1)
  const charging=step(rear,'declare','guard',{target:'orc'})
  assert.ok(B.play(charging,move('guard',1)).error)
})
test('pp. 64, 186, 294 · two front-rank flags score twice in one fight with no extra blows',()=>{
  for(const n of [0,1,2]) {
    const s=flank()
    B.standards.deploy(s,['pike','guard'].slice(0,n).map(id=>get(s,id)))
    let r=order(s,'fight','pike')
    while(r.state.pending?.kind==='targetFlag') {
      assert.equal(B.actor(r.state),1)
      assert.deepEqual(r.state.dice,s.dice)
      r=order(r.state,'targetFlag','orc',{value:0})
    }
    assert.match(r.entry.message,new RegExp((5+n)+'–2'))
    assert.equal(r.entry.notes.filter(t=>t.includes('+1 for the front-rank')).length,n)
  }
})
test('pp. 77–78 · declare contact blows before rolling and nominate a direct pursuer',()=>{
  const s=flank()
  B.standards.deploy(s,[get(s,'orc')])
  s.dice=[...ones(4),6,6,1,...ones(60)]
  const p=step(s,'fight','pike'),before=structuredClone(p)
  assert.equal(p.pending.max,2)
  for(const value of [-1,1.5,3]) assert.ok(B.play(p,{kind:'targetFlag',id:'pike',value}).error)
  assert.ok(B.play(p,{kind:'targetFlag',id:'guard',value:1}).error)
  assert.deepEqual(p,before)
  const c=aim(p)
  assert.deepEqual(c.pending.choices,['pike','guard'])
  assert.equal(B.actor(c),0)
  assert.ok(B.play(c,{kind:'capture',id:'pike',target:'tusk'}).error)
  let next=claim(c,'guard')
  while(next.pending.kind==='expand') next=step(next,'keep')
  assert.equal(next.pending.id,'guard')
  assert.equal(step(next,'fight').standards[0].holder,'guard')
})
test('pp. 62, 64, 78, 86, 296 · capture retains charge and follow-up, expires spear initiative and forces one rout test',()=>{
  const s=extra()
  assert.equal(s.pending.kind,'flagFight')
  assert.equal(B.actor(s),0)
  assert.equal(get(s,'orc').n,14)
  assert.equal(B.points(s,1)-18*get(s,'tusk').points,119)
  const r=order(s,'fight')
  assert.match(r.entry.message,/4–1/)
  assert.ok(r.entry.notes.some(n=>n.includes('1 charge + 1 follow-up')))
  assert.ok(r.entry.notes.some(n=>n.includes('Spearmen → Orc Warriors · I3')))
  assert.equal(r.entry.rolls.filter(t=>t.name.includes('rout')).length,1)
  assert.match(r.entry.rolls.at(-1).name,/rout ≤ 5/)
  assert.equal(B.leadership(get(r.state,'orc')),5)
  assert.equal(r.state.standards[0].holder,'pike')
  assert.equal(B.points(r.state,0)-B.points(s,0),50)
  assert.ok(!B.hasStandard(get(r.state,'pike')))
})
test('pp. 65, 78 · initial draw, declined claim and tied contest leave a flag down',()=>{
  const s=fight()
  s.dice=[6,6,1,...ones(8),6,6,1,1,6,6,...ones(40)]
  const a=fall(s)
  assert.equal(a.pending,null)
  const b=step(fall(),'decline')
  const duel=extra()
  duel.dice=[...ones(9),6,6,6,1,1,6,6,6,...ones(20)]
  const c=order(duel,'fight')
  assert.match(c.entry.message,/4–4/)
  assert.ok(!c.entry.rolls.some(t=>t.name.includes('rout')))
  for(const state of [a,b,c.state]) {
    assert.equal(state.standards[0].holder,null)
    assert.equal(B.leadership(get(state,'orc')),6)
    assert.equal(B.standards.trophyCount(state,0),0)
  }
})
test('pp. 78, 83, 186 · winning either round restores a replacement’s premium',()=>{
  const s=fight()
  s.dice=[6,6,1,...ones(8),6,6,6,1,6,6,6,...ones(40)]
  const duel=extra()
  duel.dice=[...ones(9),6,6,6,6,1,6,6,6,6,...ones(20)]
  const r=order(duel,'fight')
  assert.match(r.entry.rolls.at(-1).name,/Spearmen · rout/)
  for(const state of [fall(s),r.state]) {
    assert.equal(state.standards[0].holder,'orc')
    assert.ok(B.hasStandard(get(state,'orc')))
    assert.equal(B.points(state,1)-18*get(state,'tusk').points,127.5)
    assert.equal(B.leadership(get(state,'orc')),7)
  }
})
test('p. 78 · simultaneous capture and friendly recapture use one extra round and one rout test',()=>{
  const s=fight()
  s.standards.push({owner:'guard',name:'Swordsmen',side:0,holder:'orc',slot:3})
  get(s,'guard').standardLoss=2
  s.dice=[6,6,1,6,6,1,...ones(80)]
  const c=claim(claim(aim(fall(s))))
  const next=step(c,'keep')
  assert.equal(next.pending.claims.length,2)
  const r=order(next,'fight')
  const transfers=r.entry.events.filter(ev=>ev.type==='standard_taken')
  assert.deepEqual(transfers.map(ev=>[ev.owner,ev.by,ev.friendly]),[['orc','pike',false],['guard','pike',true]])
  const report=require('../report')(B).summarize([{state:next,entry:{kind:'start'}},r])
  assert.equal(report.points.length,1)
  assert.match(report.points[0].text,/take the Orc Warriors standard.*recover the Swordsmen standard/)
  assert.equal(r.entry.rolls.filter(t=>t.name.includes('rout')).length,1)
  assert.equal(B.standards.trophyCount(r.state,0),1)
  assert.equal(B.leadership(get(r.state,'guard')),7)
  assert.equal(B.points(r.state,0)-B.points(next,0),50)
  assert.equal(new Set(r.state.standards.map(f=>f.slot)).size,2)
  assert.equal(r.state.flagFight,undefined)
})
test('pp. 78, 93–94 · a general lends one bonus without absorbing the penalty',()=>{
  const s=B.start(4,'field',true,true,true,null,false,true)
  const p=get(s,'pike')
  p.standardLoss=2
  const t=step(s,'lead','pike')
  assert.equal(B.leadership(get(t,'pike')),6)
  assert.equal(get(t,'pike').hero.ld,8)
})
test('pp. 78, 142 · award abandoned flags once after deciding victory, never to break a draw',()=>{
  for(const [score,winner,total] of [[105,2,105],[110,2,110],[111,0,161]]) {
    const s=B.start(1,'field',false)
    s.side=1;s.phase=B.PHASE.RALLY;s.turn=s.turnLimit
    s.units=s.units.filter(u=>['pike','orc'].includes(u.id))
    for(const u of s.units) {u.n=10;u.points=u.side?10:score/10}
    s.standards=[{owner:'orc',holder:null,name:'Orc Warriors',side:1}]
    const r=step(s,'end')
    assert.equal(r.winner,winner)
    assert.equal(B.points(r,0),total)
    assert.equal(B.points(restore(r),0),total)
  }
})
test('seed 222 · a lone wizard rejoining another unit does not erase the original flag owner',()=>{
  assert.ok(simulate(222,'flank',true)>0)
})

test('pp. 76, 94, 147–148 · fresh challenges but no second casting attempt after a failed spell',()=>{
  let s=G.setup(B,'battle-magic')
  s.characters=true
  B.standards.deploy(s,[get(s,'tusk')])
  s.dice=[1,6,6,1,...ones(60)]
  const passAll=state=>{
    assert.equal(state.pending.kind,'challenge')
    while(state.pending?.kind==='challenge') state=step(state,'pass')
    return state
  }
  s=aim(passAll(step(s,'fight','guard')))
  assert.equal(s.pending.kind,'battleMagic')
  s.dice=[6,6,...ones(60)]
  s=step(s,'cast','guard',{spell:'fireball',target:'tusk'})
  const mp=get(s,'guard').hero.mp
  s=step(claim(s,'guard'),'keep')
  s=passAll(step(s,'fight'))
  assert.equal(s.pending.kind,'expand')
  assert.equal(get(s,'guard').hero.mp,mp)
  assert.equal(s.standards[0].holder,'guard')
})

test('pp. 66, 78 · declining keeps the ordinary test and a melee rout transfers carried flags before pursuit',()=>{
  const s=fight()
  get(s,'orc').max=20
  const c=fall(s)
  c.dice=[6,6,...ones(20)]
  const r=order(c,'decline')
  assert.match(r.entry.rolls[0].name,/rout ≤ 6/)
  assert.equal(get(r.state,'orc').routing,true)
  assert.equal(r.state.standards[0].holder,null)
  const intact=fight()
  get(intact,'orc').max=20
  intact.dice=[...ones(14),6,6,...ones(20)]
  get(intact,'orc').standardSlot=5
  const t=step(intact,'fight','pike')
  assert.equal(t.pending.kind,'pursuit')
  assert.equal(t.standards[0].holder,'pike')
  assert.equal(get(t,'orc').standardLoss,2)
})
test('pp. 78, 142 · final-turn rally halves the regiment but leaves its trophy worth 50',()=>{
  const s=step(extra(),'fight')
  const p=get(s,'pike'),full=B.points(s,0)
  p.rallied=s.turnLimit
  assert.equal(B.points(s,0),full-p.n*p.points/2)
  assert.equal(B.standards.trophyCount(s,0),1)
})

test('p. 78 · a rout panicking a queued flagFight settles its claim without a phantom round',()=>{
  const s=G.setup(B,'fight')
  const p=get(s,'pike'),o=get(s,'orc'),g=get(s,'guard'),t=get(s,'tusk')
  t.x=o.x+7; t.y=o.y; t.a=180; t.rounds=1
  g.x=t.x; g.y=t.y+(t.h+g.h)/2; g.a=0; g.rounds=1; g.follow=true
  g.contacts={tusk:0}; t.contacts={guard:0}
  p.follow=true
  B.standards.deploy(s,[p,g,o,t])
  delete o.standardSlot; s.standards[2].holder=null
  delete t.standardSlot; s.standards[3].holder=null
  s.pending={kind:'flagFight',side:0,id:'pike',claims:[{owner:'orc',defender:'orc',claimant:'pike'}],charged:['pike','guard']}
  s.decisions=[{kind:'flagFight',side:0,id:'guard',claims:[{owner:'tusk',defender:'tusk',claimant:'guard'}],charged:['pike','guard']}]
  s.dice=[...ones(14),6,6,6,6,...ones(30)]
  let r=order(s,'fight','pike')
  while(r.state.pending?.kind==='targetFlag') r=order(r.state,'targetFlag',r.state.pending.id,{value:0})
  while(r.state.pending) {
    assert.notEqual(r.state.pending.kind,'flagFight')
    const kind=r.state.pending.kind==='pursuit'?'restrain':'keep'
    r=order(r.state,kind,r.state.pending.id)
  }
  assert.equal(get(r.state,'tusk').routing,true)
  assert.equal(B.standards.flag(r.state,'tusk').holder,'guard')
  assert.equal(B.standards.flag(r.state,'orc').holder,'pike')
})

test('pp. 66, 78 · an aborted claim when the claimant routs still runs the defender’s rout test',()=>{
  const s=G.setup(B,'battle-magic')
  B.standards.deploy(s,[get(s,'tusk')])
  const tusk=get(s,'tusk'),guard=get(s,'guard')
  tusk.max=28; guard.hero.rear=true
  guard.n=12; guard.max=19; guard.files=6; guard.rows=2; guard.charged=true; guard.follow=true
  s.dice=[6,6,1,6,6,6,1,1,6,6,6,1,1,1,...ones(40)]
  let st=aim(step(s,'fight','guard'))
  while(st.pending?.kind==='targetFlag') st=aim(st,0)
  st.dice=[2,2,6,1,1,1,6,6,6]
  st=step(st,'cast','guard',{spell:'fireball',target:'tusk',risk:true})
  st.dice=[6,6,6,6,...ones(20)]
  const r=order(st,'capture','guard',{target:'guard'})
  assert.equal(get(r.state,'guard').routing,true)
  assert.equal(get(r.state,'tusk').routing,true)
  assert.equal(r.state.standards[0].holder,null)
  assert.ok(r.entry.rolls.some(x=>x.name.includes('Black Tusks · rout')))
})

test('p. 77 · a rear-rank standard stays in the rear when casualties remove its back-rank slot',()=>{
  const s=B.start(1,'field',true,false,false,null,false,true)
  Object.assign(get(s,'orc'),{n:10,max:15,files:5,rows:2,standardSlot:9})
  s.phase=B.PHASE.SHOOT
  s.dice=[6,1,1,1,1,1,1,1,6,1]
  const r=order(s,'shoot','bow',{target:'orc'})
  const orc=get(r.state,'orc')
  assert.equal(orc.n,9)
  assert.ok(orc.standardSlot>=orc.files)
})

test('p. 78 · a winning unit whose bearer fell still replaces its flag when the enemy routs',()=>{
  const s=G.setup(B,'fight')
  B.standards.deploy(s,[get(s,'pike')])
  get(s,'orc').max=20
  get(s,'pike').follow=true
  s.dice=[...ones(9),6,6,1,...ones(4),6,6]
  const st=step(s,'fight','pike')
  const r=order(st,'targetFlag','orc',{value:1})
  assert.equal(get(r.state,'orc').routing,true)
  assert.equal(r.state.standards[0].holder,'pike')
  const report=require('../report')(B).summarize([{state:st,entry:{kind:'start'}},r])
  assert.ok(!report.points.some(p=>p.topic==='standard'))
  assert.equal(get(r.state,'pike').standardLoss,undefined)
})
