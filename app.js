const B=Battle
const $=selector=>document.querySelector(selector)
const table=$('#table'),world=$('#world'),field=$('#field'),modal=$('#modal')
const key='thornford-v1'
const phaseIcons=['steps','shoot','fight','army']
const orderIcons={move:'steps',turn:'turn',charge:'charge',hold:'hold',shoot:'shoot',fight:'fight',end:'army',start:'log'}
const col=side=>side?'#8e3026':'#204e7b'
const coord=u=>[u.x*25,u.y*25]
const statNames={m:'Movement in inches',ws:'Weapon skill',bs:'Bow skill',str:'Strength',t:'Toughness',save:'Armour save',ld:'Leadership'}
let records=[],computer=true,selected,mode,tab='unit',grid=false,measure=false,points=[],historyIndex=null
let zoom=1,pan={x:0,y:0},drag=null,autoTimer,noticeTimer,playing=false,playTimer,trueScale=false
const reviewing=()=>historyIndex!==null
const last=()=>records.length-1
const current=()=>records[historyIndex??last()]
const state=()=>current().state
const active=()=>B.unit(state(),selected)
const busy=()=>!reviewing() && computer && state().side===1 && state().winner===null
const eligible=u=>!busy() && !reviewing() && B.ready(state(),u)
const button=(action,label,cls='',extra='')=>`<button data-do="${action}" class="${cls}" ${extra}>${label}</button>`
const tool=(action,title,glyph,cls='',extra='')=>button(action,icon(glyph),cls,`aria-label="${title}" title="${title}" ${extra}`)
function save() {
  try {localStorage.setItem(key,JSON.stringify({records,computer}))} catch {notice('Session only. Local save unavailable.')}
}
function reset(ai) {
  computer=ai
  const state=B.start(crypto.getRandomValues(new Uint32Array(1))[0])
  records=[{state,entry:{kind:'start',message:'The armies deploy at Thornford.'}},
    {state,entry:{kind:'end',message:'Alderheim takes the first turn.'}}]
  stopReplay()
  historyIndex=null
  tab='unit'
  measure=false
  points=[]
  fit()
  select('guard')
  save()
}
function select(id) {
  selected=id
  mode=['move','shoot','fight',null][state().phase]
  tab='unit'
  measure=false
  points=[]
  notice('')
  render()
}
function firstReady() {
  const own=B.friendlies(state())
  return (own.find(u=>B.ready(state(),u))||own[0]||B.live(state())[0])?.id
}
function notice(msg,ms=2300) {
  clearTimeout(noticeTimer)
  $('#notice').textContent=msg
  if(msg && ms) noticeTimer=setTimeout(()=>notice(''),ms)
}
function fit() {zoom=1;pan={x:0,y:0};sizeBoard()}
function sizeBoard() {
  const w=table.clientWidth,h=table.clientHeight
  const width=trueScale?Math.min(w,h*1.5):Math.max(w,h*1.18)
  const height=trueScale?width/1.5:Math.max(h,w/1.94)
  const clamp=(n,d)=>Math.sign(n)*Math.min(Math.abs(n),Math.max(0,d/2))
  pan.x=clamp(pan.x,width*zoom-w)
  pan.y=clamp(pan.y,height*zoom-h)
  world.style.width=width+'px'
  world.style.height=height+'px'
  world.style.transform=`translate(${(w-width*zoom)/2+pan.x}px,${(h-height*zoom)/2+pan.y}px) scale(${zoom})`
  $('#scale div').style.width=width*zoom/8+'px'
}
function changeZoom(step,x=0,y=0) {
  const original=zoom
  zoom=Math.min(3,Math.max(1,zoom+step))
  pan={x:x+(pan.x-x)*zoom/original,y:y+(pan.y-y)*zoom/original}
  sizeBoard()
  renderTools()
}
function renderTools() {
  $('#tools').innerHTML=`<div class="cluster">${tool('minus','Zoom out','minus','',zoom<=1?'disabled':'')}
    ${button('fit',Math.round(zoom*100)+'%','','id="zoom" title="Reset view"')}
    ${tool('plus','Zoom in','plus','',zoom>=3?'disabled':'')}${tool('scale','Fit field at equal scale','fit',trueScale?'on':'','aria-pressed="'+trueScale+'"')}</div>
    <div class="cluster">${tool('ruler','Measure distance','ruler',measure?'on':'','aria-pressed="'+measure+'"')}
    ${tool('grid','Toggle 1″ grid','grid',grid?'on':'','aria-pressed="'+grid+'"')}</div>`
  $('#undo').innerHTML=!reviewing() && !busy() && state().winner===null && last()>1 && ['hold','charge','move','turn'].includes(current().entry.kind) ?
    button('undo',icon('undo',17)+'Undo'):''
}
// Reserve space for names outside the rotated bases, including after a charge.
function labelPositions(units) {
  const bases=units.map(u=>{
    const [x,y]=coord(u),c=Math.abs(Math.cos(u.a*Math.PI/180)),s=Math.abs(Math.sin(u.a*Math.PI/180))
    return {x,y,w:(u.w*c+u.h*s)*12.5,h:(u.h*c+u.w*s)*12.5}
  })
  const occupied=[...bases]
  return units.map((u,i)=>{
    const {x,y,w,h}=bases[i],r=u.name.length*5.2+5
    const side=u.side?-1:1
    const options=[]
    for(const dy of [side*(h+22),-side*(h+33)]) {
      for(const dx of [0,-w*.6,w*.6]) options.push([dx,dy])
    }
    options.push([w+r+12,0],[-w-r-12,0])
    const [dx,dy]=options.find(([a,b])=>x+a-r>=0 && x+a+r<=1200 && y+b>=12 && y+b<=788 &&
      !occupied.some(t=>Math.abs(x+a-t.x)<t.w+r+3 && Math.abs(y+b-t.y)<t.h+14)) ||
      [0,y<400?h+23:-h-23]
    occupied.push({x:x+dx,y:y+dy,w:r,h:11})
    return {dx,dy}
  })
}
function piece(u,{dx,dy}) {
  const [x,y]=coord(u),w=u.w*25,h=u.h*25,sw=w/u.files,sh=h/u.rows
  const sel=selected===u.id && !measure
  const marked=!reviewing() && !measure && ['shoot','fight','charge'].includes(mode) &&
    eligible(active()) && B.targets(state(),active()).includes(u)
  let counters=''
  for(let i=0;i<u.max;i++) {
    const row=Math.floor(i/u.files),n=Math.min(u.files,u.n-row*u.files)
    if(i>=u.n) break
    const cx=(i%u.files+(u.files-n)/2+.5)*sw-w/2,cy=(row+.5)*sh-h/2
    counters+=`<g transform="translate(${cx} ${cy})">
      <rect x="${-sw/2+1}" y="${-sh/2+1}" width="${sw-2}" height="${sh-2}" fill="url(#${u.side?'red':'blue'})" stroke="${u.side?'#efaa78':'#9ac4e3'}" stroke-opacity=".48" stroke-width=".95"/>
      <g transform="rotate(${u.side?180:0}) scale(${sw/24})" color="#fff4d4" fill="#fff4d4">${devices[u.weapon]}</g></g>`
  }
  const outline=sel?'#ffda6f':'#ffefe4'
  const rect=(d)=>`x="${-w/2-d}" y="${-h/2-d}" width="${w+2*d}" height="${h+2*d}"`
  return `<g data-id="${u.id}" tabindex="0" class="piece" role="button" aria-label="${u.name}, ${u.n} models" transform="translate(${x} ${y})">
    <g transform="rotate(${u.a})">
      <rect ${rect(3)} transform="translate(2 4)" fill="#271806" opacity=".52" filter="url(#shadow)"/>
      ${sel||marked?`<rect ${rect(9)} fill="none" stroke="${marked?'#982211':'#583615'}" stroke-width="5"/>
      <rect ${rect(9)} fill="none" stroke="${outline}" stroke-width="3" ${marked?'stroke-dasharray="7 4"':''}/>`:''}
      <rect class="base" ${rect(2)} rx="1" fill="${u.side?'#511915':'#0e2033'}" stroke="#261c14" stroke-width="2"/>
      ${counters}
      <path d="M-11 ${-h/2-5}l11 -13 11 13Z" fill="${sel?'#ffda6f':col(u.side)}" stroke="${sel?'#432f12':'#fff2cd'}" stroke-width="1.8"/>
    </g>
    <text class="unitname" x="${dx}" y="${dy+6}">${u.name}</text>
    ${u.moved && state().phase===0 ? `<circle cx="${w/2}" cy="${-h/2}" r="12" fill="#273e32" stroke="#fbeabc" stroke-width="2"/><path d="m${w/2-6} ${-h/2} 4 5 8-10" stroke="white" stroke-width="3" fill="none"/>`:''}
  </g>`
}
function overlay(u) {
  if(measure || !eligible(u)) return ''
  const [x,y]=coord(u),r=(mode==='move'?u.m:mode==='turn'?3.8:mode==='shoot'?u.range:u.m*2)*25
  if(mode==='fight') return ''
  const c=mode==='charge'?'#902e23':col(u.side)
  const start=mode==='shoot'?90:60
  const dx=r*Math.sin(start*Math.PI/180),dy=r*Math.cos(start*Math.PI/180)
  return `<g transform="translate(${x} ${y}) rotate(${u.a})" pointer-events="none" fill="${c}" fill-opacity=".12" stroke="${c}" stroke-width="2.4" stroke-dasharray="8 6">
    ${mode==='turn'?`<circle r="${r}"/>`:`<path d="M0 0 L${-dx} ${-dy}A${r} ${r} 0 0 1 ${dx} ${-dy}Z"/>`}
    ${mode==='move'?`<text transform="translate(0 ${-r-10}) rotate(${-u.a})" class="unitname" fill-opacity="1" stroke-dasharray="none">${u.m}″</text>`:''}
  </g>`
}
function line(points,color,arrow=false) {
  const [x,y,x2,y2]=points.map(n=>n*25)
  return `<path d="M${x} ${y}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${arrow?6:3}" stroke-dasharray="${arrow?'12 5':'6 4'}" marker-end="url(#head)" />`
}
function renderField() {
  const s=state(),entry=current().entry
  const units=B.live(s).sort((a,b)=>(a.id===selected)-(b.id===selected))
  const labels=labelPositions(units)
  field.innerHTML=`<defs>
    <pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M0 25V0H25" fill="none" stroke="#4e3a21" stroke-width="1.5" opacity=".43"/></pattern>
    <linearGradient id="blue" x2="0" y2="1"><stop stop-color="#396796"/><stop offset="1" stop-color="#16395e"/></linearGradient>
    <linearGradient id="red" x2="0" y2="1"><stop stop-color="#b64232"/><stop offset="1" stop-color="#81231f"/></linearGradient>
    <filter id="shadow" x="-25%" y="-30%" width="150%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
    <marker id="head" markerWidth="5" markerHeight="5" refX="4" refY="2" orient="auto"><path d="m0 0 4 2-4 2Z" fill="#29221a"/></marker></defs>
    ${grid?'<rect width="1200" height="800" fill="url(#grid)"/>'+B.terrain.map(t=>`<rect x="${(t.x-t.w/2)*25}" y="${(t.y-t.h/2)*25}" width="${t.w*25}" height="${t.h*25}" fill="#42352033" stroke="#4a3b2677" stroke-dasharray="5 4"/>`).join(''):''}
    ${overlay(active())}
    ${units.map((u,i)=>piece(u,labels[i])).join('')}
    ${reviewing() && entry.arrow?line(entry.arrow,'#f7e7b5',true):''}
    <g id="preview" pointer-events="none"></g>`
  if(measure) preview()
}
function preview(p) {
  const g=$('#preview'),u=active(),s=state()
  g.innerHTML=''
  if(measure) {
    const [a,b=p]=points
    if(!a) return
    g.innerHTML=`<circle cx="${a.x*25}" cy="${a.y*25}" r="5" fill="#271f17"/>`
    if(b) g.innerHTML+=line([a.x,a.y,b.x,b.y],'#271f17')+
      `<text class="unitname" x="${(a.x+b.x)*12.5}" y="${(a.y+b.y)*12.5-12}">${B.dist(a,b).toFixed(1)}″</text>`
    return
  }
  if(!p || !eligible(u) || !['move','turn'].includes(mode)) return
  const turn=mode==='turn',a=turn?B.bearing(u,p):u.a
  if(!turn && B.dist(u,p)>u.m+.01 && !drag || B.dist(u,p)<.05) return
  const err=turn?B.pivotError(s,u,a):B.moveError(s,u,p)
  const c=err?'#942717':col(u.side)
  const [x,y]=coord(turn?u:p)
  g.innerHTML=(turn?'':line([u.x,u.y,p.x,p.y],c))+
    `<g transform="translate(${x} ${y}) rotate(${a})" fill="${c}" stroke="${c}" stroke-width="3">
    <rect x="${-u.w*12.5}" y="${-u.h*12.5}" width="${u.w*25}" height="${u.h*25}" fill-opacity=".23" stroke-dasharray="6 3"/>
    <path d="M-10 ${-u.h*12.5-4}l10-14 10 14Z"/></g>
    <text class="unitname" x="${x}" y="${y-(turn?96:10)}">${err?'Blocked':turn?Math.round((a+360)%360)+'°':B.dist(u,p).toFixed(1)+'″'}</text>`
}
function portrait(u) {
  return `<div class="portrait" style="background-position:${u.portrait%4*100/3}% ${u.side*100}%"></div>`
}
function faction(side) {
  return `<div class="faction ${side?'red':''}">${icon('army',15)}${B.sides[side]}</div>`
}
function roster() {
  const s=state()
  return B.sides.map((name,i)=>`<div class="roster">${faction(i)}
    ${s.units.filter(u=>u.side===i).map(u=>button('pick-'+u.id,
      portrait(u)+u.name+`<span class="spacer">${u.foe?'Melee':B.ready(s,u)?'Ready':''}</span><small>${u.n}/${u.max}</small>`,'row',u.n?'':'disabled')).join('')}</div>`).join('')
}
function orders(u) {
  const s=state(),own=u.side===s.side
  const order=(k,label,disabled=false)=>button(k,icon(orderIcons[k])+label,'paperbtn '+(mode===k && !measure?'active':''),disabled?'disabled':'')
  let hint='',actions=''
  if(measure) hint=points.length===2?'Select a new start point or press Esc to finish.':'Select two points on the field to measure.'
  if(s.winner!==null) {
    actions=button('report',icon('log')+'View report','paperbtn')+button('new','New battle','paperbtn')
    hint=resultText()
  } else if(busy()) hint='The Red Fang commander is giving orders.'
  else if(!own) {
    hint='Enemy formation. Select a friendly unit to give orders.'
    actions=button('next','Your units '+icon('next'),'paperbtn')
  } else if(eligible(u)) {
    if(s.phase===0) {
      actions=order('move','Move')+order('turn','Turn')+order('charge','Charge')+order('hold','Hold')
    hint||={move:'Click inside the arc or drag the unit up to '+u.m+'″.',turn:'Click the field to face that direction. Turning uses this move.',
        charge:B.targets(s,u).length?'Click a highlighted enemy to charge.':'No clear charge within '+u.m*2+'″. Choose another order.'}[mode]
    } else if(s.phase===1) {
      actions=order('shoot','Shoot')
      hint||='Choose a highlighted target within '+u.range+'″.'
    } else {
      actions=order('fight','Fight')
      hint||='Resolve combat against '+B.unit(s,u.foe).name+'.'
    }
  } else {
    const next=B.friendlies(s).find(v=>B.ready(s,v))
    if(next) actions=button('next','Next unit '+icon('next'),'paperbtn')
    hint||=[u.foe?'In melee. Resolve this fight during combat.':'Movement complete for this formation.',
      u.acted?'This unit has fired.':!u.range?'This unit has no ranged weapons.':'No clear target in range.',
      u.acted?'Melee resolved.':'This formation is out of combat.',
      'Morale tests resolved. End the turn to pass command.'][s.phase]
    if(!next && s.phase<3) hint='No orders remaining. End '+B.phases[s.phase].toLowerCase()+' to continue.'
  }
  return `<div class="orders"><div class="label">Orders</div>${actions?'<div class="buttons">'+actions+'</div>':''}<p class="hint">${hint}</p></div>`
}
function entryTitle(s) { return 'Turn '+s.turn+' · '+B.phases[s.phase] }
function logLine(record,i) {
  const {entry,state:s}=record
  const glyph=entry.rolls?.length?'dice':orderIcons[entry.kind]
  return button('record-'+i,icon(glyph,17)+`<span>${entry.kind==='end'?'<span class="eyebrow">'+entryTitle(s)+'</span>':''}${entry.message}</span>`,'log-entry'+(historyIndex===i?' now':''))
}
function dice(rolls=[]) {
  return rolls.map(r=>`<div class="roll"><strong>${r.name} ${r.threshold?r.threshold+'+':''}</strong>
    ${r.rolls.map(n=>`<i class="${n>=r.threshold?'pass':''}">${n}</i>`).join('')}</div>`).join('')
}
function report() {
  const r=current()
  return `<div class="history"><div class="eyebrow">Battle report · ${historyIndex+1} of ${records.length}</div>
    <h2>${entryTitle(r.state)}</h2>${faction(r.state.side)}<p>${r.entry.message}</p>
    <div>${dice(r.entry.rolls)}</div><div class="label">Timeline</div>
    <div id="timeline">${records.map(logLine).join('')}</div>
    </div>`
}
function renderAside() {
  const u=active()
  $('#tabs').style.display=$('#log').style.display=reviewing()?'none':''
  $('#tabs').innerHTML=button('unit',icon('shield')+'Unit details',tab==='unit'?'selected':'')+
    button('armies',icon('army')+'Armies',tab==='armies'?'selected':'')
  if(reviewing()) {
    $('#inspector').innerHTML=report()
    const t=$('#timeline')
    t.scrollTop=t.querySelector('.now').offsetTop-t.firstElementChild.offsetTop-t.clientHeight/2
    return
  }
  const stats=Object.keys(statNames).map((k,i)=>`<div class="stat" title="${statNames[k]}">
    <span>${['M','WS','BS','S','T','Sv','Ld'][i]}</span>${u[k]||'–'}${k==='save'?'+':k==='m'?'″':''}</div>`).join('')
  $('#inspector').innerHTML=tab==='armies'?roster():`
    <div class="identity">${portrait(u)}<div>${faction(u.side)}
      <h2>${u.name}</h2><div class="subtitle">${u.type} &nbsp;·&nbsp; ${u.n}/${u.max} models</div></div></div>
    <div class="stats">${stats}</div>
    <div class="gear">${icon(u.range?'shoot':'sword',17)}${u.gear}</div>
    ${orders(u)}`
  $('#log').innerHTML=`<h3>${icon('log',22)} Battle log<span class="spacer"></span>${tool('report','Open battle report','expand')}</h3>
    <div class="entries">${records.map(logLine).reverse().join('')}</div>`
}
function resultText() {
  const s=state()
  return (s.winner===2?'Draw':B.sides[s.winner]+' victory')+' · '+B.score(s).join(' – ')
}
function renderFooter() {
  const s=state()
  if(reviewing()) {
    $('footer').innerHTML=`${tool('back','Previous event','prev','replay-btn',historyIndex?'':'disabled')}
      ${tool('play',playing?'Pause':'Play',playing?'pause':'play','replay-btn')}
      ${tool('forward','Next event','next','replay-btn',historyIndex<last()?'':'disabled')}
      <input type="range" min="0" max="${last()}" value="${historyIndex}" id="scrub" aria-label="Battle timeline">
      ${button('return','Return to battle','gold')}`
    return
  }
  $('footer').innerHTML=`<div class="turn">${banner(s.side)}<div><div class="eyebrow">Turn ${s.turn} / 6</div>
    <h2>${B.sides[s.side]}</h2></div></div>
    <div class="phases">${s.winner!==null?'<h2>'+resultText()+'</h2>':B.phases.map((p,i)=>`<div class="phase ${s.phase===i?'current':''}">
    ${icon(i<s.phase?'check':phaseIcons[i],22)}${p}</div>`).join('<i></i>')}</div>
    ${s.winner!==null?button('report','Battle report '+icon('log'),'gold'):button('end',busy()?'Enemy turn':(s.phase===3?'End turn':'End '+B.phases[s.phase].toLowerCase())+icon('next',21),'gold',busy()?'disabled':'')}`
}
function render() {
  renderTools()
  renderField()
  renderAside()
  renderFooter()
}
function commit(cmd) {
  const r=B.play(state(),cmd)
  if(r.error) {notice(r.error);return false}
  records.push(r)
  save()
  select(cmd.kind==='end'?firstReady():cmd.id)
  if(r.state.winner!==null) showDialog('result')
  else if(r.entry.rolls.length || busy()) notice(r.entry.message, busy()?800:3200)
  return true
}
function scheduleAI() {
  clearTimeout(autoTimer)
  if(!busy() || modal.open) return
  autoTimer=setTimeout(()=>{
    if(busy() && !modal.open && commit(B.plan(state()))) scheduleAI()
  },850)
}
function endPhase() {
  if(busy() || reviewing()) return
  if(state().phase===2) {
    while(state().winner===null && B.friendlies(state()).some(u=>B.ready(state(),u))) {
      if(!commit(B.plan(state()))) return
    }
  }
  if(state().winner===null) commit({kind:'end'})
  scheduleAI()
}
function stopReplay() {playing=false;clearInterval(playTimer)}
function review(i,auto=false) {
  clearTimeout(autoTimer)
  if(!reviewing()) fit()
  if(!auto) stopReplay()
  historyIndex=Math.max(0,Math.min(last(),i))
  selected=current().entry.id||firstReady()
  measure=false
  notice('')
  render()
}
function showDialog(which) {
  const content={
    scenario:`<div class="eyebrow">Scenario I · Pitched battle</div><h2>The Battle of Thornford</h2>
      <p>The Red Fang Clan has crossed the ford. On the road south, the King’s Guard forms a line between the woods and the old watchtower.</p>
      <h3>Victory</h3><p>Inflict more casualties than the enemy in six turns. Routed models count as casualties. Eliminate the opposing army to finish early.</p>
      ${B.sides.map((side,i)=>'<h3>'+side+'</h3><p>'+B.score(state())[i]+' casualties inflicted · '+B.live(state()).filter(v=>v.side===i).length+' units standing</p>').join('')}
      <p>${computer?'You command Alderheim against the computer.':'Both sides are under local control.'}</p>`,
    guide:`<div class="eyebrow">Thornford · Original prototype rules</div><h2>How to play</h2>
      <p>Command the blue army of Alderheim. Each side plays four phases per turn. After six turns, the side that inflicted more casualties wins. Routing counts as elimination.</p>
      <h3>1. Movement</h3><p>Select a block, then click inside its arc to advance. The triangle marks the front. You may instead turn, hold or charge. Charge up to twice M to contact one unengaged enemy inside the forward arc. Engaged pairs stay locked until one falls.</p>
      <p>Each unit gets one order. Undo reverses the last movement order. End movement leaves all remaining units in place.</p>
      <h3>2. Shooting</h3><p>Select your archers and click a marked target within 24″ in the forward half of the field. Archers fire over other formations. Woods, ruins and melee block eligible shots. End shooting skips unused shots.</p>
      <h3>3. Combat</h3><p>Choose Fight to resolve an engaged pair. End combat resolves every remaining fight. Both sides attack simultaneously with up to two ranks. A charge improves the hit roll by one on that turn.</p>
      <h3>4. Morale</h3><p>Any unit losing at least a quarter of its current strength in this side’s turn must roll 2D6 at or below leadership or rout. Tests are automatic.</p>
      <h3>Reading a unit</h3><p>M is movement in inches. WS is weapon skill. Equal WS hits on 4+, higher on 3+, lower on 5+. BS is bow skill. Each archer needs 8 minus BS to hit. Wounds need 4 + target toughness (T) − strength (S), bounded to 2–6. The defender rolls an armour save (Sv) for each wound. Ld is leadership.</p>
      <h3>Table tools</h3><p>The map fills the window. Use the four corners button for equal scale on both axes. The ruler measures true two-point distances in either view. The 1″ grid shows blocked terrain. Drag empty ground to pan, scroll or use + and − to zoom. Esc cancels a tool. Click a log entry to replay the battle and inspect dice.</p>
      <p>New battle switches between computer and local two-player games. Progress saves in this browser when local storage is available.</p>`,
    new:`<div class="eyebrow">Thornford · Six turns</div><h2>New battle</h2>
      <p>Start from the original deployment. This replaces the current battle and its report.</p>
      <label><input type="radio" name="ai" value="yes" ${computer?'checked':''}>Play against the computer</label>
      <label><input type="radio" name="ai" value="no" ${!computer?'checked':''}>Two players on this device</label>
      ${button('start','Start battle '+icon('next'),'gold')}`,
    result:`<div class="eyebrow">Battle complete</div><h2>${resultText()}</h2><p>Casualties inflicted by Alderheim and the Red Fang Clan, including routed troops.</p>${button('report','Review battle '+icon('log'),'gold')}`
  }
  modal.innerHTML=tool('close','Close','close','close')+content[which]
  modal.showModal()
  modal.scrollTop=0
}
function activate(id,p) {
  if(measure) {
    if(p.x<0 || p.x>48 || p.y<0 || p.y>32) return
    if(points.length===2) points=[]
    points.push(p)
    preview()
    notice(points.length===1?'Select an end point.':'Select another point to measure again.',1700)
    return
  }
  if(reviewing() || busy()) return
  const u=active()
  if(id) {
    if(eligible(u) && ['charge','fight','shoot'].includes(mode) && B.targets(state(),u).some(v=>v.id===id))
      commit({kind:mode,id:selected,target:id})
    else select(id)
  } else if(eligible(u)) {
    if(mode==='move') commit({kind:'move',id:selected,p})
    if(mode==='turn') commit({kind:'turn',id:selected,a:B.bearing(u,p)})
  }
}
function position(e) {
  const r=world.getBoundingClientRect()
  return {x:(e.clientX-r.left)/r.width*48,y:(e.clientY-r.top)/r.height*32}
}
table.addEventListener('pointerdown',e=>{
  if(e.target.closest('button') || e.button!==0 || !e.isPrimary) return
  const id=e.target.closest('[data-id]')?.dataset.id
  drag={x:e.clientX,y:e.clientY,pan:{...pan},id,
    moving:id===selected && eligible(active()) && mode==='move' && !measure}
  table.setPointerCapture(e.pointerId)
})
table.addEventListener('pointermove',e=>{
  if(drag) {
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)>3) drag.moved=true
    if(drag.moving && drag.moved) {
      const r=world.getBoundingClientRect()
      drag.dest={x:active().x+dx/r.width*48,y:active().y+dy/r.height*32}
      preview(drag.dest)
    } else if(drag.moved) {
      pan={x:drag.pan.x+dx,y:drag.pan.y+dy}
      sizeBoard()
    }
  } else if(!e.target.closest('button') && (measure || !e.target.closest('[data-id]'))) preview(position(e))
  else preview()
})
table.addEventListener('pointerup',e=>{
  if(!drag || !e.isPrimary) return
  if(drag.dest) {preview();activate(null,drag.dest)}
  else if(!drag.moved) activate(drag.id,position(e))
  drag=null
})
table.addEventListener('pointercancel',()=>drag=null)
table.addEventListener('pointerleave',()=>preview())
table.addEventListener('wheel',e=>{
  if(innerWidth<=800 && !e.ctrlKey) return
  e.preventDefault()
  const r=table.getBoundingClientRect()
  changeZoom(e.deltaY>0?-.25:.25,e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
},{passive:false})
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-do]')?.dataset.do
  if(!action) return
  if(action.startsWith('pick-')) return select(action.slice(5))
  if(action.startsWith('record-')) return review(Number(action.slice(7)))
  switch(action) {
    case 'fit':fit();renderTools();break
    case 'scale':trueScale=!trueScale;fit();renderTools();break
    case 'minus':case 'plus':changeZoom(action==='plus'?.25:-.25);break
    case 'grid':grid=!grid;renderTools();renderField();break
    case 'ruler':
      points=[]
      measure=!measure
      notice(measure?'Select two points to measure.':'')
      render()
      break
    case 'unit':case 'armies':tab=action;renderAside();break
    case 'next':select(firstReady());break
    case 'move':case 'turn':case 'charge':case 'shoot':
      measure=false
      mode=action
      notice('')
      render()
      break
    case 'hold':case 'fight':commit({id:selected,kind:action,target:active().foe});break
    case 'undo':{
      const id=records.pop().entry.id
      save()
      select(id)
      break
    }
    case 'end':endPhase();break
    case 'new':case 'scenario':case 'guide':showDialog(action);break
    case 'start':
      reset(modal.querySelector('input:checked').value==='yes')
      modal.close()
      break
    case 'close':modal.close();break
    case 'report':modal.close();review(last());break
    case 'forward':review(historyIndex+1);break
    case 'back':review(historyIndex-1);break
    case 'return':stopReplay();historyIndex=null;select(firstReady());scheduleAI();break
    case 'play':
      if(playing) {stopReplay();renderFooter();break}
      playing=true
      review(historyIndex===last()?0:historyIndex,true)
      playTimer=setInterval(()=>{
        review(historyIndex+1,true)
        if(historyIndex===last()){stopReplay();renderFooter()}
      },1300)
      break
  }
})
document.addEventListener('input',e=>{
  if(e.target.id==='scrub') {
    stopReplay()
    historyIndex=Number(e.target.value)
    selected=current().entry.id||firstReady()
    renderAside()
    renderField()
    const footer=$('footer')
    footer.querySelector('[data-do=back]').disabled=!historyIndex
    footer.querySelector('[data-do=forward]').disabled=historyIndex===last()
    footer.querySelector('[data-do=play]').innerHTML=icon('play')
  }
})
document.addEventListener('keydown',e=>{
  if(modal.open) return
  if(e.key==='Escape'){
    if(reviewing() && !measure) $('button[data-do=return]').click()
    else if(reviewing()) {measure=false;render()}
    else select(selected)
  }
  if((e.key==='Enter'||e.key===' ') && e.target.dataset.id) {
    e.preventDefault()
    const id=e.target.dataset.id
    activate(id,B.unit(state(),id))
  }
})
modal.addEventListener('close',scheduleAI)
$('#crest').innerHTML=crest
$('#guide').innerHTML=icon('book')+'How to play'
$('#new').innerHTML=icon('reset',17)+'New battle'
$('#scenario').innerHTML+=icon('info',16)
$('#compass').innerHTML=compass()
$('#guide').setAttribute('aria-label','How to play')
$('#new').setAttribute('aria-label','New battle')
new ResizeObserver(sizeBoard).observe(table)
try {
  const saved=JSON.parse(localStorage.getItem(key))
  if(!saved?.records.length) reset(true)
  else {
    records=saved.records
    computer=saved.computer
    select(firstReady())
    scheduleAI()
  }
} catch {reset(true)}
