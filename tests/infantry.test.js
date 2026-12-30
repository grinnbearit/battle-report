const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry.js')
function run(s,kind,id,value,target) {
  const r=B.play(s,{kind,id,value,target})
  assert.ifError(r.error)
  return r.state
}
const end=s=>run(s,'end')
const spears=s=>B.unit(s,'pike')
const orcs=s=>B.unit(s,'orc')
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' ≠ '+b)
function engaged() {
  const s=run(B.start(1,'field',false),'declare','pike',null,'orc')
  return end(run(end(s),'stand','orc'))
}
function fight(s,dice) {
  s.dice=dice
  return B.play(s,{kind:'fight',id:'pike'})
}
test('pp. 40, 223, 229 · base frontage and encumbrance',()=>{
  const s=B.start(1,'field',false)
  near(spears(s).w,120/25.4)
  near(orcs(s).w,125/25.4)
  assert.equal(spears(s).m,3.5)
  assert.equal(B.unit(s,'tusk').m,4)
  assert.equal(orcs(s).t,4)
  assert.equal(orcs(s).i,2)
})
test('pp. 47–49 · a step then a wheel measures the outer arc around the front corner',()=>{
  let s=end(B.start(1,'field',false))
  s=run(s,'move','pike',1.5)
  const u=spears(s),a=2/u.w*180/Math.PI
  const anchor=v=>B.offset(B.offset(v,v.h/2),v.w/2,v.a+90)
  const v=spears(run(s,'wheel','pike',a))
  near(B.remaining(v),0)
  near(anchor(u).x,anchor(v).x)
  near(anchor(u).y,anchor(v).y)
  near(v.a,a)
})
test('p. 48 · a turn swaps ranks and files and a failed second manoeuvre halts the unit',()=>{
  let s=run(end(B.start(1,'field',false)),'turn','pike',90)
  assert.deepEqual([spears(s).files,spears(s).rows],[3,6])
  s.dice=[6,2]
  const next=run(s,'turn','pike',-90)
  assert.equal(spears(next).a,90)
  assert.equal(spears(next).done,true)
  assert.equal(B.reservable(next,spears(next)),true)
  assert.equal(spears(s).done,false)
})
test('pp. 48–49 · frontage preserves the front, three manoeuvres maximum, complex failures bar reserves',()=>{
  const original=end(B.start(1,'field',false))
  original.dice=[2,2,3,4]
  let s=run(original,'reform','pike',4)
  near(spears(s).y-spears(s).h/2,spears(original).y-spears(original).h/2)
  s=run(run(s,'turn','pike',180),'turn','pike',180)
  assert.equal(spears(s).man,3)
  assert.ok(B.play(s,{kind:'turn',id:'pike',value:90}).error)
  original.dice=[6,6]
  const fail=run(original,'back','pike',1)
  assert.equal(B.reservable(fail,spears(fail)),false)
  original.dice=[2,2]
  const success=run(original,'back','pike',1.75)
  near(spears(success).y-spears(original).y,1.75)
})
test('pp. 40, 45, 47, 70–71 · slowest base, 1″ ordinary and 4″ reserve separation',()=>{
  let s=end(B.start(1,'field',false))
  spears(s).y-=5
  s=run(s,'move','pike',3.5)
  near(B.gap(spears(s),orcs(s)),1)
  assert.equal(B.reservable(s,spears(s)),false)
  s=end(end(end(B.start(1,'field',false))))
  s=run(s,'move','pike',3.5)
  near(B.gap(spears(s),orcs(s)),4)
  const w=end(B.start(1,'field',false))
  Object.assign(spears(w),{x:6,y:13})
  const moved=run(w,'move','pike',3.5)
  near(spears(moved).y,11)
  assert.equal(B.reservable(moved,spears(moved)),false)
})
test('pp. 57–60 · declaration precedes measurement, defenders decide, a missed charge requires reform',()=>{
  let s=run(B.start(1,'field',false),'declare','guard',null,'tusk')
  assert.equal(B.unit(s,'guard').y,18.2)
  s=end(s)
  assert.equal(B.actor(s),1)
  s=run(s,'stand','tusk')
  assert.ok(B.unit(s,'guard').unformed)
  assert.equal(B.ready(s,B.unit(s,'guard')),false)
  while(s.turn<2 || s.phase<1) s=end(s)
  assert.ok(B.unit(s,'guard').unformed)
  s=end(s)
  assert.equal(B.unit(s,'guard').unformed,false)
})
test('p. 59 · a successful escape leaves the chargers unformed and prevents a charge next turn',()=>{
  let s=B.start(1,'field',false)
  spears(s).y+=2
  orcs(s).y+=2
  s.dice=[2,3]
  s=run(end(run(s,'declare','pike',null,'orc')),'evade','orc')
  near(orcs(s).y,2.6)
  assert.ok(spears(s).unformed)
  while(!s.side) s=end(s)
  assert.equal(B.ready(s,orcs(s)),false)
  s=end(s)
  assert.ok(B.ready(s,orcs(s)))
})
test('pp. 62–63 · printed twelve human hits and four ogre damage dice',()=>{
  const rolls=[1,2,2,3,3,4,4,4,5,6,6,6]
  assert.equal(rolls.filter(n=>n>=B.toHit(3,2)).length,7)
  assert.equal(B.toHit(3,3),5)
  assert.equal(B.toHit(4,3,1),3)
  assert.equal([1,4,5,6].filter(n=>n>=B.toDamage(3,5)).length,1)
  assert.equal(B.toDamage(3,7),Infinity)
})
test('pp. 61–64, 86 · spear support, initiative casualties, pre-loss ranks, leader risk, push and follow',()=>{
  const s=engaged()
  assert.equal(B.initiative(spears(s)),4)
  assert.equal(B.fighters(spears(s),orcs(s)).count,9)
  const r=fight(s,[6,6,6,6,1,1,1,1,1, 5,5,5,5, 1,2,3,4, 1])
  const after=r.state
  assert.equal(orcs(after).n,11)
  assert.equal(orcs(after).leader,false)
  assert.equal(r.entry.rolls[3].rolls.length,1)
  assert.match(r.entry.message,/7–2/)
  near(orcs(s).y-orcs(after).y,2)
  near(B.gap(spears(after),orcs(after)),0)
  assert.equal(spears(after).follow,true)
  assert.equal(B.initiative(spears(after)),3)
  assert.equal(B.rankBonus(spears(s),3),0)
})
test('pp. 64–68 · cumulative loss, test before push-back, free hacks and pursuit',()=>{
  const r=fight(engaged(),[6,6,6,6,1,1,1,1,1, 5,5,5,5, 1,2,3,4, 1, 6,6])
  const s=r.state
  assert.equal(s.pending.kind,'pursuit')
  near(orcs(s).y,7.6)
  s.dice=Array(20).fill(1)
  const pursuit=B.play(s,{kind:'pursue',id:'pike'})
  assert.equal(pursuit.entry.rolls.length,2)
  assert.ok(pursuit.entry.rolls.every(r=>r.name.includes('damage')))
  assert.equal(orcs(pursuit.state).n,0)
})
test('p. 61 · equal initiative without a tie breaker is simultaneous',()=>{
  const s=engaged()
  const u=spears(s)
  u.weapon='sword'
  u.i=2
  u.charged=false
  const result=fight(s,[6,6,6,6,6,6, 6,6,6,6,6,6, 1,1,1,1,1,1, 1,1,1,1,1])
  assert.equal(result.entry.rolls[3].rolls.length,5)
  assert.ok(result.entry.notes.includes('Simultaneous blows.'))
})
test('computer games terminate with reciprocal engagements and pursuers in contact',()=>{
  for(const scenario of ['field','flank']) for(let seed=0;seed<100;seed++) {
    let s=B.start(seed,scenario)
    for(let steps=0;s.winner===null;steps++) {
      assert.ok(steps<250) // Includes casting, combat magic and responses over 12 side turns.
      const r=B.play(s,B.plan(s))
      assert.ifError(r.error)
      s=r.state
      for(const u of B.live(s)) {
        for(const v of B.opponents(s,u)) {
          assert.ok(v.n && u.id in v.contacts)
          near(B.gap(u,v),0)
          assert.ok(B.fighters(u,v).front>0)
        }
        if(u.pursuing) {
          const v=B.unit(s,u.pursuing)
          assert.ok(v.n && v.routing)
          near(B.gap(u,v),0)
        }
      }
    }
  }
})
test('p. 142 · points account for equipment, routing, late rallies and the draw margin',()=>{
  const s=B.start(1,'field',false)
  assert.equal(B.points(s,0),306)
  assert.equal(B.points(s,1),298.5)
  s.turn=6
  s.side=1
  s.phase=4
  assert.equal(end(s).winner,2)
  orcs(s).routing=true
  assert.equal(B.points(s,1),171)
  assert.equal(end(s).winner,0)
  orcs(s).routing=false
  orcs(s).rallied=6
  assert.equal(B.points(s,1),234.75)
})
test('pp. 64–65 · equal result holds, winning a round allows immediate expansion',()=>{
  const draw=engaged()
  spears(draw).charged=false
  const tie=fight(draw,Array(20).fill(1))
  near(orcs(tie.state).y,7.6)
  assert.equal(tie.state.pending,null)
  const win=fight(engaged(),Array(20).fill(1))
  assert.equal(win.state.pending.kind,'expand')
  const after=run(win.state,'expand','pike')
  assert.equal(spears(after).files,10)
  near(B.gap(spears(after),orcs(after)),0)
})
test('pp. 68–69 · restraining pursuit on a successful test gives exactly one free hack',()=>{
  const s=fight(engaged(),[6,6,6,6,1,1,1,1,1, 5,5,5,5, 1,2,3,4, 1, 6,6]).state
  s.dice=Array(20).fill(1)
  const after=B.play(s,{kind:'restrain',id:'pike'})
  assert.equal(after.entry.rolls.filter(r=>r.name.endsWith('damage')).length,1)
  assert.equal(spears(after.state).unformed,false)
})
