const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const G=require('../field-guide')
const get=B.unit
const ones=n=>Array(n).fill(1)
function play(s,kind,id,target,extra={}) {
  const r=B.play(s,{kind,id,target,...extra})
  assert.ifError(r.error)
  return r.state
}
const end=s=>play(s,'end')
const shoot=(s,target='redbow',risk=false)=>B.play(s,{kind:'shoot',id:'bow',target,risk})
const fire=s=>B.play(s,{kind:'fire',id:'bow'})
const example=()=>G.setup(B,'shoot')
const reaction=()=>G.setup(B,'reaction')
test('p. 37 · new armies have archers and shoot between movement and melee',()=>{
  const s=B.start()
  assert.equal(B.points(s,0),564)
  assert.equal(B.points(s,1),573.5)
  const ready=end(end(s))
  assert.equal(ready.phase,B.SHOOT)
  assert.equal(B.ready(ready,get(ready,'pike')),false)
  assert.equal(B.ready(ready,get(ready,'bow')),true)
  assert.equal(B.shotTargets(ready,get(ready,'bow')).length,3)
  const after=shoot(ready).state
  assert.ok(shoot(after).error)
  assert.equal(end(after).phase,2)
  assert.equal(end(end(B.start(1,'field',false))).phase,2)
})
test('pp. 51–57 · only front files with sight fire, individual ranges, movement and saves apply',()=>{
  const s=example()
  const r=shoot(s)
  assert.deepEqual(r.entry.rolls.map(x=>x.threshold),[5,5,6])
  assert.equal(get(r.state,'redbow').n,7)
  s.phase=1
  const turned=play(s,'reform','bow',null,{value:-4})
  const result=shoot(end(turned))
  assert.equal(result.entry.rolls[0].rolls.length,4)
  assert.equal(result.entry.rolls[0].threshold,6)
  get(s,'redbow').y=7
  s.phase=B.SHOOT
  assert.equal(shoot(s).entry.rolls[0].threshold,4)
  get(s,'redbow').a=0
  Object.assign(get(s,'redbow'),{shield:true,save:5})
  assert.equal(shoot(s).entry.rolls.find(row=>row.name.endsWith('save')).threshold,6)
})
test('pp. 38, 51–53 · blind spots, woods, units, narrow gaps and out-of-range commitments',()=>{
  const s=example(),[u,v]=s.units
  u.a=90
  assert.ok(shoot(s).error)
  u.a=0
  const other=B.start()
  const line=get(other,'pike')
  Object.assign(line,{x:18,y:12,w:10})
  s.units.push(line)
  assert.ok(shoot(s).error)
  line.w=5
  line.x=13.9
  const opposite=get(other,'orc')
  Object.assign(opposite,{x:22.1,y:12,w:5})
  s.units.push(opposite)
  assert.ok(shoot(s).error)
  line.x=12
  opposite.x=24
  assert.ok(B.shots(s,u,v).length)
  s.units.splice(2)
  Object.assign(v,{x:3,y:14.6,files:1,n:1,w:v.base})
  Object.assign(u,{x:3,y:19,files:1,n:1,w:u.base})
  assert.equal(shoot(s).entry.rolls[0].threshold,5)
  v.y=11
  assert.ok(shoot(s).error)
  Object.assign(u,{x:6,y:22,a:45})
  Object.assign(v,{x:27,y:2})
  const miss=shoot(s)
  assert.match(miss.entry.message,/Out of range/)
  assert.equal(miss.entry.rolls.length,0)
  assert.ok(get(miss.state,'bow').done)
})
test('p. 59 · stand and shoot tests Leadership, then shoots at −1 before contact',()=>{
  const s=reaction()
  assert.equal(B.plan(s).kind,'fire')
  const {state,entry}=fire(s)
  assert.equal(entry.rolls[0].pass,true)
  assert.equal(entry.rolls[1].threshold,5)
  assert.equal(get(state,'orc').n,14)
  assert.equal(get(state,'bow').contacts.orc,0)
  s.dice=[6,2]
  const fail=fire(s)
  assert.equal(fail.entry.rolls.length,1)
  assert.equal(get(fail.state,'orc').n,15)
  assert.ok(B.engaged(get(fail.state,'bow')))
})
test('pp. 59–60 · no reaction fire at half charge or closer, after turning, or while reforming',()=>{
  const s=reaction(),u=get(s,'bow'),v=get(s,'orc')
  const old=v.y
  v.y=u.y-(u.h+v.h)/2-v.m
  assert.match(fire(s).error,/Too close/)
  v.y-=.01
  assert.ifError(fire(s).error)
  v.y=old
  u.a=180
  assert.match(fire(s).error,/forward arc/)
  u.a=0
  u.unformed=true
  assert.ok(fire(s).error)
  assert.ok(B.play(s,{kind:'evade',id:u.id}).error)
})
test('p. 66 · one quarter of current models lost to a defensive volley can stop a charge',()=>{
  const s=reaction()
  s.dice=[1,1,6,6,6,6,...ones(4),6,6,6,6,...ones(4),6,6]
  const r=fire(s)
  assert.equal(get(r.state,'orc').routing,true)
  assert.ok(!B.engaged(get(r.state,'bow')))
  assert.equal(r.state.phase,1)
  assert.match(r.entry.message,/rout/)
})
test('p. 56 · deliberate melee shots require confirmation and can kill friends',()=>{
  const s=B.start(2,'flank',true,false)
  s.phase=B.SHOOT
  Object.assign(get(s,'bow'),{x:14,y:4,a:180})
  assert.match(shoot(s,'orc').error,/friendly fire/)
  s.dice=[6,...ones(7),1,6,1]
  const r=shoot(s,'orc',true)
  assert.equal(get(r.state,'pike').n,17)
  assert.equal(get(r.state,'orc').n,15)
  assert.equal(get(r.state,'pike').contacts.orc,0)
  assert.match(r.entry.rolls[1].name,/Spearmen/)
})
test('tutorial chapters use legal engine actions and refer to indexed rules',()=>{
  for(const c of G.chapters){
    assert.ok(G.rules.some(r=>r.id===c.topic))
    let s=G.setup(B,c.id)
    for(const {cmd} of c.steps) {
      const r=B.play(s,cmd)
      assert.ifError(r.error)
      s=r.state
    }
  }
})
test('p. 59 · an evasion can prompt a Leadership test and a fresh charge reaction',()=>{
  const s=B.start()
  const p=get(s,'pike'),r=get(s,'redbow'),o=get(s,'orc')
  Object.assign(r,{x:p.x,y:13})
  Object.assign(o,{x:15,y:9.2})
  s.units=[p,r,o]
  s.dice=[1,1,1,1]
  const choose=play(end(play(s,'declare','pike','redbow')),'evade','redbow')
  assert.deepEqual(choose.pending.choices,['orc'])
  const respond=play(choose,'redirect','pike','orc')
  assert.equal(respond.pending.id,'orc')
  assert.equal(get(play(respond,'stand','orc'),'pike').contacts.orc,0)
  choose.dice=[6,6]
  const failure=play(choose,'redirect','pike','orc')
  assert.ok(get(failure,'pike').unformed)
  assert.equal(get(failure,'pike').a,0)
  assert.ok(get(play(choose,'continue','pike'),'pike').unformed)
})
