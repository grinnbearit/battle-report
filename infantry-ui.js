// @ts-check
// Session state, saves, replay, tutorial lifecycle, AI scheduling and DOM input controller.
const B=Infantry, P=B.PHASE
const $=selector=>document.querySelector(selector)
const table=$('#table'),world=$('#world'),field=$('#field'),modal=$('#modal')
const scenario=B.scenarioFor(new URLSearchParams(location.search).get('battle'))
const {chapters,rules}=FieldGuide
let lesson,pausedBattle,aimPoint,trial
const home='#battle'
const linkFor=id=>'#lesson='+id
const progressKey='thornford-lessons-v1'
let completed=[]
try {completed=chapters.filter(c=>JSON.parse(localStorage.getItem(progressKey)||'[]').includes(c.id)).map(c=>c.id)} catch {}
const {saveKey:key,name:battleName}=scenario
const trials=createTrials(B),trialKey=key+'-trial-v1'
const crown='<path d="M-10-6-5-2 0-9 5-2 10-6 7 5H-7ZM-7 7H7V9H-7Z"/>'
const insignia='<svg viewBox="-12 -12 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">'+crown+'</svg>'
const sigil='<polygon points="'+star(8,4,10)+'"/>'
const badge=h=>h.wizard?insignia.replace(crown,sigil):insignia
const col=side=>side?'#8e3026':'#204e7b'
let records=[],computer=true,selected,mode,tab='unit',measure=false,points=[],historyIndex=null
let overview=false,autoTimer,noticeTimer,playing=false,playTimer
const reviewing=()=>historyIndex!==null
const last=()=>records.length-1
const current=()=>records[historyIndex??last()]
const state=()=>current().state
// Replay highlights the recorded order without changing the live selection.
const displayedUnit=()=>reviewing()?current().entry.id||firstReady():selected
const active=()=>B.unit(state(),displayedUnit())
const busy=()=>!reviewing() && computer && B.actor(state())===1 && state().winner===null
const canWithdraw=()=>!reviewing() && !busy() && !state().pending && current().entry.kind==='declare' &&
  (!trial || last()>trial.historyIndex)
const eligible=u=>!busy() && !reviewing() && B.ready(state(),u)
// data-do remains a stable selector for styles and browser checks. Only
// data-act and the separate fields below carry the action and its arguments.
const escapeAttr=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function buttonMarkup(act,fields,label,cls,extra,selector) {
  const attrs=Object.entries(fields).filter(([,v])=>v!==undefined)
    .map(([key,value])=>` data-${key}="${escapeAttr(value)}"`).join('')
  return `<button data-do="${escapeAttr(selector)}" data-act="${escapeAttr(act)}"${attrs} class="${cls}" ${extra}>${label}</button>`
}
/** @param {SimpleAction} act */
const button=(act,label,cls='',extra='')=>buttonMarkup(act,{},label,cls,extra,act)
/**
 * @template {keyof ActionFields} K
 * @param {K} act
 * @param {ActionFields[K]} fields
 * @param {string} label
 * @param {string} [cls]
 * @param {string} [extra]
 * @param {string} [selector]
 */
function actButton(act,fields,label,cls='',extra='',selector) {
  return buttonMarkup(act,fields,label,cls,extra,selector??[act,...Object.values(fields).filter(v=>v!==undefined)].join('-'))
}
/** @param {SimpleAction} action */
const tool=(action,title,glyph,cls='',extra='')=>button(action,icon(glyph),cls,`aria-label="${title}" title="${title}" ${extra}`)

/** @typedef {typeof ui} BattleUI */
const ui={
  B,P,$,table,world,field,modal,scenario,battleName,chapters,rules,home,linkFor,
  crown,insignia,sigil,badge,col,button,actButton,tool,
  state,current,last,active,reviewing,busy,eligible,
  records:()=>records,
  trial:()=>trial,
  trials,
  canWithdraw,
  historyIndex:()=>historyIndex,
  overview:()=>overview,
  selected:displayedUnit,
  mode:()=>mode,
  tab:()=>tab,
  computer:()=>computer,
  playing:()=>playing,
  measure:()=>measure,
  points:()=>points,
  lesson:()=>lesson,
  completed:()=>completed,
  aimPoint:()=>aimPoint,
  stopReplay,
  clearAuto:()=>clearTimeout(autoTimer),
  notice,
  advance,
  activate,
  commit
}
const board=createBoardUI(ui)
const panels=createPanelsUI(ui)

