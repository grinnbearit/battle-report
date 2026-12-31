const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const {fork,pack,resume,compare}=require('../trial')(B)
const json=value=>JSON.parse(JSON.stringify(value))

function battle(seed,scenario='crossbows') {
  const state=B.start(seed,scenario,true,true,true,null,false,true,true,true)
  const records=[{state,entry:{kind:'start'}},{state,entry:{kind:'end'}}]
  while(records.at(-1).state.winner===null) {
    const s=records.at(-1).state
    const result=B.play(s,B.plan(s))
    assert.ifError(result.error)
    records.push(result)
    assert.ok(records.length<500)
  }
  return records
}

test('a trial copies just the selected past and reproduces the next volley without changing the original',()=>{
  const original=battle(47),saved=structuredClone(original)
  const branch=fork(original,5)
  assert.deepEqual(branch,original.slice(0,6))
  assert.notEqual(branch.at(-1).state.units,original[5].state.units)
  const s=branch.at(-1).state
  assert.deepEqual(B.play(s,B.plan(s)),original[6])
  const other=B.play(s,{kind:'shoot',id:'boltsWest',target:'boyzEast'})
  assert.ifError(other.error)
  branch.push(other)
  assert.notEqual(other.entry.target,original[6].entry.target)
  assert.deepEqual(original,saved)
  const restored=resume(json(original),pack(original,5,branch))
  assert.deepEqual(json(restored.records),json(branch))
  assert.equal(restored.index,5)
})

test('comparison aligns orders, skips the deployment caption and labels unequal histories',()=>{
  const original=battle(47)
  const branch=fork(original,0)
  assert.equal(compare(original,0,branch).originalNext,original[2].entry.message)
  branch.push(B.play(branch.at(-1).state,{kind:'end'}))
  const match=compare(original,0,branch)
  assert.equal(match.orders,1)
  assert.equal(match.aligned,true)
  assert.deepEqual(match.current,match.reference)
  assert.equal(match.originalNext,match.trialNext)
  const shorter=compare(original.slice(0,2),0,branch)
  assert.equal(shorter.aligned,false)
  assert.equal(shorter.final,false)
  assert.equal(shorter.reference,original[1].state)
  const other=battle(2)
  const finished=compare(original,1,other)
  assert.equal(finished.aligned,false)
  assert.equal(finished.final,true)
  assert.equal(finished.reference,original.at(-1).state)
  assert.equal(finished.current,other.at(-1).state)
})

test('the pending actor, forced orders and dice survive forking and reloading',()=>{
  for(const [seed,index,kind,actor] of [[47,64,'hatred',0],[47,65,'response',1],[2,30,'brawl',1],[47,107,'pursuit',0]]) {
    const original=battle(seed)
    const trial=fork(original,index)
    const {records}=resume(original,pack(original,index,trial))
    const s=records.at(-1).state
    assert.equal(s.pending.kind,kind)
    assert.equal(B.actor(s),actor)
    assert.ok(B.play(s,{kind:'end'}).error)
    assert.deepEqual(s,original[index].state)
    assert.deepEqual(B.play(s,B.plan(s)),original[index+1])
  }
})

test('each scenario accepts live positions and rejects finished, invalid or mismatched trial data',()=>{
  for(const {id} of B.scenarios) {
    const original=battle(8,id),live=original.slice(0,6)
    assert.equal(fork(original,0).length,1)
    for(const index of [-1,1.5,null,original.length-1,original.length]) assert.equal(fork(original,index),null)
    const branch=fork(live,5),raw=pack(live,5,branch)
    assert.deepEqual(resume(live,raw).records,live)
    assert.equal(resume(original,raw),null)
    assert.equal(resume(live,'invalid'),null)
    const replaced=structuredClone(live)
    replaced.at(-1).state.seed++
    assert.equal(resume(replaced,raw),null)
    assert.equal(resume(live,pack(live,5,[...branch,{}])),null)
  }
})

test('trial checkpoints and orders upgrade the same legacy pursuit as the saved history',()=>{
  const records=[{state:B.start({seed:24,scenario:'field'}),entry:{kind:'start'}}]
  while(records.length<100 && !records.at(-1).state.continuations) {
    const s=records.at(-1).state
    records.push(B.play(s,B.plan(s)))
  }
  const last=records.length-1,s=records[last].state
  assert.deepEqual(s.continuations,[{kind:'turnStart'}])
  delete s.continuations
  s.turnStartPanic=true
  const original=json(records)
  const atCheckpoint=pack(original,last,fork(original,last))
  const inTail=pack(original,last-1,records)
  for(const record of original) B.upgrade(record.state)
  for(const raw of [atCheckpoint,inTail]) {
    const restored=resume(original,raw)
    assert.deepEqual(restored.records,original)
    const current=restored.records.at(-1).state
    assert.deepEqual(current.continuations,[{kind:'turnStart'}])
    assert.equal(B.play(current,B.plan(current)).state.phase,B.PHASE.CHARGE)
  }
  original.at(-1).state.seed++
  assert.equal(resume(original,atCheckpoint),null)

  // Legacy compulsory volley pursuit (pending.resumeAfter) also migrates across trial checkpoints and tails.
  let c=B.start({seed:1,scenario:'crossbows',rules:{hatred:true}})
  c=B.play(c,{kind:'end'}).state
  c=B.play(c,{kind:'end'}).state
  const boyz=B.unit(c,'boyzWest'),ally=B.unit(c,'boltsEast')
  Object.assign(ally,{x:boyz.x,y:boyz.y-(ally.h+boyz.h)/2,a:180,contacts:{boyzWest:0}})
  boyz.contacts={boltsEast:180}
  c.dice=[6,6,...[6,1,6,1].flatMap(d=>Array(7).fill(d)),5,5,...Array(30).fill(1)]
  const r1=B.play(c,{kind:'end'}),r2=B.play(r1.state,{kind:'shoot',id:'boltsWest',target:'boyzWest',risk:true})
  const volleyHistory=[{state:c,entry:{kind:'start',events:[]}},r1,r2]
  delete volleyHistory[2].state.continuations
  volleyHistory[2].state.pending.resumeAfter='boltsWest'
  const volleyOriginal=json(volleyHistory)
  const volleyAt=pack(volleyOriginal,2,fork(volleyOriginal,2))
  const volleyTail=pack(volleyOriginal,1,volleyHistory)
  for(const record of volleyOriginal) B.upgrade(record.state)
  for(const raw of [volleyAt,volleyTail]) {
    const restored=resume(volleyOriginal,raw)
    assert.deepEqual(restored.records,volleyOriginal)
    const after=B.play(restored.records[2].state,B.plan(restored.records[2].state))
    assert.ifError(after.error)
    assert.equal(after.state.phase,B.PHASE.COMBAT)
    assert.equal(after.state.continuations,undefined)
  }
})
