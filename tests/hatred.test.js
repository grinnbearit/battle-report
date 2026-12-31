const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const guide=require('../field-guide')
const {simulate}=require('../tools/simulate')
const {unit,PHASE:P}=B
const west='boltsWest',east='boltsEast',boyz='boyzWest',other='boyzEast'
const start=(id='crossbows')=>B.start(7,id,false,false,false,null,false,false,true)
const restore=s=>B.upgrade(JSON.parse(JSON.stringify(s)))
function order(s,kind,id,target,extra={}) {
  const before=structuredClone(s)
  const r=B.play(s,{kind,id,target,...extra})
  assert.deepEqual(s,before)
  assert.ifError(r.error)
  return r
}
function reject(s,cmd) {
  const before=structuredClone(s)
  assert.ok(B.play(s,cmd).error)
  assert.deepEqual(s,before)
}
const end=s=>order(s,'end').state
function close(distance=5) {
  const s=start()
  unit(s,boyz).y+=14-distance
  return s
}

test('p. 213 · hatred is an opt-in Bolt Pass rule, absent on legacy saves and other deployments',()=>{
  const s=start()
  assert.equal(B.psychology.hates(s,unit(s,west),unit(s,boyz)),true)
  assert.equal(B.psychology.hates(s,unit(s,boyz),unit(s,west)),false)
  assert.equal(B.psychology.hates(s,unit(s,west),unit(s,east)),false)
  assert.equal(start('flank').hatred,undefined)
  assert.equal(start('field').hatred,undefined)
  const plain=B.start(7,'crossbows')
  for(const u of plain.units) delete u.race
  const saved=restore(plain)
  assert.deepEqual(saved,plain)
  saved.dice=[6,6]
  const after=end(end(end(saved)))
  assert.equal(after.phase,P.COMBAT)
  assert.deepEqual(after.dice,[6,6])
})

test('pp. 71–72 · charge reach includes exactly 6″ and Cool 9 passes on a 9',()=>{
  const s=close(6)
  s.dice=[4,5,6,6]
  const {entry,state}=order(s,'end')
  assert.equal(entry.rolls[0].pass,true)
  assert.equal(state.phase,P.MOVE)
  assert.deepEqual(state.dice,[6,6])
  // Resisting a charge leaves a separate decision to hold the volley.
  const shot=end(end(state))
  assert.equal(shot.pending.kind,'hatred')
  assert.equal(shot.phase,P.SHOOT)
  const far=close(6.01)
  far.dice=[6,6]
  assert.deepEqual(end(far).dice,[6,6])
  const blocked=close()
  unit(blocked,east).x=unit(blocked,west).x
  unit(blocked,east).y=17
  unit(blocked,east).unformed=true
  assert.deepEqual(order(blocked,'end').entry.rolls,[])
})

test('p. 72 · two compulsory charges survive reload, queue normal responses and never reroll',()=>{
  const s=close()
  unit(s,other).y+=11
  s.dice=[5,5,5,6,3]
  const first=restore(end(s))
  assert.deepEqual(first.pending,{kind:'hatred',side:0,id:west,choices:[boyz]})
  assert.equal(B.actor(first),0)
  for(const cmd of [{kind:'end'},{kind:'declare',id:east,target:other},{kind:'declare',id:west,target:other},
    {kind:'shoot',id:west,target:boyz},{kind:'hold',id:west}]) reject(first,cmd)
  const second=restore(B.play(first,B.plan(first)).state)
  assert.equal(second.pending.id,east)
  assert.deepEqual(second.dice,[3])
  const response=B.play(second,B.plan(second)).state
  assert.equal(B.actor(response),1)
  assert.equal(response.pending.id,boyz)
  assert.deepEqual(response.dice,[3])
  const next=order(response,'stand',boyz).state
  assert.equal(next.pending.id,other)
  const moved=order(next,'stand',other).state
  assert.equal(moved.phase,P.MOVE)
  assert.ok(B.engaged(unit(moved,west)) && B.engaged(unit(moved,east)))
})

