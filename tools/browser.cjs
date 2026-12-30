// Optional Playwright regression run. No server required, no persistent browser profile.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const B=require('../infantry')
const guide=require('../field-guide')
const root=join(__dirname,'..')
const url=process.argv[2]?new URL(process.argv[2]):pathToFileURL(join(root,'index.html'))
const json=value=>JSON.parse(JSON.stringify(value))

async function verifyDeployment(page) {
  const html=readFileSync(join(root,'index.html'),'utf8')
  const files=['index.html','RULES.md','COVERAGE.md','ARCHITECTURE.md',
    'assets/grain.svg','assets/portraits.png','assets/thornford.png',
    ...Array.from(html.matchAll(/(?:src|href)="([\w./-]+\.(?:js|css))"/g),m=>m[1])]
  const stamp=Date.now()
  await Promise.all(files.map(async file=>{
    const response=await page.request.get(new URL(file+'?check='+stamp,url).href)
    assert.ok(response.ok() && (await response.body()).equals(readFileSync(join(root,file))),
      'Deployment differs from checkout at '+file+' (HTTP '+response.status()+')')
  }))
  console.log(files.length+' deployed files match the checkout')
}

async function exercise(page) {
  const errors=[]
  const navigation={waitUntil:'domcontentloaded'}
  const trace=message=>{if(process.env.VERBOSE) console.log(message)}
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure().errorText))
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url()+' '+r.status())})
  const click=action=>page.locator('[data-do="'+action+'"]:visible').first().click()
  const read=()=>page.evaluate(()=>JSON.parse(JSON.stringify(state())))
  const hotseat=async()=>{
    await click('new')
    await page.locator('[value=no]').check()
    await click('start')
  }
  await page.goto(url.href,navigation)
  trace('Two-turn scenario')
  const counter=page.locator('footer .turn .eyebrow')
  assert.equal(await counter.textContent(),'Turn 1 / 6')
  // Configure the test deployment only. Reload restores the shipped definition.
  await page.evaluate(()=>{scenario.turnLimit=2})
  await hotseat()
  assert.equal(await counter.textContent(),'Turn 1 / 2')
  for(let i=0;i<3*B.turnOrder.length;i++) await click('end')
  await page.reload(navigation)
  assert.equal(await counter.textContent(),'Turn 2 / 2')
  const finalSide=await read()
  assert.deepEqual([finalSide.side,finalSide.winner],[1,null])
  await click('scenario')
  const scoring=await page.locator('#modal').textContent()
  assert.match(scoring,/both armies finish turn 2/)
  assert.match(scoring,/rallied on turn 2 count half/)
  await click('close')
  for(const phase of B.turnOrder) await click('end')
  assert.equal((await read()).winner,2)
  assert.match(await page.locator('#modal h2').textContent(),/Draw/)
  await click('close')
  await hotseat()
  assert.equal(await counter.textContent(),'Turn 1 / 6')
  await page.evaluate(()=>{state().seed=33})
  trace('Artillery')
  await click('end')
  await click('end')
  await page.locator('[data-id=cannon]').click()
  await click('lay-tusk')
  trace('Pause a shot for replay and a tutorial')
  const aimed=await read()
  await click('report')
  await click('play')
  await click('guide')
  await page.waitForSelector('#lookup')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(()=>playing),false)
  assert.equal(await page.locator('footer [data-do=play]').getAttribute('aria-label'),'Play')
  await click('play')
  await click('scenario')
  await page.waitForSelector('#modal[open]')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(()=>playing),false)
  assert.equal(await page.locator('footer [data-do=play]').getAttribute('aria-label'),'Play')
  await click('play')
  await page.locator('#scrub').fill('1')
  const playback=await page.locator('footer [data-do=play]').getAttribute('aria-label')
  await click('tutorial')
  await page.locator('.chapters a').first().click()
  await page.locator('#lesson button.gold').click()
  await page.locator('#new').click()
  await page.waitForFunction(()=>!lesson)
  assert.equal(await page.locator('#scrub').inputValue(),'1')
  await click('return')
  assert.deepEqual(await read(),aimed)
  assert.deepEqual({
    playback,
    unit:await page.locator('#inspector .identity h2').textContent(),
    aimed:await page.locator('[data-do=bombard]').isVisible()
  },{playback:'Play',unit:'Cannon',aimed:true})
  await click('rule-cannon')
  await page.waitForSelector('#article-cannon[open]')
  await page.keyboard.press('Escape')
  await click('bombard')
  const fired=await read()
  assert.equal(B.unit(fired,'cannon').lastShot,0)
  await click('report')
  await click('return')
  await page.reload(navigation)
  assert.deepEqual(await read(),fired,'Reload lost the shot')
  for(let i=0;i<B.turnOrder.length;i++) await click('end')
  assert.equal((await read()).phase,B.SHOOT)
  await page.locator('[data-id=stone]').click()
  const point=await page.evaluate(()=>{
    const {left,top,width,height}=world.getBoundingClientRect()
    return [left+width*14.5/B.width,top+height*17.29/B.height]
  })
  await page.mouse.click(...point)
  await click('bombard')
  assert.equal(B.unit(await read(),'stone').lastShot,1)

  trace('Charge reaction')
  // Save a pending decision, reload, then resolve it with the normal controls.
  await hotseat()
  await page.evaluate(()=>{
    records.at(-1).state=FieldGuide.setup(B,'reaction')
    for(const r of records) delete r.state.turnLimit
    save()
  })
  await page.reload(navigation)
  assert.equal((await read()).turnLimit,6)
  assert.equal(await counter.textContent(),'Turn 1 / 6')
  assert.equal((await read()).pending.id,'bow')
  await click('report')
  await page.locator('#scrub').fill('0')
  await click('return')
  assert.equal(await page.locator('#inspector .identity h2').textContent(),'Archers')
  assert.equal(await page.locator('[data-do=fire]').isVisible(),true)
  await click('fire')
  const battle=await read()
  assert.equal(B.unit(battle,'orc').n,14)
  await click('guide')
  await page.locator('#lookup').fill('110')
  await page.waitForSelector('#article-cannon summary')
  await page.locator('#lookup').fill('stone thrower')
  await page.waitForSelector('#article-stone summary')
  assert.equal(await page.locator('#article-move').count(),0)
  await click('close')

  await click('tutorial')
  const links=page.locator('.chapters a')
  assert.equal(await links.count(),guide.chapters.length)
  await links.first().click()
  let steps=0
  for(const chapter of guide.chapters) {
    trace(chapter.id)
    await page.waitForFunction(id=>lesson?.id===id,chapter.id)
    let expected=guide.setup(B,chapter.id)
    assert.equal(await page.locator('#field .standard').count(),chapter.id==='standard'?1:0)
    if(chapter.id==='standard') {
      assert.ok(await page.locator('#field [data-id=orc] .standard').isVisible())
      const cite=page.locator('#lesson [data-do=rule-standard]')
      assert.match(await cite.textContent(),/p\. 77/)
      await cite.click()
      await page.waitForSelector('#article-standard[open]')
      await page.keyboard.press('Escape')
    }
    for(const {cmd} of chapter.steps) {
      const result=B.play(expected,cmd)
      assert.ifError(result.error)
      expected=result.state
      await page.locator('#lesson button.gold').click()
      assert.deepEqual(await read(),json(expected),chapter.id+' '+cmd.kind)
      steps++
    }
    if(chapter.id==='standard') {
      await click('report')
      const history=await page.locator('#inspector .history').textContent()
      assert.match(history,/3–3/)
      assert.match(history,/\+1 for the front-rank standard/)
      await click('backEvent')
      assert.deepEqual(await read(),json(guide.setup(B,chapter.id)))
      await click('forward')
      assert.deepEqual(await read(),json(expected))
      await click('return')
    }
    await page.locator('#lesson a.gold').click()
  }
  await page.waitForFunction(()=>!lesson)
  assert.deepEqual(await read(),battle,'Tutorial exit lost the battle')
  assert.equal(await page.locator('#field .standard').count(),0)
  await page.reload(navigation)
  assert.deepEqual(await read(),battle,'Tutorial overwrote the save')
  assert.equal(await page.evaluate(()=>completed.length),guide.chapters.length)
  trace('Separate deployments')
  async function switchTo(name,href) {
    await click('new')
    const link=page.locator('.scenario-link')
    assert.equal(await link.locator('strong').textContent(),name)
    assert.equal(await link.getAttribute('href'),href)
    await link.click()
    await page.waitForURL(new URL(href,url).href,navigation)
    assert.equal(await page.title(),'Battle Report · '+name+' · 3rd Edition')
  }
  await switchTo('Flank attack','index.html?battle=flank')
  await hotseat()
  assert.equal(await counter.textContent(),'Turn 1 / 6')
  assert.equal((await read()).scenario,'flank')
  assert.equal(await page.locator('#field .standard').count(),0)
  await click('end')
  const flank=await read()
  await switchTo('Thornford','index.html')
  assert.deepEqual(await read(),battle,'Flank deployment overwrote Thornford')
  await switchTo('Flank attack','index.html?battle=flank')
  assert.deepEqual(await read(),flank,'Lost the flank battle on return')
  await switchTo('Thornford','index.html')
  for(const width of [1024,390]) {
    trace(width)
    await page.setViewportSize({width,height:844})
    await click('tutorial')
    await links.first().click()
    await page.locator('#lesson button.gold').click()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
      'Horizontal overflow at '+width+'px')
    await page.locator('#new').click()
    await page.waitForFunction(()=>!lesson)
  }
  assert.deepEqual(errors,[])
  console.log(guide.chapters.length+' chapters, '+steps+' steps, rules, artillery, saves and mobile checks passed')
}

async function main() {
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    page.setDefaultTimeout(12000)
    page.setDefaultNavigationTimeout(Number(process.env.NAVIGATION_TIMEOUT_MS)||30000)
    if(url.protocol!=='file:') await verifyDeployment(page)
    await exercise(page)
  } finally {
    await browser.close()
  }
}
main().catch(error=>{
  console.error(error.stack.slice(0,1800))
  process.exitCode=1
})
