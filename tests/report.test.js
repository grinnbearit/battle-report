const {test}=require('node:test')
const assert=require('node:assert/strict')
const B=require('../infantry')
const {rules}=require('../field-guide')
const {side,summarize}=require('../report')(B)

function battle(seed,scenario='crossbows',books=null) {
  const state=B.start({seed,scenario,books,rules:{standards:scenario!=='crossbows',hatred:true,animosity:true}})
  const records=[{state,entry:{kind:'start',events:[]}},{state,entry:{kind:'end',events:[]}}]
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

test('Bolt Pass 244 distinguishes two brawls from fighting the enemy',()=>{
  const records=battle(244)
  const {points,links,firstFight,brawls}=summarize(records)
  assert.equal(records.length,101)
  assert.equal(firstFight,null)
  assert.equal(brawls,2)
  assert.deepEqual(points.filter(p=>p.title==='Orc brawl').map(p=>p.i),[29,45])
  assert.equal(points.length,7)
  for(const i of [29,45]) {
    const source=links.get(i)[0].to
    assert.equal(records[source].state.quarrel.charge,'boyzWest')
    assert.equal(links.get(source)[0].to,i)
    assert.equal(records[i].entry.kind,'fight')
  }
  const partial=summarize(records.slice(0,29))
  assert.equal(partial.brawls,0)
  assert.equal(partial.points.at(-1).i,26)
})

test('multiple compulsory pursuits link to the actual rout, and close charges do not cite last-turn crossbow fire',()=>{
  // Seed 7 has two Dwarf units pursuing after a combat rout and chain panic.
  const multi=battle(7)
  const {links:multiLinks}=summarize(multi)
  for(const i of [100,101]) {
    const routLink=multiLinks.get(i).find(l=>l.label==='See the rout')
    assert.ok(routLink)
    assert.equal(routLink.to,99)
    assert.ok(multi[routLink.to].state.units.some(u=>u.routing && !B.unit(multi[routLink.to-1].state,u.id)?.routing))
  }
  assert.deepEqual(multiLinks.get(99).filter(l=>l.label==='See pursuit').map(l=>l.to),[100,101])
  const close=battle(121)
  const {state:s}=close[110]
  assert.equal(s.pending.kind,'response')
  const defender=B.unit(s,s.pending.id),attacker=B.unit(s,s.pending.target)
  assert.equal(defender.lastShot,B.round(s)-1)
  assert.match(B.fireRestriction(s,defender,attacker),/Too close/)
  const {links:closeLinks}=summarize(close)
  assert.equal((closeLinks.get(110)||[]).some(l=>l.label.includes('cannot stand and shoot')),false)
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

test('structured domain events drive turning points and stay compatible with legacy saves without entry.events',()=>{
  const sentences=s=>s.split('. ').map(t=>t.replace(/\.$/,'')).sort()
  for(const [seed,scenario] of [[47,'crossbows'],[2,'crossbows'],[244,'crossbows'],[7,'crossbows'],[121,'crossbows'],[8,'field'],[8,'flank']]) {
    const records=battle(seed,scenario)
    assert.ok(records.slice(2).every(r=>Array.isArray(r.entry.events)))
    assert.ok(records.some(r=>r.entry.events?.length>0))
    const legacy=structuredClone(records)
    for(const r of legacy) delete r.entry.events
    const live=summarize(records),old=summarize(legacy)
    assert.deepEqual(
      {firstFight:live.firstFight,brawls:live.brawls,links:live.links,
        points:live.points.map(({i,topic,title})=>({i,topic,parts:sentences(title)}))},
      {firstFight:old.firstFight,brawls:old.brawls,links:old.links,
        points:old.points.map(({i,topic,title})=>({i,topic,parts:sentences(title)}))},
      'event vs legacy mismatch for '+scenario+' seed '+seed
    )
  }
  // Event order captures causal rout sequence (combat rout before chain panic).
  const seed7=battle(7,'crossbows')
  assert.equal(summarize(seed7).points.find(p=>p.i===99).title,'Boyz East rout. Boyz West rout.')
})

test('recorded reasons and source orders survive a mixed-format replay without rechecking fire',()=>{
  const records=battle(47)
  const expected=summarize(records)
  assert.deepEqual(records[77].entry.events,[
    {type:'reaction_blocked',unit:'boltsEast',attacker:'boyzEast',reason:'fired',round:6}
  ])
  const noRecheck=()=>assert.fail('New records must not recompute reaction eligibility')
  const report=require('../report')({...B,reactionBlockReason:noRecheck,fireRestriction:noRecheck})
  assert.deepEqual(report.summarize(records),expected)
  for(const r of records.slice(0,70)) delete r.entry.events
  const saved=JSON.stringify(records)
  const mixed=JSON.parse(saved)
  assert.deepEqual(summarize(mixed).links,expected.links)
  assert.equal(JSON.stringify(mixed),saved)
  // An explicit empty list suppresses inference even with the same snapshots.
  mixed[77].entry.events=[]
  assert.equal(summarize(mixed).links.has(77),false)
  assert.deepEqual(summarize(mixed).links.get(69).map(l=>l.to),[73])
})

test('Thornford 9 distinguishes a delayed standard recovery from an immediate replacement',()=>{
  const records=battle(9,'field',B.magic.defaults)
  const {entry,state}=records[25]
  assert.equal(B.standards.flag(records[24].state,'pike').holder,null)
  assert.equal(B.standards.flag(state,'pike').holder,'pike')
  assert.deepEqual(entry.events.find(ev=>ev.type==='standard_taken'),
    {type:'standard_taken',owner:'pike',name:'Spearmen',by:'pike',friendly:true})
  const recovery=summarize(records).points.find(p=>p.i===25)
  assert.match(recovery.text,/Spearmen recover the Spearmen standard/)
  delete entry.events
  assert.deepEqual(summarize(records).points.find(p=>p.i===25),recovery)
})

test('rejected orders and previews cannot change the recorded cause of a compulsory charge',()=>{
  const records=battle(47),{state,entry}=records[64]
  const saved=structuredClone(records[64])
  assert.deepEqual(entry.events,[{type:'hatred_compelled',unit:'boltsWest',action:'charge',choices:['boyzWest']}])
  assert.notEqual(entry.events[0].choices,state.pending.choices)
  B.plan(state)
  const rejected=B.play(state,{kind:'declare',id:'boltsWest',target:'boyzEast'})
  assert.ok(rejected.error)
  assert.equal(rejected.entry,undefined)
  assert.deepEqual(records[64],saved)
  assert.equal(summarize(records.slice(64,66)).links.size,0)
})

test('consecutive hatred compulsions and rallied crossbows keep identical links across legacy and mixed saves',()=>{
  const st=B.start({seed:339099,scenario:'crossbows',rules:{hatred:true,animosity:true}})
  const w=B.unit(st,'boltsWest'),e=B.unit(st,'boltsEast')
  const bw=B.unit(st,'boyzWest'),be=B.unit(st,'boyzEast')
  bw.x=w.x; bw.y=w.y-5; be.x=e.x; be.y=e.y-5
  st.phase=B.PHASE.CHARGE; st.side=0
  const r1=B.play(st,{kind:'end'})
  const r2=B.play(r1.state,{kind:'declare',id:r1.state.pending.id,target:r1.state.pending.choices[0]})
  const r3=B.play(r2.state,{kind:'declare',id:r2.state.pending.id,target:r2.state.pending.choices[0]})
  assert.deepEqual(r2.entry.events.map(ev=>ev.type),['hatred_order','hatred_compelled'])
  const chain=[{state:st,entry:{kind:'start',events:[]}},r1,r2,r3]
  const expected=summarize(chain).links
  assert.deepEqual(expected.get(1).map(l=>l.to),[2])
  assert.deepEqual(expected.get(2).map(l=>l.to),[1,3])
  assert.deepEqual(expected.get(3).map(l=>l.to),[2])
  for(const split of [1,2,3,4]) {
    const mixed=structuredClone(chain)
    for(const r of mixed.slice(0,split)) delete r.entry.events
    assert.deepEqual(summarize(mixed).links,expected,'hatred split '+split)
  }

  // A routing crossbow unit flees during movement and rallies in the same turn;
  // only the first shift is emitted so legacy and mixed saves link to the same step.
  const rs=B.start({seed:1,scenario:'crossbows',rules:{hatred:true,animosity:true}})
  const rw=B.unit(rs,'boltsWest'),rbw=B.unit(rs,'boyzWest')
  rw.routing=true; rw.broke=0; rw.x=20; rw.y=14
  rbw.x=20; rbw.y=10
  rs.side=0; rs.turn=2; rs.phase=B.PHASE.CHARGE
  const recs=[{state:rs,entry:{kind:'start',events:[]}}]
  while(recs.at(-1).state.phase!==B.PHASE.RALLY) recs.push(B.play(recs.at(-1).state,{kind:'end'}))
  assert.equal(recs.at(-1).entry.events.some(ev=>ev.type==='unit_rallied'),true)
  assert.equal(recs.at(-1).entry.events.some(ev=>ev.type==='stationary_shifted'),false)
  recs.push(B.play(recs.at(-1).state,{kind:'end'}))
  const next=structuredClone(recs.at(-1).state)
  const bw2=B.unit(next,'boyzWest'),w2=B.unit(next,'boltsWest')
  bw2.x=w2.x; bw2.y=w2.y-6; bw2.a=180
  recs.at(-1).state=next
  recs.push(B.play(next,{kind:'declare',id:'boyzWest',target:'boltsWest'}))
  recs.push(B.play(recs.at(-1).state,{kind:'end'}))
  const blocked=recs.length-1
  assert.equal(recs[blocked].entry.events.some(ev=>ev.type==='reaction_blocked' && ev.reason==='moved'),true)
  const rallyLinks=summarize(recs).links
  assert.deepEqual(rallyLinks.get(blocked).map(l=>l.to),[1])
  for(let split=1;split<=recs.length;split++) {
    const mixed=structuredClone(recs)
    for(const r of mixed.slice(0,split)) delete r.entry.events
    assert.deepEqual(summarize(mixed).links,rallyLinks,'rally split '+split)
  }
})