function clearTrialSave() {
  try {sessionStorage.removeItem(trialKey)} catch {}
}
function save() {
  if(lesson) return
  if(trial) {
    try {
      sessionStorage.setItem(trialKey,trials.pack(trial.records,trial.historyIndex,records))
    } catch {
      clearTrialSave()
      notice('Trial in memory only. Reloading will end it.')
    }
    return
  }
  try {localStorage.setItem(key,JSON.stringify({records,computer}))} catch {notice('Session only. Local save unavailable.')}
}
function reset(ai,books=B.magic.defaultBooks(scenario),standards=false,hatred=false,animosity=false) {
  clearTrialSave()
  computer=ai
  const s=B.start({seed:crypto.getRandomValues(new Uint32Array(1))[0],scenario:scenario.id,
    books,engines:!!books,rules:{standards,hatred,animosity}})
  records=[{state:s,entry:{kind:'start',events:[],message:scenario.deployment+(s.animosity?' Orc animosity is in play.':'')+(s.hatred?' Dwarf hatred is in play.':'')+(s.standards?' Four front-rank standards are in play.':'')}},
    {state:s,entry:{kind:'end',events:[],message:scenario.opening}}]
  stopReplay()
  historyIndex=null
  tab='unit'
  measure=false
  points=[]
  board.fit()
  select(firstReady())
  save()
}
function select(id) {
  selected=id
  aimPoint=null
  mode=['declare','move','fight','move',null,'shoot'][state().phase]
  tab='unit'
  refreshSelection()
}
function refreshSelection() {
  measure=false
  points=[]
  notice('')
  render()
}
function firstReady() {
  if(state().pending) return state().pending.id
  if(state().phase===P.MAGIC && B.magic.caster(state())) return B.magic.caster(state()).id
  const own=B.own(state())
  return (own.find(u=>B.ready(state(),u))||own[0]||B.live(state())[0]||state().units[0])?.id
}
function notice(msg,ms=2300) {
  clearTimeout(noticeTimer)
  $('#notice').textContent=msg
  if(msg && ms) noticeTimer=setTimeout(()=>notice(''),ms)
}
function lay(p) {
  const result=B.artillery.aim(state(),active(),p)
  if(result.error) {notice(result.error);return}
  aimPoint={x:p.x,y:p.y}
  notice('')
  render()
}
function render() {
  board.renderTools()
  board.renderField()
  panels.renderAside()
  panels.renderFooter()
}
function stopReplay() {playing=false;clearInterval(playTimer)}
function review(i,auto=false,summary=false) {
  overview=summary
  clearTimeout(autoTimer)
  if(!reviewing()) board.fit()
  if(!auto) stopReplay()
  historyIndex=Math.max(0,Math.min(last(),i))
  measure=false
  notice('')
  render()
  if(!auto) {
    $('aside').scrollTop=0
    const head=$('.history'),top=head.getBoundingClientRect().top
    if(top<0 || top>innerHeight/2) head.scrollIntoView({block:'start'})
  }
}
// Trials and tutorials pause the live controls as well as the saved position.
function captureSession() {
  return {records,computer,selected,mode,tab,aimPoint,historyIndex,overview,grid:board.getGrid()}
}
function restoreSession(session) {
  ({records,computer,selected,mode,tab,aimPoint,historyIndex,overview}=session)
  board.setGrid(session.grid)
}
function startTrial(index,branch=trials.fork(records,index)) {
  if(!branch || trial || lesson) return
  clearTimeout(autoTimer)
  stopReplay()
  trial={...captureSession(),historyIndex:index,overview:false}
  records=branch
  computer=false
  historyIndex=null
  overview=false
  board.fit()
  select(firstReady())
  $('aside').scrollTop=0
  window.scrollTo(0,0)
  save()
}
function leaveTrial(retry=false) {
  if(!trial) return
  modal.close()
  stopReplay()
  clearTrialSave()
  restoreSession(trial)
  trial=null
  if(retry) return startTrial(historyIndex)
  board.fit()
  review(historyIndex)
}
/** @param {Command} cmd */
function commit(cmd) {
  if(lesson) {
    const expected=lesson.steps[last()]?.cmd
    if(!expected || Object.keys(expected).some(k=>expected[k]!=null && expected[k]!==cmd[k])) {
      notice(expected?'Try “'+lesson.steps[last()].label+'” in the chapter panel.':'Chapter complete. Choose another chapter or return to battle.')
      return
    }
  }
  const r=B.play(state(),cmd)
  if('error' in r) {notice(r.error);return}
  records.push(r)
  if(lesson && last()===lesson.steps.length && !completed.includes(lesson.id)) {
    completed.push(lesson.id)
    try {localStorage.setItem(progressKey,JSON.stringify(completed))} catch {}
  }
  save()
  const chosen=B.unit(state(),cmd.id)
  if(cmd.kind==='leave') select(B.unit(records.at(-2).state,cmd.id).hero.id)
  else if(cmd.kind==='join') select(cmd.target)
  else if(lesson) select(lesson.steps[last()]?.cmd.id||state().pending?.id||cmd.id||firstReady())
  else if(['shoot','bombard'].includes(cmd.kind) && state().phase===P.SHOOT && !state().pending && chosen?.n) select(cmd.id)
  else select(!state().pending && B.ready(state(),chosen)?chosen.id:firstReady())
  if(!lesson && state().winner!==null) panels.showDialog('result')
  else if(cmd.kind!=='end' || r.entry.notes.length) notice(r.entry.message, busy()?950:3300)
  scheduleAI()
}
function scheduleAI() {
  clearTimeout(autoTimer)
  if(!busy() || modal.open) return
  autoTimer=setTimeout(()=>{
    if(busy() && !modal.open) commit(B.plan(state()))
  },state().phase===P.COMBAT?1300:750)
}
function advance(p) {
  const u=active()
  if(!eligible(u) || state().pending || ![P.MOVE,P.RESERVE].includes(state().phase)) return
  const value=Math.min(B.remaining(u),B.proj(u,p,u.a))
  if(value<.01) return notice('Advance straight ahead, or choose a manoeuvre.')
  commit({kind:'move',id:u.id,value})
}
function activate(id,p) {
  if(measure) {
    if(points.length===2) points=[]
    points.push(p)
    board.preview()
    return
  }
  if(reviewing()||busy()||state().pending) return
  if(!lesson && active()?.engine && state().phase===P.SHOOT && eligible(active()) &&
      (!id || B.unit(state(),id).side!==state().side || aimPoint)) return lay(p)
  if(!id) {advance(p);return}
  const u=active(),s=state()
  if(u.solo && B.joinPath(s,u,B.unit(s,id))) return commit({kind:'join',id:selected,target:id})
  if(s.phase===P.SHOOT && eligible(u) && B.shots(s,u,B.unit(s,id)).length) return panels.aim(id)
  if(s.phase===P.CHARGE && eligible(u) && B.targets(s,u).some(v=>v.id===id)) {
    commit({kind:'declare',id:selected,target:id})
  } else select(id)
}

