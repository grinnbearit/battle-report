const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')

test('deployment links resolve to the original names and independent save keys',()=>{
  assert.deepEqual(B.scenarios.map(({id,name,href,saveKey})=>[id,name,href,saveKey]),[
    ['field','Thornford','index.html','thornford-3e-v1'],
    ['flank','Flank attack','index.html?battle=flank','thornford-flank-v1'],
    ['crossbows','Bolt Pass','index.html?battle=crossbows','bolt-pass-3e-v1']
  ])
  for(const scenario of B.scenarios) {
    const url=new URL(scenario.href,'file:///index.html')
    assert.equal(B.scenarioFor(url.searchParams.get('battle')),scenario)
  }
  assert.equal(B.scenarioFor('unknown').id,'field')
})

test('seeded deployments preserve unit order, centres and facing after heroes join',()=>{
  const shared=[
    ['knights',8.85,18.8,0],['boars',8.85,6.25,180],
    ['cannon',28.85,16.8,-30],['stone',4.95,4.3,145]
  ]
  const placements={
    field:[
      ['pike',14.5,17.2937,0],['guard',23.65,18.5937,0],
      ['orc',14.5,7.10787,180],['tusk',24.65,5.40787,180],
      ['bow',18.2,20.6,0],['redbow',18.2,1.95,180]
    ],
    flank:[
      ['pike',14.5,14.05118,0],['guard',23.3937,10.03,-90],
      ['orc',14.5,10.50787,180],['tusk',26.5,5.10787,180],
      ['bow',22,18,0],['redbow',18.5,3,180]
    ]
  }
  for(const [id,expected] of Object.entries(placements)) {
    const s=B.start(33,id)
    assert.equal(s.scenario,id)
    assert.equal(s.seed,33)
    assert.deepEqual(s.units.map(u=>[u.id,+u.x.toFixed(5),+u.y.toFixed(5),u.a]),[...expected,...shared])
    assert.deepEqual(B.unit(s,'pike').contacts,id==='flank'?{orc:0}:{})
    assert.deepEqual(B.unit(s,'orc').contacts,id==='flank'?{pike:0}:{})
  }
})

test('smaller historical rosters keep the original lanes and the pinned flank',()=>{
  const field=B.start(0,'field',true,false)
  const flank=B.start(0,'flank',true,false)
  for(const s of [field,flank]) {
    assert.deepEqual(s.units.map(u=>u.id),['pike','guard','orc','tusk','bow','redbow'])
    assert.equal(s.seed,0)
  }
  assert.equal(B.unit(field,'pike').x,12.25)
  assert.equal(B.unit(field,'tusk').x,23.4)
  assert.equal(B.unit(field,'redbow').y,3.1)
  assert.equal(B.unit(flank,'redbow').x,9)
  assert.equal(B.unit(flank,'guard').x,22.5)
  const pike=B.unit(flank,'pike'),orc=B.unit(flank,'orc')
  assert.deepEqual([pike.x,orc.x,pike.rounds,orc.rounds],[14,14,1,1])
  assert.ok(Math.abs(B.gap(pike,orc))<.0001)
  assert.deepEqual(B.start(0,'field',false).units.map(u=>u.id),['pike','guard','orc','tusk'])
  assert.deepEqual(B.start(0,'flank',false).units.map(u=>u.id),['pike','guard','orc','tusk'])
  assert.deepEqual(B.start(33,'unknown'),B.start(33,'field'))
})

function battleWithLimit(turnLimit) {
  const scenario=B.scenarioFor('field')
  const original=scenario.turnLimit
  try {
    scenario.turnLimit=turnLimit
    return B.start(33,scenario.id,false)
  } finally {
    scenario.turnLimit=original
  }
}
function end(s) {
  const result=B.play(s,{kind:'end'})
  assert.ifError(result.error)
  return result.state
}

test('a ten-turn Thornford battle can run beyond the old 250-order simulation cap',t=>{
  const {simulate}=require('../tools/simulate')
  const scenario=B.scenarioFor('field')
  const original=scenario.turnLimit
  t.after(()=>{scenario.turnLimit=original})
  scenario.turnLimit=10
  // Seed 3 took 276 legal orders when the fixed cap failed.
  simulate(3,scenario.id)
})

