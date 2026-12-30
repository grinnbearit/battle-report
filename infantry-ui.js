const B=Infantry, P=B.PHASE
const $=selector=>document.querySelector(selector)
const table=$('#table'),world=$('#world'),field=$('#field'),modal=$('#modal')
const flank=new URLSearchParams(location.search).get('battle')==='flank'
const {chapters,rules}=FieldGuide
let lesson,pausedBattle,aimPoint
const home='#battle'
const linkFor=id=>'#lesson='+id
const progressKey='thornford-lessons-v1'
let completed=[]
try {completed=chapters.filter(c=>JSON.parse(localStorage.getItem(progressKey)||'[]').includes(c.id)).map(c=>c.id)} catch {}
const key=flank?'thornford-flank-v1':'thornford-3e-v1'
const battleName=flank?'Flank attack':'Thornford'
const crown='<path d="M-10-6-5-2 0-9 5-2 10-6 7 5H-7ZM-7 7H7V9H-7Z"/>'
const insignia='<svg viewBox="-12 -12 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">'+crown+'</svg>'
const sigil='<polygon points="'+star(8,4,10)+'"/>'
const badge=h=>h.wizard?insignia.replace(crown,sigil):insignia
const phaseIcons=['charge','steps','fight','army','hold','shoot','magic']
const orderIcons={bombard:'shoot',spike:'sword',cast:'magic',augment:'shield',rest:'hold',shoot:'shoot',fire:'shoot',move:'steps',turn:'turn',charge:'charge',hold:'hold',declare:'charge',stand:'shield',evade:'steps',wheel:'turn',pursue:'charge',expand:'army',keep:'hold',fight:'fight',end:'army',start:'log'}
const col=side=>side?'#8e3026':'#204e7b'
const px=1200/B.width
const coord=u=>[u.x*px,u.y*px]
const statNames={m:'Movement in inches',ws:'Weapon skill',bs:'Ballistic skill',i:'Initiative',str:'Strength',t:'Toughness',save:'Armour save',ld:'Leadership',cl:'Cool'}
let records=[],computer=true,selected,mode,tab='unit',grid=false,measure=false,points=[],historyIndex=null
let zoom=1,pan={x:0,y:0},drag=null,autoTimer,noticeTimer,playing=false,playTimer,trueScale=true
const reviewing=()=>historyIndex!==null
const last=()=>records.length-1
const current=()=>records[historyIndex??last()]
const state=()=>current().state
const active=()=>B.unit(state(),selected)
const busy=()=>!reviewing() && computer && B.actor(state())===1 && state().winner===null
const eligible=u=>!busy() && !reviewing() && B.ready(state(),u)
const button=(action,label,cls='',extra='')=>`<button data-do="${action}" class="${cls}" ${extra}>${label}</button>`
const tool=(action,title,glyph,cls='',extra='')=>button(action,icon(glyph),cls,`aria-label="${title}" title="${title}" ${extra}`)
function save() {
  if(lesson) return
  try {localStorage.setItem(key,JSON.stringify({records,computer}))} catch {notice('Session only. Local save unavailable.')}
}
function reset(ai,books=B.magic.defaults) {
  computer=ai
  const state=B.start(crypto.getRandomValues(new Uint32Array(1))[0],flank?'flank':'field',true,true,true,books)
  records=[{state,entry:{kind:'start',message:flank?'The Spearmen pin the Orc Warriors to their front.':'The armies deploy at Thornford.'}},
    {state,entry:{kind:'end',message:flank?'The Swordsmen have a clear flank.':'Alderheim declares charges first.'}}]
  stopReplay()
  historyIndex=null
  tab='unit'
  measure=false
  points=[]
  fit()
  select(firstReady())
  save()
}
function select(id) {
  selected=id
  aimPoint=null
  mode=['declare','move','fight','move',null,'shoot'][state().phase]
  tab='unit'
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
function fit() {zoom=1;pan={x:0,y:0};sizeBoard()}
function sizeBoard() {
  // Compact screens dock the controls above the playing surface.
  const bar=matchMedia('(max-width:800px), (max-aspect-ratio:1/1)').matches?36:0
  const w=table.clientWidth,h=table.clientHeight-bar
  const width=trueScale?Math.min(w,h*1.5):Math.max(w,h*1.18)
  const height=trueScale?width/1.5:Math.max(h,w/1.94)
  const clamp=(n,d)=>Math.sign(n)*Math.min(Math.abs(n),Math.max(0,d/2))
  pan.x=clamp(pan.x,width*zoom-w)
  pan.y=clamp(pan.y,height*zoom-h)
  world.style.width=width+'px'
  world.style.height=height+'px'
  world.style.transform=`translate(${(w-width*zoom)/2+pan.x}px,${bar+(h-height*zoom)/2+pan.y}px) scale(${zoom})`
  $('#scale div').style.width=width*zoom/6+'px'
}
function changeZoom(step,x=0,y=0) {
  const original=zoom
  zoom=Math.min(3,Math.max(1,zoom+step))
  pan={x:x+(pan.x-x)*zoom/original,y:y+(pan.y-y)*zoom/original}
  sizeBoard()
  renderTools()
}
// Reserve space for names outside the rotated bases, including after a charge.
function labelPositions(units) {
  const bases=units.map(u=>{
    const [x,y]=coord(u),c=Math.abs(Math.cos(u.a*Math.PI/180)),s=Math.abs(Math.sin(u.a*Math.PI/180))
    return {x,y,w:(u.w*c+u.h*s)*px/2,h:(u.h*c+u.w*s)*px/2}
  })
  const occupied=[...bases]
  return units.map((u,i)=>{
    const {x,y,w,h}=bases[i],r=u.name.length*5.6+18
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
  const [x,y]=coord(u),w=u.w*px,h=u.h*px,sw=w/u.files,sh=h/u.rows
  const sel=selected===u.id && !measure
  const marked=!reviewing() && !measure && !state().pending && eligible(active()) &&
    (mode==='declare' && B.targets(state(),active()).includes(u) ||
     mode==='shoot' && B.shots(state(),active(),u).length>0)
  const facing=new Map()
  for(const g of B.allocations(state(),u)) {
    if(g.face) for(const i of g.bases) facing.set(i,g.face)
  }
  let counters=''
  for(let i=0;i<u.max;i++) {
    const row=Math.floor(i/u.files),n=Math.min(u.files,u.n-row*u.files)
    if(i>=u.n) break
    const cx=(i%u.files+(u.files-n)/2+.5)*sw-w/2,cy=(row+.5)*sh-h/2
    const face=facing.get(i)||0
    const hero=B.heroSlot(u)===i
    const ink=hero?'#ffde78':B.officer(u) && i===B.centre(u)?'#ffce4f':'#fff4d4'
    const device=hero?'<title>'+u.hero.name+' · '+u.hero.w+'/2 wounds</title><circle r="11" fill="#242019" stroke="#ffdb76" stroke-width="1.35"/>'+(u.hero.wizard?sigil:crown):u.mount?mountedDevice(u,face):devices[u.weapon==='great'?'axe':u.weapon]
    counters+=`<g transform="translate(${cx} ${cy})">
      <rect x="${-sw/2+1}" y="${-sh/2+1}" width="${sw-2}" height="${sh-2}" fill="url(#${u.side?'red':'blue'})" stroke="${u.side?'#efaa78':'#9ac4e3'}" stroke-opacity=".48" stroke-width=".95"/>
      <g transform="rotate(${(u.side?180:0)+(u.mount?0:face)}) scale(${sw/24})" color="${ink}" fill="${ink}">${device}</g></g>`
  }
  if(u.engine) counters=engineCounter(u,w,h)
  const outline=sel?'#ffda6f':'#ffefe4'
  const rect=(d)=>`x="${-w/2-d}" y="${-h/2-d}" width="${w+2*d}" height="${h+2*d}"`
  return `<g data-id="${u.id}" tabindex="0" class="piece" role="button" aria-label="${u.name}, ${u.n} models" transform="translate(${x} ${y})">
    <g transform="rotate(${u.a})">
      <rect ${rect(3)} transform="translate(2 4)" fill="#271806" opacity=".52" filter="url(#shadow)"/>
      ${sel||marked?`<rect ${rect(9)} fill="none" stroke="${marked?'#982211':'#583615'}" stroke-width="5"/>
      <rect ${rect(9)} fill="none" stroke="${outline}" stroke-width="3" ${marked?'stroke-dasharray="7 4"':''}/>`:''}
      <rect class="base" ${rect(2)} rx="1" fill="${u.side?'#511915':'#0e2033'}" stroke="#261c14" stroke-width="2"/>
      ${counters}
      ${Object.values(u.contacts).includes(0)?'':`<path d="M-11 ${-h/2-5}l11 -13 11 13Z" fill="${sel?'#ffda6f':col(u.side)}" stroke="${sel?'#432f12':'#fff2cd'}" stroke-width="1.8"/>`}
    </g>
    <circle cx="${dx-u.name.length*4.7-16}" cy="${dy-1}" r="12" stroke="#fff2cf" stroke-width="2" fill="${col(u.side)}"/>
    <text class="folio" x="${dx-u.name.length*4.7-16}" y="${dy+4}">${state().units.indexOf(u)+1}</text>
    <text class="unitname" x="${dx+4}" y="${dy+6}">${u.name}${u.routing?' · Routing':u.unformed?' · Unformed':''}</text>
    ${state().declarations.some(d=>d.id===u.id) || u.done && [P.MOVE,P.RESERVE,P.SHOOT].includes(state().phase) ? `<circle cx="${w/2}" cy="${-h/2}" r="12" fill="#273e32" stroke="#fbeabc" stroke-width="2"/><path d="m${w/2-6} ${-h/2} 4 5 8-10" stroke="white" stroke-width="3" fill="none"/>`:''}
  </g>`
}
function line(points,color,arrow=false) {
  const [x,y,x2,y2]=points.map(n=>n*px)
  return `<path d="M${x} ${y}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${arrow?6:3}" stroke-dasharray="${arrow?'12 5':'6 4'}" marker-end="url(#head)" />`
}
function enginePanel(u) {
  const stone=u.engine==='stone'
  const status=u.disabled || (stone?'1″ radius':'Heat '+u.heat)
  const problem=u.disabled?'':B.artillery.blocked(state(),u)
  return `<section class="general battery">
    <div><strong>${status}</strong><span>${u.disabled?'Out of action':u.n===1?'Alternate turns':'Every turn'}</span>${button('rule-engines',icon('book',16),'cite','aria-label="Crew rules"')}</div>
    <div>${stone?'12–48″ · S5 · −2 save':'48″ · S7 to 12″ · −3 save'} · D4 wounds</div>
    ${problem?'<b>'+problem+'</b>':!u.disabled && !stone && u.heat?'<b>Burst on '+Math.max(1,7-u.heat)+'+ · skip a turn to cool</b>':''}
  </section>`
}
function gunOrders(s,u) {
  const stone=u.engine==='stone'
  const point=aimPoint,shot=point && B.artillery.aim(s,u,point)
  const targets=B.enemies(s,u).filter(v=>!B.artillery.aim(s,u,v).error)
  const centre=targets.map(v=>button('lay-'+v.id,v.name,'paperbtn')).join('')
  const title=point?(stone?shot.blind?'Speculative shot':'Direct shot':'Cannon line'):'Choose aim'
  const hint=point?(shot.risk?'Friendly troops are in the line of fire. ': '')+
    (stone?'13+ on D20 lands on target. Otherwise scatter '+(shot.blind?'2D12':'2D6')+'″. A miss can hit friends.':
      'Two hits per rank, up to six ranks. Strength drops by one per 12″.')+' Tap the field to adjust.':
    'Tap a point in the shaded arc or choose a unit centre below. '+(stone?'The dashed circle marks the 12″ minimum.':'The ball continues past the aim point.')
  const actions=point?button('bombard',icon('shoot',16)+(shot.risk?'Risk friendly fire':stone?'Loose stone':'Fire cannon'),'gold')+button('unlay','Clear aim','paperbtn'):centre
  return `<div class="orders gun-orders"><div class="label">${title}${ruleButton(s)}</div><p class="hint">${hint}</p><div class="buttons">${actions}</div></div>`
}
function lay(p) {
  const result=B.artillery.aim(state(),active(),p)
  if(result.error) {notice(result.error);return}
  aimPoint={x:p.x,y:p.y}
  notice('')
  render()
}
function shotOverlay({start,aim,end,stone},preview=false) {
  const path=(a,b)=>`M${a.x*px} ${a.y*px} L${b.x*px} ${b.y*px}`
  const target=stone?aim:end
  const sight=path(start,target)
  const ring=(p,r,fill,stroke,dash='')=>`<circle cx="${p.x*px}" cy="${p.y*px}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-dasharray="${dash}"/>`
  return `<g pointer-events="none" clip-path="url(#plate)">
    <path d="${sight}" stroke="#3a211a" stroke-width="5" opacity=".85"/>
    <path d="${sight}" stroke="#ffe085" stroke-width="2.5" stroke-dasharray="10 5"/>
    ${stone && !preview?'<path d="'+path(aim,end)+'" stroke="#902c1c" stroke-width="4" stroke-dasharray="6 4"/>':''}
    ${stone?ring(end,px,'#d6492244','#822516')+ring(end,px-3,'none','#ffdc7d'):''}
    ${ring(aim,14,'#231e1977','#fff1b7')}
    <path d="M-22 0h17m10 0h17M0-22v17m0 10v17" transform="translate(${aim.x*px} ${aim.y*px})" stroke="#fff2b5" stroke-width="3"/>
    ${ring(aim,4,'#971d12','#fff3b6')}</g>`
}
function gunOverlay(u) {
  const {x,y}=B.artillery.origin(u),stone=u.engine==='stone',r=12*px,k=r/Math.sqrt(2)
  return `<g pointer-events="none" transform="translate(${x*px} ${y*px}) rotate(${u.a})">
    <path d="M-1500-1500L0 0 1500-1500" fill="${col(u.side)}" fill-opacity=".1" stroke="${col(u.side)}" stroke-width="3" stroke-dasharray="9 5"/>
    ${stone?`<path d="M0 0L${-k} ${-k}A${r} ${r} 0 0 1 ${k} ${-k}Z" fill="#43241122" stroke="#6e2419" stroke-width="3" stroke-dasharray="6 6"/>`:''}</g>`
}
function batteryOverlay(s,entry) {
  const step=lesson?.steps[last()]?.cmd
  const point=lesson?(step?.kind==='bombard'?step:null):aimPoint
  const u=active()
  if(!reviewing() && point && u?.engine && eligible(u)) {
    const shot=B.artillery.aim(s,u,point)
    if(!shot.error) return shotOverlay({start:shot.start,aim:point,end:shot.end||point,stone:u.engine==='stone'},true)
  }
  return entry.shot?shotOverlay(entry.shot):''
}
function renderField() {
  const s=state(),entry=current().entry
  const units=B.live(s).sort((a,b)=>(a.id===selected)-(b.id===selected))
  const labels=labelPositions(units)
  field.innerHTML=`<defs>
    <clipPath id="plate"><rect width="1200" height="800"/></clipPath>
    <pattern id="grid" width="${px}" height="${px}" patternUnits="userSpaceOnUse"><path d="M0 ${px}V0H${px}" fill="none" stroke="#4e3a21" stroke-width="1.5" opacity=".43"/></pattern>
    <linearGradient id="blue" x2="0" y2="1"><stop stop-color="#396796"/><stop offset="1" stop-color="#16395e"/></linearGradient>
    <linearGradient id="red" x2="0" y2="1"><stop stop-color="#b64232"/><stop offset="1" stop-color="#81231f"/></linearGradient>
    <filter id="shadow" x="-25%" y="-30%" width="150%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
    <marker id="head" markerWidth="5" markerHeight="5" refX="4" refY="2" orient="auto"><path d="m0 0 4 2-4 2Z" fill="#29221a"/></marker></defs>
    ${grid?''+B.terrain.map(t=>`<rect x="${(t.x-t.w/2)*px}" y="${(t.y-t.h/2)*px}" width="${t.w*px}" height="${t.h*px}" fill="#42352033" stroke="#4a3b2677" stroke-dasharray="5 4"/>`).join(''):''}
    ${reviewing() && entry.arrow?line(entry.arrow,'#251e15',true):''}
    <g clip-path="url(#plate)">${overlay(active())}</g>
    ${(s.emplacements||[]).map(t=>`<g transform="translate(${t.x*px} ${t.y*px}) rotate(${t.a}) scale(1.25)" color="#534432" opacity=".7">
      <title>${t.captured?'Captured':'Abandoned'} engine</title>${engineDevice(t.engine)}<path d="M-10-10 10 10M10-10-10 10" stroke="#912718" stroke-width="3"/></g>`).join('')}
    ${units.map((u,i)=>piece(u,labels[i])).join('')}
    ${batteryOverlay(s,entry)}
    ${reviewing() && entry.arrow?line(entry.arrow,'#fff2d5',true).replace('stroke-width="6"','stroke-width="2"'):''}
    <g id="preview" pointer-events="none"></g>`
  if(measure) preview()
}
function portrait(u) {
  if(u.engine) return enginePortrait(u.engine)
  return `<div class="portrait" style="background-position:${u.portrait%4*100/3}% ${u.side*100}%"></div>`
}
function faction(side) {
  return `<div class="faction ${side?'red':''}">${icon('army',15)}${B.sides[side]}</div>`
}
function roster() {
  const s=state()
  return B.sides.map((name,i)=>`<div class="roster">${faction(i)}
    ${s.units.filter(u=>u.side===i).map(u=>button('pick-'+u.id,
      portrait(u)+(u.hero?badge(u.hero):'')+(s.units.indexOf(u)+1)+' · '+u.name+`<span class="spacer">${u.routing?'Routing':u.unformed?'Unformed':B.engaged(u)?'Melee':B.ready(s,u)?'Ready':''}</span><small>${u.n}/${u.max}</small>`,'row',u.n?'':'disabled')).join('')}</div>`).join('')
}
function entryTitle(s) { return 'Turn '+s.turn+' · '+B.phases[s.phase] }
function logLine(record,i) {
  const {entry,state:s}=record
  const glyph=entry.rolls?.length?'dice':orderIcons[entry.kind]||'log'
  return button('record-'+i,icon(glyph,17)+`<span>${entry.kind==='end'?'<span class="eyebrow">'+entryTitle(s)+'</span>':''}${entry.message}</span>`,'log-entry'+(historyIndex===i?' now':''))
}
function dice(rolls=[]) {
  return rolls.map(r=>`<div class="roll"><strong>${r.name} ${r.threshold?r.threshold+'+':''}</strong>
    ${r.rolls.map((n,i)=>`<i title="${i===0 && r.marked?'Against the leader':''}" class="${i===0 && r.marked?'marked ':''}${(r.pass??(n>=r.threshold))?'pass':''}">${n}</i>`).join('')}</div>`).join('')
}
function report() {
  const r=current()
  return `<div class="history"><div class="eyebrow">Battle report · ${historyIndex+1} of ${records.length}</div>
    <h2>${entryTitle(r.state)}</h2>${faction(r.entry.side??r.state.side)}<p>${r.entry.message}</p>
    <div class="breakdown">${ruleButton(r.state,r.entry)}${(r.entry.notes||[]).map(n=>'<p>'+n+'</p>').join('')}${dice(r.entry.rolls)}</div><div class="label">Timeline</div>
    <div id="timeline">${records.map(logLine).join('')}</div>
    </div>`
}
function mountDetails(u) {
  const m=u.mount
  if(!m) return ''
  return `<div class="mount">
    <div><strong>${m.name}</strong> · 1 ${m.attack} · WS${m.ws} S${m.str} I${m.i}</div>
    <div>Charge ${B.fmt(2*u.m)} · Save ${u.save}+ ${button('rule-cavalry',icon('book',14)+' Cavalry','cite')}</div>
  </div>`
}
function characterPanel(u) {
  const h=u.hero
  if(!h || !u.n) return ''
  const status=u.solo?'Independent':h.handover?'Handing over':h.leads?'Commanding':h.rear?'Rear rank':'Attached'
  const orders=!lesson && !busy() && B.heroOrders(state(),u).length
  return `<section class="general">
    <div>${badge(h)}<strong>${h.name}</strong><span>${h.w}/2 W</span>
      ${button(h.wizard?'rule-magic':'rule-heroes',icon('book',15),'cite','aria-label="Character rules"')}</div>
    <div>WS${h.ws} · S${h.str} · T${h.t} · I${h.i} · A${h.attacks} · Ld${h.ld} · Sv ${h.save>6?'–':h.save+'+'}</div>
    ${h.wizard?`<div><b>${h.mp}/${h.power} MP</b><meter min="0" max="${h.power}" value="${h.mp}"></meter>Int ${h.int} · WP ${h.wp}</div>`:''}
    ${h.hammer||h.aura?'<div>'+[h.hammer?'Hammerhand':'',h.aura?'Aura of Resistance':''].filter(Boolean).join(' · ')+'</div>':''}
    ${h.injured?'<div>Broken leg · M '+h.m+'″</div>':''}
    <div>${h.wizard?'Wizard · Magic '+h.level:'General'} · ${status}${orders?button('command',(h.wizard?'Orders ':'Hero orders ')+icon('next',13),'cite'):''}</div>
  </section>`
}
function commandPanel(s,u) {
  const names={lead:'Take command',leave:'Leave unit',handover:'Hand over command',rear:'Move to rear',front:'Move to front'}
  const actions=B.heroOrders(s,u).map(k=>button('command-'+k,names[k],'paperbtn')).join('')
  return `<h2>${u.hero.name}</h2><p>Level 10 ${u.hero.wizard?'wizard':'general'} · ${u.hero.points} points · ${u.hero.wizard?'Staff, unarmoured. Prepared spells include '+u.hero.spells.map(k=>B.magic.spells[k].name).join(', '):'Hand weapon, light armour and shield'}.</p>
    <p>Taking command gives ${u.name} Leadership ${u.hero.ld}. Handing command back takes until the start of your next turn.</p>
    <p>A hero in the rear can still answer challenges. Leave before declaring charges, then select an eligible foot regiment during movement to join its ranks.</p>
    <div class="buttons">${actions}</div>${button('rule-command',icon('book',14)+' Joining and command','cite')}`
}
function renderAside() {
  renderLesson()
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
  const values={...u,ld:B.leadership(u),cl:u.hero?.leads?u.hero.cl:u.cl,
    m:u.m+'″',save:u.save>6?'–':u.save+'+'}
  const stats=Object.keys(statNames).map((k,i)=>`<div class="stat" title="${statNames[k]}">
    <span>${['M','WS','BS','I','S','T','Sv','Ld','Cl'][i]}</span>${values[k]}</div>`).join('')
  $('#inspector').innerHTML=tab==='armies'?roster():`
    <div class="identity">${portrait(u)}<div>${faction(u.side)}
      <h2>${u.name}</h2><div class="subtitle">${u.engine?u.n+'/3 crew':u.files+' × '+u.rows+' &nbsp;·&nbsp; '+u.n+'/'+u.max+' models'}</div></div></div>
    <div class="stats">${stats}</div>
    <div class="gear">${icon(u.range?'shoot':'sword',17)}${u.gear}</div>
    ${!u.solo && (u.enthuse||u.dispirit)?'<div class="hint">'+[u.enthuse?'Enthuse +1 Ld':'',u.dispirit?'Dispirit −1 Ld':''].filter(Boolean).join(' · ')+'</div>':''}
    ${mountDetails(u)}
    ${characterPanel(u)}
    ${u.engine?enginePanel(u):''}
    ${!B.led(u) && !u.engine?'<p class="hint">Leader slain · one simple manoeuvre only.</p>':''}
    ${B.engaged(u) && !u.routing?contactList(u):''}
    ${lesson?'':orders(u)}`
  $('#log').innerHTML=`<h3>${icon('log',22)} Battle log<span class="spacer"></span>${tool('report','Open battle report','expand')}</h3>
    <div class="entries">${records.map(logLine).reverse().join('')}</div>`
}
function resultText() {
  const s=state()
  return (s.winner===2?'Draw':B.sides[s.winner]+' victory')+' · '+[B.points(s,0),B.points(s,1)].join(' – ')+' pts'
}
function renderFooter() {
  const s=state()
  if(reviewing()) {
    $('footer').innerHTML=`${tool('backEvent','Previous event','prev','replay-btn',historyIndex?'':'disabled')}
      ${tool('play',playing?'Pause':'Play',playing?'pause':'play','replay-btn')}
      ${tool('forward','Next event','next','replay-btn',historyIndex<last()?'':'disabled')}
      <input type="range" min="0" max="${last()}" value="${historyIndex}" id="scrub" aria-label="Battle timeline">
      ${button('return','Return to battle','gold')}`
    return
  }
  const sequence=B.turnOrder.filter(i=>(i!==B.MAGIC || s.magic) && (i!==B.SHOOT || s.emplacements || s.units.some(u=>u.range)))
  $('footer').innerHTML=`<div class="turn" >${banner(B.actor(s))}<div><div class="eyebrow">Turn ${s.turn} / 6</div>
    <h2>${B.sides[B.actor(s)]}</h2></div></div>
    <div class="phases">${s.winner!==null?'<h2>'+resultText()+'</h2>':sequence.map(i=>`<div class="phase ${s.phase===i?'current':''}">
    ${icon(sequence.indexOf(i)<sequence.indexOf(s.phase)?'check':phaseIcons[i],21)}${B.phases[i]}</div>`).join('<i></i>')}</div>
    ${s.winner!==null?button('report','Battle report '+icon('log'),'gold'):phaseButton(s)}`
}
function render() {
  renderTools()
  renderField()
  renderAside()
  renderFooter()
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
function position(e) {
  const r=world.getBoundingClientRect()
  return {x:(e.clientX-r.left)/r.width*B.width,y:(e.clientY-r.top)/r.height*B.height}
}
table.addEventListener('pointerdown',e=>{
  if(e.target.closest('button') || e.button!==0 || !e.isPrimary) return
  const id=e.target.closest('[data-id]')?.dataset.id
  drag={x:e.clientX,y:e.clientY,pan:{...pan},id,
    moving:id===selected && eligible(active()) && mode==='move' && !measure && !state().pending}
  table.setPointerCapture(e.pointerId)
})
table.addEventListener('pointermove',e=>{
  if(drag) {
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)>3) drag.moved=true
    if(drag.moving && drag.moved) {
      const r=world.getBoundingClientRect()
      drag.dest={x:active().x+dx/r.width*B.width,y:active().y+dy/r.height*B.height}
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
  if(drag.dest) {preview();advance(drag.dest)}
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
document.addEventListener('input',e=>{
  if(e.target.id==='scrub') {
    stopReplay()
    historyIndex=Number(e.target.value)
    selected=current().entry.id||firstReady()
    renderAside()
    renderField()
    const footer=$('footer')
    footer.querySelector('[data-do=backEvent]').disabled=!historyIndex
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

function renderTools() {
  $('#tools').innerHTML=`<div class="cluster">${tool('minus','Zoom out','minus','',zoom<=1?'disabled':'')}
    ${button('fit',Math.round(zoom*100)+'%','','id="zoom" title="Reset view"')}
    ${tool('plus','Zoom in','plus','',zoom>=3?'disabled':'')}${tool('scale','Fit at equal scale','fit',trueScale?'on':'')}</div>
    <div class="cluster">${tool('terrain','Show terrain boundaries','grid',grid?'on':'')}
    ${reviewing() && records[last()].state.winner!==null?tool('ruler','Measure the recorded position','ruler',measure?'on':''):tool('scenario','Scenario and rules','info')}</div>`
  $('#scale').hidden=!reviewing() || records[last()].state.winner===null
  $('#undo').innerHTML=!reviewing() && !busy() && !state().pending && current().entry.kind==='declare'?
    button('undo',icon('undo',17)+'Withdraw declaration'):''
}
function overlay(u) {
  const s=state()
  if(reviewing()) return ''
  if(u.engine && (s.phase===P.SHOOT && eligible(u) || s.pending?.kind==='response')) return gunOverlay(u)
  if((s.phase===P.SHOOT && eligible(u) || s.pending?.kind==='response' && u.range) && u.range) {
    const [x,y]=coord(u),w=(u.w-u.base)*px/2,h=(u.h-u.base)*px/2
    return `<g transform="translate(${x} ${y}) rotate(${u.a}) translate(0 ${-h})" pointer-events="none">
      <path d="M${-w-1550} -1550 L${-w} 0 H${w} L${w+1550} -1550" fill="${col(u.side)}" fill-opacity=".11" stroke="${col(u.side)}" stroke-width="2.7" stroke-dasharray="9 5"/></g>`
  }
  const lines=s.declarations.map(d=>{
    const from=B.unit(s,d.id),to=B.unit(s,d.target)
    return line([from.x,from.y,to.x,to.y],col(from.side),true)
  }).join('')
  if(!eligible(u) || s.pending || ![P.MOVE,P.RESERVE].includes(s.phase)) return lines
  const [x,y]=coord(u)
  return `<g pointer-events="none" transform="translate(${x} ${y}) rotate(${u.a})">
    <path d="M0 ${-u.h*px/2-24}v-37m-10 10 10-10 10 10" stroke="${col(u.side)}" stroke-width="4" fill="none"/></g>`
}
function preview(p) {
  const g=$('#preview')
  g.innerHTML=''
  if(measure && points.length) {
    const [a,b=p]=points
    g.innerHTML=`<circle cx="${a.x*px}" cy="${a.y*px}" r="5" fill="#271f17"/>`
    if(b) g.innerHTML+=line([a.x,a.y,b.x,b.y],'#271f17')+
      `<text class="unitname" x="${(a.x+b.x)*px/2}" y="${(a.y+b.y)*px/2-12}">${B.fmt(Math.hypot(a.x-b.x,a.y-b.y))}</text>`
  }
}
function contactList(u) {
  return '<div class="contacts">'+B.allocations(state(),u).map(g=>
    '<div><strong>'+B.edgeName(g.face)+'</strong> '+B.unit(state(),g.id).name+'<span>'+g.total+' attack'+(g.total===1?'':'s')+'</span></div>').join('')+'</div>'
}
function prepareBooks() {
  return `<details class="spellbooks"><summary>Prepare spells · 3 per wizard</summary>
    <p>Choose three different spells for each wizard. Each starts with 10 magic points.</p>
    ${B.magic.defaults.map((book,i)=>`<h3>${B.magic.wizard(i).name}</h3>
      ${book.map((key,j)=>`<select class="book-${i}" aria-label="${B.magic.wizard(i).name} spell ${j+1}">
        ${Object.entries(B.magic.spells).map(([k,a])=>`<option value="${k}" ${key===k?'selected':''}>${a.name} · ${a.cost} MP</option>`).join('')}
      </select>`).join('')}`).join('')}<p role="alert"></p>
    <details><summary>Spell effects</summary>${Object.values(B.magic.spells).map(a=>
      `<p><strong>${a.name}</strong> · ${a.cost} MP${a.range?' · '+a.range+'″':''}<br>${a.text}</p>`).join('')}</details>
    </details>`
}
function pointsMenu(max,id,label) {
  return `<label class="magicpoints">${label}<select id="${id}">${Array.from({length:max+1},(_,i)=>`<option value="${i}">${i} MP</option>`).join('')}</select></label>`
}
function magicOrders(s,u) {
  const p=s.pending,h=u.hero,combat=p?.result
  const panel=(title,body,hint)=>`<div class="orders"><div class="label">${title}${ruleButton(s)}</div>${body}<p class="hint">${hint}</p></div>`
  if(p?.kind==='augment') return panel('Resist Leg Breaking',
    pointsMenu(h.mp,'defence','Augment your save')+button('augment',icon('shield')+' Roll magic save','paperbtn active'),
    'Roll 2D6 against WP '+h.wp+'. Each point adds 1. The attacker’s commitment stays hidden until you roll.')
  const reason=B.magic.blocked(s,u)
  if(reason) {
    const mage=B.magic.caster(s)
    return panel('Magic',mage && mage!==u?button('pick-'+mage.id,icon('magic')+mage.hero.name,'paperbtn'):'',reason)
  }
  const spells=h.spells.map(k=>{
    const a=B.magic.spells[k],noTarget=!B.magic.targets(s,u,k,combat?.ids).length
    if(combat && noTarget) return ''
    const label=h.mp<a.cost?'Low MP':noTarget?'No target':a.cost+' MP'
    return button('spell-'+k,icon('magic',16)+a.name+'<span>'+label+'</span>','paperbtn spell',noTarget||h.mp<a.cost?'disabled':'')
  }).join('')
  const rest=combat?button('defer','Keep spell for later','paperbtn'):
    B.magic.canRest(s,u)?button('rest',icon('hold',16)+' Rest · +1 MP','paperbtn'):''
  return panel((combat?'Combat magic':'Cast once')+' · 2D6 ≤ '+B.magic.threshold(h),spells+rest,
    combat?'Wounds count towards the combat result. Casting uses your attempt for this turn.':'Choose a spell to see its targets. You pay the cost even if the roll fails.')
}
function chooseSpell(key) {
  const s=state(),u=active(),a=B.magic.spells[key]
  const list=B.magic.targets(s,u,key,s.pending?.result?.ids)
  const boost=a.save?pointsMenu(u.hero.mp-a.cost,'attack','Enhance attack · −1 WP per point'):''
  openBook(a.name,`<p><strong>${u.hero.name} · ${a.cost} MP${a.range?' · '+a.range+'″':''} · p. ${a.page}</strong></p>
    <p>${a.text}</p>${boost}
    ${list.some(t=>t.risk)?'<p><strong>Friendly fire.</strong> Each hit could land on your own troops. Choose a marked target to accept the risk.</p>':''}
    <h3>Choose a target</h3><p>Roll 2D6 ≤ ${B.magic.threshold(u.hero)}.${a.range?' Measure after casting.':''}</p>
    <div class="buttons">${list.map(t=>button('cast-'+key+'-'+t.id+'-'+Number(t.character),
      icon('magic',16)+(t.risk?'Risk fire · ':'Cast · ')+t.name+(t.sheltered?' · half range':''),'paperbtn')).join('')}</div>`)
}
function orders(u) {
  const s=state(),p=s.pending
  let title='Orders',actions='',hint=''
  const order=(kind,label,glyph,primary=false,disabled=false)=>button(kind,icon(glyph,17)+label,'paperbtn'+(primary?' active':''),disabled?'disabled':'')
  if(s.winner!==null) {
    hint=resultText()
    actions=order('report','Report','log')+order('new','New battle','reset')
  } else if(busy()) hint='The Red Fang Clan is giving orders.'
  else if(u.engine && s.phase===P.SHOOT && eligible(u) && !p) return gunOrders(s,u)
  else if(['augment','battleMagic'].includes(p?.kind) || !p && s.phase===P.MAGIC) return magicOrders(s,u)
  else if(p) {
    if(p.kind==='challenge') {
      title=p.personal?'Hero challenge':'Challenge a leader'
      actions=p.choices.map(v=>order('challenge-'+v.id,'Challenge '+v.name,'fight',true)).join('')+order('pass','Pass','next')
      hint=p.from.name+' may call out an opponent. '+(p.personal?'The higher Initiative gets first choice.':'Leader challenges come before hero duels.')
    }
    if(p.kind==='answer') {
      title='Answer the challenge'
      actions=order('accept','Accept','fight',true)+order('refuse','Refuse','hold')+
        (p.substitute?order('defend',u.hero.name+' steps in','shield'):'')
      hint=p.from.name+' calls out '+p.to.name+'. Refusing costs this round’s attacks.'+
        (p.to.role==='leader' || u.hero?.leads?' The leader’s Leadership falls to 6.':'')
    }
    if(p.kind==='response') {
      title='Receive charge'
      hint=B.unit(s,p.target).name+' are charging. Running requires a Leadership test. Failure turns flight into a rout.'
      if(B.engaged(u)) {
        const face=B.edgeName(B.faceOf(B.unit(s,p.target),u))
        hint=u.name+' are already fighting. They must stand against this '+face+' charge.'
        actions=order('stand','Receive charge','shield',true)
      } else {
        actions=order('stand','Stand','shield',true)+order('evade','Run away','steps',false,u.unformed)
        if(u.engine) {
          const charger=B.unit(s,p.target),reason=B.fireRestriction(s,u,charger)
          const risk=!reason && B.artillery.aim(s,u,charger).risk
          actions+=order(risk?'risk-reaction':'fire',risk?'Risk friendly fire':'Stand and shoot','shoot',!reason,!!reason)
          if(u.engine==='cannon' && !u.disabled) actions+=order('spike','Spike & stand','sword')
          hint=(reason||'Pass Leadership to fire along the charger’s centre line.')+(u.engine==='cannon'?' Spiking disables the gun on 2+.':'')+' Running abandons the engine.'
        } else if(u.range) {
          const reason=B.fireRestriction(s,u,B.unit(s,p.target))
          actions+=order('fire','Stand and shoot','shoot',!reason,!!reason)
          hint=B.unit(s,p.target).name+' are charging. '+(reason||'Roll 2D6 ≤ Ld '+B.leadership(u)+' to fire at −1. On failure, stand.')
        }
      }
    }
    if(p.kind==='redirect') {
      title='Redirect charge'
      hint='Pass Leadership to wheel towards a new enemy. Failure sends the charge straight ahead.'
      actions=p.choices.map(id=>order('redirect-'+id,B.unit(s,id).name,'charge',true)).join('')+order('continue','Continue straight','next')
    }
    if(p.kind==='pursuit') {
      title='Enemy routing'
      hint=u.name+' get a free hack against '+B.unit(s,p.target).name+'. Restraining pursuit requires a Leadership test.'
      actions=order('pursue','Pursue','charge',true)+order('restrain','Restrain','hold')
    }
    if(p.kind==='expand') {
      title='Follow-up'
      hint='Keep your ranks or widen the front to '+Math.min(u.files+4,u.n)+' files without a test.'
      actions=order('keep','Keep ranks','hold',true)+order('expand','Expand','expand')
    }
  } else if(s.phase===P.RALLY) {
    title='Rallying'
    hint=current().entry.message
  } else if(!eligible(u)) {
    const ready=B.own(s).find(f=>B.ready(s,f))
    if(ready) {
      hint=u.side!==s.side?'Enemy regiment. Return to your army to issue orders.':
        B.engaged(u)?'Locked in combat.':u.unformed?'Reforming after a failed charge or pursuit.':'No further orders for this unit.'
      actions=order('next','Next regiment','next',true)
    } else hint=['Finish declarations to resolve charges.','No units left to move.','No unresolved engagements.','No further reserve moves.','','Shooting complete. End shooting to fight.'][s.phase]
  } else if(u.engine && s.phase===P.MOVE) {
    title=B.fmt(B.remaining(u))+' left · Crew movement'
    actions=order('move','Drag','steps',false,B.remaining(u)<.01)+order('face','Pivot','turn')+order('hold','Hold','hold',true)
    hint='Open ground only. No reserve moves. '+(u.engine==='stone'?'Any move or pivot prevents fire this turn.':'This wheeled gun may still fire after moving.')
  } else if(s.phase===P.CHARGE) {
    title='Declare a charge'
    const targets=B.targets(s,u)
    const pinned=targets.find(v=>B.engaged(v) && B.faceOf(u,v))
    actions=targets.map(v=>{
      const face=B.edgeName(B.faceOf(u,v))
      const label=B.engaged(v)?v.name+' · '+face:v.name
      return order('target-'+v.id,label,'charge',true)
    }).join('')
    if(pinned && Object.values(pinned.contacts).includes(0)) {
      title='Declare a '+B.edgeName(B.faceOf(u,pinned))+' charge'
      hint=pinned.name+' are fighting to their front. '+(pinned.mount?.attack==='stomp'?
        'Warhorses defending the second edge can prevent panic.':'A clean hit tests Cool '+(pinned.cl-Number(!!pinned.mount))+'.')
    } else hint=targets.length?'Choose a target or finish declarations. Range is checked after both sides commit.':'No visible targets. Finish declarations to move.'
  } else if(s.phase===P.SHOOT) {
    const targets=B.shotTargets(s,u)
    title='Choose a target'
    actions=targets.map(v=>order('shoot-'+v.id,v.name+(B.engaged(v)?' · melee':''),'shoot',!B.engaged(v))).join('')
    actions+=targets.filter(v=>v.hero && !v.solo && B.shots(s,u,v,true).length)
      .map(v=>order('single-'+v.id,'Aim at '+v.hero.name,'shoot')).join('')
    hint=targets.length?((u.spent>0 || u.man?'Moved · −1 to hit. ':'')+'Estimate range before firing. Over 12″ gives −1. Shots beyond 24″ miss.'):'No clear line of sight in the 90° arc. End shooting to continue.'
  } else if(s.phase===P.COMBAT) {
    title='Hand-to-hand'
    const group=B.engagement(s,u)
    if(group.length>2) {
      title='Combined combat'
      hint=group.map(f=>f.name+' · '+B.allocations(s,f).reduce((n,g)=>n+g.total,0)).join('<br>')+'<br>Attacks before casualties. One result for all.'
    } else {
      const [enemy]=B.opponents(s,u),f=B.fighters(u,enemy)
      const preview=(a,b,group)=>{
        const rider=B.profile(a,b)
        return a.name+' · '+group.count+' at I'+rider.i+' S'+rider.str+
          (group.mountBases.length?' + '+group.mountBases.length+' '+a.mount.attack+' at I'+a.mount.i+' S'+a.mount.str:'')
      }
      hint=u.mount||enemy.mount?preview(u,enemy,f)+'<br>'+preview(enemy,u,B.fighters(enemy,u)):
        enemy.name+' · '+f.front+' in contact'+(f.support?' + '+f.support+' supporting spears':'')+'. Initiative '+B.initiative(u,enemy)+' vs '+B.initiative(enemy,u)+'.'
    }
    if(group.some(f=>f.hero)) hint='Settle challenges before rolling for the whole engagement. Each hero uses a separate profile.'
    actions=order('fight',s.characters?'Begin combat':'Resolve combat','fight',true)
  } else {
    title=B.fmt(B.remaining(u))+' left · '+u.man+'/3 manoeuvres'
    actions=order('move','Advance','steps',true,B.remaining(u)<.001)+order('wheel','Wheel','turn',false,u.man>=3||B.remaining(u)<.001)+
      order('options','Manoeuvre','army',false,u.man>=3)+order('hold','Halt','hold')
    hint='Advance straight ahead. The first simple manoeuvre is free. Further ones require a Leadership test.'
  }
  if(u.solo && eligible(u) && !p && [P.MOVE,P.RESERVE].includes(s.phase)) {
    const allies=B.own(s).filter(v=>B.joinPath(s,u,v))
    title=B.fmt(B.remaining(u))+' left · Independent'
    actions=allies.map(v=>order('join-'+v.id,'Join '+v.name,'army',true)).join('')+
      order('move','Advance','steps',!allies.length,B.remaining(u)<.001)+order('face','Turn freely','turn')+order('hold','Halt','hold')
    hint='Turn freely or move towards a friendly unit. Join when in reach and its ranks have room.'
  }
  return `<div class="orders"><div class="label">${title}${ruleButton(s)}</div>${actions?'<div class="buttons">'+actions+'</div>':''}<p class="hint">${hint}</p></div>`
}
function phaseButton(s) {
  if(lesson) return lessonAction()
  const fighting=s.phase===P.COMBAT && B.own(s).some(f=>B.ready(s,f))
  const title=busy()?'Enemy orders':s.pending?'Choose response':fighting?(s.characters?'Begin combat':'Resolve combat'):
    ['Finish declarations','End movement','End combat','End reserves','End turn','End shooting','End magic'][s.phase]
  return button('end',title+icon('next',19),'gold',busy()||s.pending?'disabled':'')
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
  else if(['shoot','bombard'].includes(cmd.kind) && !state().pending && chosen?.n) select(cmd.id)
  else select(!state().pending && B.ready(state(),chosen)?chosen.id:firstReady())
  if(!lesson && state().winner!==null) showDialog('result')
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
    preview()
    return
  }
  if(reviewing()||busy()||state().pending) return
  if(!lesson && active()?.engine && state().phase===P.SHOOT && eligible(active()) &&
      (!id || B.unit(state(),id).side!==state().side || aimPoint)) return lay(p)
  if(!id) {advance(p);return}
  const u=active(),s=state()
  if(u.solo && B.joinPath(s,u,B.unit(s,id))) return commit({kind:'join',id:selected,target:id})
  if(s.phase===P.SHOOT && eligible(u) && B.shots(s,u,B.unit(s,id)).length) return aim(id)
  if(s.phase===P.CHARGE && eligible(u) && B.targets(s,u).some(v=>v.id===id)) {
    commit({kind:'declare',id:selected,target:id})
  } else select(id)
}
function aim(id,aimHero=false) {
  const v=B.unit(state(),id)
  if(!B.engaged(v)) return commit({kind:'shoot',id:selected,target:id,aimHero})
  const names=B.engagement(state(),v).map(f=>f.name).join(', ')
  modal.className=''
  modal.innerHTML=tool('close','Close','close','close')+
    '<div class="eyebrow">Friendly fire · p. 56</div><h2>Shoot into combat?</h2><p>Every hit may strike any regiment in this fight, including your own troops.</p><p>'+names+'.</p>'+
    button((aimHero?'riskhero-':'risk-')+id,icon('shoot')+'Fire into combat','gold')+button('close','Cancel','exit')
  modal.showModal()
}
function actionPanel(kind,u) {
  const back=['back','backWheel','pivot'].includes(kind)
  const linear=['move','back'].includes(kind)
  const max=linear?B.remaining(u)/(back?2:1):
    Math.min(180,B.remaining(u)/(u.w*(kind==='backWheel'?2:1))*180/Math.PI)
  const label={move:'Advance',wheel:'Wheel',back:'Move backwards',backWheel:'Wheel backwards',pivot:'Wheel from centre'}[kind]
  const desc=linear?'Distance in inches':'Angle in degrees'
  return `<h2>${label}</h2><p>${back?'Complex manoeuvre · Leadership test required. Half speed.':linear?
    'Move the regiment straight ahead. Movement stops at obstructions.':'The inside corner stays fixed. The outside corner spends movement along the arc.'}</p>
    <label>${desc}<input id="amount" type="number" min="0.01" max="${max}" step="any" value="${linear?max:Math.min(Math.floor(max),30)||+max.toFixed(4)}"></label>
    <p>Maximum ${+max.toFixed(2)}${linear?'″':'°'} on open ground.</p>
    ${linear?button('issue-'+kind,label+' '+icon('next'),'gold'):
      '<div class="buttons">'+button('left-'+kind,icon('prev')+' Left','paperbtn')+button('issue-'+kind,'Right '+icon('next'),'paperbtn active')+'</div>'}`
}
function optionsPanel(u) {
  const opt=(kind,label,disabled=false)=>button(kind,label,'paperbtn',disabled?'disabled':'')
  const restricted=!B.led(u) || u.man>0 || u.files===1 || B.remaining(u)<.01
  const max=Math.min(4,Math.max(u.n-u.files,u.files-2))
  return `<h2>Manoeuvres</h2>
    <div class="label">Turn</div><div class="turns">${opt('turnL','Left 90°')}${opt('turnR','Right 90°')}${opt('turnA','About 180°')}</div>
    <div class="label">Change frontage · ${u.files} files</div>
    <div class="turns">${Array.from({length:Math.max(0,max)},(_,i)=>opt('narrow'+(i+1),'−'+(i+1),u.files-i-1<2||B.rough(u))).join('')}</div>
    <div class="turns">${Array.from({length:Math.max(0,max)},(_,i)=>opt('widen'+(i+1),'+'+(i+1),u.files+i+1>u.n||B.rough(u))).join('')}</div>
    <div class="label">Complex · Leadership test</div>
    <div class="turns">${opt('back','Backwards',restricted)}${opt('backWheel','Back wheel',restricted||u.spent>0)}${opt('pivot','Centre pivot',restricted||u.spent>0)}</div>
    <p>Turns change facing in place. Wheeling costs movement. A complex manoeuvre uses all three manoeuvres. Failure also costs the reserve move.</p>`
}
function ruleButton(s,entry) {
  const fighter=entry?.kind==='fight'?B.unit(s,entry.id):!entry && !s.pending && s.phase===P.COMBAT?active():null
  const mounted=fighter && B.engagement(s,fighter).find(u=>u.mount)
  const spellTopic={leg:'leg',fireball:'fireball',enthuse:'enchantment',dispirit:'enchantment',cure:'personal',hammer:'personal',aura:'personal'}
  const weapon=entry?.kind==='spike'?'spike':entry?.engine ||
    (!entry && active()?.engine && (s.pending?.kind==='response'?'spike':s.phase===P.SHOOT?active().engine:'engines'))
  const topic=lesson?.topic||weapon||spellTopic[entry?.spell]||
    (s.pending?.kind==='augment' || ['augment','rest'].includes(entry?.kind)?'resistance':null)||
    (s.pending?.kind==='battleMagic' || entry?.kind==='defer'?'fireball':null)||
    (['challenge','answer'].includes(s.pending?.kind) ||
    ['challenge','accept','defend','pass','refuse'].includes(entry?.kind)?'challenges':null)||
    (['join','lead','leave','handover','front','rear'].includes(entry?.kind)?'command':null)||(mounted && (mounted.weapon==='lance'?'lances':'boars'))||({fire:'reaction',shoot:'shoot',fight:'result',evade:'reaction',
    stand:'charge',pursue:'rout',restrain:'rout',wheel:'move',turn:'form',reform:'form'})[entry?.kind]||
    ({response:'reaction',redirect:'reaction',pursuit:'rout',expand:'result'})[s.pending?.kind]||
    ['charge','move','fight','reserve','reserve','shoot','magic'][s.phase]
  const r=rules.find(r=>r.id===topic)
  const page=B.magic.spells[entry?.spell]?.page||({cannon:110,stone:108,spike:110,magic:147,fireball:153,leg:155,enchantment:153,personal:153,resistance:148,charge:57,shoot:50,reaction:59,rout:66,lances:86,boars:87,heroes:90,command:93,challenges:94})[topic]||r.pages.split(/[–,]/)[0]
  return button('rule-'+topic,icon('book',14)+' p. '+page,'cite','title="'+r.title+'"')
}
function openBook(title,body) {
  stopReplay()
  clearTimeout(autoTimer)
  modal.className='book'
  modal.innerHTML=tool('close','Close','close','close')+
    '<div class="eyebrow">Battle Report &nbsp; / &nbsp; Third edition</div><h2>'+title+'</h2>'+body
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
function showReference(topic) {
  openBook('Rules reference',`<div class="bookbar"><input type="search" aria-label="Search rules" placeholder="Search rules or printed page…" id="lookup">
    ${button('tutorial',icon('play',16)+'Tutorial','paperbtn')}</div>
    <section id="articles"></section>`)
  const draw=(query='',focus='')=>{
    const q=query.trim().toLowerCase()
    const matches=rules.filter(r=>[r.title,r.pages,r.rule,r.game].join(' ').toLowerCase().includes(q)||
      r.pages.split(', ').some(range=>{const [a,b=a]=range.split('–').map(Number);return +q>=a && +q<=b}))
    $('#articles').innerHTML=matches.map(r=>{
      const related=chapters.find(c=>c.topic===r.id)
      return `<details id="article-${r.id}" ${r.id===focus||matches.length===1?'open':''}>
        <summary><span>${r.title}</span><small>${r.pages}</small></summary>
        <div><div class="eyebrow">Third edition · printed pages ${r.pages}</div><p>${r.rule}</p>
        <div class="eyebrow">In this game</div><p>${r.game}</p>
        ${related?'<a href="'+linkFor(related.id)+'">Play chapter · '+related.title+' →</a>':''}</div></details>`
    }).join('')||'<p>No matching rules. Try “panic”, “bow” or “59”.</p>'
    if(focus) $('#article-'+focus)?.scrollIntoView({block:'nearest'})
  }
  draw('',topic)
  $('#lookup').oninput=e=>draw(e.target.value)
}
const number=n=>String(n).padStart(2,'0')
function showChapters() {
  openBook('Field school',`<div class="bookbar"><span>${completed.length} of ${chapters.length} chapters complete</span>${button('guide',icon('book',16)+'Rules','paperbtn')}</div>
    <p>Command both sides in short, playable lessons. Fixed dice let you repeat each example. Your battle stays saved separately.</p>
    <div class="chapters">${chapters.map((c,i)=>`<a href="${linkFor(c.id)}"><b>${number(i+1)}</b>
      <span><strong>${c.title}</strong><small>${c.summary}</small></span>
      ${completed.includes(c.id)?'<span class="passed" aria-label="Completed">'+icon('check')+'</span>':icon(c.glyph,24)}</a>`).join('')}</div>
    ${lesson?'<a class="exit" href="'+home+'">← Return to battle</a>':''}`)
}
function lessonAction(compact=true) {
  const step=lesson.steps[last()],next=chapters[chapters.indexOf(lesson)+1]
  if(step) return button('lesson-step',(compact?'Play step':step.label)+icon('next',17),'gold')
  return '<a class="gold" href="'+(next?linkFor(next.id):home)+'">'+(next?'Next chapter':'Return to battle')+icon('next',17)+'</a>'
}
function renderLesson() {
  const panel=$('#lesson')
  panel.hidden=!lesson||reviewing()
  if(panel.hidden) return
  const i=chapters.indexOf(lesson),step=lesson.steps[last()]
  panel.innerHTML=`<div class="eyebrow">Chapter ${number(i+1)} / ${number(chapters.length)} &nbsp; · &nbsp; ${step?'Step '+(last()+1)+' of '+lesson.steps.length:'Complete'}</div>
    <h2>${lesson.title}</h2><p>${step?.text||lesson.result}</p>
    ${lessonAction(false)}
    <div class="lesson-nav">${button('tutorial','Chapters')}<a href="${linkFor(lesson.id)}">Restart</a>${ruleButton(state())}</div>`
}

function showDialog(which) {
  modal.className=''
  if(which==='tutorial') return showChapters()
  if(which==='guide') return showReference()
  if(lesson && which==='new') return showChapters()

  const u=active(),s=state()
  if(which==='command') return openBook(u.hero.wizard?'Wizard orders':'Hero orders',commandPanel(s,u))
  const content={
    face:`<h2>Turn freely</h2><label>Degrees<input id="amount" type="number" min="0" max="180" value="90" required></label>
      <div class="buttons">${button('left-turn','Left','paperbtn')}${button('issue-turn','Right','paperbtn active')}</div>`,
    scenario:`<h2>${battleName}</h2><p>Alderheim guards the road against the Red Fang Clan. ${s.characters?'Konrad Vale joins the Spearmen and Gruk Ironjaw joins the Orc Warriors. Each crown marks a general.':'This earlier deployment has no generals. Choose New battle to include them.'} ${s.magic?'Stars mark the wizards in the Swordsmen and Black Tusks.':'Choose New battle to add wizards.'} ${s.emplacements?'The Cannon and Stone Thrower fire during Shooting.':'Choose New battle to include war machines.'} A gold weapon marks the ordinary officer.</p>
      <p>Score surviving troops after six turns. Each slain enemy general earns 50 points. A lead of more than 10% wins, otherwise the game is drawn (p. 142). Routers score nothing. Troops rallied on turn six count half. Break or destroy the entire opposing force to win early.</p>
      ${B.sides.map((name,i)=>'<h3>'+name+'</h3><p>'+B.strength(s,i)+' troops standing · '+B.points(s,i)+' points</p>').join('')}
      <p>36″ × 24″ table. Woods slow movement. The ruined tower is impassable. The cart track and rocks are decorative.</p>
      <p><a href="prototype.html">Open the original prototype</a> · separate save</p>`,
    new:`<h2>New battle</h2>
      <a class="scenario-link" href="${flank?'index.html':'index.html?battle=flank'}">${icon('charge',23)}<span><strong>${flank?'Thornford':'Flank attack'}</strong><small>${flank?'Open the original deployment':'Join a fight on the orcs’ flank'} · separate save</small></span>${icon('next')}</a>
      <p>Restart ${battleName} with generals, wizards and war machines? This replaces the current report.</p>
      ${prepareBooks()}
      <label><input type="radio" name="ai" value="yes" ${computer?'checked':''}>Command Alderheim against the computer</label>
      <label><input type="radio" name="ai" value="no" ${!computer?'checked':''}>Two players on this device</label>
      ${button('start','Start battle '+icon('next'),'gold')}`,
    result:`<h2>${resultText()}</h2><p>Survivor points and bonuses for slain enemy generals. A lead of 10% or less is a draw.</p>${button('report','Review battle '+icon('log'),'gold')}`
  }
  modal.innerHTML=tool('close','Close','close','close')+'<div class="eyebrow">Third edition · '+(content[which]?battleName:u.name)+'</div>'+
    (content[which] || (which==='options'?optionsPanel(u):actionPanel(which,u)))
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}

document.addEventListener('click',e=>{
  const link=e.target.closest('a')
  if(lesson && link?.hash===location.hash && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    return changeLesson()
  }
  const action=e.target.closest('[data-do]')?.dataset.do
  if(!action) return
  if(action.startsWith('spell-')) return chooseSpell(action.slice(6))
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
  if(action==='tutorial') return showChapters()
  if(action.startsWith('rule-')) return showReference(action.slice(5))
  if(action.startsWith('record-')) return review(Number(action.slice(7)))
  if(action.startsWith('pick-')) {
    if(state().pending) return select(state().pending.id)
    return select(action.slice(5))
  }
  if(action.startsWith('command-')) {
    modal.close()
    return commit({kind:action.slice(8),id:selected})
  }
  if(action.startsWith('challenge-') || action.startsWith('join-')) {
    const [kind,target]=action.split('-')
    return commit({kind,id:selected,target})
  }
  if(action.startsWith('single-')) return aim(action.slice(7),true)
  if(action.startsWith('riskhero-')) {
    modal.close()
    return commit({kind:'shoot',id:selected,target:action.slice(9),aimHero:true,risk:true})
  }
  if(action.startsWith('redirect-')) return commit({kind:'redirect',id:selected,target:action.slice(9)})
  if(action.startsWith('shoot-')) return aim(action.slice(6))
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
  if(action.startsWith('turn') || action.startsWith('widen') || action.startsWith('narrow')) {
    modal.close()
    const angle={turnL:-90,turnR:90,turnA:180}[action]
    return commit({kind:angle?'turn':'reform',id:selected,value:angle||Number(action.at(-1))*(action.startsWith('widen')?1:-1)})
  }
  switch(action) {
    case 'fit':fit();renderTools();break
    case 'scale':trueScale=!trueScale;fit();renderTools();break
    case 'minus':case 'plus':changeZoom(action==='plus'?.25:-.25);break
    case 'terrain':grid=!grid;renderTools();renderField();break
    case 'ruler':
      points=[]
      measure=!measure
      notice(measure?'Select two points to measure.':'')
      render()
      break
    case 'unit':case 'armies':tab=action;renderAside();break
    case 'next':select(firstReady());break
    case 'pass':case 'accept':case 'defend':case 'refuse':
    case 'spike':case 'continue':case 'fire':case 'hold':case 'fight':case 'stand':case 'evade':case 'keep':case 'expand':case 'pursue':case 'restrain':
      commit({id:selected,kind:action});break
    case 'undo':{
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
    case 'command':case 'face':case 'new':case 'scenario':case 'guide':showDialog(action);break
    case 'start': {
      const books=B.magic.defaults.map((_,i)=>Array.from(modal.querySelectorAll('.book-'+i),f=>f.value))
      if(!books.every(B.magic.valid)) {
        $('.spellbooks').open=true
        $('.spellbooks [role=alert]').textContent='Choose three different spells for each wizard.'
        return
      }
      reset(modal.querySelector('input:checked').value==='yes',books)
      modal.close()
      break
    }
    case 'close':modal.close();break
    case 'report':modal.close();review(last());break
    case 'forward':review(historyIndex+1);break
    case 'backEvent':review(historyIndex-1);break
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
new ResizeObserver(sizeBoard).observe(table)
// Keep the live battle in memory even when local storage is unavailable.
function changeLesson() {
  const chapter=chapters.find(c=>location.hash===linkFor(c.id))
  if(!chapter && !lesson) return
  if(modal.open) modal.close()
  clearTimeout(autoTimer)
  stopReplay()
  if(!lesson) pausedBattle={records,computer,selected,historyIndex,grid,
    button:$('#new').outerHTML,scenario:$('#scenario').innerHTML}
  lesson=chapter
  document.body.classList.toggle('learning',!!lesson)
  historyIndex=null
  grid=false
  fit()
  if(lesson) {
    computer=false
    $('#new').outerHTML='<a id="new" href="'+home+'" aria-label="Exit tutorial">'+icon('prev',17)+'Exit tutorial</a>'
    $('#scenario').textContent='Field school · Chapter '+(chapters.indexOf(lesson)+1)
    const s=FieldGuide.setup(B,lesson.id)
    records=[{state:s,entry:{kind:'start',message:lesson.summary}}]
    select(lesson.steps[0].cmd.id??firstReady())
  } else {
    records=pausedBattle.records
    computer=pausedBattle.computer
    historyIndex=pausedBattle.historyIndex
    grid=pausedBattle.grid
    $('#new').outerHTML=pausedBattle.button
    $('#scenario').innerHTML=pausedBattle.scenario
    select(pausedBattle.selected)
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
    scheduleAI()
  }
} catch {reset(true)}

changeLesson()
