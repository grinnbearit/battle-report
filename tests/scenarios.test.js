const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')

test('deployment links resolve to the original names and independent save keys',()=>{
  assert.deepEqual(B.scenarios.map(({id,name,href,saveKey})=>[id,name,href,saveKey]),[
    ['field','Thornford','index.html','thornford-3e-v1'],
    ['flank','Flank attack','index.html?battle=flank','thornford-flank-v1']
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
