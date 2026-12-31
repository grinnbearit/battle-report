const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const {rules}=require('../field-guide')
const {side,summarize}=require('../report')(B)

function battle(seed,scenario='crossbows') {
  const state=B.start(seed,scenario,true,true,true,null,false,scenario!=='crossbows',true,true)
  const records=[{state,entry:{kind:'start'}},{state,entry:{kind:'end'}}]
  while(records.at(-1).state.winner===null) {
    const s=records.at(-1).state
    const next=B.play(s,B.plan(s))
    assert.ifError(next.error)
    records.push(next)
    assert.ok(records.length<500)
  }
  return records
}

test('Bolt Pass 47 credits new turns and reactions separately and traces lost reserves to the right tests',()=>{
  const records=battle(47)
  const saved=JSON.stringify(records)
  const {points,links,firstFight,brawls}=summarize(records)
  assert.equal(JSON.stringify(records),saved)
  assert.equal(brawls,0)
  assert.equal(firstFight,71)
  const opening=points.find(p=>p.topic==='animosity')
  assert.equal(opening.i,11)
  assert.equal(side(records[11]),1)
  assert.match(opening.text,/Boyz West and Boyz East/)
  assert.equal(links.get(11)[0].to,14)
  assert.equal(records[14].state.phase,B.PHASE.RESERVE)
  assert.equal(links.get(14)[0].to,11)
  assert.match(links.get(14)[0].label,/lost reserve/)
  assert.equal(links.has(35),false)
  assert.equal(side(records[66]),1) // Boyz stand during Dwarf movement
  assert.equal(side(records[78]),0) // Crossbows stand during Orc movement
  assert.equal(side({state:records[78].state,entry:{kind:'move'}}),1)
  assert.deepEqual(summarize(JSON.parse(saved)),{points,links,firstFight,brawls})
})

test('compulsory decisions only link to orders actually recorded',()=>{
  const records=battle(47)
  const pending=summarize(records.slice(0,65))
  assert.equal(pending.points.at(-1).topic,'hatred')
  assert.match(pending.points.at(-1).text,/Crossbows West must charge Boyz West/)
  assert.equal(pending.links.has(64),false)
  assert.equal(summarize(records.slice(0,12)).links.has(11),false)
  const {links}=summarize(records)
  assert.equal(links.get(64)[0].to,65)
  assert.equal(links.get(65)[0].to,64)
  assert.equal(records[65].entry.kind,'declare')
  assert.equal(links.get(107)[0].to,108)
  assert.equal(links.get(108)[0].to,107)
  assert.equal(records[108].entry.kind,'pursue')
})

test('a volley links to the actual reserve phase and charge response, never an earlier or later turn',()=>{
  const records=battle(47)
  const {points,links}=summarize(records)
  assert.deepEqual(links.get(69).map(l=>l.to),[73,77])
  assert.equal(records[73].state.phase,B.PHASE.RESERVE)
  assert.equal(records[77].state.pending.kind,'response')
  assert.match(links.get(77)[0].label,/Crossbows East fired last turn/)
  assert.equal(links.get(77)[0].to,69)
  assert.equal(points.find(p=>p.i===69).topic,'crossbows')
  assert.deepEqual(summarize(records.slice(0,77)).links.get(69).map(l=>l.to),[73])
  assert.deepEqual(links.get(49).map(l=>l.to),[51])
})

test('Bolt Pass 2 distinguishes two brawls from fighting the enemy',()=>{
  const records=battle(2)
  const {points,links,firstFight,brawls}=summarize(records)
  assert.equal(records.length,108)
  assert.equal(firstFight,null)
  assert.equal(brawls,2)
  assert.deepEqual(points.filter(p=>p.title==='Orc brawl').map(p=>p.i),[31,47])
  assert.equal(points.length,5)
  for(const i of [31,47]) {
    const source=links.get(i)[0].to
    assert.equal(records[source].state.quarrel.charge,'boyzWest')
    assert.equal(links.get(source)[0].to,i)
    assert.equal(records[i].entry.kind,'fight')
  }
  const partial=summarize(records.slice(0,31))
  assert.equal(partial.brawls,0)
  assert.equal(partial.points.at(-1).i,28)
})

test('multiple compulsory pursuits link to the actual rout, and close charges do not cite last-turn crossbow fire',()=>{
  // Seed 5 has two Dwarf units pursuing after a combat rout (indices 95 -> 96, 97).
  const multi=battle(5)
  const {links:multiLinks}=summarize(multi)
  for(const i of [96,97]) {
    const routLink=multiLinks.get(i).find(l=>l.label==='See the rout')
    assert.ok(routLink)
    assert.equal(routLink.to,95)
    assert.ok(multi[routLink.to].state.units.some(u=>u.routing && !B.unit(multi[routLink.to-1].state,u.id)?.routing))
  }
  assert.deepEqual(multiLinks.get(95).filter(l=>l.label==='See pursuit').map(l=>l.to),[96,97])
  // Seed 50 idx 106 has Boyz East charging from within half charge range; last-turn fire is not the blocker.
  const close=battle(50)
  const {links:closeLinks}=summarize(close)
  assert.equal((closeLinks.get(106)||[]).some(l=>l.label.includes('cannot stand and shoot')),false)
})

test('all deployments have valid rules and replay destinations, including a fresh battle',()=>{
  for(const scenario of ['crossbows','flank','field']) {
    const records=battle(8,scenario)
    assert.deepEqual(summarize(records.slice(0,2)).points,[])
    const {points,links}=summarize(records)
    assert.ok(points.length)
    assert.equal(new Set(points.map(p=>p.i)).size,points.length)
    if(scenario!=='crossbows') assert.ok(points.some(p=>p.topic==='standard'))
    assert.deepEqual(points,points.toSorted((a,b)=>a.i-b.i))
    for(const p of [...points,...Array.from(links.values()).flat()]) {
      assert.ok(records[p.i??p.to])
      assert.ok(rules.some(r=>r.id===p.topic),p.topic)
    }
    if(scenario!=='crossbows') assert.equal(points.some(p=>['hatred','animosity'].includes(p.topic)),false)
  }
})