board.bindBoard()
document.addEventListener('input',e=>{
  if(e.target instanceof HTMLInputElement && e.target.id==='scrub') {
    stopReplay()
    overview=false
    historyIndex=Number(e.target.value)
    panels.renderAside()
    board.renderField()
    panels.updatePlayback()
  }
})
document.addEventListener('keydown',e=>{
  if(modal.open) return
  if(e.key==='Escape'){
    if(reviewing() && !measure) $('button[data-act=return]').click()
    else if(reviewing()) refreshSelection()
    else select(selected)
  }
  if((e.key==='Enter'||e.key===' ') && e.target instanceof Element && e.target.hasAttribute('data-id')) {
    e.preventDefault()
    const id=e.target.getAttribute('data-id')
    activate(id,B.unit(state(),id))
  }
})
const directOrders=/** @type {const} */ (['rest','defer','decline','pass','accept','defend','refuse',
  'spike','continue','fire','hold','fight','stand','evade','keep','expand','pursue','restrain'])
const dialogs=/** @type {const} */ (['move','wheel','options','back','backWheel','pivot','command','face','new','scenario','guide'])
/**
 * @typedef {typeof directOrders[number] | typeof dialogs[number] | Exclude<keyof typeof actions,keyof ActionFields>} SimpleAction
 * @typedef {(data: DOMStringMap) => void} ActionHandler
 * @typedef {{[K in keyof ActionFields]: (data: {[F in keyof ActionFields[K]]: string}) => void}} FieldHandlers
 */
