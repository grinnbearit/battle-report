const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const {unit,PHASE:P}=B
const start=()=>B.start(11,'crossbows')
const restore=s=>B.upgrade(JSON.parse(JSON.stringify(s)))
function order(s,kind,id,target,value) {
  const before=structuredClone(s)
  const r=B.play(s,{kind,id,target,value})
  assert.deepEqual(s,before)
  assert.ifError(r.error)
  return r
}
const step=(...args)=>order(...args).state
const end=s=>step(s,'end')
const west='boltsWest',boyz='boyzWest'

test('Warhammer Armies pp. 93, 105 · fixed detachments ignore Thornford options and survive upgrade',()=>{
  const s=start()
  assert.deepEqual(B.start(11,'crossbows',true,true,true,B.magic.defaults,true,true),s)
  assert.deepEqual(B.start(11,'crossbows',false),s)
  assert.deepEqual(restore(s),s)
  assert.deepEqual(B.sideNames(s),['Dwarfs','Orc Boyz'])
  assert.deepEqual(B.sideNames(B.start()),['Alderheim','Red Fang Clan'])
  assert.deepEqual([B.points(s,0),B.points(s,1)],[260,255])
  assert.equal(s.units.length,4)
  for(const u of B.own(s)) {
    assert.deepEqual([u.files,u.rows,u.points,u.base,u.m,u.ws,u.bs,u.str,u.t,u.i,u.ld,u.cl,u.save,u.range],
      [7,2,13,20/25.4,3,4,3,3,4,2,9,9,6,30])
    assert.equal(B.profile(u,unit(s,boyz)).str,3)
  }
  for(const u of B.own(s,1)) assert.deepEqual([u.files,u.rows,u.points,u.m,u.t,u.save],[5,3,8.5,3.5,4,5])
})

test('p. 87 · identical hits wound on 4+, only the close bolt beats a save of 5',()=>{
  const s=end(end(start()))
  for(const [lane,gap,hit,save,remaining] of [['West',14,4,6,14],['East',16,5,5,15]]) {
    const id='bolts'+lane,target='boyz'+lane
    assert.ok(Math.abs(B.gap(unit(s,id),unit(s,target))-gap)<1e-6)
    s.dice=[5,...Array(6).fill(1),4,5]
    const r=order(s,'shoot',id,target)
    assert.equal(r.entry.rolls[0].rolls.length,7)
    assert.deepEqual(r.entry.rolls.map(row=>row.threshold),[hit,4,save])
    assert.equal(unit(r.state,target).n,remaining)
    assert.match(r.entry.notes.join(' '),/Crossbow 30″, S4/)
  }
})

test('p. 87 · at 15″ six files pierce while one oblique shot is long',()=>{
  const s=end(end(start()))
  unit(s,boyz).y--
  unit(s,boyz).x++
  s.dice=Array(30).fill(6)
  const {entry}=order(s,'shoot',west,boyz)
  assert.deepEqual(entry.rolls.filter(r=>r.name.endsWith('save')).map(r=>[r.threshold,r.rolls.length]),[[5,1],[6,6]])
})

test('p. 87 · moving or changing frontage prevents a volley, firing prevents reserve movement',()=>{
  for(const [kind,value] of [['move',1],['turn',180],['reform',-1],['wheel',5]]) {
    const s=end(restore(step(end(start()),kind,west,null,value)))
    assert.equal(s.phase,P.SHOOT)
    assert.ok(!B.ready(s,unit(s,west)))
    assert.deepEqual(B.shotTargets(s,unit(s,west)),[])
    assert.ok(B.play(s,{kind:'shoot',id:west,target:boyz}).error)
    assert.equal(B.plan(s).id,'boltsEast')
  }
  const fired=step(end(end(start())),'shoot',west,boyz)
  const reserve=end(end(restore(fired)))
  assert.equal(reserve.phase,P.RESERVE)
  assert.ok(!B.ready(reserve,unit(reserve,west)))
  assert.ok(B.ready(reserve,unit(reserve,'boltsEast')))
  assert.ok(B.play(reserve,{kind:'move',id:west,value:1}).error)
})

function receive(action) {
  let s=start()
  unit(s,boyz).y+=8
  s.dice=Array(80).fill(1)
  s=end(s)
  if(action==='move') s=step(s,'reform',west,null,-1)
  s=end(s)
  if(action==='fire') s=step(s,'shoot',west,boyz)
  s=end(end(s))
  if(action==='reserve') s=step(s,'move',west,null,1)
  s=end(end(s))
  return restore(end(step(s,'declare',boyz,west)))
}

