// Shared by node --test and longer runs. Keep failures reproducible from a seed.
const assert=require('node:assert/strict')
const B=require('../infantry')

function checkPosition(s) {
  assert.ok(Number.isSafeInteger(s.turnLimit) && s.turnLimit>=1,'invalid turnLimit '+s.turnLimit)
  assert.ok(s.turn>=1 && s.turn<=s.turnLimit,'turn '+s.turn+' exceeds limit '+s.turnLimit)
  const live=B.live(s)
  const touching=(u,v)=>assert.ok(Math.abs(B.gap(u,v))<.0001,u.id+' separated from '+v.id)
  if(s.pending) {
    const p=B.unit(s,s.pending.id)
    assert.ok(p?.n,'pending references missing or dead unit '+s.pending.id)
  }
  if(s.brawl) {
    const [u,v]=s.brawl.map(id=>B.unit(s,id))
    assert.ok(s.animosity && u?.n && v?.n && u!==v && u.side===1 && v.side===1 &&
      v.id in u.contacts && u.id in v.contacts,'invalid animosity fight')
  }
  for(const f of s.standards||[]) {
    const owner=B.unit(s,f.owner)
    assert.equal(B.hasStandard(owner),f.holder===f.owner,'inconsistent standard '+f.owner)
    if(!f.holder) continue
    const holder=B.unit(s,f.holder),slot=B.standards.slot(f,holder)
    assert.ok(holder.n && !holder.routing && !holder.solo && slot>=0 && slot<holder.n,'invalid bearer '+f.owner)
    assert.ok(B.heroSlot(holder)!==slot && !(B.officer(holder) && B.centre(holder)===slot),'command collision')
    assert.equal(B.standards.carried(s,holder).filter(t=>B.standards.slot(t,holder)===slot).length,1)
  }
  for(const [i,u] of live.entries()) {
    assert.ok(u.n>0 && u.n<=u.max,u.id+' invalid model count '+u.n+'/'+u.max)
    assert.ok(u.files>=1 && u.files<=u.n,u.id+' invalid frontage '+u.files+'/'+u.n)
    if(u.hero) {
      assert.ok(u.hero.w>0,u.id+' attached hero has no wounds')
      assert.equal(Boolean(u.solo),u.n===1,u.id+' solo flag mismatch')
    }
    const w=B.extent(u,90),h=B.extent(u,0)
    assert.ok(u.x>=w-.001 && u.x<=B.width-w+.001 &&
      u.y>=h-.001 && u.y<=B.height-h+.001,u.id+' outside field')
    for(const v of live.slice(i+1)) {
      const separate=[u.a,u.a+90,v.a,v.a+90].some(a=>
        Math.abs(B.proj(u,v,a))>=B.extent(u,a)+B.extent(v,a)-.001)
      assert.ok(separate,u.id+' overlaps '+v.id)
    }
    for(const id of Object.keys(u.contacts)) {
      const v=B.unit(s,id)
      const brawl=s.brawl?.includes(id) && s.brawl.includes(u.id) && u!==v
      assert.ok(v?.n && (v.side!==u.side || brawl) && u.id in v.contacts,u.id+' invalid contact '+id)
      touching(u,v)
      assert.ok(B.fighters(u,v).front>0,u.id+' cannot fight '+id)
    }
    if(u.pursuing) {
      const v=B.unit(s,u.pursuing)
      assert.ok(v?.n && v.routing,u.id+' invalid pursuit')
      touching(u,v)
    }
  }
}

function simulate(seed,scenario,standards=false,hatred=false,animosity=false) {
  let s=B.start(seed,scenario,true,true,true,B.magic.defaults,true,standards,hatred,animosity),steps=0,cmd
  const maxSteps=Math.max(250,s.turnLimit*45)
  try {
    checkPosition(s)
    while(s.winner===null) {
      cmd=B.plan(s)
      assert.ok(steps<maxSteps,'battle did not end')
      const r=B.play(s,cmd)
      assert.ifError(r.error)
      checkPosition(r.state)
      s=r.state
      steps++
    }
    return steps
  } catch(error) {
    throw new Error('Run node tools/simulate.js 1 '+seed+' '+scenario+(standards?' --standards':'')+(hatred?' --hatred':'')+(animosity?' --animosity':'')+
      ' · action '+(steps+1)+' '+JSON.stringify(cmd),{cause:error})
  }
}

module.exports={simulate}
if(require.main===module) {
  const standards=process.argv.includes('--standards')
  const hatred=process.argv.includes('--hatred')
  const animosity=process.argv.includes('--animosity')
  const [count='100',first='0',only]=process.argv.slice(2).filter(v=>!['--standards','--hatred','--animosity'].includes(v))
  const ids=B.scenarios.filter(s=>(!hatred && !animosity || s.id==='crossbows') && (!standards || !s.roster)).map(s=>s.id)
  const scenarios=only?[only]:ids
  if(!Number.isSafeInteger(+count) || +count<1 || !Number.isSafeInteger(+first) || +first<0 ||
    !Number.isSafeInteger(+count + +first) || !ids.length || (only && !ids.includes(only))) {
    throw Error('Usage: node tools/simulate.js [count] [first seed] [scenario] [--standards | --hatred --animosity]')
  }
  let actions=0
  for(const scenario of scenarios) for(let i=0;i<+count;i++) actions+=simulate(+first+i,scenario,standards,hatred,animosity)
  console.log(count*scenarios.length+' battles, '+actions+' actions checked')
}
