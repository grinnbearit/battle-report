const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const guide=require('../field-guide')
const {simulate}=require('../tools/simulate')
const {unit,PHASE:P,gap}=B
const west='boyzWest',east='boyzEast',dwarf='boltsWest'
const restore=s=>B.upgrade(JSON.parse(JSON.stringify(s)))
const between=s=>gap(unit(s,west),unit(s,east))
const ones=n=>Array(n).fill(1)
const setup=()=>guide.setup(B,'quarrel')
function opening(dice=[1,1]) {
  const s=B.start(8,'crossbows',false,false,false,null,false,false,false,true)
  s.phase=P.RALLY
  s.dice=dice
  return s
}
function order(s,cmd={kind:'end'}) {
  const before=structuredClone(s),r=B.play(s,cmd)
  assert.deepEqual(s,before)
  assert.ifError(r.error)
  return r
}
const end=s=>order(s).state
const readyToFight=()=>end(end(end(setup())))
function reject(s,cmd) {
  const before=structuredClone(s)
  assert.ok(B.play(s,cmd).error)
  assert.deepEqual(s,before)
}
test('p. 229 · only new Bolt Pass games opt into animosity, independently of hatred',()=>{
  for(const id of ['field','flank']) assert.equal(B.start(1,id,true,true,true,null,false,false,true,true).animosity,undefined)
  const legacy=opening([6,6])
  delete legacy.animosity
  legacy.hatred=true
  assert.deepEqual(end(restore(legacy)).dice,[6,6])
  for(const u of legacy.units) delete u.race
  assert.deepEqual(end(restore(legacy)).dice,[6,6])
  const s=opening([5,5,6])
  const r=order(s)
  assert.equal(r.state.hatred,undefined)
  assert.equal(r.state.side,1)
  assert.equal(r.state.phase,P.CHARGE)
  assert.equal(r.state.quarrel,undefined)
  assert.equal(r.entry.rolls.length,2)
  assert.ok(r.entry.rolls.every(x=>x.pass))
  assert.deepEqual(r.state.dice,[6])
  assert.match(r.entry.notes[0],/8.08″/)
})

test('p. 205 · 12″ includes a friendly rival and excludes a nearby enemy even behind the tester',()=>{
  const s=opening()
  const u=unit(s,west),v=unit(s,east),enemy=unit(s,dwarf)
  v.x=u.x+u.w+12
  assert.equal(order(s).entry.rolls.length,2)
  v.x+=.001
  assert.equal(order(s).entry.rolls.length,0)
  v.x-=.001
  u.a=0
  enemy.y-=2
  const r=order(s)
  assert.equal(r.entry.rolls.length,1)
  assert.match(r.entry.rolls[0].name,/East/)
  assert.deepEqual(r.state.dice,[1])
  enemy.y+=.001
  assert.equal(order(s).entry.rolls.length,2)
  v.n=0
  assert.deepEqual(end(s).dice,[1,1])
})

test('pp. 205–206 · no visible enemy adds one, 7 outside charge reach falls back to jeers',()=>{
  const s=opening([6,1,3])
  unit(s,west).a=0
  const r=order(s)
  assert.match(r.entry.notes[0],/\+1 no enemy in sight = 7/)
  assert.deepEqual(r.state.quarrel,{jeers:[west]})
  const pending=restore(r.state)
  reject(pending,{kind:'declare',id:west,target:dwarf})
  const moved=end(pending)
  assert.ok(between(moved)<between(s))
  assert.ok(!B.ready(moved,unit(moved,west)))
  assert.ok(B.ready(moved,unit(moved,east)))
  reject(moved,{kind:'move',id:west,value:1})
  const reserve=end(end(moved))
  assert.equal(reserve.phase,P.RESERVE)
  for(const f of B.own(reserve)) assert.ok(!B.ready(reserve,f))
  assert.deepEqual(reserve.dice,[3])
  const next=end(end(reserve))
  assert.ok(!unit(next,east).noReserve && !unit(next,west).noReserve)
})

test('pp. 205–206 · both rolls use the starting gap, both jeerers stop at 1″',()=>{
  const s=setup()
  s.dice=[5,5,4]
  const rolls=order(s)
  assert.deepEqual(rolls.state.quarrel,{jeers:[west,east]})
  assert.ok(rolls.entry.rolls.every(r=>r.name.includes('animosity 6')))
  const moved=end(restore(rolls.state))
  assert.ok(Math.abs(between(moved)-1)<.00001)
  assert.ok(B.own(moved).every(f=>!B.ready(moved,f) && !B.engaged(f)))
  assert.deepEqual(moved.dice,[4])
})