test('a nested phase end waits for the defender before consuming the outer continuation',()=>{
  const s=close()
  s.dice=[6,6]
  const forced=end(s)
  // Synthetic outer wait exercises the stack independently of today's presets.
  forced.continuations=[{kind:'turnStart'}]
  const response=restore(order(forced,'declare',west,boyz).state)
  assert.equal(response.pending.kind,'response')
  assert.deepEqual(response.continuations,[{kind:'turnStart'}])
  const moved=order(response,'stand',boyz).state
  assert.equal(moved.phase,P.MOVE)
  assert.equal(moved.continuations,undefined)
})

test('p. 72 · a passed test before a failure is not repeated when the forced order resumes',()=>{
  const s=close()
  unit(s,other).y+=11
  s.dice=[4,5,5,5,6,6]
  const pending=restore(end(s))
  assert.equal(pending.pending.id,east)
  const r=order(pending,'declare',east,other)
  assert.deepEqual(r.entry.rolls,[])
  assert.deepEqual(r.state.declarations,[{id:east,target:other}])
  assert.equal(r.state.pending.kind,'response')
  const moved=order(r.state,'stand',other).state
  assert.ok(B.ready(moved,unit(moved,west)))
})

test('pp. 72, 293 · a voluntary attack needs no test, holding fire checks only legal shooters',()=>{
  const s=close()
  s.dice=[6,6]
  assert.deepEqual(end(order(s,'declare',west,boyz).state).dice,[6,6])
  const move=end(start())
  const shoot=end(order(move,'reform',west,null,{value:-1}).state)
  shoot.dice=[6,6]
  const forced=end(shoot)
  assert.equal(forced.pending.id,east)
  assert.deepEqual(forced.pending.choices,[other])
  unit(shoot,east).range=1
  assert.deepEqual(order(shoot,'end').entry.rolls,[])
  const open=end(end(start()))
  open.dice=Array(20).fill(1)
  const voluntary=order(open,'shoot',west,other)
  assert.equal(voluntary.entry.rolls[0].name,'Crossbow · hit')
  assert.equal(voluntary.entry.rolls[0].threshold,5)
  assert.equal(voluntary.entry.hatred,undefined)
})

test('p. 72 · forced volleys limit targets, honour exact ties and preserve the ordinary reload penalty',()=>{
  const s=end(end(start()))
  s.dice=[6,6,...Array(7).fill(1),5,4]
  const pending=restore(end(s))
  assert.deepEqual(pending.pending.choices,[boyz])
  reject(pending,{kind:'shoot',id:west,target:other})
  const shot=B.play(pending,B.plan(pending))
  assert.equal(shot.entry.rolls[0].threshold,4)
  assert.equal(unit(shot.state,west).lastShot,0)
  assert.equal(shot.state.phase,P.COMBAT)
  const reserve=end(shot.state)
  assert.equal(B.ready(reserve,unit(reserve,west)),false)
  const tie=end(end(start()))
  unit(tie,west).x=18
  Object.assign(unit(tie,boyz),{x:14,y:5})
  Object.assign(unit(tie,other),{x:22,y:5})
  tie.dice=[6,6,...Array(20).fill(1)]
  const choice=restore(end(tie))
  assert.deepEqual(choice.pending.choices,[boyz,other])
  for(const target of choice.pending.choices)
    assert.equal(order(choice,'shoot',west,target).entry.target,target)
})

function crossfire() {
  const s=end(end(start())),v=unit(s,boyz),ally=unit(s,east)
  Object.assign(ally,{x:v.x,y:v.y-(ally.h+v.h)/2,a:180,contacts:{[boyz]:0}})
  v.contacts={[east]:180}
  return s
}

test('pp. 56, 72 · compulsory friendly fire requires confirmation and gives no missile rout bonus',()=>{
  const s=crossfire()
  // Fail Cool, hit seven times, allocate all seven hits to East, wound, roll 10.
  s.dice=[6,6,...Array(21).fill(6),5,5,...Array(30).fill(1)]
  const pending=restore(end(s))
  const cmd=B.plan(pending)
  assert.deepEqual(cmd,{kind:'shoot',id:west,target:boyz,risk:true})
  reject(pending,{...cmd,risk:false})
  const r=order(pending,'shoot',west,boyz,{risk:true})
  assert.ok(r.entry.rolls.some(x=>x.name==='Crossbows East · missile rout ≤ 9' && !x.pass))
  assert.equal(r.state.pending.id,boyz)
  assert.equal(order(restore(r.state),'restrain',boyz).state.phase,P.COMBAT)
})

