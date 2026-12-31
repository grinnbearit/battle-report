const {test}=require('node:test')
const assert=require('node:assert/strict')
const {existsSync,readFileSync}=require('node:fs')
const {execFileSync}=require('node:child_process')
const {join}=require('node:path')
const {rules,chapters}=require('../field-guide')
const {documents,coverage}=require('../export-rules')
const root=join(__dirname,'..')
const source=file=>readFileSync(join(root,file),'utf8')

test('published reference and coverage index match the field guide',()=>{
  for(const [file,content] of Object.entries(documents))
    assert.ok(source(file)===content,'Refresh '+file+' with node export-rules.js')
  assert.deepEqual(Object.keys(coverage).sort(),rules.map(r=>r.id).sort())
  for(const {topic} of chapters) assert.ok(Object.hasOwn(coverage,topic),topic)
  for(const [entry,suite] of Object.values(coverage)) {
    const [file,name]=entry.split('.')
    assert.match(source(file+'.js'),new RegExp('\\b(function|const) '+name+'\\b'),entry)
    assert.ok(existsSync(join(root,'tests',suite+'.test.js')),suite)
  }
})

test('phase names retain their saved IDs and side-turn order',()=>{
  const {PHASE,turnOrder}=require('../infantry')
  assert.deepEqual(PHASE,{CHARGE:0,MOVE:1,COMBAT:2,RESERVE:3,RALLY:4,SHOOT:5,MAGIC:6})
  assert.deepEqual(turnOrder,[0,1,5,2,3,6,4])
})

test('offline page loads edition, rule factories and UI views in order',()=>{
  const scripts=Array.from(source('index.html').matchAll(/<script src="([^"]+)" defer>/g),m=>m[1])
  const engine=scripts.indexOf('infantry.js'),ui=scripts.indexOf('infantry-ui.js')
  assert.ok(engine>=0 && ui>engine)
  for(const [,module] of source('infantry.js').matchAll(/require\('\.\/([\w/-]+)'\)/g))
    assert.ok(scripts.slice(0,engine).includes(module+'.js'),module)
  for(const view of ['ui-board.js','trial.js','report.js','ui-panels.js'])
    assert.ok(scripts.indexOf(view)>engine && scripts.indexOf(view)<ui,view)
  for(const script of scripts) assert.ok(existsSync(join(root,script)),script)
})

test('the header, panels and board use registered actions independent of data-do',()=>{
  const controller=source('infantry-ui.js')
  assert.doesNotMatch(controller,/dataset\.do\b|\[data-do|\.split\('-'\)/)
  const table=controller.match(/const actions=\{([\s\S]*?)^\}/m)[1]
  const names=Array.from(table.matchAll(/^  '?([\w-]+)'?:/gm),m=>m[1])
  for(const group of ['directOrders','dialogs']) {
    const list=controller.split('const '+group+'=')[1].split(']')[0]
    names.push(...Array.from(list.matchAll(/'([\w-]+)'/g),m=>m[1]))
  }
  const registered=new Set(names)
  assert.equal(registered.size,names.length,'A handler is shadowed by another action')
  for(const [tag] of source('index.html').matchAll(/<button\b[^>]*>/g)) {
    assert.ok(registered.has(tag.match(/data-act="([^"]+)"/)?.[1]),tag)
  }
  for(const file of ['ui-panels.js','ui-board.js']) {
    // Check both branches of conditional action names as well as literals.
    for(const [,arg] of source(file).matchAll(/\b(?:actButton|button|tool|order|opt)\(([^,\n]+),/g))
      for(const [,name] of arg.matchAll(/'([\w-]+)'/g))
        assert.ok(registered.has(name),file+' has no handler for '+name)
  }
  // HTML lowercases data-* names, so ActionFields keys must stay lowercase and never collide with data-act/data-do.
  const fieldBlock=source('types.js').match(/Record<TargetAction,\s*\{([^}]+)\}>\s*&\s*\{([\s\S]*?)\}\s*ActionFields/)[0]
  for(const [,obj] of fieldBlock.matchAll(/\{([^{}]+)\}/g))
    for(const [,key] of obj.matchAll(/(\w+)\??:/g)) {
      assert.match(key,/^[a-z][a-z0-9]*$/,'ActionFields key must be lowercase HTML data attribute: '+key)
      assert.ok(key!=='act' && key!=='do','ActionFields key collides with button metadata: '+key)
    }
})

test('edition config defines required tables and phase constants',()=>{
  const WFB3=require('../editions/wfb3')
  assert.equal(WFB3.id,'wfb3')
  assert.ok(Object.isFrozen(WFB3.PHASE))
  assert.deepEqual(WFB3.races.map(r=>r.id),['human','orc','dwarf'])
  assert.equal(WFB3.race('dwarf').id,'dwarf')
  assert.equal(WFB3.generals.length,2)
  assert.equal(WFB3.wizards.length,2)
  assert.equal(Object.keys(WFB3.spells).length,7)
  assert.deepEqual(Object.keys(WFB3.engines).sort(),['cannon','stone'])
  assert.equal(WFB3.width,undefined)
  assert.equal(WFB3.terrain,undefined)
  assert.equal(WFB3.sides,undefined)
  for(const key of ['sword','axe','bow','crossbow','spear','mountedSpear','lance','great'])
    assert.ok(Object.hasOwn(WFB3.weapons,key),key)
  for(const key of ['warhorse','boar'])
    assert.ok(Object.hasOwn(WFB3.mounts,key),key)
  assert.equal(typeof WFB3.testModifiers,'function')
})

test('tracked and staged files exclude local reference material',{skip:!existsSync(join(root,'.git'))},()=>{
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'})
  const paths=git('ls-files','-z').split('\0')
  const local=/(^|\/)(?:\.local|\.?rulebook|ocr|transcript)\/|\.(?:pdf|sqlite[^/]*|db(?:-\w+)?|jsonl)$|(^|\/)(?:book|Search\.command|scan|recognize\.swift|layout\.py|transcript\.md|pdf-\d{3}\.md)$/i
  assert.deepEqual(paths.filter(file=>local.test(file)),[])
  const examples=['scan.pdf','scan.PDF','ocr/page.txt','transcript/INDEX.md','transcript.md','pdf-111.md',
    'Search.command','recognize.swift','layout.py','book','scan','rulebook.sqlite3','rulebook.sqlite3-wal','pages.jsonl']
  assert.deepEqual(git('check-ignore','--no-index',...examples).trim().split('\n'),examples)
})
