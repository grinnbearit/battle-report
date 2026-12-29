const test = require('node:test')
const assert = require('node:assert/strict')
const B = require('../engine.js')

function play(s,cmd) {
  const outcome=B.play(s,cmd)
  assert.equal(outcome.error,undefined,JSON.stringify(cmd)+' '+outcome.error)
  return outcome.state
}
const end=s=>play(s,{kind:'end'})

test('initial formations are separated, on the field and have an opening move',()=>{
  const s=B.start()
  for(const u of s.units) {
    assert.equal(B.blocked(s,u,u),'',u.name)
    assert.ok([-45,0,45].some(a=>!B.moveError(s,u,B.offset(u,1,u.a+a))),u.name)
  }
})
test('movement is limited by facing, distance, swept bases and phase',()=>{
  const s=B.start()
  const guard=B.unit(s,'guard')
  assert.match(B.moveError(s,guard,B.offset(guard,-1)),/arc/)
  assert.match(B.moveError(s,guard,B.offset(guard,5.1)),/range/)
  assert.match(B.blocked(s,guard,{x:3,y:21}),/Woods/)
  assert.match(B.blocked(s,guard,{x:10,y:21}),/formation/)
  const next=play(s,{kind:'move',id:'guard',p:B.offset(guard,.6)})
  assert.equal(guard.moved,false)
  assert.equal(B.unit(next,'guard').y,21.9)
  assert.ok(B.play(next,{kind:'hold',id:'guard'}).error)
  assert.ok(B.play(s,{kind:'hold',id:'orc'}).error)
  assert.ok(B.play(end(s),{kind:'hold',id:'guard'}).error)
})
test('engagement is reciprocal, blocks shooting and must resolve before morale',()=>{
  const s=play(B.start(),{kind:'charge',id:'guard',target:'chief'})
  assert.equal(B.unit(s,'chief').foe,'guard')
  assert.equal(B.unit(s,'guard').foe,'chief')
  assert.equal(B.canShoot(B.unit(s,'bow'),B.unit(s,'chief')),false)
  const combat=end(end(s))
  assert.ok(B.play(combat,{kind:'end'}).error)
  const cmd={kind:'fight',id:'guard',target:'chief'}
  const fight=B.play(combat,cmd)
  assert.ok(fight.entry.rolls.some(r=>r.name==='Return hit'))
  assert.deepEqual(fight,B.play(combat,cmd))
  assert.ok(B.play(fight.state,cmd).error)
  assert.equal(end(fight.state).phase,3)
})
test('archers roll once per model and cannot fire twice',()=>{
  const s=end(B.start())
  const cmd={kind:'shoot',id:'bow',target:'orc'}
  const r=B.play(s,cmd)
  assert.equal(r.entry.rolls[0].rolls.length,12)
  assert.ok(B.play(r.state,cmd).error)
})
test('a failed test at one quarter losses routes the unit and releases its foe',()=>{
  const s=play(B.start(),{kind:'charge',id:'guard',target:'chief'})
  const chief=B.unit(s,'chief')
  Object.assign(chief,{lost:5,n:15,ld:1})
  B.unit(s,'guard').acted=true
  s.phase=2
  const morale=end(s)
  assert.equal(B.unit(morale,'chief').n,0)
  assert.equal(B.unit(morale,'guard').foe,null)
  assert.deepEqual(B.score(morale),[20,0])
})
test('turn six ends after both armies, including a casualty-free draw',()=>{
  let s=B.start()
  for(let i=0;i<48;i++) {
    assert.equal(s.winner,null)
    s=end(s)
  }
  assert.equal(s.turn,6)
  assert.equal(s.winner,2)
  assert.ok(B.play(s,{kind:'end'}).error)
})
test('computer commands play complete legal games with reproducible outcomes',()=>{
  for(let seed=1;seed<=40;seed++) {
    let s=B.start(seed),count=0
    while(s.winner===null) {
      assert.ok(++count<180)
      const cmd=B.plan(s)
      s=play(s,cmd)
      for(const u of B.live(s)) {
        if(u.foe) assert.equal(B.unit(s,u.foe).foe,u.id)
        assert.ok(u.n<=u.max)
      }
    }
    const [a,b]=B.score(s)
    assert.equal(s.winner,a>b?0:a<b?1:2)
  }
})
