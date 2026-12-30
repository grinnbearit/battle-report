const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const G=require('../field-guide')
const get=B.unit
const ones=n=>Array(n).fill(1)
function play(s,kind,id,target,value) {
  const r=B.play(s,{kind,id,target,value})
  assert.ifError(r.error)
  return r.state
}
const end=s=>play(s,'end')
function beforeFight(id) {
  const steps=G.chapters.find(c=>c.id===id).steps
  return steps.slice(0,-1).reduce((s,{cmd})=>play(s,cmd.kind,cmd.id,cmd.target),G.setup(B,id))
}
test('pp. 40, 63, 83, 241, 250 · mounted deployment, bases, equipment and points',()=>{
  for(const scenario of ['field','flank']) {
    const s=B.start(1,scenario)
    const k=get(s,'knights'),b=get(s,'boars')
    assert.deepEqual([k.n,k.m,k.t,k.save,k.points],[5,6.5,3,3,25])
    assert.deepEqual([b.n,b.m,b.t,b.save,b.points],[6,6,4,3,22])
    for(const u of [k,b]) {
      assert.equal(u.h,50/25.4)
      assert.equal(u.w,u.n*(25/25.4))
      assert.ok(!B.rough(u))
    }
    const charged=play(end(play(s,'declare','knights','boars')),'stand','boars')
    assert.equal(get(charged,'knights').charged,true)
    assert.equal(B.gap(get(charged,'knights'),get(charged,'boars')),0)
  }
  const earlier=B.upgrade(B.start(1,'field',true,false))
  assert.deepEqual([earlier.units.length,B.points(earlier,0),B.points(earlier,1)],[6,378,374.5])
})
test('pp. 61–63, 86–87 · lances pierce, warhorses win the I3 tie, one loss removes both attacks',()=>{
  const s=beforeFight('lances')
  const r=B.play(s,{kind:'fight',id:'knights'})
  assert.deepEqual(r.entry.rolls.map(a=>[a.name,a.threshold,a.rolls.length]),[
    ['Knights · lances · hit',4,5],['Knights · lances · damage',3,1],['Boar Riders · save',4,1],
    ['Warhorses · hit',4,5],['Warhorses · damage',4,1],['Boar Riders · save',3,1],
    ['Boar Riders · spears · hit',5,5],['Boars · hit',5,5]
  ])
  assert.match(r.entry.message,/Knights 2–0/)
  const k=get(r.state,'knights'),b=get(r.state,'boars')
  assert.equal(b.n,5)
  assert.deepEqual(B.profile(k,b),{name:'Knights · hand weapons',i:3,ws:3,str:3,bonus:0,pierce:0})
  assert.equal(B.profile(k,get(B.start(),'orc')).bonus,1)
  assert.equal(B.profile({...k,pushed:true},get(B.start(),'orc')).bonus,0)
})
test('pp. 86–87 · braced spears and mounted spears use opponent and push-back history',()=>{
  const s=beforeFight('boars')
  const p=get(s,'pike'),b=get(s,'boars')
  assert.equal(B.initiative(p,b),6)
  assert.equal(B.initiative(p,get(B.start(),'orc')),4)
  assert.equal(B.profile(b,p).str,4)
  const r=B.play(s,{kind:'fight',id:'boars'})
  assert.deepEqual(r.entry.rolls.filter(a=>a.name.endsWith('hit')).map(a=>[a.threshold,a.rolls.length]),[[5,9],[3,5],[4,5]])
  assert.match(r.entry.message,/Spearmen 3–1/)
  const held=get(r.state,'pike'),pushed=get(r.state,'boars')
  assert.equal(B.initiative(held,pushed),5)
  assert.equal(B.initiative({...held,yielded:true},pushed),3)
  assert.equal(B.profile(pushed,held).bonus,0)
  assert.equal(B.profile(pushed,held).str,3)
})
function flank(id,front,attacker) {
  const s=B.start(),u=get(s,id),v=get(s,front),a=get(s,attacker)
  s.units=[u,v,a]
  s.side=a.side
  Object.assign(u,{x:16,y:12,a:0,contacts:{[front]:0},rounds:1})
  Object.assign(v,{x:16,y:12-(u.h+v.h)/2,a:180,contacts:{[id]:0},rounds:1})
  Object.assign(a,{x:23,y:13.5,a:-90})
  s.dice=[3,3]
  return B.play(end(play(s,'declare',attacker,id)),{kind:'stand',id})
}
test('pp. 61, 73, 241 · one sideways stomp protects the corner, boars must gore forward and test panic',()=>{
  const k=flank('knights','orc','tusk')
  assert.equal(k.entry.rolls.length,0)
  const groups=r=>B.allocations(r.state,r.state.units[0]).map(g=>[g.count,g.mountBases.length,g.total])
  assert.deepEqual(groups(k),[[5,4,9],[0,1,1]])
  const b=flank('boars','guard','pike')
  assert.match(b.entry.rolls[0].name,/panic ≤ 6/)
  assert.deepEqual(groups(b),[[6,6,12],[0,0,0]])
})
test('pp. 66–69, 241 · boars break on 7 and both Knights and warhorses hack without lances or shields',()=>{
  const s=beforeFight('lances')
  s.dice=[1,6,6,1,1, 5,5, 1,1, ...ones(13), 3,4,...ones(40)]
  const r=B.play(s,{kind:'fight',id:'knights'})
  assert.match(r.entry.rolls.at(-1).name,/rout ≤ 6/)
  assert.equal(r.state.pending.kind,'pursuit')
  r.state.dice=[1,1,6,1,1,1,1,1,...ones(20)]
  const hack=B.play(r.state,{kind:'restrain',id:'knights'})
  assert.deepEqual(hack.entry.rolls.slice(1).map(a=>[a.name,a.threshold,a.rolls.length]),[
    ['Knights · hand weapons · damage',5,5],['Boar Riders · save',4,1],['Warhorses · damage',4,5]
  ])
})
test('pp. 53, 55, 63 · over 6″ in reserves penalises the next shot, hits use rider toughness and save',()=>{
  for(const value of [6,6.5]) {
    let s=B.start()
    s.units=s.units.filter(u=>['knights','redbow'].includes(u.id))
    for(const u of s.units) u.x=18
    s.phase=2
    s=play(end(s),'move','knights',null,value)
    for(let i=0;i<4;i++) s=end(s)
    s.dice=[6,...ones(7),4,2]
    const r=B.play(s,{kind:'shoot',id:'redbow',target:'knights'})
    assert.deepEqual(r.entry.rolls.map(a=>a.threshold),[value>6?5:4,4,3])
    assert.equal(get(r.state,'knights').n,4)
  }
})
test('p. 73 · panic near routers preserves pursuit and the new turn’s declarations',()=>{
  const s=B.start(12,'flank')
  s.side=1
  s.phase=4
  const p=get(s,'pike'),k=get(s,'knights')
  Object.assign(k,{x:p.x-5.5,y:p.y,routing:true,broke:0})
  Object.assign(get(s,'bow'),{x:p.x+5,y:p.y+4,routing:true,broke:0})
  s.dice=[6,6,...ones(80)]
  const pending=end(s)
  assert.equal(pending.pending.kind,'pursuit')
  assert.equal(pending.routes[0].id,'pike')
  const ready=play(pending,'restrain','orc')
  assert.equal(ready.pending,null)
  assert.equal(ready.phase,0)
  assert.ok(B.ready(ready,get(ready,'guard')))
})