test('pp. 37–38, 142 · a two-turn scenario ends only after both armies finish turn two',()=>{
  let s=battleWithLimit(2)
  assert.equal(s.turnLimit,2)
  for(const turn of [1,2]) for(const side of [0,1]) {
    for(const phase of [B.PHASE.CHARGE,B.PHASE.MOVE,B.PHASE.COMBAT,B.PHASE.RESERVE,B.PHASE.RALLY]) {
      assert.deepEqual([s.turn,s.side,s.phase,s.winner],[turn,side,phase,null])
      s=end(s)
    }
    if(turn===2 && side===0) s=B.upgrade(JSON.parse(JSON.stringify(s)))
  }
  assert.deepEqual([s.turn,s.side,s.turnLimit,s.winner],[2,1,2,2])
  assert.ok(B.play(s,{kind:'end'}).error)
})

test('pp. 68, 142 · the same rally scores half only on the scenario’s final turn',()=>{
  for(const [limit,points,winner] of [[2,234.75,0],[3,298.5,null]]) {
    const s=battleWithLimit(limit)
    Object.assign(s,{turn:2,side:1,phase:B.PHASE.RESERVE,dice:[1,1]})
    Object.assign(B.unit(s,'orc'),{routing:true,x:17})
    const rallied=end(s)
    assert.equal(B.unit(rallied,'orc').rallied,2)
    assert.equal(B.points(rallied,1),points)
    assert.equal(end(rallied).winner,winner)
  }
  let alder=battleWithLimit(2)
  Object.assign(alder,{turn:2,side:0,phase:B.PHASE.RESERVE,dice:[1,1]})
  Object.assign(B.unit(alder,'pike'),{routing:true,x:17})
  alder=end(alder)
  assert.equal(B.unit(alder,'pike').rallied,2)
  assert.equal(B.points(alder,0),225)
  while(alder.winner===null) alder=end(alder)
  assert.deepEqual([alder.turn,alder.side,alder.winner],[2,1,1])
  assert.equal(B.points(alder,0),225)
})

test('p. 142 · a seventh turn extends play without changing the six-turn save',()=>{
  const s=battleWithLimit(7)
  Object.assign(s,{turn:6,side:1,phase:B.PHASE.RALLY})
  B.unit(s,'orc').rallied=6
  const old=structuredClone(s)
  delete old.turnLimit
  B.upgrade(old)
  assert.equal(B.points(old,1),234.75)
  assert.equal(end(old).winner,0)
  assert.equal(B.points(s,1),298.5)
  const next=end(s)
  assert.deepEqual([next.turn,next.side,next.winner],[7,0,null])
})

test('scenario limits are positive whole turns and historical saves retain six',()=>{
  for(const value of [0,-1,1.5,Infinity,'2']) assert.throws(()=>battleWithLimit(value),RangeError)
  let one=battleWithLimit(1)
  assert.equal(one.turnLimit,1)
  Object.assign(one,{turn:1,side:1,phase:B.PHASE.RESERVE,dice:[1,1]})
  Object.assign(B.unit(one,'orc'),{routing:true,broke:0,x:17})
  one=end(one)
  assert.equal(B.points(one,1),234.75)
  assert.equal(end(one).winner,0)
  for(const id of ['field','flank']) {
    const s=B.start(12,id)
    assert.equal(s.turnLimit,6)
    const old=structuredClone(s)
    delete old.turnLimit
    assert.equal(B.points(old,0),B.points(s,0))
    assert.equal(B.points(old,1),B.points(s,1))
    const late=structuredClone(old)
    Object.assign(late,{turn:6,side:1,phase:B.PHASE.RALLY})
    assert.equal(end(late).winner,2)
    assert.deepEqual(B.upgrade(old),s)
    for(const bad of [0,-1,1.5,'6',null]) assert.equal(B.upgrade({...structuredClone(s),turnLimit:bad}).turnLimit,6)
  }
})

test('p. 142 · points account for equipment, routing, late rallies and the draw margin',()=>{
  const s=B.start(1,'field',false)
  assert.equal(B.points(s,0),306)
  assert.equal(B.points(s,1),298.5)
  s.turn=s.turnLimit
  s.side=1
  s.phase=B.PHASE.RALLY
  assert.equal(end(s).winner,2)
  const orcs=B.unit(s,'orc')
  orcs.routing=true
  assert.equal(B.points(s,1),171)
  assert.equal(end(s).winner,0)
  orcs.routing=false
  orcs.rallied=s.turnLimit
  assert.equal(B.points(s,1),234.75)
})