test('pp. 59, 87 · saved charge responses remember movement, reserve moves and shooting, including turn zero',()=>{
  for(const action of ['move','reserve','fire']) {
    const s=receive(action),before=structuredClone(s)
    assert.equal(B.actor(s),0)
    assert.equal(B.plan(s).kind,'stand')
    assert.match(B.play(s,{kind:'fire',id:west}).error,/last turn/)
    assert.deepEqual(s,before)
  }
  const s=receive('hold')
  assert.equal(B.plan(s).kind,'fire')
  const r=order(s,'fire',west)
  assert.match(r.entry.notes.join(' '),/charging target/)
  assert.equal(r.state.pending,null)
  assert.ok(B.engaged(unit(r.state,west)))
})

test('p. 87 · an old volley expires after a quiet friendly turn',()=>{
  let s=step(end(end(start())),'shoot',west,boyz)
  while(s.turn<2 || !s.side) s=end(s)
  s=restore(s)
  assert.equal(B.fireRestriction(s,unit(s,west),unit(s,boyz)),'')
})

test('pp. 59, 87 · reserve manoeuvres record a reserve-specific note and block reaction fire after reload',()=>{
  for(const [kind,value] of [['move',1],['turn',180],['reform',-1],['wheel',5]]) {
    let s=start()
    unit(s,boyz).y+=8
    s.dice=Array(80).fill(1)
    s=end(end(end(end(s))))
    assert.equal(s.phase,P.RESERVE)
    const moved=order(s,kind,west,null,value)
    assert.match(moved.entry.notes.join(' '),/moved in reserves/i)
    assert.doesNotMatch(moved.entry.notes.join(' '),/No volley this turn/)
    let charge=end(end(moved.state))
    if(kind==='turn') unit(charge,west).a=0
    charge=restore(end(step(charge,'declare',boyz,west)))
    assert.equal(charge.pending.kind,'response')
    assert.match(B.fireRestriction(charge,unit(charge,west),unit(charge,boyz)),/last turn/)
    assert.equal(B.plan(charge).kind,'stand')
    const before=structuredClone(charge)
    assert.match(B.play(charge,{kind:'fire',id:west}).error,/last turn/)
    assert.deepEqual(charge,before)
  }
})

test('pp. 68, 87 · fleeing and rallying during a friendly turn prevents stand and shoot next enemy turn',()=>{
  let s=start()
  Object.assign(unit(s,west),{routing:true,broke:0,a:180,y:13})
  unit(s,'boltsEast').y=20
  unit(s,boyz).y=6
  // Advance to Dwarfs turn 2 so Crossbows West flee in Movement and rally in Rallying.
  while(s.turn<2 || s.side!==0) s=end(s)
  s.dice=[1,1,1,1,1,1]
  s=end(s) // Movement: boltsWest flees 6" south.
  assert.ok(unit(s,west).routing)
  while(s.phase!==P.RALLY) s=end(s)
  assert.ok(!unit(s,west).routing)
  assert.equal(unit(s,west).shifted,2)
  // Advance to Orcs turn 2 and declare a charge from 5" away.
  s=end(s)
  unit(s,boyz).y=unit(s,west).y-unit(s,west).h/2-unit(s,boyz).h/2-5
  s=restore(end(step(s,'declare',boyz,west)))
  assert.equal(s.pending.kind,'response')
  assert.match(B.fireRestriction(s,unit(s,west),unit(s,boyz)),/last turn/)
  assert.equal(B.plan(s).kind,'stand')
  const before=structuredClone(s)
  assert.match(B.play(s,{kind:'fire',id:west}).error,/last turn/)
  assert.deepEqual(s,before)
})

test('a thinning Dwarf line stays in contact with both Orc blocks at a pinned corner',t=>{
  const {simulate}=require('../tools/simulate')
  // Reproduce the original ten-wide deployment that exposed the collision.
  const layout=B.scenarioFor('crossbows'),roster=layout.roster
  t.mock.method(layout,'roster',()=>roster().map(u=>u.side?u:
    {...u,files:10,rows:1,w:10*u.base,h:u.base,y:20+u.base/2}))
  for(const seed of [62,97,241]) simulate(seed,'crossbows')
})