/** @satisfies {FieldHandlers & Record<string,ActionHandler>} */
const actions={
  spell:d=>{panels.chooseSpell(d.spell)},
  cast:d=>{
    const boost=Number($('#attack')?.value||0)
    modal.close()
    commit({kind:'cast',id:selected,spell:d.spell,target:d.target,character:d.character==='1',boost,risk:true})
  },
  augment:()=>commit({kind:'augment',id:selected,value:Number($('#defence').value)}),
  lay:d=>lay(B.unit(state(),d.target)),
  unlay:()=>select(selected),
  bombard:()=>commit({kind:'bombard',id:selected,...aimPoint,risk:true}),
  'risk-reaction':()=>commit({kind:'fire',id:selected,risk:true}),
  'lesson-step':()=>commit(lesson.steps[last()].cmd),
  tutorial:()=>{panels.showChapters()},
  rule:d=>{panels.showReference(d.topic)},
  record:d=>review(Number(d.index)),
  pick:d=>select(state().pending?state().pending.id:d.target),
  commandOrder:d=>{modal.close();commit({kind:d.order,id:selected})},
  targetFlag:d=>commit({kind:'targetFlag',id:selected,value:Number(d.value)}),
  positionFlag:d=>{
    const input=document.getElementById('flag-'+d.target)
    if(input instanceof HTMLSelectElement) commit({kind:'positionFlag',id:selected,target:d.target,value:Number(input.value)})
  },
  capture:d=>commit({kind:'capture',id:selected,target:d.target}),
  challenge:d=>commit({kind:'challenge',id:selected,target:d.target}),
  join:d=>commit({kind:'join',id:selected,target:d.target}),
  single:d=>{panels.aim(d.target,true)},
  riskhero:d=>{modal.close();commit({kind:'shoot',id:selected,target:d.target,aimHero:true,risk:true})},
  redirect:d=>commit({kind:'redirect',id:selected,target:d.target}),
  shoot:d=>{panels.aim(d.target)},
  risk:d=>{modal.close();commit({kind:'shoot',id:selected,target:d.target,risk:true})},
  target:d=>commit({kind:'declare',id:selected,target:d.target}),
  issue:d=>{
    const input=$('#amount')
    if(!input.reportValidity() || !input.value) return
    const value=Math.min(+input.value,+input.max)*(d.dir==='left'?-1:1)
    modal.close()
    commit({kind:d.order,id:selected,value})
  },
  manoeuvreOption:d=>{
    modal.close()
    commit({kind:d.order,id:selected,value:Number(d.value)})
  },
  fit:()=>{board.fit();board.renderTools()},
  scale:()=>{board.toggleScale()},
  minus:()=>{board.changeZoom(-.25)},
  plus:()=>{board.changeZoom(.25)},
  terrain:()=>{board.toggleGrid()},
  ruler:()=>{
    points=[]
    measure=!measure
    notice(measure?'Select two points to measure.':'')
    render()
  },
  unit:()=>{tab='unit';panels.renderAside()},
  armies:()=>{tab='armies';panels.renderAside()},
  next:()=>select(firstReady()),
  undo:()=>{
    if(!canWithdraw()) return
    const id=records.pop().entry.id
    save()
    select(id)
  },
  end:()=>{
    const f=state().phase===P.COMBAT && B.own(state()).find(u=>B.ready(state(),u))
    commit(f?{kind:'fight',id:f.id}:{kind:'end'})
  },
  try:()=>{if(reviewing() && !trial && !lesson && state().winner===null) panels.showDialog('try')},
  'begin-trial':()=>{modal.close();if(reviewing()) startTrial(historyIndex)},
  'computer-order':()=>{if(trial && !reviewing() && state().winner===null) commit(B.plan(state()))},
  compare:()=>{if(trial) panels.showDialog('compare')},
  'retry-trial':()=>leaveTrial(true),
  'discard-trial':()=>leaveTrial(),
  start:()=>{
    if(trial || lesson) return
    const books=scenario.wizards?.length?scenario.wizards.map((_,i)=>Array.from(modal.querySelectorAll('.book-'+i),f=>f.value)):null
    if(books && !books.every(B.magic.valid)) {
      $('.spellbooks').open=true
      $('.spellbooks [role=alert]').textContent='Choose three different spells for each wizard.'
      return
    }
    reset(modal.querySelector('[name=ai]:checked').value==='yes',books,$('#standards')?.checked,$('#hatred')?.checked,$('#animosity')?.checked)
    modal.close()
  },
  close:()=>modal.close(),
  report:()=>{modal.close();review(last(),false,state().winner!==null)},
  'turning-points':()=>review(historyIndex,false,true),
  timeline:()=>review(historyIndex),
  forward:()=>review(historyIndex+1),
  backEvent:()=>review(historyIndex-1),
  return:()=>{
    stopReplay()
    historyIndex=null
    refreshSelection()
    scheduleAI()
  },
  play:()=>{
    if(playing) {stopReplay();panels.renderFooter();return}
    playing=true
    review(historyIndex===last()?0:historyIndex,true)
    playTimer=setInterval(()=>{
      review(historyIndex+1,true)
      if(historyIndex===last()){stopReplay();panels.renderFooter()}
    },1300)
  }
}

