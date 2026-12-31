const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const G=require('../field-guide')
const {artillery:A,unit}=B
const ones=n=>Array(n).fill(1)
const lesson=id=>G.setup(B,id)
const shot=(id,x,y,risk=false)=>({kind:'bombard',id,x,y,risk})
const ball=shot('cannon',18,14)
const rock=shot('stone',18,17)
function run(s,cmd) {
  const r=B.play(s,cmd)
  assert.ifError(r.error)
  return r.state
}
const end=s=>run(s,{kind:'end'})
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' differs from '+b)
test('pp. 105–107 · trained crews, armament, points and older saves',()=>{
  for(const scenario of ['field','flank']) {
    const s=B.start(1,scenario)
    assert.deepEqual([B.points(s,0),B.points(s,1)],[709,711])
    for(const id of ['cannon','stone']) {
      const u=unit(s,id)
      assert.deepEqual([u.n,u.m,u.leader,u.save],[3,3,false,7])
      assert.equal(B.rough(u),false)
      assert.ok(B.live(s).every(v=>v===u || B.gap(v,u)>0))
      assert.ok(!B.reservable(s,u))
      assert.equal(B.ready(s,u),false)
      assert.deepEqual(B.targets(s,u),[])
    }
  }
  const old=B.upgrade(B.start(1,'field',true,true,true,B.magic.defaults,false))
  assert.deepEqual([B.points(old,0),B.points(old,1)],[649,664.5])
  assert.equal(old.emplacements,undefined)
})
test('pp. 107–110 · dragging, pivoting, rough ground and move-and-fire restrictions',()=>{
  const s=lesson('stone')
  s.phase=1
  const order=(kind,value)=>({kind,id:'stone',value})
  for(const cmd of [order('turn',30),order('move',3)]) {
    const after=end(run(s,cmd))
    assert.equal(after.phase,2)
    assert.match(A.blocked(after,unit(after,'stone')),/Moving/)
  }
  assert.ok(B.play(s,order('move',3.01)).error)
  assert.ok(B.play(s,order('reform',1)).error)
  Object.assign(unit(s,'stone'),{x:3,y:4})
  assert.ok(B.play(s,order('move',2)).error)
  const moved=run(lesson('cannon'),{kind:'move',id:'cannon',value:1})
  assert.equal(end(moved).phase,B.SHOOT)
  assert.equal(unit(run(end(moved),ball),'cannon').lastShot,0)
})
test('p. 110 · six ranks across two units, falling strength and no D4 carryover',()=>{
  const s=end(lesson('cannon')),r=B.play(s,ball)
  assert.deepEqual(r.entry.rolls.filter(f=>f.name.includes('damage')).map(f=>f.rolls.length),[6,6])
  assert.match(r.entry.notes.join(' '),/S7.*S6/)
  assert.equal(unit(r.state,'orc').n,13)
  assert.equal(unit(r.state,'tusk').n,16)
  assert.ok(!r.entry.rolls.some(r=>r.name.endsWith('save')))
  assert.ok(B.play(r.state,ball).error)
  assert.deepEqual(B.play(s,ball),r)
  assert.equal(unit(s,'orc').n,15)
})
test('p. 110 · flank fire crosses files, woods absorb energy and ruins stop the shot',()=>{
  const s=end(lesson('cannon')),gun=unit(s,'cannon')
  unit(s,'orc').a=90
  assert.deepEqual(A.trace(s,gun,ball).hits.map(t=>t.ranks),[5,1])
  Object.assign(gun,{x:3,y:18})
  const woods=A.trace(s,gun,{x:3,y:5})
  near(woods.end.y,13)
  assert.match(woods.notes.join(' '),/woods/)
  Object.assign(gun,{x:32,y:17})
  near(A.trace(s,gun,{x:32,y:3}).end.y,13)
})
test('pp. 108–110 · validate aim and require consent before firing through friends',()=>{
  const s=end(lesson('cannon'))
  for(const p of [[18,23],[0,18],[18,-1],[NaN,10]]) assert.ok(B.play(s,shot('cannon',...p)).error)
  unit(s,'orc').side=0
  assert.match(B.play(s,ball).error,/friendly/)
  const r=B.play(s,{...ball,risk:true})
  assert.equal(unit(r.state,'orc').n,13)
  assert.deepEqual(r.entry.events.find(ev=>ev.type==='ranged_attack'),
    {type:'ranged_attack',unit:'cannon',engine:'cannon',side:0,losses:2})
  const t=lesson('stone')
  assert.ok(B.play(t,shot('stone',18,14.99)).error)
  assert.ok(!B.play(t,shot('stone',18,15)).error)
  assert.ok(B.play(t,shot('stone',35,16)).error)
})
test('p. 110 · heat builds after the first shot, can cool and bursts before discharging',()=>{
  let s=end(lesson('cannon'))
  s.dice=ones(60)
  for(const heat of [0,1,2]) {
    s=run(s,ball)
    assert.equal(unit(s,'cannon').heat,heat)
    s.turn++
    unit(s,'cannon').done=false
  }
  const cooled=end({...s,phase:4})
  assert.equal(unit(cooled,'cannon').heat,1)
  const hot=lesson('heat')
  const r=B.play(hot,ball)
  assert.equal(unit(r.state,'cannon').disabled,'Burst')
  assert.deepEqual(r.entry.events,[
    {type:'engine_disabled',unit:'cannon',engine:'cannon',reason:'Burst'},
    {type:'ranged_attack',unit:'cannon',engine:'cannon',side:0,losses:0}
  ])
  assert.deepEqual([unit(r.state,'cannon').n,unit(r.state,'orc').n],[2,15])
  assert.equal(r.entry.shot,undefined)
  assert.equal(B.points(r.state,0),20)
})
test('pp. 108–109 · direct hit touches partial bases and misses scatter on a relative clock',()=>{
  const s=lesson('stone')
  const r=B.play(s,rock)
  assert.equal(unit(r.state,'guard').n,15)
  assert.equal(r.entry.rolls[1].rolls.length,12)
  assert.equal(r.entry.shot.stone,true)
  assert.equal(r.entry.shot.end.y,17)
  for(const [clock,x,y] of [[12,18,24],[3,11,17],[6,18,10],[9,25,17]]) {
    s.dice=[clock,6,6,...ones(40)]
    const result=B.play(s,rock)
    near(result.entry.shot.end.x,x)
    near(result.entry.shot.end.y,y)
    assert.match(result.entry.rolls[1].name,/2D6/)
  }
})
test('p. 109 · speculative fire scatters 2D12 and can land on friends but never within 4″',()=>{
  const s=lesson('blind'),r=B.play(s,rock)
  assert.match(r.entry.rolls[1].name,/2D12/)
  assert.equal(unit(r.state,'orc').n,13)
  assert.equal(unit(r.state,'pike').n,18)
  s.dice=[6,12,12,...ones(20)]
  near(B.play(s,rock).entry.shot.end.y,7)
  s.dice=[9,8,7]
  near(B.play(s,rock).entry.shot.end.x,33)
})
test('p. 92 · a template can wound a protected general separately from the regiment',()=>{
  const s=B.start(),p=unit(s,'pike'),t=unit(s,'stone')
  s.units=[p,t]
  Object.assign(t,{x:18,y:3,a:180})
  Object.assign(p,{x:18,y:18,a:0})
  s.side=1
  s.phase=B.SHOOT
  const cmd=shot('stone',18.4,16.8)
  const bases=A.aim(s,t,cmd).hits[0].bases
  assert.ok(bases.includes(B.heroSlot(p)))
  s.dice=[13,...ones(bases.length-1),6,4,...ones(10)]
  const after=run(s,cmd)
  assert.equal(unit(after,'pike').n,18)
  assert.ok(!unit(after,'pike').hero)
  assert.equal(after.slain[0],true)
})
test('pp. 106–107 · a stone can disable a gun even if the crew survives',()=>{
  const s=lesson('stone')
  const gun=unit(B.start(),'cannon')
  Object.assign(gun,{x:18,y:17,a:0})
  s.units=[unit(s,'stone'),gun]
  s.dice=[13,6,1,1,1]
  const after=run(s,rock)
  assert.equal(unit(after,'cannon').n,3)
  assert.equal(unit(after,'cannon').disabled,'Disabled')
  assert.equal(B.points(after,0),30)
})
test('surviving crews keep their original names when they abandon their machines',()=>{
  const s=B.start()
  for(const [id,name] of [['cannon','Gunners'],['stone','Orc crew']]) {
    const crew=unit(s,id)
    A.abandon(s,{notes:[]},crew)
    assert.equal(crew.name,name)
  }
})
test('pp. 106–107 · soft cover, crew rout and alternate turns for the last gunner',()=>{
  const s=B.start(),bows=unit(s,'redbow'),gun=unit(s,'cannon')
  s.side=1
  s.phase=B.SHOOT
  s.units=[bows,gun]
  Object.assign(bows,{x:18,y:6,a:180})
  Object.assign(gun,{x:18,y:15,a:0,lastShot:0})
  s.dice=[6,5,...ones(6),5,6,1,1]
  const cmd={kind:'shoot',id:'redbow',target:'cannon'}
  const r=B.play(s,cmd)
  assert.equal(r.entry.rolls[0].threshold,5)
  assert.match(r.entry.notes.join(' '),/engine cover/)
  const last=unit(r.state,'cannon')
  assert.deepEqual([last.n,last.m],[1,1])
  Object.assign(r.state,{turn:2,side:0})
  assert.equal(B.ready(r.state,last),false)
  r.state.turn++
  assert.equal(B.ready(r.state,last),true)
  s.dice=[6,...ones(7),5,6,6]
  const broken=run(s,cmd)
  assert.equal(broken.emplacements.length,1)
  assert.equal(unit(broken,'cannon').engine,undefined)
})
test('pp. 59, 107, 110 · spike, react, evade or lose the cannon in combat',()=>{
  const s=lesson('spike')
  const react=kind=>run(s,{kind,id:'cannon'})
  const spiked=react('spike')
  assert.equal(unit(spiked,'cannon').disabled,'Spiked')
  assert.ok(B.engaged(unit(spiked,'cannon')))
  s.dice=ones(60)
  assert.equal(unit(react('spike'),'cannon').disabled,undefined)
  assert.equal(unit(react('fire'),'cannon').lastShot,1)
  assert.equal(react('evade').emplacements.length,1)
  const after=run(end(react('stand')),{kind:'fight',id:'orc'})
  assert.equal(after.emplacements[0].captured,true)
  assert.equal(unit(after,'cannon').engine,undefined)
  assert.equal(after.emplacements[0].y,18)
})
