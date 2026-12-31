const {test}=require('node:test')
const assert=require('node:assert/strict')
const createRuleRuntime=require('../rule-runtime')
const B=require('../infantry')

test('hooks run in factory order, stop at the first interruption and add independent bonuses',()=>{
  const {hooks}=createRuleRuntime(),calls=[]
  assert.throws(()=>hooks.on('typo',()=>{}),/Unknown rule hook/)
  for(const id of [1,2,3]) {
    hooks.on('afterOrder',s=>s.push(id))
    hooks.on('beforeEndPhase',s=>{s.push(id);return id===2})
    hooks.on('onHitBonus',()=>id)
  }
  hooks.run('afterOrder',calls)
  assert.deepEqual(calls,[1,2,3])
  assert.equal(hooks.interrupt('beforeEndPhase',calls),true)
  assert.deepEqual(calls,[1,2,3,1,2])
  assert.equal(hooks.sum('onHitBonus'),6)
  assert.equal(hooks.sum('onRoutBonus'),0)
  assert.equal(createRuleRuntime().hooks.sum('onHitBonus'),0)
})

test('each decision has one execution path and a computer plan scoped to the engine',()=>{
  const {registerDecision,decisionFor}=createRuleRuntime()
  const handle=()=>{},plan=()=>({kind:'keep'})
  for(const invalid of [{handle},{plan},{plan,handle,narrow:handle}])
    assert.throws(()=>registerDecision('expand',invalid),/needs a plan/)
  assert.throws(()=>registerDecision('expand',{handle,plan,prepare:true}),/Invalid decision preparation/)
  registerDecision('expand',{handle,plan})
  assert.throws(()=>registerDecision('expand',{handle,plan}),/Duplicate/)
  assert.equal(decisionFor({kind:'expand'}).plan,plan)
  assert.equal(createRuleRuntime().decisionFor({kind:'expand'}),undefined)
})

test('an unknown saved decision or continuation cannot fall through to an ordinary or computer order',()=>{
  const s=B.start({seed:1})
  s.pending={kind:'unknown',side:0,id:s.units[0].id}
  const before=structuredClone(s)
  assert.match(B.play(s,B.plan(s)).error,/Unknown pending decision/)
  assert.deepEqual(s,before)
  const badFrame=B.start({seed:1})
  badFrame.continuations=[{kind:'unknown'}]
  const saved=structuredClone(badFrame)
  assert.match(B.play(badFrame,{kind:'end'}).error,/Unknown continuation/)
  assert.deepEqual(badFrame,saved)
})

test('Field seed 24 resumes turn-start panic after pursuit without skipping declarations',()=>{
  let s=B.start({scenario:'field',seed:24})
  for(let i=0;i<100 && !s.continuations;i++) {
    const r=B.play(s,B.plan(s))
    assert.ifError(r.error)
    s=r.state
  }
  assert.deepEqual(s.continuations,[{kind:'turnStart'}])
  assert.equal(s.turnStartPanic,undefined)
  assert.deepEqual(s.pending,{kind:'pursuit',id:'tusk',target:'guard',side:1})
  const legacy=JSON.parse(JSON.stringify(s))
  delete legacy.continuations
  legacy.turnStartPanic=true
  const restored=B.upgrade(structuredClone(legacy))
  assert.deepEqual(B.upgrade(restored),JSON.parse(JSON.stringify(s)))
  const next=B.play(restored,B.plan(restored))
  assert.deepEqual(B.play(legacy,B.plan(legacy)),next)
  assert.equal(legacy.turnStartPanic,true)
  assert.equal(next.state.phase,B.PHASE.CHARGE)
  assert.equal(next.state.pending,null)
  assert.equal(next.state.continuations,undefined)
  assert.equal(B.actor(next.state),0)
})
