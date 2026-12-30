const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const G=require('../field-guide')
const {unit,magic}=B
const mage=s=>magic.caster(s).hero
function play(s,cmd) {
  const r=B.play(s,cmd)
  assert.ifError(r.error)
  return r.state
}
const end=s=>play(s,{kind:'end'})
const cast=(spell,target='guard',opts={})=>({kind:'cast',id:'guard',spell,target,...opts})
const self=spell=>cast(spell,'guard',{character:true})
const fire=cast('fireball','tusk')
const rest={kind:'rest',id:'guard'}
function casting(dice=[],list=magic.defaults[0]) {
  const s=B.start(33,'field',true,true,true,[list,magic.defaults[1]])
  s.phase=B.MAGIC
  s.dice=dice
  return s
}
test('pp. 37, 145–147 · wizard profiles, preparation, phase order and legacy saves',()=>{
  const s=B.start()
  const h=mage(s),o=unit(s,'tusk').hero
  assert.deepEqual([h.points,h.level,h.mp,h.power,h.int,h.wp,h.t,h.i],[85,1,10,10,9,9,3,4])
  assert.deepEqual([o.points,o.level,o.mp,o.power,o.int,o.wp,o.t,o.i],[91,1,10,10,7,9,4,3])
  assert.throws(()=>magic.wizard(0,['aura','aura','leg']))
  assert.throws(()=>magic.wizard(1,['aura','hammer','unknown']))
  assert.ok(B.play(s,fire).error)
  const phases=[]
  let state=s
  for(let i=0;i<7;i++) {
    phases.push(state.phase)
    state=end(state)
  }
  assert.deepEqual(phases,B.turnOrder)
  assert.equal(state.side,1)
  const old=B.upgrade(B.start(1,'field',true,true,true,null))
  old.phase=3
  assert.equal(end(old).phase,4)
  assert.equal(B.points(old,0),564)
})
test('p. 147 · use pre-payment MP, then Intelligence, pay on failure and attempt only once',()=>{
  const s=casting([5,5])
  const cmd=cast('enthuse')
  const success=play(s,cmd)
  assert.equal(B.leadership(unit(success,'guard')),8)
  assert.equal(mage(success).mp,8)
  assert.equal(mage(s).mp,10)
  assert.ok(B.play(success,fire).error)
  success.turn++
  assert.ok(B.play(success,cmd).error)
  mage(s).mp=3
  const fail=play(s,cmd)
  assert.equal(mage(fail).mp,1)
  assert.equal(B.leadership(unit(fail,'guard')),7)
  assert.ok(B.play(fail,rest).error)
  fail.turn++
  assert.ok(B.play(fail,cmd).error)
  s.dice=[5,4]
  assert.ok(unit(play(s,cmd),'guard').enthuse)
  mage(s).mp=12
  assert.deepEqual(play(s,cmd).dice,[5,4])
  assert.ok(B.play(s,self('hammer')).error)
})
test('p. 148 · rest requires a complete idle turn and cannot exceed power',()=>{
  const s=casting()
  assert.ok(B.play(s,rest).error)
  mage(s).mp=0
  const recovered=play(s,rest)
  assert.equal(mage(recovered).mp,1)
  assert.ok(B.play(recovered,fire).error)
  s.phase=1
  let moved=play(s,{kind:'move',id:'guard',value:1})
  while(moved.phase!==B.MAGIC) moved=end(moved)
  assert.ok(B.play(moved,rest).error)
  s.phase=3
  unit(s,'guard').routing=true
  assert.equal(end(s).phase,4)
})
test('pp. 92, 148 · the spellbook and spent points follow a wizard between regiments',()=>{
  let s=B.start()
  mage(s).mp=6
  s=play(s,{kind:'leave',id:'guard'})
  assert.equal(magic.caster(s).id,'elsa')
  assert.equal(B.points(s,0),709)
  s=play(end(s),{kind:'join',id:'elsa',target:'bow'})
  assert.equal(magic.caster(s).id,'bow')
  assert.equal(mage(s).mp,6)
  assert.deepEqual(mage(s).spells,magic.defaults[0])
  s.phase=B.MAGIC
  assert.equal(magic.canRest(s,unit(s,'bow')),false)
})
test('pp. 148, 153 · one enhanced unit save, leadership penalties and no second Dispirit',()=>{
  const s=casting([1,2,3,4])
  const cmd=cast('dispirit','tusk')
  const saved=play(s,cmd)
  assert.equal(B.leadership(unit(saved,'tusk')),7)
  saved.turn++
  assert.ok(B.play(saved,cmd).error)
  const hit=play(s,{...cmd,boost:1})
  assert.equal(B.leadership(unit(hit,'tusk')),6)
  assert.equal(unit(hit,'tusk').hero.ld,8)
  assert.equal(mage(hit).mp,7)
  assert.deepEqual(hit.dice,[])
  unit(s,'tusk').hero.leads=true
  assert.equal(magic.will(unit(s,'tusk')),9)
  assert.ok(!unit(play(s,{...cmd,boost:1}),'tusk').dispirit)
  for(const boost of [9,-1,.5]) assert.ok(B.play(s,{...cmd,boost}).error)
  assert.ok(B.play(s,{...fire,boost:1}).error)
})
test('pp. 148, 155 · a wizard’s secret augmentation resolves identically after reloading',()=>{
  const s=G.setup(B,'resist')
  const attack={...cast('leg','guard',{character:true,boost:2}),id:'tusk'}
  const p=play(s,attack)
  assert.equal(B.actor(p),0)
  assert.equal(mage(p).mp,9)
  assert.equal(p.pending.kind,'augment')
  const restored=B.upgrade(JSON.parse(JSON.stringify(p)))
  assert.equal(B.actor(restored),B.actor(p))
  assert.deepEqual(restored.pending,p.pending)
  assert.ok(B.play(p,{kind:'end'}).error)
  assert.ok(B.play(restored,{kind:'end'}).error)
  assert.deepEqual(B.plan(restored),B.plan(p))
  const defend=value=>({kind:'augment',value,id:'guard'})
  assert.ok(B.play(p,defend(11)).error)
  assert.ok(B.play(restored,defend(11)).error)
  function resolve(value) {
    const direct=B.play(p,defend(value))
    const resumed=B.play(restored,defend(value))
    assert.ifError(direct.error)
    assert.ifError(resumed.error)
    assert.deepEqual(resumed.entry,direct.entry)
    assert.deepEqual(resumed.state,direct.state)
    assert.equal(resumed.state.pending,null)
    assert.deepEqual(resumed.entry.rolls[0].rolls,[4,5])
    assert.equal(mage(resumed.state).mp,7)
    assert.equal(unit(resumed.state,'guard').hero.mp,10-value)
    return resumed.state
  }
  const saved=resolve(2)
  assert.equal(unit(saved,'guard').hero.m,4)
  const injured=resolve(1)
  assert.equal(unit(injured,'guard').m,2)
  injured.turn++
  injured.dice=[2,3,6,6]
  const twice=play(play(injured,attack),defend(0))
  twice.side=0
  twice.phase=1
  assert.equal(unit(twice,'guard').m,0)
  assert.ok(!B.ready(twice,unit(twice,'guard')))
})
test('pp. 147–148, 153 · missile protection, sight, range, automatic hits and mounted saves',()=>{
  const s=casting([4,5,5,6,5,1])
  assert.ok(B.play(s,{...fire,character:true}).error)
  assert.equal(unit(play(s,fire),'tusk').n,17)
  mage(s).rear=true
  assert.ok(B.play(s,fire).error)
  mage(s).rear=false
  const u=unit(s,'guard'),v=unit(s,'boars')
  s.units=[u,v]
  v.x=u.x
  s.dice=[1,1,5,6,6,6,6,5,5]
  assert.equal(unit(play(s,cast('fireball','boars')),'boars').n,4)
  Object.assign(u,{x:3,y:19,a:90})
  Object.assign(v,{x:33,y:19})
  s.dice=[2,3,6]
  const miss=play(s,cast('fireball','boars'))
  assert.equal(mage(miss).mp,9)
  assert.deepEqual(miss.dice,[6])
})
test('pp. 148, 153 · Fire Ball changes a draw before push-back or can be deferred',()=>{
  const s=G.setup(B,'battle-magic')
  const p=play(s,{kind:'fight',id:'guard'})
  assert.deepEqual(p.pending.result.totals,[2,2])
  const result=B.play(p,fire)
  assert.match(result.entry.message,/4–2/)
  assert.ok(unit(result.state,'tusk').pushed)
  assert.equal(mage(result.state).mp,9)
  const held=play(p,{kind:'defer',id:'guard'})
  assert.ok(!unit(held,'tusk').pushed)
  assert.equal(mage(held).mp,10)
  assert.equal(magic.blocked(held,unit(held,'guard')),'')
})
test('p. 148 · rear rank fire requires confirmation and can wound friends',()=>{
  const s=G.setup(B,'battle-magic')
  mage(s).rear=true
  s.dice=Array(30).fill(1)
  const p=play(s,{kind:'fight',id:'guard'})
  assert.match(B.play(p,fire).error,/friendly/)
  p.dice=[2,3,1,2,6]
  const result=B.play(p,{...fire,risk:true})
  assert.match(result.entry.message,/2–3/)
  assert.equal(unit(result.state,'guard').n,18)
})
test('pp. 148, 154 · Hammerhand changes the profile until wounded and a melee wound prevents casting',()=>{
  const s=casting([2,2],['hammer','aura','fireball'])
  const h=mage(play(s,self('hammer')))
  assert.deepEqual([h.str,h.attacks],[5,2])
  const fight=G.setup(B,'battle-magic')
  fight.turn=2
  unit(fight,'guard').hero=h
  fight.dice=[...Array(7).fill(1),6,6,...Array(20).fill(1)]
  const r=play(fight,{kind:'fight',id:'guard'})
  assert.deepEqual([mage(r).w,mage(r).attacks,mage(r).str],[1,1,4])
  assert.match(magic.blocked(r,unit(r,'guard')),/Wounded/)
  assert.notEqual(r.pending?.kind,'battleMagic')
})
test('pp. 142, 153 · Aura protects only its caster, failed Cure can kill without awarding a general bonus',()=>{
  const s=casting([3,4],['aura','cure','hammer'])
  const aura=play(s,self('aura'))
  assert.equal(mage(aura).save,5)
  assert.equal(mage(s).save,7)
  assert.ok(B.play(s,self('cure')).error)
  mage(s).w=1
  assert.equal(mage(play(s,self('cure'))).w,2)
  s.dice=[6,6]
  const lost=play(s,self('cure'))
  assert.equal(magic.caster(lost),undefined)
  assert.equal(B.points(lost,1),711)
  assert.equal(B.points(lost,0),624)
  assert.equal(unit(lost,'guard').n,18)
})
test('p. 155 · Leg Breaking can bypass missile protection but cannot affect Gruk at T5',()=>{
  const s=casting([1,2,6,6],['leg','cure','aura'])
  const leg=cast('leg','orc')
  assert.ok(B.play(s,{...leg,character:true}).error)
  assert.equal(unit(play(s,leg),'orc').n,15)
  const melee=G.setup(B,'battle-magic')
  mage(melee).spells=['leg','aura','hammer']
  const p=play(melee,{kind:'fight',id:'guard'})
  p.dice=[3,3,6,6]
  assert.match(B.play(p,cast('leg','tusk')).entry.message,/3–2/)
})