test('pp. 72–73 · pursuit after a compulsory volley resumes the committed phase end',()=>{
  const s=crossfire()
  // Allocate all hits to the Boyz. Fail all saves and the missile rout test.
  s.dice=[6,6,...[6,1,6,1].flatMap(d=>Array(7).fill(d)),5,5,...Array(30).fill(1)]
  const r=order(end(s),'shoot',west,boyz,{risk:true})
  const pending=restore(r.state)
  assert.equal(pending.pending.kind,'pursuit')
  assert.deepEqual(pending.continuations,[{kind:'endPhase',after:west}])
  assert.equal(pending.pending.resumeAfter,undefined)
  reject(pending,{kind:'restrain',id:east})
  const legacy=structuredClone(pending)
  delete legacy.continuations
  legacy.pending.resumeAfter=west
  assert.deepEqual(restore(legacy),pending)
  const combined=restore({...legacy,turnStartPanic:true})
  assert.deepEqual(combined.continuations,[{kind:'turnStart'},{kind:'endPhase',after:west}])
  assert.deepEqual(restore(combined),combined)
  const next=order(pending,'pursue',east).state
  assert.deepEqual(B.play(legacy,B.plan(legacy)).state,next)
  assert.equal(next.continuations,undefined)
  assert.equal(next.pending,null)
  assert.equal(next.phase,P.COMBAT)
})

test('pp. 72–73 · melee and rout bonuses apply without a hatred test, only to the Dwarfs',()=>{
  const s=start(),u=unit(s,west),v=unit(s,boyz)
  s.units=[u,v]
  Object.assign(u,{n:7,rows:1,h:u.base,contacts:{[boyz]:0}})
  Object.assign(v,{y:u.y-(u.h+v.h)/2,contacts:{[west]:0}})
  s.phase=P.COMBAT
  s.dice=[...Array(12).fill(1),5,5]
  const battle=enabled=>order({...s,hatred:enabled},'fight',west)
  const hatred=battle(true),plain=battle(false)
  const thresholds=r=>r.entry.rolls.filter(x=>x.name.endsWith('hit')).map(x=>x.threshold)
  assert.deepEqual(thresholds(plain),[4,5])
  assert.deepEqual(thresholds(hatred),[3,5])
  assert.match(hatred.entry.rolls.at(-1).name,/rout ≤ 10/)
  assert.equal(unit(hatred.state,west).routing,false)
  assert.equal(unit(plain.state,west).routing,true)
})

test('pp. 72–73 · An old grudge forces pursuit without a restraint roll, even after reload',()=>{
  let s=guide.setup(B,'grudge')
  const steps=guide.chapters.find(c=>c.id==='grudge').steps
  for(const {cmd} of steps.slice(0,-1)) {
    const r=B.play(s,cmd)
    assert.ifError(r.error)
    s=restore(r.state)
  }
  assert.equal(s.pending.kind,'pursuit')
  reject(s,{kind:'restrain',id:west})
  assert.equal(B.plan(s).kind,'pursue')
  const r=B.play(s,steps.at(-1).cmd)
  assert.match(r.entry.notes.join(' '),/compels pursuit/)
  assert.ok(!r.entry.rolls.some(x=>x.name.includes('restrain')))
  assert.equal(r.state.pending,null)
})

test('p. 72 · resuming shooting checks later units against the updated board',()=>{
  const s=end(end(start()))
  unit(s,boyz).n=1
  B.play(s,{kind:'end'}) // ensure pure preview leaves s intact
  unit(s,other).y=-100 // keep other Orcs alive far out of range
  s.dice=[6,6, ...Array(7).fill(6), ...Array(7).fill(6), ...Array(7).fill(1), 6,6]
  const pending=restore(end(s))
  assert.equal(pending.pending.id,west)
  const r=order(pending,'shoot',west,boyz)
  assert.equal(unit(r.state,boyz).n,0)
  assert.equal(r.state.pending,null)
  assert.equal(r.state.phase,P.COMBAT)
  // East was not tested because Boyz West fell and Boyz East are out of range.
  assert.deepEqual(r.state.dice.slice(-2),[6,6])
})

test('the computer finishes Bolt Pass with hatred enabled',()=>{
  for(let seed=0;seed<20;seed++) simulate(seed,'crossbows',false,true)
})
