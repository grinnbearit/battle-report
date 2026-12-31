const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry.js')
const G=require('../field-guide')
const get=B.unit
const ones=n=>Array(n).fill(1)
function step(s,kind,id,target) {
  const r=B.play(s,{kind,id,target})
  assert.ifError(r.error)
  return r.state
}
function declare(s) {
  return step(step(s,'declare','guard','orc'),'end')
}
function held() {
  const s=B.start(1,'flank',false)
  s.dice=[3,4,...ones(100)]
  return step(step(declare(s),'stand','orc'),'end')
}

test('pp. 64–65, 77 · a front-rank standard turns a 3–2 push-back into a draw without extra blows',()=>{
  const cmd={kind:'fight',id:'pike'}
  const s=G.setup(B,'fight')
  s.dice=ones(14)
  const control=B.play(s,cmd)
  assert.match(control.entry.message,/3–2/)
  assert.equal(control.state.pending.kind,'expand')
  const orcs=get(s,'orc')
  orcs.standardSlot=B.centre(orcs)+1
  const before=structuredClone(s)
  const draw=B.play(s,cmd)
  assert.match(draw.entry.message,/3–3.*Both hold/)
  assert.equal(draw.entry.notes.filter(note=>note.includes('standard')).length,1)
  assert.deepEqual(draw.entry.rolls,control.entry.rolls)
  assert.deepEqual(draw.state.dice,[])
  assert.equal(draw.state.pending,null)
  for(const id of ['pike','orc']) {
    const u=get(draw.state,id),v=get(s,id)
    assert.equal(u.n,v.n)
    assert.ok(Math.hypot(u.x-v.x,u.y-v.y)<1e-6)
    assert.ok(!u.pushed && !u.follow)
  }
  assert.deepEqual(s,before)
  orcs.standardSlot=orcs.files
  const rear=B.play(s,cmd)
  assert.deepEqual(rear.entry,control.entry)
  assert.deepEqual(rear.state.pending,control.state.pending)
})

test('pp. 77, 294 · undeclared blows cannot pick off the bearer',()=>{
  const s=G.setup(B,'standard')
  // Miss the officer, then kill three ordinary fighters, skipping the flag in slot 3.
  s.dice=[1,6,6,6,...ones(5),6,6,6,...ones(20)]
  const r=B.play(s,{kind:'fight',id:'pike'})
  assert.equal(get(r.state,'orc').standardSlot,3)
  assert.match(r.entry.message,/6–3/)
  assert.ok(r.entry.notes.some(note=>note.includes('standard')))
})

test('pp. 77, 83 · a surviving front-rank bearer stays in front when a single rank thins',()=>{
  const s=G.setup(B,'standard')
  Object.assign(get(s,'orc'),{n:5,max:5,files:5,rows:1})
  // Miss the officer, kill slots 0 and 1; bearer in slot 3 survives and compacts into slot 2.
  s.dice=[1,6,6,...ones(6),6,6,...ones(5)]
  const r=B.play(s,{kind:'fight',id:'pike'})
  const orcs=get(r.state,'orc')
  assert.deepEqual([orcs.n,orcs.files,orcs.standardSlot],[3,3,2])
  assert.ok(B.hasStandard(orcs))
  assert.match(r.entry.message,/5–1/)
  assert.equal(r.entry.notes.filter(note=>note.includes('standard')).length,1)
})

test('pp. 77, 83, 148 · combat magic removing the last trooper clears the standard from a lone hero',()=>{
  const s=G.setup(B,'battle-magic')
  Object.assign(get(s,'tusk'),{n:2,files:2,rows:1,standardSlot:0})
  s.dice=ones(30)
  const pending=B.play(s,{kind:'fight',id:'guard'}).state
  get(pending,'guard').hero.spells=['leg','aura','hammer']
  pending.dice=[1,1,6,6]
  const r=B.play(pending,{kind:'cast',id:'guard',spell:'leg',target:'tusk',character:false})
  const murg=get(r.state,'tusk')
  assert.equal(murg.solo,true)
  assert.equal(murg.standardSlot,undefined)
  assert.equal(B.hasStandard(murg),false)
  assert.ok(!r.entry.notes.some(note=>note.includes('standard')))
  assert.equal(B.points(r.state,1),murg.hero.points)
})

test('pp. 77, 148 · a saved fight counts the standard once after the magic decision',()=>{
  const s=G.setup(B,'battle-magic')
  get(s,'tusk').standardSlot=0
  const round=B.play(s,{kind:'fight',id:'guard'})
  assert.equal(round.state.pending.kind,'battleMagic')
  assert.deepEqual(round.state.pending.result.totals,[2,2])
  const resumed=B.upgrade(JSON.parse(JSON.stringify(round.state)))
  const result=B.play(resumed,{kind:'defer',id:'guard'})
  assert.match(result.entry.message,/2–3/)
  assert.deepEqual(resumed.pending.result.totals,[2,2])
})