test('p. 205 · at 7″ the front modifier applies and a legal friendly charge beats jeers',()=>{
  const s=setup()
  const u=unit(s,west),v=unit(s,east)
  v.x=u.x+u.h+7
  s.dice=[5,6]
  const r=order(s)
  assert.equal(r.state.quarrel.charge,east)
  assert.ok(r.entry.notes.some(t=>t.includes('rival in front')))
  assert.deepEqual(end(r.state).brawl,[east,west])
  v.x+=.01
  assert.deepEqual(end(s).quarrel,{jeers:[east]})
})

test('p. 206 · two charges become one, leaders stand aside, victory halts the fight',()=>{
  const s=setup()
  s.dice[1]=6
  const q=restore(end(s))
  assert.deepEqual(q.quarrel,{charge:west,target:east})
  assert.equal(B.ready(q,unit(q,east)),false)
  const moved=restore(end(q))
  assert.deepEqual(moved.brawl,[west,east])
  assert.equal(between(moved),0)
  for(const f of B.own(moved)) assert.equal(B.allocations(moved,f)[0].total,4)
  const fight=restore(end(moved))
  assert.equal(B.actor(fight),1)
  assert.deepEqual(B.plan(fight),{kind:'fight',id:west})
  reject(fight,{kind:'end'})
  reject(fight,{kind:'fight',id:east})
  reject(fight,{kind:'stand',id:west})
  const r=order(fight,B.plan(fight))
  assert.match(r.entry.message,/3–2/)
  assert.ok(r.entry.rolls.slice(0,2).every(x=>x.rolls.length===4 && !x.marked))
  assert.match(r.entry.rolls[2].name,/halt animosity ≤ 7/)
  assert.equal(r.state.brawl,undefined)
  assert.equal(r.state.pending,null)
  assert.equal(B.points(r.state,1),255)
  assert.ok(Math.abs(between(r.state)-2)<.00001)
  const reserve=end(r.state)
  assert.ok(B.own(reserve).every(f=>!B.ready(reserve,f)))
})

function continued() {
  const s=readyToFight()
  s.dice=[...ones(8),6,6]
  const win=order(s,B.plan(s)).state
  assert.ok(unit(win,west).follow)
  assert.equal(win.pending,null) // No room to expand at the board edge.
  return end(end(end(restore(win))))
}
test('p. 206 · a failed halt leaves a brawl for the Dwarf turn under Orc control',()=>{
  const s=continued()
  assert.equal(s.side,0)
  assert.deepEqual(s.brawl,[west,east])
  const fight=restore(end(end(end(s))))
  assert.equal(fight.phase,P.COMBAT)
  assert.equal(B.actor(fight),1)
  assert.equal(fight.pending.kind,'brawl')
  fight.dice=ones(10)
  const r=order(fight,B.plan(fight))
  assert.equal(r.state.brawl,undefined)
  assert.equal(B.actor(r.state),0)
  assert.equal(end(r.state).phase,P.RESERVE)
})

test('p. 206 · approaching enemies break off the fight and a push-back that turn routs automatically',()=>{
  const move=end(continued())
  const f=unit(move,dwarf),v=unit(move,west)
  f.x=v.x
  f.y=v.y+v.w/2+f.h/2+13
  const r=order(move,{kind:'move',id:dwarf,value:1})
  const s=restore(r.state)
  assert.equal(s.brawl,undefined)
  for(const id of [west,east]) {
    assert.equal(unit(s,id).interrupted,B.round(s))
    assert.equal(unit(s,id).unformed,false)
    assert.ok(!B.engaged(unit(s,id)))
  }
  // Isolate the subsequent loss without crossing the side-turn boundary.
  const a=unit(s,dwarf),b=unit(s,west)
  b.a=180
  a.contacts={[west]:0}
  b.contacts={[dwarf]:0}
  a.charged=true
  b.n=5;b.rows=1;b.h=b.base
  a.y=b.y+(a.h+b.h)/2
  s.phase=P.COMBAT
  s.dice=ones(32)
  const loss=order(s,{kind:'fight',id:dwarf})
  assert.equal(unit(loss.state,west).routing,true)
  assert.ok(!loss.entry.rolls.some(x=>x.name.includes('rout')))
  assert.match(loss.entry.notes.join(' '),/interrupted their brawl/)
})

test('p. 206 · casualties stay with the Orc side and a routed rival rallies without rolling',()=>{
  const fight=readyToFight()
  // Four hits, four wounds, no saves, failed halt and rout tests.
  fight.dice=[...Array(8).fill(6),...ones(4),6,6,6,6,...ones(10)]
  const r=order(fight,B.plan(fight))
  assert.equal(r.state.pending.kind,'pursuit')
  assert.equal(unit(r.state,east).n,11)
  assert.equal(unit(r.state,east).brawlRout,true)
  assert.equal(B.points(r.state,1),15*8.5)
  assert.equal(B.points(r.state,0),260)
  const held=order(restore(r.state),{kind:'restrain',id:west}).state
  assert.equal(held.brawl,undefined)
  const early=end(end(held))
  assert.ok(unit(early,east).routing)
  const later=restore(held)
  later.turn++
  later.phase=P.RESERVE
  later.dice=[6,6]
  const rallied=end(later)
  assert.equal(unit(rallied,east).routing,false)
  assert.equal(unit(rallied,east).brawlRout,undefined)
  assert.deepEqual(rallied.dice,[6,6])
})

