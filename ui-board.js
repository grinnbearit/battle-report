// @ts-check
// Battlefield SVG renderer, overlays, viewport zoom/pan and pointer interaction.
/** @param {BattleUI} ui */
function createBoardUI(ui) {
  const {B,P,$,table,world,field,crown,sigil,col,button,tool}=ui
  // Fixed SVG units per tabletop inch keep counters, text and overlays in scale.
  const px=100/3,coord=u=>[u.x*px,u.y*px]
  let inchesWide,inchesHigh,viewWidth,viewHeight,reach
  let zoom=1,pan={x:0,y:0},drag=null,trueScale=true,grid=false

  function fit() {zoom=1;pan={x:0,y:0};sizeBoard()}
  function sizeBoard() {
    const board=B.boardOf(ui.state())
    inchesWide=board.width
    inchesHigh=board.height
    viewWidth=inchesWide*px
    viewHeight=inchesHigh*px
    reach=Math.hypot(viewWidth,viewHeight)
    field.setAttribute('viewBox',`0 0 ${viewWidth} ${viewHeight}`)
    field.setAttribute('aria-label',`${inchesWide} by ${inchesHigh} inch field`)
    const ratio=inchesWide/inchesHigh
    // Compact screens dock the controls above the playing surface.
    const bar=matchMedia('(max-width:800px), (max-aspect-ratio:1/1)').matches?36:0
    const w=table.clientWidth,h=table.clientHeight-bar
    // Preserve the original fill-mode stretch limits relative to the 3:2 artwork.
    const stretch=ratio/(3/2)
    const width=trueScale?Math.min(w,h*ratio):Math.max(w,h*1.18*stretch)
    const height=trueScale?width/ratio:Math.max(h,w/1.94/stretch)
    const clamp=(n,d)=>Math.sign(n)*Math.min(Math.abs(n),Math.max(0,d/2))
    pan.x=clamp(pan.x,width*zoom-w)
    pan.y=clamp(pan.y,height*zoom-h)
    world.style.width=width+'px'
    world.style.height=height+'px'
    world.style.transform=`translate(${(w-width*zoom)/2+pan.x}px,${bar+(h-height*zoom)/2+pan.y}px) scale(${zoom})`
    $('#scale div').style.width=width*zoom*6/inchesWide+'px'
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
      // Leave the numbered disc clear of the double frame at the table edge.
      const [dx,dy]=options.find(([a,b])=>x+a-r>=0 && x+a+r<=viewWidth && y+b>=25 && y+b<=viewHeight-25 &&
        !occupied.some(t=>Math.abs(x+a-t.x)<t.w+r+3 && Math.abs(y+b-t.y)<t.h+14)) ||
        [0,y<viewHeight/2?h+23:-h-23]
      occupied.push({x:x+dx,y:y+dy,w:r,h:11})
      return {dx,dy}
    })
  }
  function line(pts,color,arrow=false) {
    const [x,y,x2,y2]=pts.map(n=>n*px)
    return `<path d="M${x} ${y}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${arrow?6:3}" stroke-dasharray="${arrow?'12 5':'6 4'}" marker-end="url(#head)" />`
  }
  function piece(u,{dx,dy}) {
    const s=ui.state(),act=ui.active(),m=ui.mode()
    const [x,y]=coord(u),w=u.w*px,h=u.h*px,sw=w/u.files,sh=h/u.rows
    const sel=ui.selected()===u.id && !ui.measure()
    const marked=!ui.reviewing() && !ui.measure() && !s.pending && ui.eligible(act) &&
      (m==='declare' && B.targets(s,act).includes(u) ||
       m==='shoot' && B.shots(s,act,u).length>0)
    const facing=new Map()
    for(const g of B.allocations(s,u)) {
      if(g.face) for(const i of g.bases) facing.set(i,g.face)
    }
    const trophies=B.standards.carried(s,u).filter(f=>f.owner!==u.id)
    let counters=''
    for(let i=0;i<u.max;i++) {
      const row=Math.floor(i/u.files),n=Math.min(u.files,u.n-row*u.files)
      if(i>=u.n) break
      const cx=(i%u.files+(u.files-n)/2+.5)*sw-w/2,cy=(row+.5)*sh-h/2
      const face=facing.get(i)||0
      const hero=B.heroSlot(u)===i
      const ink=hero?'#ffde78':B.officer(u) && i===B.centre(u)?'#ffce4f':'#fff4d4'
      const device=B.hasStandard(u) && u.standardSlot===i?devices.standard:trophies.some(f=>f.slot===i)?devices.trophy:
        hero?'<title>'+u.hero.name+' · '+u.hero.w+'/2 wounds</title><circle r="11" fill="#242019" stroke="#ffdb76" stroke-width="1.35"/>'+(u.hero.wizard?sigil:crown):u.mount?mountedDevice(u,face):devices[u.weapon==='great'?'axe':u.weapon]
      counters+=`<g transform="translate(${cx} ${cy})">
        <rect x="${-sw/2+1}" y="${-sh/2+1}" width="${sw-2}" height="${sh-2}" fill="url(#${u.side?'red':'blue'})" stroke="${u.side?'#efaa78':'#9ac4e3'}" stroke-opacity=".48" stroke-width=".95"/>
        <g transform="rotate(${(u.side?180:0)+(u.mount?0:face)}) scale(${sw/24})" color="${ink}" fill="${ink}">${device}</g></g>`
    }
    if(u.engine) counters=engineCounter(u,w,h)
    const outline=sel?'#ffda6f':'#ffefe4'
    const rect=d=>`x="${-w/2-d}" y="${-h/2-d}" width="${w+2*d}" height="${h+2*d}"`
    return `<g data-id="${u.id}" tabindex="0" class="piece" role="button" aria-label="${u.name}, ${u.n} models${B.hasStandard(u)?', regimental standard':''}${trophies.map(t=>', carrying '+t.name+' standard').join('')}" transform="translate(${x} ${y})">
      <g transform="rotate(${u.a})">
        <rect ${rect(3)} transform="translate(2 4)" fill="#271806" opacity=".52" filter="url(#shadow)"/>
        ${sel||marked?`<rect ${rect(9)} fill="none" stroke="${marked?'#982211':'#583615'}" stroke-width="5"/>
        <rect ${rect(9)} fill="none" stroke="${outline}" stroke-width="3" ${marked?'stroke-dasharray="7 4"':''}/>`:''}
        <rect class="base" ${rect(2)} rx="1" fill="${u.side?'#511915':'#0e2033'}" stroke="#261c14" stroke-width="2"/>
        ${counters}
        ${Object.values(u.contacts).includes(0)?'':`<path d="M-11 ${-h/2-5}l11 -13 11 13Z" fill="${sel?'#ffda6f':col(u.side)}" stroke="${sel?'#432f12':'#fff2cd'}" stroke-width="1.8"/>`}
      </g>
      <circle cx="${dx-u.name.length*4.7-16}" cy="${dy-1}" r="12" stroke="#fff2cf" stroke-width="2" fill="${col(u.side)}"/>
      <text class="folio" x="${dx-u.name.length*4.7-16}" y="${dy+4}">${s.units.indexOf(u)+1}</text>
      <text class="unitname" x="${dx+4}" y="${dy+6}">${u.name}${u.routing?' · Routing':u.unformed?' · Unformed':''}</text>
      ${s.declarations.some(d=>d.id===u.id) || u.done && [P.MOVE,P.RESERVE,P.SHOOT].includes(s.phase) ? `<circle cx="${w/2}" cy="${-h/2}" r="12" fill="#273e32" stroke="#fbeabc" stroke-width="2"/><path d="m${w/2-6} ${-h/2} 4 5 8-10" stroke="white" stroke-width="3" fill="none"/>`:''}
    </g>`
  }
  function shotOverlay({start,aim,end,stone},isPreview=false) {
    const path=(a,b)=>`M${a.x*px} ${a.y*px} L${b.x*px} ${b.y*px}`
    const target=stone?aim:end
    const sight=path(start,target)
    const ring=(p,r,fill,stroke,dash='')=>`<circle cx="${p.x*px}" cy="${p.y*px}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-dasharray="${dash}"/>`
    return `<g pointer-events="none" clip-path="url(#plate)">
      <path d="${sight}" stroke="#3a211a" stroke-width="5" opacity=".85"/>
      <path d="${sight}" stroke="#ffe085" stroke-width="2.5" stroke-dasharray="10 5"/>
      ${stone && !isPreview?'<path d="'+path(aim,end)+'" stroke="#902c1c" stroke-width="4" stroke-dasharray="6 4"/>':''}
      ${stone?ring(end,px,'#d6492244','#822516')+ring(end,px-3,'none','#ffdc7d'):''}
      ${ring(aim,14,'#231e1977','#fff1b7')}
      <path d="M-22 0h17m10 0h17M0-22v17m0 10v17" transform="translate(${aim.x*px} ${aim.y*px})" stroke="#fff2b5" stroke-width="3"/>
      ${ring(aim,4,'#971d12','#fff3b6')}</g>`
  }
  function gunOverlay(u) {
    const {x,y}=B.artillery.origin(u),stone=u.engine==='stone',r=12*px,k=r/Math.sqrt(2)
    return `<g pointer-events="none" transform="translate(${x*px} ${y*px}) rotate(${u.a})">
      <path d="M${-reach} ${-reach}L0 0 ${reach} ${-reach}" fill="${col(u.side)}" fill-opacity=".1" stroke="${col(u.side)}" stroke-width="3" stroke-dasharray="9 5"/>
      ${stone?`<path d="M0 0L${-k} ${-k}A${r} ${r} 0 0 1 ${k} ${-k}Z" fill="#43241122" stroke="#6e2419" stroke-width="3" stroke-dasharray="6 6"/>`:''}</g>`
  }
  function batteryOverlay(s,entry) {
    const les=ui.lesson()
    const step=les?.steps[ui.last()]?.cmd
    const point=les?(step?.kind==='bombard'?step:null):ui.aimPoint()
    const u=ui.active()
    if(!ui.reviewing() && point && u?.engine && ui.eligible(u)) {
      const shot=B.artillery.aim(s,u,point)
      if(!shot.error) return shotOverlay({start:shot.start,aim:point,end:shot.end||point,stone:u.engine==='stone'},true)
    }
    return entry.shot?shotOverlay(entry.shot):''
  }
  function overlay(u) {
    const s=ui.state()
    if(ui.reviewing()) return ''
    if(u.engine && (s.phase===P.SHOOT && ui.eligible(u) || s.pending?.kind==='response')) return gunOverlay(u)
    if((s.phase===P.SHOOT && ui.eligible(u) || s.pending?.kind==='response' && u.range) && u.range) {
      const [x,y]=coord(u),w=(u.w-u.base)*px/2,h=(u.h-u.base)*px/2
      return `<g transform="translate(${x} ${y}) rotate(${u.a}) translate(0 ${-h})" pointer-events="none">
        <path d="M${-w-reach} ${-reach} L${-w} 0 H${w} L${w+reach} ${-reach}" fill="${col(u.side)}" fill-opacity=".11" stroke="${col(u.side)}" stroke-width="2.7" stroke-dasharray="9 5"/></g>`
    }
    const lines=s.declarations.map(d=>{
      const from=B.unit(s,d.id),to=B.unit(s,d.target)
      return line([from.x,from.y,to.x,to.y],col(from.side),true)
    }).join('')
    if(!ui.eligible(u) || s.pending || ![P.MOVE,P.RESERVE].includes(s.phase)) return lines
    const [x,y]=coord(u)
    return `<g pointer-events="none" transform="translate(${x} ${y}) rotate(${u.a})">
      <path d="M0 ${-u.h*px/2-24}v-37m-10 10 10-10 10 10" stroke="${col(u.side)}" stroke-width="4" fill="none"/></g>`
  }
  function preview(p) {
    const g=$('#preview')
    g.innerHTML=''
    const pts=ui.points()
    if(ui.measure() && pts.length) {
      const [a,b=p]=pts
      g.innerHTML=`<circle cx="${a.x*px}" cy="${a.y*px}" r="5" fill="#271f17"/>`
      if(b) g.innerHTML+=line([a.x,a.y,b.x,b.y],'#271f17')+
        `<text class="unitname" x="${(a.x+b.x)*px/2}" y="${(a.y+b.y)*px/2-12}">${B.fmt(Math.hypot(a.x-b.x,a.y-b.y))}</text>`
    }
  }
  function renderField() {
    const s=ui.state(),entry=ui.current().entry,sel=ui.selected()
    const board=B.boardOf(s)
    if(board.width!==inchesWide || board.height!==inchesHigh) sizeBoard()
    const units=B.live(s).sort((a,b)=>Number(a.id===sel)-Number(b.id===sel))
    const labels=labelPositions(units)
    field.innerHTML=`<defs>
      <clipPath id="plate"><rect width="${viewWidth}" height="${viewHeight}"/></clipPath>
      <pattern id="grid" width="${px}" height="${px}" patternUnits="userSpaceOnUse"><path d="M0 ${px}V0H${px}" fill="none" stroke="#4e3a21" stroke-width="1.5" opacity=".43"/></pattern>
      <linearGradient id="blue" x2="0" y2="1"><stop stop-color="#396796"/><stop offset="1" stop-color="#16395e"/></linearGradient>
      <linearGradient id="red" x2="0" y2="1"><stop stop-color="#b64232"/><stop offset="1" stop-color="#81231f"/></linearGradient>
      <filter id="shadow" x="-25%" y="-30%" width="150%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
      <marker id="head" markerWidth="5" markerHeight="5" refX="4" refY="2" orient="auto"><path d="m0 0 4 2-4 2Z" fill="#29221a"/></marker></defs>
      ${grid?board.terrain.map(t=>`<rect x="${(t.x-t.w/2)*px}" y="${(t.y-t.h/2)*px}" width="${t.w*px}" height="${t.h*px}" transform="rotate(${t.a} ${t.x*px} ${t.y*px})" fill="#42352033" stroke="#4a3b2677" stroke-dasharray="5 4"/>`).join(''):''}
      ${ui.reviewing() && entry.arrow?line(entry.arrow,'#251e15',true):''}
      <g clip-path="url(#plate)">${overlay(ui.active())}</g>
      ${(s.emplacements||[]).map(t=>`<g transform="translate(${t.x*px} ${t.y*px}) rotate(${t.a}) scale(1.25)" color="#534432" opacity=".7">
        <title>${t.captured?'Captured':'Abandoned'} engine</title>${engineDevice(t.engine)}<path d="M-10-10 10 10M10-10-10 10" stroke="#912718" stroke-width="3"/></g>`).join('')}
      ${units.map((u,i)=>piece(u,labels[i])).join('')}
      ${batteryOverlay(s,entry)}
      ${ui.reviewing() && entry.arrow?line(entry.arrow,'#fff2d5',true).replace('stroke-width="6"','stroke-width="2"'):''}
      <g id="preview" pointer-events="none"></g>`
    if(ui.measure()) preview()
  }
  function renderTools() {
    const recs=ui.records()
    $('#tools').innerHTML=`<div class="cluster">${tool('minus','Zoom out','minus','',zoom<=1?'disabled':'')}
      ${button('fit',Math.round(zoom*100)+'%','','id="zoom" title="Reset view"')}
      ${tool('plus','Zoom in','plus','',zoom>=3?'disabled':'')}${tool('scale','Fit at equal scale','fit',trueScale?'on':'')}</div>
      <div class="cluster">${tool('terrain','Show terrain boundaries','grid',grid?'on':'')}
      ${ui.reviewing() && recs[ui.last()].state.winner!==null?tool('ruler','Measure the recorded position','ruler',ui.measure()?'on':''):tool('scenario','Scenario and rules','info')}</div>`
    $('#scale').hidden=!ui.reviewing() || recs[ui.last()].state.winner===null
    $('#undo').innerHTML=ui.canWithdraw()?
      button('undo',icon('undo',17)+'Withdraw declaration'):''
  }
  function position(e) {
    const r=world.getBoundingClientRect()
    return {x:(e.clientX-r.left)/r.width*inchesWide,y:(e.clientY-r.top)/r.height*inchesHigh}
  }
  function bindBoard() {
    table.addEventListener('pointerdown',e=>{
      if(e.target.closest('button') || e.button!==0 || !e.isPrimary) return
      const id=e.target.closest('[data-id]')?.dataset.id
      drag={x:e.clientX,y:e.clientY,pan:{...pan},id,
        moving:id===ui.selected() && ui.eligible(ui.active()) && ui.mode()==='move' && !ui.measure() && !ui.state().pending}
      table.setPointerCapture(e.pointerId)
    })
    table.addEventListener('pointermove',e=>{
      if(drag) {
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y
        if(Math.hypot(dx,dy)>3) drag.moved=true
        if(drag.moving && drag.moved) {
          const r=world.getBoundingClientRect()
          drag.dest={x:ui.active().x+dx/r.width*inchesWide,y:ui.active().y+dy/r.height*inchesHigh}
          preview(drag.dest)
        } else if(drag.moved) {
          pan={x:drag.pan.x+dx,y:drag.pan.y+dy}
          sizeBoard()
        }
      } else if(!e.target.closest('button') && (ui.measure() || !e.target.closest('[data-id]'))) preview(position(e))
      else preview()
    })
    table.addEventListener('pointerup',e=>{
      if(!drag || !e.isPrimary) return
      if(drag.dest) {preview();ui.advance(drag.dest)}
      else if(!drag.moved) ui.activate(drag.id,position(e))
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
    new ResizeObserver(sizeBoard).observe(table)
  }

  return {
    fit,sizeBoard,changeZoom,renderField,renderTools,preview,position,bindBoard,
    toggleScale:()=>{trueScale=!trueScale;fit();renderTools()},
    toggleGrid:()=>{grid=!grid;renderTools();renderField()},
    getGrid:()=>grid,
    setGrid:v=>{grid=v}
  }
}
