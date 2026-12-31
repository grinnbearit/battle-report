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
const button=(action,label,cls='',extra='')=>`<button data-do="${action}" class="${cls}" ${extra}>${label}</button>`
const tool=(action,title,glyph,cls='',extra='')=>button(action,icon(glyph),cls,`aria-label="${title}" title="${title}" ${extra}`)

const ui={
  B,P,$,table,world,field,modal,scenario,battleName,chapters,rules,home,linkFor,
  crown,insignia,sigil,badge,col,button,tool,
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
function commit(cmd) {
  if(lesson) {
    const expected=lesson.steps[last()]?.cmd
    if(!expected || Object.keys(expected).some(k=>expected[k]!=null && expected[k]!==cmd[k])) {
      notice(expected?'Try “'+lesson.steps[last()].label+'” in the chapter panel.':'Chapter complete. Choose another chapter or return to battle.')
      return
    }
  }
  const r=B.play(state(),cmd)
  if(r.error) {notice(r.error);return}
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
  if(e.target.id==='scrub') {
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
    if(reviewing() && !measure) $('button[data-do=return]').click()
    else if(reviewing()) refreshSelection()
    else select(selected)
  }
  if((e.key==='Enter'||e.key===' ') && e.target.dataset.id) {
    e.preventDefault()
    const id=e.target.dataset.id
    activate(id,B.unit(state(),id))
  }
})
document.addEventListener('click',e=>{
  const link=e.target.closest('a')
  if(lesson && link?.hash===location.hash && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    return changeLesson()
  }
  const action=e.target.closest('[data-do]')?.dataset.do
  if(!action) return
  if(action.startsWith('spell-')) return panels.chooseSpell(action.slice(6))
  if(action.startsWith('cast-')) {
    const [,spell,target,character]=action.split('-')
    const boost=Number($('#attack')?.value||0)
    modal.close()
    return commit({kind:'cast',id:selected,spell,target,character:character==='1',boost,risk:true})
  }
  if(action==='rest' || action==='defer') return commit({kind:action,id:selected})
  if(action==='augment') return commit({kind:action,id:selected,value:Number($('#defence').value)})
  if(action.startsWith('lay-')) return lay(B.unit(state(),action.slice(4)))
  if(action==='unlay') return select(selected)
  if(action==='bombard') return commit({kind:'bombard',id:selected,...aimPoint,risk:true})
  if(action==='risk-reaction') return commit({kind:'fire',id:selected,risk:true})
  if(action==='lesson-step') return commit(lesson.steps[last()].cmd)
  if(action==='tutorial') return panels.showChapters()
  if(action.startsWith('rule-')) return panels.showReference(action.slice(5))
  if(action.startsWith('record-')) return review(Number(action.slice(7)))
  if(action.startsWith('pick-')) {
    if(state().pending) return select(state().pending.id)
    return select(action.slice(5))
  }
  if(action.startsWith('command-')) {
    modal.close()
    return commit({kind:action.slice(8),id:selected})
  }
  if(action.startsWith('targetFlag-')) return commit({kind:'targetFlag',id:selected,value:Number(action.split('-')[1])})
  if(action.startsWith('positionFlag-')) {
    const target=action.slice(13)
    return commit({kind:'positionFlag',id:selected,target,value:Number($('#flag-'+target).value)})
  }
  if(action.startsWith('capture-') || action.startsWith('challenge-') || action.startsWith('join-')) {
    const [kind,target]=action.split('-')
    return commit({kind,id:selected,target})
  }
  if(action.startsWith('single-')) return panels.aim(action.slice(7),true)
  if(action.startsWith('riskhero-')) {
    modal.close()
    return commit({kind:'shoot',id:selected,target:action.slice(9),aimHero:true,risk:true})
  }
  if(action.startsWith('redirect-')) return commit({kind:'redirect',id:selected,target:action.slice(9)})
  if(action.startsWith('shoot-')) return panels.aim(action.slice(6))
  if(action.startsWith('risk-')) {
    modal.close()
    return commit({kind:'shoot',id:selected,target:action.slice(5),risk:true})
  }
  if(action.startsWith('target-')) return commit({kind:'declare',id:selected,target:action.slice(7)})
  if(action.startsWith('issue-') || action.startsWith('left-')) {
    const input=$('#amount')
    if(!input.reportValidity() || !input.value) return
    const value=Math.min(+input.value,+input.max)*(action.startsWith('left-')?-1:1)
    modal.close()
    return commit({kind:action.split('-')[1],id:selected,value})
  }
  const angle={turnL:-90,turnR:90,turnA:180}[action]
  if(angle || action.startsWith('widen') || action.startsWith('narrow')) {
    modal.close()
    return commit({kind:angle?'turn':'reform',id:selected,value:angle||Number(action.at(-1))*(action.startsWith('widen')?1:-1)})
  }
  switch(action) {
    case 'fit':board.fit();board.renderTools();break
    case 'scale':board.toggleScale();break
    case 'minus':case 'plus':board.changeZoom(action==='plus'?.25:-.25);break
    case 'terrain':board.toggleGrid();break
    case 'ruler':
      points=[]
      measure=!measure
      notice(measure?'Select two points to measure.':'')
      render()
      break
    case 'unit':case 'armies':tab=action;panels.renderAside();break
    case 'next':select(firstReady());break
    case 'decline':case 'pass':case 'accept':case 'defend':case 'refuse':
    case 'spike':case 'continue':case 'fire':case 'hold':case 'fight':case 'stand':case 'evade':case 'keep':case 'expand':case 'pursue':case 'restrain':
      commit({id:selected,kind:action});break
    case 'undo':{
      if(!canWithdraw()) return
      const id=records.pop().entry.id
      save()
      select(id)
      break
    }
    case 'end':{
      const f=state().phase===P.COMBAT && B.own(state()).find(u=>B.ready(state(),u))
      commit(f?{kind:'fight',id:f.id}:{kind:'end'})
      break
    }
    case 'move':case 'wheel':case 'options':case 'back':case 'backWheel':case 'pivot':
    case 'command':case 'face':case 'new':case 'scenario':case 'guide':panels.showDialog(action);break
    case 'try':
      if(reviewing() && !trial && !lesson && state().winner===null) panels.showDialog('try')
      break
    case 'begin-trial':
      modal.close()
      if(reviewing()) startTrial(historyIndex)
      break
    case 'computer-order':
      if(trial && !reviewing() && state().winner===null) commit(B.plan(state()))
      break
    case 'compare':if(trial) panels.showDialog('compare');break
    case 'retry-trial':leaveTrial(true);break
    case 'discard-trial':leaveTrial();break
    case 'start': {
      if(trial || lesson) return
      const books=scenario.wizards?.length?scenario.wizards.map((_,i)=>Array.from(modal.querySelectorAll('.book-'+i),f=>f.value)):null
      if(books && !books.every(B.magic.valid)) {
        $('.spellbooks').open=true
        $('.spellbooks [role=alert]').textContent='Choose three different spells for each wizard.'
        return
      }
      reset(modal.querySelector('[name=ai]:checked').value==='yes',books,$('#standards')?.checked,$('#hatred')?.checked,$('#animosity')?.checked)
      modal.close()
      break
    }
    case 'close':modal.close();break
    case 'report':modal.close();review(last(),false,state().winner!==null);break
    case 'turning-points':review(historyIndex,false,true);break
    case 'timeline':review(historyIndex);break
    case 'forward':review(historyIndex+1);break
    case 'backEvent':review(historyIndex-1);break
    case 'return':
      stopReplay()
      historyIndex=null
      refreshSelection()
      scheduleAI()
      break
    case 'play':
      if(playing) {stopReplay();panels.renderFooter();break}
      playing=true
      review(historyIndex===last()?0:historyIndex,true)
      playTimer=setInterval(()=>{
        review(historyIndex+1,true)
        if(historyIndex===last()){stopReplay();panels.renderFooter()}
      },1300)
      break
  }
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