test('a compulsory volley into an Orc brawl scatters without risking allies or queuing a dead fighter',()=>{
  const s=end(end(continued()))
  s.hatred=true
  const u=unit(s,west)
  u.x+=(u.h-u.base)/2
  u.n=5
  u.rows=1
  u.h=u.base
  unit(s,dwarf).x=14 // Keep all seven shots at short range.
  unit(s,'boltsEast').done=true
  s.dice=[6,6,...Array(7).fill(6),...ones(7),...Array(7).fill(6),...ones(7)]
  const p=restore(end(s))
  assert.equal(p.pending.kind,'hatred')
  assert.equal(B.friendlyFire(p,unit(p,west)),false)
  const cmd=B.plan(p)
  assert.equal(cmd.risk,false)
  const r=order(p,cmd)
  assert.match(r.entry.notes.join(' '),/shared by lot/)
  assert.equal(unit(r.state,west).n,0)
  assert.equal(r.state.brawl,undefined)
  assert.equal(r.state.phase,P.COMBAT)
  assert.equal(r.state.pending,null)
})

test('p. 206 · 12″ interruption checks either brawler and also breaks a brawl during Dwarf reserves',()=>{
  const move=end(continued())
  const f=unit(move,'boltsEast'),v=unit(move,east)
  f.x=v.x
  f.y=v.y+v.w/2+f.h/2+13
  // Stopping at 12.01″ leaves the brawl intact; reaching 12″ against the second brawler ends it.
  const outside=order(move,{kind:'move',id:'boltsEast',value:.99}).state
  assert.deepEqual(outside.brawl,[west,east])
  const inside=order(move,{kind:'move',id:'boltsEast',value:1}).state
  assert.equal(inside.brawl,undefined)
  assert.equal(unit(inside,west).interrupted,B.round(inside))
  assert.equal(unit(inside,east).interrupted,B.round(inside))
  // If the brawl continues through Dwarf combat, a Dwarf reserve move to 12″ still ends it.
  const combat=end(end(outside))
  assert.equal(combat.pending.kind,'brawl')
  combat.dice=[...ones(8),6,6] // West wins on follow-up, fails halt; brawl continues.
  const reserve=end(order(combat,B.plan(combat)).state)
  assert.equal(reserve.phase,P.RESERVE)
  assert.deepEqual(reserve.brawl,[west,east])
  const broken=order(reserve,{kind:'move',id:'boltsEast',value:.02}).state
  assert.equal(broken.brawl,undefined)
  assert.ok(!B.engaged(unit(broken,west)) && !B.engaged(unit(broken,east)))
})

test('p. 206 · Dwarf fire breaking a brawler ends the brawl without friendly free hacks, and brawl pursuit keeps leaders aside',()=>{
  const shoot=end(end(continued()))
  unit(shoot,dwarf).x=14
  // Hit 7 times, scatter all to West, wound all 7, fail all 7 saves, fail missile rout (12 vs 7).
  shoot.dice=[...Array(7).fill(6),...ones(7),...Array(7).fill(6),...ones(7),6,6]
  const shot=order(shoot,{kind:'shoot',id:dwarf,target:west})
  assert.equal(shot.state.brawl,undefined)
  assert.equal(shot.state.pending,null)
  assert.equal(unit(shot.state,west).routing,true)
  assert.equal(unit(shot.state,east).pursuing??null,null)
  // In an animosity rout with continuing pursuit, the next turn's free hack still excludes the leader.
  const fight=readyToFight()
  fight.dice=[...Array(8).fill(6),...ones(4),6,6,6,6,...ones(32)]
  const chased=order(order(fight,B.plan(fight)).state,{kind:'pursue',id:west}).state
  assert.equal(unit(chased,west).pursuing,east)
  assert.equal(unit(chased,east).brawlRout,true)
  // Advance to the next Combat phase where the pursuing unit strikes again.
  let s=chased
  while(s.side===1) s=end(s)
  s=end(end(s)) // Dwarf Shooting (skip/enter) -> Combat
  assert.equal(s.phase,P.SHOOT)
  s.dice=ones(20)
  const hack=order(s)
  assert.match(hack.entry.notes.join(' '),/4 automatic hits/)
})

test('computer completes Bolt Pass with animosity alone or both faction rules',()=>{
  for(let seed=0;seed<12;seed++) simulate(seed,'crossbows',false,!!(seed%2),true)
})