test('pp. 43, 77, 83 · the standard lesson replaces one ordinary orc with a bearer',()=>{
  const s=G.setup(B,'standard'),orcs=get(s,'orc')
  assert.equal(orcs.standardSlot,B.centre(orcs)+1)
  assert.deepEqual([orcs.n,orcs.files,orcs.rows],[15,5,3])
  assert.equal(B.points(s,1)-get(s,'tusk').points*get(s,'tusk').n,136)
  const lesson=G.chapters.find(c=>c.id==='standard')
  const restored=B.upgrade(JSON.parse(JSON.stringify(s)))
  const result=B.play(restored,lesson.steps[0].cmd)
  assert.match(result.entry.message,/3–3/)
  assert.deepEqual(result,B.play(s,lesson.steps[0].cmd))
  for(const scenario of B.scenarios) assert.ok(B.start(33,scenario.id).units.every(u=>u.standardSlot===undefined))
  for(const c of G.chapters.filter(c=>c.topic!=='standard')) assert.ok(G.setup(B,c.id).units.every(u=>u.standardSlot===undefined))
})

test('pp. 59, 73 · a pinned target stands, tests Cool on contact and keeps the original engagement',()=>{
  const s=B.start(1,'flank',false)
  assert.equal(B.plan(s).target,'orc')
  s.dice=[4,3]
  const pending=declare(s)
  assert.deepEqual(pending.dice,[4,3])
  assert.match(B.play(pending,{kind:'evade',id:'orc'}).error,/engaged/)
  const {state,entry}=B.play(pending,{kind:'stand',id:'orc'})
  const v=get(state,'orc')
  assert.equal(entry.rolls[0].pass,true)
  assert.deepEqual(v.contacts,{pike:0,guard:-90})
  assert.equal(v.rounds,1)
  assert.equal(get(state,'guard').charged,true)
  assert.equal(B.engagement(state,v).length,3)
  assert.equal(B.ready(state,v),false)
  assert.deepEqual(get(s,'orc').contacts,{pike:0})
})
test('pp. 59–60 · a short charge fails without panic, a wheel inside the front zone is stopped',()=>{
  for(const pos of [{x:26,y:11,a:-90},{x:20,y:12,a:-55}]) {
    const s=B.start(4,'flank',false)
    Object.assign(get(s,'guard'),pos)
    const r=B.play(declare(s),{kind:'stand',id:'orc'})
    assert.equal(r.entry.rolls.length,0)
    assert.ok(get(r.state,'guard').unformed)
    assert.deepEqual(get(r.state,'orc').contacts,{pike:0})
  }
})
test('p. 73 · an oblique impact is unformed and does not force panic',()=>{
  const s=B.start(1,'flank',false)
  Object.assign(get(s,'guard'),{x:19,y:7,a:-90})
  const r=B.play(declare(s),{kind:'stand',id:'orc'})
  assert.equal(get(r.state,'guard').contacts.orc,0)
  assert.equal(get(r.state,'guard').unformed,true)
  assert.equal(r.entry.rolls.length,0)
})
test('pp. 60, 64 · every corner fights once and one result resolves the whole group',()=>{
  const s=held()
  const plans=B.allocations(s,get(s,'orc'))
  assert.deepEqual(plans.map(g=>[g.id,g.front]),[['pike',5],['guard',2]])
  assert.equal(new Set(plans.flatMap(g=>g.bases)).size,7)
  const a=B.play(s,{kind:'fight',id:'guard'})
  const b=B.play(s,{kind:'fight',id:'pike'})
  assert.deepEqual(a.state,b.state)
  assert.match(a.entry.message,/5–2/)
  assert.deepEqual(a.entry.rolls.map(r=>r.rolls.length),[4,9,5,2])
  for(const f of B.engagement(a.state,get(a.state,'orc'))) {
    assert.ok(f.done)
    assert.equal(f.y,get(s,f.id).y-2)
    assert.equal(f.follow,f.side===0)
  }
  const done=step(step(a.state,'keep','pike'),'keep','guard')
  assert.ok(B.play(done,{kind:'fight',id:'guard'}).error)
  assert.equal(step(done,'end').phase,3)
})
test('pp. 61–64 · a flank casualty removes a flank attack before the defenders strike',()=>{
  const s=held()
  s.dice=[6,1,1,1,6,1,...ones(50)]
  const r=B.play(s,{kind:'fight',id:'guard'})
  assert.equal(get(r.state,'orc').n,14)
  assert.equal(r.entry.rolls.find(row=>row.name.includes('Orc Warriors → Spearmen')).rolls.length,5)
  assert.equal(r.entry.rolls.find(row=>row.name.includes('Orc Warriors → Swordsmen')).rolls.length,1)
})
test('pp. 63, 73 · rear charge forces panic and removes shields against that attacker only',()=>{
  let s=B.start(1,'flank',false)
  Object.assign(get(s,'guard'),{x:14,y:4,a:180})
  s.dice=[2,3]
  s=step(step(declare(s),'stand','orc'),'end')
  assert.equal(Math.abs(get(s,'orc').contacts.guard),180)
  assert.equal(s.dice.length,0)
  s.dice=[6,...ones(5),6,6,6,...ones(8),6,6,...ones(30)]
  const r=B.play(s,{kind:'fight',id:'guard'})
  assert.deepEqual(r.entry.rolls.filter(t=>t.name==='Orc Warriors · save').map(t=>t.threshold),[6,5])
})
test('pp. 67–70, 73 · failed panic breaks immediately and both victors get their own pursuit decision',()=>{
  const s=B.start(1,'flank',false)
  s.dice=[4,4,...ones(100)]
  let after=step(declare(s),'stand','orc')
  assert.ok(get(after,'orc').routing)
  assert.equal(after.pending.id,'pike')
  assert.equal(after.pending.kind,'pursuit')
  assert.ok(!after.units.some(B.engaged))
  after=step(after,'restrain','pike')
  assert.equal(after.pending.id,'guard')
  const result=B.play(after,{kind:'pursue',id:'guard'})
  assert.equal(result.state.phase,1)
  assert.equal(result.entry.rolls.length,2)
  assert.equal(B.ready(result.state,get(result.state,'pike')),false)
  assert.equal(get(result.state,'guard').pursuing,'orc')
  assert.ok(Math.abs(get(result.state,'orc').y-4)<1e-8)
})
test('pp. 67–70 · ordinary pursuit keeps all five attacks on the next turn',()=>{
  const s=B.start(7,'crossbows')
  const u=get(s,'boyzWest'),v=get(s,'boltsWest')
  s.side=1
  s.phase=B.PHASE.SHOOT
  u.pursuing=v.id
  Object.assign(v,{routing:true,broke:0,a:u.a,y:u.y+(u.h+v.h)/2})
  s.dice=ones(5)
  const {entry,state}=B.play(s,{kind:'end'})
  assert.match(entry.notes.join(' '),/5 automatic hits/)
  assert.deepEqual(entry.rolls[0].rolls,ones(5))
  assert.deepEqual(state.dice,[])
})
test('p. 70 · when only one opponent breaks, the winner hacks, stays and follows the other',()=>{
  const s=held()
  Object.assign(get(s,'guard'),{unformed:true,charged:false})
  s.dice=[...ones(13),...Array(10).fill(6),...ones(5),...Array(4).fill(6),...ones(40)]
  const {state,entry}=B.play(s,{kind:'fight',id:'guard'})
  assert.equal(get(state,'guard').routing,true)
  assert.equal(get(state,'pike').routing,false)
  assert.deepEqual(get(state,'orc').contacts,{pike:0})
  assert.equal(get(state,'orc').follow,true)
  assert.ok(entry.notes.some(n=>n.includes('free hack against Swordsmen')))
  assert.notEqual(state.pending?.kind,'pursuit')
  assert.ok(!get(state,'orc').pursuing)
  assert.equal(get(state,'pike').y,get(s,'pike').y+2)
})
test('multiple declarations against the same enemy resolve in declared order',()=>{
  const s=B.start(1,'flank',false)
  const v=get(s,'orc'),u=get(s,'pike')
  u.contacts={}
  v.contacts={}
  u.y+=5
  s.dice=[1,2]
  const first=step(s,'declare','pike','orc')
  const both=declare(first)
  const front=step(both,'stand','orc')
  assert.equal(front.pending.target,'guard')
  const flank=step(front,'stand','orc')
  assert.equal(B.engagement(flank,get(flank,'orc')).length,3)
})
test('p. 64 · two interlocking flank attacks form a single four-regiment engagement',()=>{
  const s=B.start(1,'flank',false)
  const pike=get(s,'pike'),tusk=get(s,'tusk')
  Object.assign(tusk,{a:90,x:pike.x-(pike.w+tusk.h)/2,y:pike.y+(pike.h+tusk.w)/2-1.6,
    contacts:{pike:0},rounds:1})
  pike.contacts.tusk=-90
  s.dice=ones(100)
  const ready=step(step(declare(s),'stand','orc'),'end')
  assert.equal(B.engagement(ready,get(ready,'guard')).length,4)
  const {state,entry}=B.play(ready,{kind:'fight',id:'guard'})
  assert.ok(state.units.every(u=>u.done))
  assert.equal(entry.notes.filter(note=>note.includes(' wounds + ')).length,4)
  assert.equal(entry.notes.filter(note=>note.includes(' → ')).length,6)
  assert.deepEqual(state,step(ready,'fight','pike'))
})
test('earlier single-opponent saves can receive a flank charge after loading',()=>{
  const s=B.start(1,'flank',false)
  for(const u of s.units) {
    u.foe=Object.keys(u.contacts)[0]??null
    u.face=0
    delete u.contacts
  }
  s.dice=[3,4]
  const loaded=B.upgrade(JSON.parse(JSON.stringify(s)))
  const after=step(declare(loaded),'stand','orc')
  assert.deepEqual(get(after,'orc').contacts,{pike:0,guard:-90})
  assert.deepEqual(B.upgrade(structuredClone(after)),after)
})
