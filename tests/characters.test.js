const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const G=require('../field-guide')
const get=B.unit
const ones=n=>Array(n).fill(1)
function run(s,kind,id,target,value) {
  const r=B.play(s,{kind,id,target,value})
  assert.ifError(r.error)
  return r.state
}
const end=s=>run(s,'end')
function lesson(id,steps) {
  return G.chapters.find(c=>c.id===id).steps.slice(0,steps).reduce((s,{cmd})=>{
    const r=B.play(s,cmd)
    assert.ifError(r.error)
    return r.state
  },G.setup(B,id))
}
test('pp. 90–94, 223, 229 · standard level 10 generals occupy real bases and score once',()=>{
  for(const scenario of ['field','flank']) {
    const s=B.start(1,scenario)
    const p=get(s,'pike'),o=get(s,'orc')
    assert.deepEqual([p.n,o.n],[19,16])
    assert.deepEqual([B.points(s,0),B.points(s,1)],[564,573.5])
    for(const [u,t,i,cost] of [[p,4,4,61],[o,5,3,67]]) {
      const h=u.hero
      assert.deepEqual([h.ws,h.bs,h.str,h.t,h.w,h.i,h.attacks,h.ld,h.save,h.points],[5,4,4,t,2,i,3,8,5,cost])
      assert.notEqual(B.heroSlot(u),B.centre(u))
    }
  }
  const old=B.upgrade(B.start(1,'field',true,true,false))
  assert.equal(B.points(old,0),503)
  assert.equal(B.points(old,1),506.5)
})
test('pp. 92–93 · leave, turn without cost, and join a reachable regiment without duplicating a hero',()=>{
  const opening=G.setup(B,'command')
  get(opening,'pike').hero.w=1
  let s=end(run(opening,'leave','pike'))
  const k=get(s,'konrad')
  assert.equal(k.w,k.base)
  assert.ok(!get(s,'pike').hero)
  for(let i=0;i<5;i++) s=run(s,'turn','konrad',null,37)
  assert.equal(get(s,'konrad').spent,0)
  assert.ok(B.play(s,{kind:'join',id:'konrad',target:'orc'}).error)
  s=run(s,'join','konrad','guard')
  assert.equal(get(s,'konrad'),undefined)
  assert.equal(get(s,'guard').hero.w,1)
  assert.equal(B.leadership(get(s,'guard')),7)
  assert.equal(B.points(s,0),B.points(opening,0))
  assert.ok(get(s,'guard').spent>0)
})
test('p. 93 · command displaces the officer and requires a delayed handover',()=>{
  let s=run(B.start(),'lead','pike')
  assert.equal(B.leadership(get(s,'pike')),8)
  assert.equal(B.heroSlot(get(s,'pike')),B.centre(get(s,'pike')))
  assert.ok(B.play(s,{kind:'leave',id:'pike'}).error)
  while(s.turn===1) s=end(s)
  s=run(s,'handover','pike')
  assert.ok(B.play(s,{kind:'leave',id:'pike'}).error)
  while(s.turn===2) s=end(s)
  assert.equal(B.leadership(get(s,'pike')),7)
  assert.ok(get(run(s,'leave','pike'),'konrad').solo)
  assert.ok(B.play(B.start(1,'flank'),{kind:'leave',id:'pike'}).error)
})
test('pp. 76, 94 · a personal wound counts even if both heroes survive and nobody else can attack them',()=>{
  const pending=lesson('duel',-1)
  assert.equal(B.actor(pending),1)
  const r=B.play(B.upgrade(JSON.parse(JSON.stringify(pending))),{kind:'accept',id:'orc'})
  assert.equal(get(r.state,'orc').hero.w,1)
  assert.equal(get(r.state,'orc').n,16)
  assert.match(r.entry.message,/4–2/)
  const rolls=r.entry.rolls.filter(a=>a.name.endsWith('hit'))
  assert.deepEqual(rolls.map(a=>a.rolls.length),[3,8,3,4])
  assert.equal(rolls[0].threshold,4)
  assert.match(rolls[0].name,/Konrad.*Gruk/)
  assert.match(rolls[2].name,/Gruk.*Konrad/)
  assert.equal(B.points(r.state,1),B.points(pending,1))
})
test('pp. 64, 76, 142 · a faster kill prevents retaliation, caps excess wounds and earns a single bonus',()=>{
  const s=lesson('duel',-1)
  s.dice=[6,6,6,6,6,6,1,1,1,...ones(100)]
  const r=B.play(s,{kind:'accept',id:'orc'})
  assert.match(r.entry.message,/5–2/)
  assert.ok(!r.entry.rolls.some(a=>/^Gruk.*hit/.test(a.name)))
  assert.equal(get(r.state,'orc').hero,undefined)
  assert.equal(get(r.state,'orc').n,15)
  assert.equal(B.points(r.state,1),B.points(s,1)-67)
  assert.equal(B.points(r.state,0),B.points(s,0)+50)
  assert.ok(B.officer(get(r.state,'orc')))
})
test('pp. 76, 94 · an intervention leaves the officer free, refusing removes his attack and costs Leadership',()=>{
  const s=lesson('intervene',2)
  assert.equal(s.contest.duels[0][1].name,'Gruk Ironjaw')
  const respond=run(s,'challenge','pike','orc')
  assert.ok(B.play(respond,{kind:'defend',id:'orc'}).error)
  const r=B.play(respond,{kind:'refuse',id:'orc'})
  assert.equal(B.leadership(get(r.state,'orc')),6)
  assert.equal(get(r.state,'orc').hero.ld,8)
  assert.equal(r.entry.rolls.filter(a=>a.name.startsWith('Orc Warriors')).reduce((n,a)=>n+a.rolls.length,0),3)
})
test('p. 94 · hero challenges follow officer calls in Initiative order, refusal leaves a gap',()=>{
  let s=G.setup(B,'intervene')
  for(let i=0;i<4;i++) {
    assert.ok(!s.pending.personal)
    s=run(s,'pass',s.pending.id)
  }
  assert.equal(s.pending.personal,true)
  assert.equal(s.pending.from.name,'Konrad Vale')
  s=run(s,'challenge','pike','orc')
  const r=B.play(s,{kind:'refuse',id:'orc'})
  assert.ok(!r.entry.rolls.some(a=>a.name.includes('Gruk')))
  assert.equal(B.leadership(get(r.state,'orc')),7)
  assert.equal(get(r.state,'orc').hero.ld,8)
})
test('pp. 92–93 · large units protect heroes, lone heroes face −1 bow accuracy and track wounds',()=>{
  const start=B.start()
  const bow=get(start,'redbow')
  assert.equal(B.shots(start,bow,get(start,'pike'),true).length,0)
  const s=run(start,'leave','pike')
  const k=get(s,'konrad'),a=get(s,'redbow')
  s.side=1
  s.phase=B.SHOOT
  s.units=[a,k]
  Object.assign(a,{x:18,y:3})
  Object.assign(k,{x:18,y:12})
  s.dice=[5,...ones(7),5,2]
  const r=B.play(s,{kind:'shoot',id:a.id,target:k.id})
  assert.deepEqual(r.entry.rolls.map(a=>a.threshold),[5,5,5])
  assert.equal(get(r.state,k.id).hero.w,1)
  s.dice=[6,6,...ones(6),6,6,1,1]
  const kill=run(s,'shoot',a.id,k.id)
  assert.equal(get(kill,k.id).n,0)
  assert.equal(B.points(kill,1),B.points(s,1)+50)
})
test('p. 94 · nearby general lends +1 for rally but not manoeuvres',()=>{
  const s=B.start(),g=get(s,'guard')
  s.phase=3
  g.routing=true
  s.dice=[4,4]
  const r=B.play(s,{kind:'end'})
  assert.match(r.entry.rolls[0].name,/rally ≤ 8/)
  assert.equal(get(r.state,'guard').routing,false)
  s.phase=1
  Object.assign(g,{routing:false,man:1})
  const turn=B.play(s,{kind:'turn',id:'guard',value:180})
  assert.match(turn.entry.rolls[0].name,/manoeuvre ≤ 7/)
})
test('pp. 92–93 · joining cavalry slows the regiment without manufacturing another warhorse',()=>{
  const s=end(run(B.start(),'leave','pike'))
  const joined=run(s,'join','konrad','knights')
  const k=get(joined,'knights'),v=get(joined,'boars')
  assert.deepEqual([k.m,k.n,k.files],[3.5,6,6])
  assert.equal(B.heroSlot(k),5)
  const group=B.fighters(k,v)
  assert.equal(group.mountBases.length,5)
  assert.equal(group.total,13)
  assert.equal(B.points(joined,0),564)
})
test('p. 92 · the 5″ shelter limit and half range both apply to a lone character',()=>{
  const s=run(B.start(),'leave','pike')
  const k=get(s,'konrad'),a=get(s,'redbow'),p=get(s,'pike')
  s.units=[a,k,p]
  s.side=1
  s.phase=B.SHOOT
  Object.assign(a,{x:18,y:3})
  Object.assign(k,{x:18,y:19})
  Object.assign(p,{x:23,y:19})
  s.dice=ones(32)
  const fire=()=>B.play(s,{kind:'shoot',id:a.id,target:k.id}).entry
  assert.equal(fire().rolls.length,0)
  p.x=28
  assert.equal(fire().rolls[0].threshold,6)
})
test('pp. 76, 94 · leaders resolve their duel before a second pair is settled',()=>{
  let s=G.setup(B,'intervene')
  s=run(run(s,'challenge','pike','orc'),'accept','orc')
  assert.equal(s.contest.duels.length,1)
  assert.equal(s.pending.personal,true)
  const r=B.play(run(s,'challenge','pike','orc'),{kind:'accept',id:'orc'})
  assert.equal(r.entry.notes.filter(n=>n.startsWith('Personal combat')).length,2)
  assert.equal(r.entry.rolls.filter(a=>a.name.includes('leader')).length,2)
  assert.equal(r.entry.rolls.find(a=>a.name==='Spearmen · hit').rolls.length,7)
})