/** @type {Record<string,ActionHandler>} */
const handlers={...actions}
for(const kind of directOrders) handlers[kind]=()=>commit({id:selected,kind})
for(const name of dialogs) handlers[name]=()=>panels.showDialog(name)

document.addEventListener('click',e=>{
  if(!(e.target instanceof Element)) return
  const link=e.target.closest('a')
  if(lesson && link?.hash===location.hash && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    return changeLesson()
  }
  const el=e.target.closest('[data-act]')
  if(!(el instanceof HTMLButtonElement) || el.disabled) return
  const {act}=el.dataset
  if(Object.hasOwn(handlers,act)) handlers[act](el.dataset)
})
modal.addEventListener('close',scheduleAI)
$('#crest').innerHTML=crest
$('#guide').innerHTML=icon('book')+'Rules'
$('#tutorial').innerHTML=icon('play',17)+'Tutorial'
$('#new').innerHTML=icon('reset',17)+'New battle'
$('#scenario').innerHTML=battleName+' · 3rd Edition '+icon('info',16)
document.title='Battle Report · '+battleName+' · 3rd Edition'
$('#compass').innerHTML=compass()
$('#guide').setAttribute('aria-label','Rules reference')
$('#new').setAttribute('aria-label','New battle')

// Keep the live battle in memory even when local storage is unavailable.
function changeLesson() {
  const chapter=chapters.find(c=>location.hash===linkFor(c.id))
  if(!chapter && !lesson) return
  if(modal.open) modal.close()
  clearTimeout(autoTimer)
  stopReplay()
  if(!lesson) pausedBattle={...captureSession(),trial,
    button:$('#new').outerHTML,scenario:$('#scenario').innerHTML}
  trial=null
  lesson=chapter
  document.body.classList.toggle('learning',!!lesson)
  historyIndex=null
  board.setGrid(false)
  board.fit()
  if(lesson) {
    computer=false
    $('#new').outerHTML='<a id="new" href="'+home+'" aria-label="Exit tutorial">'+icon('prev',17)+'Exit tutorial</a>'
    $('#scenario').textContent='Field school · Chapter '+(chapters.indexOf(lesson)+1)
    const s=FieldGuide.setup(B,lesson.id)
    records=[{state:s,entry:{kind:'start',events:[],message:lesson.summary}}]
    select(lesson.steps[0].cmd.id??firstReady())
  } else {
    restoreSession(pausedBattle)
    trial=pausedBattle.trial
    $('#new').outerHTML=pausedBattle.button
    $('#scenario').innerHTML=pausedBattle.scenario
    refreshSelection()
    pausedBattle=null
    scheduleAI()
  }
  $('aside').scrollTop=0
  window.scrollTo(0,0)
}
window.addEventListener('hashchange',changeLesson)
try {
  const saved=JSON.parse(localStorage.getItem(key))
  if(!saved?.records.length) reset(true)
  else {
    records=saved.records
    for(const r of records) B.upgrade(r.state)
    computer=saved.computer
    select(firstReady())
  }
} catch {reset(true)}

// A bad or unavailable tab save must never reset the original battle.
try {
  const saved=trials.resume(records,sessionStorage.getItem(trialKey))
  if(saved) startTrial(saved.index,saved.records)
  else clearTrialSave()
} catch {
  clearTrialSave()
  if(trial) {
    restoreSession(trial)
    trial=null
    historyIndex=null
    refreshSelection()
  }
}
scheduleAI()

changeLesson()
