// @ts-check
// Inspector sidebar, order controls, modals, battle report, rules reference and field school views.
/** @param {BattleUI} ui */
function createPanelsUI(ui) {
  const {B,P,$,modal,scenario,battleName,chapters,rules,home,linkFor,badge,button,actButton,tool}=ui
  const battleReport=createReport(B)
  const phaseIcons=['charge','steps','fight','army','hold','shoot','magic']
  const orderIcons={positionFlag:'army',targetFlag:'fight',capture:'army',decline:'hold',bombard:'shoot',spike:'sword',cast:'magic',augment:'shield',rest:'hold',shoot:'shoot',fire:'shoot',move:'steps',turn:'turn',charge:'charge',hold:'hold',declare:'charge',stand:'shield',evade:'steps',wheel:'turn',pursue:'charge',expand:'army',keep:'hold',fight:'fight',end:'army',start:'log'}
  const statNames={m:'Movement in inches',ws:'Weapon skill',bs:'Ballistic skill',i:'Initiative',str:'Strength',t:'Toughness',save:'Armour save',ld:'Leadership',cl:'Cool'}
  const number=n=>String(n).padStart(2,'0')

  function portrait(u) {
    if(u.engine) return enginePortrait(u.engine)
    if(u.race==='dwarf' || !u.race && u.weapon==='crossbow') return dwarfPortrait
    return `<div class="portrait" style="background-position:${u.portrait%4*100/3}% ${Math.floor(u.portrait/4)*100}%"></div>`
  }
  function faction(side) {
    return `<div class="faction ${side?'red':''}">${icon('army',15)}${B.sideNames(ui.state())[side]}</div>`
  }
  function roster() {
    const s=ui.state()
    return B.sideNames(s).map((name,i)=>`<div class="roster">${faction(i)}
      ${s.units.filter(u=>u.side===i).map(u=>actButton('pick',{target:u.id},
        portrait(u)+(u.hero?badge(u.hero):'')+(s.units.indexOf(u)+1)+' · '+u.name+`<span class="spacer">${u.routing?'Routing':u.unformed?'Unformed':B.engaged(u)?'Melee':B.ready(s,u)?'Ready':''}</span><small>${u.n}/${u.max}</small>`,'row',u.n?'':'disabled')).join('')}</div>`).join('')
  }
  function entryTitle(s) { return 'Turn '+s.turn+' · '+B.phases[s.phase] }
  function logLine(record,i) {
    const {entry,state:s}=record
    const glyph=entry.rolls?.length?'dice':orderIcons[entry.kind]||'log'
    return actButton('record',{index:i},icon(glyph,17)+`<span>${entry.kind==='end'?'<span class="eyebrow">'+entryTitle(s)+'</span>':''}${entry.message}</span>`,'log-entry'+(ui.historyIndex()===i?' now':''))
  }
  function dice(rolls=[]) {
    return rolls.map(r=>`<div class="roll"><strong>${r.name} ${r.threshold?r.threshold+'+':''}</strong>
      ${r.rolls.map((n,i)=>`<i title="${i===0 && r.marked?'Against the leader':''}" class="${i===0 && r.marked?'marked ':''}${(r.pass??(n>=r.threshold))?'pass':''}">${n}</i>`).join('')}</div>`).join('')
  }
  function related(links,i) {
    return (links.get(i)||[]).map(({to,label})=>actButton('record',{index:to},label+icon(to>i?'next':'prev',13),'related')).join('')
  }
  function turningPoints(recs,{points,links,firstFight,brawls}) {
    const end=recs.at(-1).state
    const facts=[firstFight===null?'No melee between armies':'First melee between armies on turn '+recs[firstFight].state.turn]
    if(brawls) facts.unshift(brawls+' Orc brawl'+(brawls===1?'':'s'))
    const rows=points.map(({i,title,text,topic})=>{
      const r=recs[i],side=battleReport.side(r)
      const stamp='Turn '+r.state.turn+' · '+B.sideNames(r.state)[side]+' · Event '+(i+1)
      const jump=actButton('record',{index:i},`<span><span class="eyebrow ${side?'red':''}">${stamp}</span>
        <strong>${title}</strong>${text}</span>`+icon('next',16),'moment')
      const rule=actButton('rule',{topic},icon('book',14)+rules.find(r=>r.id===topic).title,'cite')
      return '<li>'+jump+'<div class="sources">'+rule+related(links,i)+'</div></li>'
    })
    const heading=end.winner===null?'Battle in progress':verdict(end)
    const score=end.winner===null?'':'<span>'+B.points(end,0)+'–'+B.points(end,1)+' pts</span>'
    return `<h2 class="verdict">${heading}${score}</h2>
      <p>${facts.join(' · ')}</p>
      ${rows.length?'<ol class="moments">'+rows.join('')+'</ol>':'<p>No turning points yet. Open the full timeline to review each order.</p>'}`
  }
  function report() {
    const r=ui.current(),recs=ui.records(),i=ui.historyIndex(),overview=ui.overview()
    const summary=battleReport.summarize(recs)
    const tabs=button('turning-points','Turning points','','aria-pressed="'+overview+'"')+
      button('timeline','Full timeline','','aria-pressed="'+!overview+'"')
    const title=ui.trial()?'Trial report':'Battle report'
    const head=`<div class="history"><div class="eyebrow">${title} · ${i+1} of ${recs.length}</div>
      <div class="report-tabs">${tabs}</div>`
    if(overview) return head+turningPoints(recs,summary)+'</div>'
    const cause=summary.links.get(i)?.find(link=>link.to<i)
    const fork=ui.trial() || ui.lesson()?'':r.state.winner===null?
      button('try',icon('turn',15)+'Try from here','paperbtn','title="Try alternate orders after this event"'):
      '<small>Choose an earlier event to try another order.</small>'
    return head+`<h2>${entryTitle(r.state)}</h2><div class="report-action">${faction(battleReport.side(r))}${fork}</div><p>${r.entry.message}</p>
      <div class="breakdown">${ruleButton(r.state,r.entry,cause?.topic)}${related(summary.links,i)}${(r.entry.notes||[]).map(n=>'<p>'+n+'</p>').join('')}${dice(r.entry.rolls)}</div>
      <div id="timeline">${recs.map(logLine).join('')}</div>
      </div>`
  }
  function mountDetails(u) {
    const m=u.mount
    if(!m) return ''
    return `<div class="mount">
      <div><strong>${m.name}</strong> · 1 ${m.attack} · WS${m.ws} S${m.str} I${m.i}</div>
      <div>Charge ${B.fmt(2*u.m)} · Save ${u.save}+ ${actButton('rule',{topic:'cavalry'},icon('book',14)+' Cavalry','cite')}</div>
    </div>`
  }
  function characterPanel(u) {
    const h=u.hero
    if(!h || !u.n) return ''
    const status=u.solo?'Independent':h.handover?'Handing over':h.leads?'Commanding':h.rear?'Rear rank':'Attached'
    const canOrder=!ui.lesson() && !ui.busy() && B.heroOrders(ui.state(),u).length
    return `<section class="general">
      <div>${badge(h)}<strong>${h.name}</strong><span>${h.w}/2 W</span>
        ${actButton('rule',{topic:h.wizard?'magic':'heroes'},icon('book',15),'cite','aria-label="Character rules"')}</div>
      <div>WS${h.ws} · S${h.str} · T${h.t} · I${h.i} · A${h.attacks} · Ld${h.ld} · Sv ${h.save>6?'–':h.save+'+'}</div>
      ${h.wizard?`<div><b>${h.mp}/${h.power} MP</b><meter min="0" max="${h.power}" value="${h.mp}"></meter>Int ${h.int} · WP ${h.wp}</div>`:''}
      ${h.hammer||h.aura?'<div>'+[h.hammer?'Hammerhand':'',h.aura?'Aura of Resistance':''].filter(Boolean).join(' · ')+'</div>':''}
      ${h.injured?'<div>Broken leg · M '+h.m+'″</div>':''}
      <div>${h.wizard?'Wizard · Magic '+h.level:'General'} · ${status}${canOrder?button('command',(h.wizard?'Orders ':'Hero orders ')+icon('next',13),'cite'):''}</div>
    </section>`
  }
  function commandPanel(s,u) {
    const names={lead:'Take command',leave:'Leave unit',handover:'Hand over command',rear:'Move to rear',front:'Move to front'}
    const actions=B.heroOrders(s,u).map(k=>actButton('commandOrder',{order:k},names[k],'paperbtn','','command-'+k)).join('')
    return `<h2>${u.hero.name}</h2><p>Level 10 ${u.hero.wizard?'wizard':'general'} · ${u.hero.points} points · ${u.hero.wizard?'Staff, unarmoured. Prepared spells include '+u.hero.spells.map(k=>B.magic.spells[k].name).join(', '):'Hand weapon, light armour and shield'}.</p>
      <p>Taking command gives ${u.name} Leadership ${u.hero.ld}. Handing command back takes until the start of your next turn.</p>
      <p>A hero in the rear can still answer challenges. Leave before declaring charges, then select an eligible foot regiment during movement to join its ranks.</p>
      <div class="buttons">${actions}</div>${actButton('rule',{topic:'command'},icon('book',14)+' Joining and command','cite')}`
  }
  function enginePanel(u) {
    const stone=u.engine==='stone'
    const status=u.disabled || (stone?'1″ radius':'Heat '+u.heat)
    const problem=u.disabled?'':B.artillery.blocked(ui.state(),u)
    return `<section class="general battery">
      <div><strong>${status}</strong><span>${u.disabled?'Out of action':u.n===1?'Alternate turns':'Every turn'}</span>${actButton('rule',{topic:'engines'},icon('book',16),'cite','aria-label="Crew rules"')}</div>
      <div>${stone?'12–48″ · S5 · −2 save':'48″ · S7 to 12″ · −3 save'} · D4 wounds</div>
      ${problem?'<b>'+problem+'</b>':!u.disabled && !stone && u.heat?'<b>Burst on '+Math.max(1,7-u.heat)+'+ · skip a turn to cool</b>':''}
    </section>`
  }
  function gunOrders(s,u) {
    const stone=u.engine==='stone'
    const point=ui.aimPoint(),shot=point && B.artillery.aim(s,u,point)
    const targets=B.enemies(s,u).filter(v=>!B.artillery.aim(s,u,v).error)
    const centre=targets.map(v=>actButton('lay',{target:v.id},v.name,'paperbtn')).join('')
    const title=point?(stone?shot.blind?'Speculative shot':'Direct shot':'Cannon line'):'Choose aim'
    const hint=point?(shot.risk?'Friendly troops are in the line of fire. ': '')+
      (stone?'13+ on D20 lands on target. Otherwise scatter '+(shot.blind?'2D12':'2D6')+'″. A miss can hit friends.':
        'Two hits per rank, up to six ranks. Strength drops by one per 12″.')+' Tap the field to adjust.':
      'Tap a point in the shaded arc or choose a unit centre below. '+(stone?'The dashed circle marks the 12″ minimum.':'The ball continues past the aim point.')
    const actions=point?button('bombard',icon('shoot',16)+(shot.risk?'Risk friendly fire':stone?'Loose stone':'Fire cannon'),'gold')+button('unlay','Clear aim','paperbtn'):centre
    return `<div class="orders gun-orders"><div class="label">${title}${ruleButton(s)}</div><p class="hint">${hint}</p><div class="buttons">${actions}</div></div>`
  }
  function contactList(u) {
    const s=ui.state()
    return '<div class="contacts">'+B.allocations(s,u).map(g=>
      '<div><strong>'+B.edgeName(g.face)+'</strong> '+B.unit(s,g.id).name+'<span>'+g.total+' attack'+(g.total===1?'':'s')+'</span></div>').join('')+'</div>'
  }
  function prepareBooks() {
    if(!scenario.wizards?.length) return ''
    return `<details class="spellbooks"><summary>Prepare spells · 3 per wizard</summary>
      <p>Choose three different spells for each wizard. Each starts with 10 magic points.</p>
      ${scenario.wizards.map(id=>B.magic.wizard(id)).map(({name,spells},i)=>`<h3>${name}</h3>
        ${spells.map((key,j)=>`<select class="book-${i}" aria-label="${name} spell ${j+1}">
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
      return panel('Magic',mage && mage!==u?actButton('pick',{target:mage.id},icon('magic')+mage.hero.name,'paperbtn'):'',reason)
    }
    const spells=h.spells.map(k=>{
      const a=B.magic.spells[k],noTarget=!B.magic.targets(s,u,k,combat?.ids).length
      if(combat && noTarget) return ''
      const label=h.mp<a.cost?'Low MP':noTarget?'No target':a.cost+' MP'
      return actButton('spell',{spell:k},icon('magic',16)+a.name+'<span>'+label+'</span>','paperbtn spell',noTarget||h.mp<a.cost?'disabled':'')
    }).join('')
    const rest=combat?button('defer','Keep spell for later','paperbtn'):
      B.magic.canRest(s,u)?button('rest',icon('hold',16)+' Rest · +1 MP','paperbtn'):''
    return panel((combat?'Combat magic':'Cast once')+' · 2D6 ≤ '+B.magic.threshold(h),spells+rest,
      combat?'Wounds count towards the combat result. Casting uses your attempt for this turn.':'Choose a spell to see its targets. You pay the cost even if the roll fails.')
  }
  function chooseSpell(key) {
    const s=ui.state(),u=ui.active(),a=B.magic.spells[key]
    const list=B.magic.targets(s,u,key,s.pending?.result?.ids)
    const boost=a.save?pointsMenu(u.hero.mp-a.cost,'attack','Enhance attack · −1 WP per point'):''
    openBook(a.name,`<p><strong>${u.hero.name} · ${a.cost} MP${a.range?' · '+a.range+'″':''} · p. ${a.page}</strong></p>
      <p>${a.text}</p>${boost}
      ${list.some(t=>t.risk)?'<p><strong>Friendly fire.</strong> Each hit could land on your own troops. Choose a marked target to accept the risk.</p>':''}
      <h3>Choose a target</h3><p>Roll 2D6 ≤ ${B.magic.threshold(u.hero)}.${a.range?' Measure after casting.':''}</p>
      <div class="buttons">${list.map(t=>actButton('cast',{spell:key,target:t.id,character:t.character?1:0},
        icon('magic',16)+(t.risk?'Risk fire · ':'Cast · ')+t.name+(t.sheltered?' · half range':''),'paperbtn')).join('')}</div>`)
  }
  function verdict(s) {
    return s.winner===2?'Draw':B.sideNames(s)[s.winner]+' victory'
  }
  function resultText() {
    const s=ui.state()
    return verdict(s)+' · '+[B.points(s,0),B.points(s,1)].join(' – ')+' pts'
  }
  function flagSummary(s) {
    if(!s.standards) return ''
    return '<h3>Regimental standards</h3><p>Gold flags add +1 in front. A white flag marks a recovered or captured standard. Each enemy flag held is worth 50 points.</p>'+
      s.standards.map(f=>{
        const holder=B.unit(s,f.holder)
        const status=holder?(holder.id===f.owner?(f.slot??holder.standardSlot)<holder.files?'Front rank · +1':'Rear rank':holder.name+(holder.side===f.side?' · recovered':' · trophy')):
          f.awarded!=null?'Recovered by '+B.sideNames(s)[f.awarded]:s.pending && s.phase===P.COMBAT?'Down':'On the ground'
        return '<p><strong>'+f.name+'</strong> · '+status+'</p>'
      }).join('')
  }
  function animosityDetails(s,u) {
    if(!s.animosity || u.race!=='orc') return ''
    const q=s.quarrel
    const text=s.brawl?'Fighting the other Boyz. Leaders stand aside.':
      u.interrupted===B.round(s)?'Enemy interrupted the brawl. A push-back this turn means rout.':
      u.brawlRout?'Will pass the first eligible rally test.':
      q?.charge?(q.charge===u.id?'Must charge the other Boyz.':'Must receive a friendly charge.'):
      q?.jeers.includes(u.id)?'Must approach the other Boyz. No reserve move.':
      u.noReserve?'No reserve move this turn.':
      'Check at the start of the Orc turn if the other Boyz are within 12″ and the Dwarfs are farther away than 12″.'
    return '<div class="hint">'+actButton('rule',{topic:'animosity'},icon('book',14)+' Animosity','cite')+' '+text+'</div>'
  }
  function hatredDetails(s,u) {
    if(!s.hatred || u.race!=='dwarf') return ''
    let text='Melee +1 to hit · Must pursue routing Orcs.'
    if(!s.pending && B.ready(s,u)) {
      if(s.phase===P.CHARGE) text='Finish without charging to test Cool if an Orc is in reach.'
      if(s.phase===P.SHOOT) text='End shooting to test Cool if you want to hold fire against an Orc in range.'
    }
    return '<div class="hint">'+actButton('rule',{topic:'hatred'},icon('book',14)+' Hatred','cite')+' '+text+'</div>'
  }
  function flagDetails(s,u) {
    let html=u.standardLoss && !u.solo?'<p class="hint">Lost standard · −'+u.standardLoss+' Leadership</p>':''
    if(B.hasStandard(u)) html+='<div class="hint">Regimental standard · '+(u.standardSlot<u.files?'front rank, +1 to combat result':'rear rank, no bonus')+'</div>'
    for(const f of B.standards.carried(s,u)) {
      if(f.owner!==u.id) html+='<p class="hint">'+f.name+' standard · '+(u.side===f.side?'recovered':'50 points if held')+'</p>'
      const slots=B.standards.positions(s,u,f)
      if(!slots.length || ui.busy() || ui.lesson()) continue
      html+='<div class="flag-order"><select id="flag-'+f.owner+'" aria-label="Position for '+f.name+' standard">'+
        slots.map(i=>'<option value="'+i+'">Rank '+(1+Math.floor(i/u.files))+' · File '+(i%u.files+1)+'</option>').join('')+
        '</select>'+actButton('positionFlag',{target:f.owner},'Move flag','paperbtn')+'</div>'
    }
    return html
  }
  function orders(u) {
    const s=ui.state(),p=s.pending
    let title='Orders',actions='',hint=''
    /** @param {SimpleAction} kind */
    const order=(kind,label,glyph,primary=false,disabled=false)=>button(kind,icon(glyph,17)+label,'paperbtn'+(primary?' active':''),disabled?'disabled':'')
    if(s.winner!==null) {
      hint=resultText()
      actions=order('report','Report','log')+(ui.trial()?order('compare','Compare','army'):order('new','New battle','reset'))
    } else if(ui.busy()) hint='Enemy orders · '+B.sideNames(s)[1]
    else if(u.engine && s.phase===P.SHOOT && ui.eligible(u) && !p) return gunOrders(s,u)
    else if(['augment','battleMagic'].includes(p?.kind) || !p && s.phase===P.MAGIC) return magicOrders(s,u)
    else if(p) {
      if(p.kind==='brawl') {
        title='Animosity fight'
        hint=u.name+' fight '+B.unit(s,p.target).name+'. Both leaders stand aside. The winning unit tests Leadership to halt the fight.'
        actions=order('fight','Resolve brawl','fight',true)
      }
      if(p.kind==='hatred') {
        const charge=s.phase===P.CHARGE
        title=charge?'Compulsory charge':'Compulsory shot'
        hint='Cool test failed. '+(p.choices.length>1?'Choose between equally near enemies.':'Hatred forces an attack on the nearest eligible enemy.')
        actions=p.choices.map(id=>{
          const v=B.unit(s,id)
          const label=charge?'Charge ':B.friendlyFire(s,v)?'Risk friendly fire · ':'Shoot at '
          return actButton(charge?'target':'shoot',{target:id},icon(charge?'charge':'shoot',17)+label+v.name,'paperbtn active')
        }).join('')
      }
      if(p.kind==='targetFlag') {
        title='Target the bearer?'
        const flag=B.standards.flag(s,p.owner)
        hint=p.attacker+' can direct up to '+p.max+' blows at the '+flag.name+' standard. A slain bearer gives no bonus. Remaining blows follow the usual allocation.'
        actions=actButton('targetFlag',{value:0},icon('hold',17)+'Spare bearer','paperbtn')+Array.from({length:p.max},(_,i)=>
          actButton('targetFlag',{value:i+1},icon('fight',17)+(i+1)+(i?' blows':' blow'),'paperbtn'+(i===0?' active':''))).join('')
      }
      if(p.kind==='capture') {
        title='Contest the '+B.standards.flag(s,p.owner).name+' flag?'
        hint='Choose who advances. Fight again immediately. The loser must test for rout, even below 25% losses. Decline to leave the flag on the ground.'
        actions=p.choices.map(id=>actButton('capture',{target:id},icon('army',17)+B.unit(s,id).name,'paperbtn active')).join('')+order('decline','Decline','hold')
      }
      if(p.kind==='flagFight') {
        title='Fight for the standard'
        hint=p.claims.map(c=>B.standards.flag(s,c.owner).name).join(' and ')+' · The flag is down. Follow-up and eligible charge bonuses count. A draw leaves it on the ground.'
        actions=order('fight','Fight again','fight',true)
      }
      if(p.kind==='challenge') {
        title=p.personal?'Hero challenge':'Challenge a leader'
        actions=p.choices.map(v=>actButton('challenge',{target:v.id},icon('fight',17)+'Challenge '+v.name,'paperbtn active')).join('')+order('pass','Pass','next')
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
        actions=p.choices.map(id=>actButton('redirect',{target:id},icon('charge',17)+B.unit(s,id).name,'paperbtn active')).join('')+order('continue','Continue straight','next')
      }
      if(p.kind==='pursuit') {
        const foe=B.unit(s,p.target),forced=B.psychology.hates(s,u,foe)
        title=forced?'Compulsory pursuit':'Enemy routing'
        hint=u.name+' get a free hack against '+foe.name+'. '+(forced?'Hatred forces pursuit.':'Restraining pursuit requires a Leadership test.')
        actions=order('pursue','Pursue','charge',true)+(forced?'':order('restrain','Restrain','hold'))
      }
      if(p.kind==='expand') {
        title='Follow-up'
        hint='Keep your ranks or widen the front to '+Math.min(u.files+4,u.n)+' files without a test.'
        actions=order('keep','Keep ranks','hold',true)+order('expand','Expand','expand')
      }
    } else if(s.phase===P.RALLY) {
      title='Rallying'
      hint=ui.current().entry.message
    } else if(!ui.eligible(u)) {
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
        return actButton('target',{target:v.id},icon('charge',17)+label,'paperbtn active')
      }).join('')
      if(pinned && Object.values(pinned.contacts).includes(0)) {
        title='Declare a '+B.edgeName(B.faceOf(u,pinned))+' charge'
        hint=pinned.name+' are fighting to their front. '+(pinned.mount?.attack==='stomp'?
          'Warhorses defending the second edge can prevent panic.':'A clean hit tests Cool '+(pinned.cl-Number(!!pinned.mount))+'.')
      } else hint=targets.length?'Choose a target or finish declarations. Range is checked after both sides commit.':'No visible targets. Finish declarations to move.'
      if(u.weapon==='crossbow' && s.turn===1) hint='Finish declarations and end movement without moving. Fire down each lane to compare the armour saves.'
    } else if(s.phase===P.SHOOT) {
      const targets=B.shotTargets(s,u)
      title='Choose a target'
      actions=targets.map(v=>actButton('shoot',{target:v.id},icon('shoot',17)+v.name+(B.engaged(v)?' · melee':''),'paperbtn'+(!B.friendlyFire(s,v)?' active':''))).join('')
      actions+=targets.filter(v=>v.hero && !v.solo && B.shots(s,u,v,true).length)
        .map(v=>actButton('single',{target:v.id},icon('shoot',17)+'Aim at '+v.hero.name,'paperbtn')).join('')
      if(s.brawl && targets.length) hint='The Boyz are fighting each other. Each hit is shared by lot between their regiments.'
      else if(targets.length && u.weapon==='crossbow') hint='At 15″ or less, reduce armour saves by 1. Beyond 15″, take −1 to hit. Firing prevents reserve movement and reaction fire next enemy turn.'
      else hint=targets.length?((u.spent>0 || u.man?'Moved · −1 to hit. ':'')+'Estimate range before firing. Over 12″ gives −1. Shots beyond 24″ miss.'):'No clear line of sight in the 90° arc. End shooting to continue.'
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
      if(u.weapon==='crossbow') hint=s.phase===P.RESERVE?'Moving in reserves prevents reaction fire next enemy turn.':
        'Stay still to shoot. Even a turn or a change of frontage prevents a volley and reaction fire next enemy turn.'
      else hint='Advance straight ahead. The first simple manoeuvre is free. Further ones require a Leadership test.'
    }
    if(u.solo && ui.eligible(u) && !p && [P.MOVE,P.RESERVE].includes(s.phase)) {
      const allies=B.own(s).filter(v=>B.joinPath(s,u,v))
      title=B.fmt(B.remaining(u))+' left · Independent'
      actions=allies.map(v=>actButton('join',{target:v.id},icon('army',17)+'Join '+v.name,'paperbtn active')).join('')+
        order('move','Advance','steps',!allies.length,B.remaining(u)<.001)+order('face','Turn freely','turn')+order('hold','Halt','hold')
      hint='Turn freely or move towards a friendly unit. Join when in reach and its ranks have room.'
    }
    return `<div class="orders"><div class="label">${title}${ruleButton(s)}</div>${actions?'<div class="buttons">'+actions+'</div>':''}<p class="hint">${hint}</p></div>`
  }
  function phaseButton(s) {
    if(ui.lesson()) return lessonAction()
    const fighting=s.phase===P.COMBAT && B.own(s).some(f=>B.ready(s,f))
    const title=ui.busy()?'Enemy orders':s.pending?'Choose response':fighting?(s.characters?'Begin combat':'Resolve combat'):
      ['Finish declarations','End movement','End combat','End reserves','End turn','End shooting','End magic'][s.phase]
    return button('end',title+icon('next',19),'gold',ui.busy()||s.pending?'disabled':'')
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
      ${linear?actButton('issue',{order:kind},label+' '+icon('next'),'gold','','issue-'+kind):
        '<div class="buttons">'+actButton('issue',{order:kind,dir:'left'},icon('prev')+' Left','paperbtn','','left-'+kind)+actButton('issue',{order:kind},'Right '+icon('next'),'paperbtn active','','issue-'+kind)+'</div>'}`
  }
  function optionsPanel(u) {
    /** @param {SimpleAction} kind */
    const opt=(kind,label,disabled=false)=>button(kind,label,'paperbtn',disabled?'disabled':'')
    /** @param {'turn' | 'reform'} order */
    const manOpt=(legacy,order,value,label,disabled=false)=>actButton('manoeuvreOption',{order,value},label,'paperbtn',disabled?'disabled':'',legacy)
    const inWoods=B.rough(u,ui.state())
    const restricted=!B.led(u) || u.man>0 || u.files===1 || B.remaining(u)<.01
    const max=Math.min(4,Math.max(u.n-u.files,u.files-2))
    return `<h2>Manoeuvres</h2>
      <div class="label">Turn</div><div class="turns">${manOpt('turnL','turn',-90,'Left 90°')}${manOpt('turnR','turn',90,'Right 90°')}${manOpt('turnA','turn',180,'About 180°')}</div>
      <div class="label">Change frontage · ${u.files} files</div>
      <div class="turns">${Array.from({length:Math.max(0,max)},(_,i)=>manOpt('narrow'+(i+1),'reform',-(i+1),'−'+(i+1),u.files-i-1<2||inWoods)).join('')}</div>
      <div class="turns">${Array.from({length:Math.max(0,max)},(_,i)=>manOpt('widen'+(i+1),'reform',i+1,'+'+(i+1),u.files+i+1>u.n||inWoods)).join('')}</div>
      <div class="label">Complex · Leadership test</div>
      <div class="turns">${opt('back','Backwards',restricted)}${opt('backWheel','Back wheel',restricted||u.spent>0)}${opt('pivot','Centre pivot',restricted||u.spent>0)}</div>
      <p>Turns change facing in place. Wheeling costs movement. A complex manoeuvre uses all three manoeuvres. Failure also costs the reserve move.</p>`
  }
  function ruleButton(s,entry,source) {
    const act=ui.active(),les=ui.lesson()
    const fighter=entry?.kind==='fight'?B.unit(s,entry.id):!entry && !s.pending && s.phase===P.COMBAT?act:null
    const mounted=fighter && B.engagement(s,fighter).find(u=>u.mount)
    const spellTopic={leg:'leg',fireball:'fireball',enthuse:'enchantment',dispirit:'enchantment',cure:'personal',hammer:'personal',aura:'personal'}
    const crossbow=entry?['shoot','fire'].includes(entry.kind) && B.unit(s,entry.id)?.weapon==='crossbow':
      act?.weapon==='crossbow' && (s.pending?.kind==='response' || [P.SHOOT,P.MOVE,P.RESERVE].includes(s.phase))
    const weapon=crossbow?'crossbows':entry?.kind==='spike'?'spike':entry?.engine ||
      (!entry && act?.engine && (s.pending?.kind==='response'?'spike':s.phase===P.SHOOT?act.engine:'engines'))
    const flagOrder=['positionFlag','targetFlag','capture','decline','flagFight']
    const hatred=entry?entry.hatred:s.pending?.kind==='hatred' ||
      s.pending?.kind==='pursuit' && B.psychology.hates(s,act,B.unit(s,s.pending.target))
    const animosity=entry?entry.animosity:s.pending?.kind==='brawl' || !s.pending && act?.race==='orc' && !!s.quarrel
    const topic=les?.topic||source||(animosity?'animosity':null)||(hatred?'hatred':null)||(flagOrder.includes(entry?.kind)||flagOrder.includes(s.pending?.kind)?'standard':null)||weapon||spellTopic[entry?.spell]||
      (s.pending?.kind==='augment' || ['augment','rest'].includes(entry?.kind)?'resistance':null)||
      (s.pending?.kind==='battleMagic' || entry?.kind==='defer'?'fireball':null)||
      (['challenge','answer'].includes(s.pending?.kind) ||
      ['challenge','accept','defend','pass','refuse'].includes(entry?.kind)?'challenges':null)||
      (['join','lead','leave','handover','front','rear'].includes(entry?.kind)?'command':null)||(mounted && (mounted.weapon==='lance'?'lances':'boars'))||({fire:'reaction',shoot:'shoot',fight:'result',evade:'reaction',
      stand:'charge',pursue:'rout',restrain:'rout',wheel:'move',turn:'form',reform:'form'})[entry?.kind]||
      ({response:'reaction',redirect:'reaction',pursuit:'rout',expand:'result'})[s.pending?.kind]||
      ['charge','move','fight','reserve','reserve','shoot','magic'][s.phase]
    const r=rules.find(r=>r.id===topic)
    const page=B.magic.spells[entry?.spell]?.page||({hatred:72,crossbows:87,standard:77,cannon:110,stone:108,spike:110,magic:147,fireball:153,leg:155,enchantment:153,personal:153,resistance:148,charge:57,shoot:50,reaction:59,rout:66,lances:86,boars:87,heroes:90,command:93,challenges:94})[topic]||r.pages.split(/[–,]/)[0]
    return actButton('rule',{topic},icon('book',14)+' p. '+page,'cite','title="'+r.title+'"')
  }
  function pausePlayback() {
    const wasPlaying=ui.playing()
    ui.stopReplay()
    ui.clearAuto()
    if(wasPlaying && ui.reviewing()) updatePlayback()
  }
  function openBook(title,body) {
    pausePlayback()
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
  function showChapters() {
    const done=ui.completed(),les=ui.lesson()
    openBook('Field school',`<div class="bookbar"><span>${done.length} of ${chapters.length} chapters complete</span>${button('guide',icon('book',16)+'Rules','paperbtn')}</div>
      <p>Command both sides in short, playable lessons. Fixed dice let you repeat each example. Your battle stays saved separately.</p>
      <div class="chapters">${chapters.map((c,i)=>`<a href="${linkFor(c.id)}"><b>${number(i+1)}</b>
        <span><strong>${c.title}</strong><small>${c.summary}</small></span>
        ${done.includes(c.id)?'<span class="passed" aria-label="Completed">'+icon('check')+'</span>':icon(c.glyph,24)}</a>`).join('')}</div>
      ${les?'<a class="exit" href="'+home+'">← Return to battle</a>':''}`)
  }
  function lessonAction(compact=true) {
    const les=ui.lesson(),step=les.steps[ui.last()],next=chapters[chapters.indexOf(les)+1]
    if(step) return button('lesson-step',(compact?'Play step':step.label)+icon('next',17),'gold')
    return '<a class="gold" href="'+(next?linkFor(next.id):home)+'">'+(next?'Next chapter':'Return to battle')+icon('next',17)+'</a>'
  }
  function renderLesson() {
    const panel=$('#lesson'),les=ui.lesson()
    panel.hidden=!les||ui.reviewing()
    if(panel.hidden) return
    const i=chapters.indexOf(les),step=les.steps[ui.last()]
    panel.innerHTML=`<div class="eyebrow">Chapter ${number(i+1)} / ${number(chapters.length)} &nbsp; · &nbsp; ${step?'Step '+(ui.last()+1)+' of '+les.steps.length:'Complete'}</div>
      <h2>${les.title}</h2><p>${step?.text||les.result}</p>
      ${lessonAction(false)}
      <div class="lesson-nav">${button('tutorial','Chapters')}<a href="${linkFor(les.id)}">Restart</a>${ruleButton(ui.state())}</div>`
  }
  function renderTrial() {
    const panel=$('#trial'),trial=ui.trial()
    panel.hidden=!trial
    if(ui.lesson()) return
    const header=$('#new')
    if(trial || header.dataset.act==='compare') {
      const text=trial?'End trial':'New battle'
      header.dataset.act=header.dataset.do=trial?'compare':'new'
      header.setAttribute('aria-label',text)
      header.innerHTML=icon(trial?'prev':'reset',17)+text
    }
    if(!trial) return
    const computer=!ui.reviewing() && ui.state().winner===null?
      button('computer-order',icon('play',13)+'Computer order','','title="Let the computer take one order for the acting side"'):''
    panel.innerHTML=`<span>Trial from #${trial.historyIndex+1}</span>${computer}${button('compare','Compare')}`
  }
  function renderAside() {
    renderLesson()
    renderTrial()
    const u=ui.active(),t=ui.tab()
    $('#tabs').style.display=$('#log').style.display=ui.reviewing()?'none':''
    $('#tabs').innerHTML=button('unit',icon('shield')+'Unit details',t==='unit'?'selected':'')+
      button('armies',icon('army')+'Armies',t==='armies'?'selected':'')
    if(ui.reviewing()) {
      $('#inspector').innerHTML=report()
      const tl=$('#timeline')
      if(tl) tl.scrollTop=tl.querySelector('.now').offsetTop-tl.firstElementChild.offsetTop-tl.clientHeight/2
      return
    }
    const values={...u,ld:B.leadership(u),cl:u.hero?.leads?u.hero.cl:u.cl,
      m:u.m+'″',save:u.save>6?'–':u.save+'+'}
    const stats=Object.keys(statNames).map((k,i)=>`<div class="stat" title="${statNames[k]}">
      <span>${['M','WS','BS','I','S','T','Sv','Ld','Cl'][i]}</span>${values[k]}</div>`).join('')
    const formation=u.rows===2 && u.n%u.files?u.files+' front, '+(u.n-u.files)+' rear':u.files+' × '+u.rows
    $('#inspector').innerHTML=t==='armies'?roster():`
      <div class="identity">${portrait(u)}<div>${faction(u.side)}
        <h2>${u.name}</h2><div class="subtitle">${u.engine?u.n+'/3 crew':formation+' &nbsp;·&nbsp; '+u.n+'/'+u.max+' models'}</div></div></div>
      <div class="stats">${stats}</div>
      <div class="gear">${icon(u.range?'shoot':'sword',17)}${u.gear}</div>
      ${animosityDetails(ui.state(),u)}
      ${hatredDetails(ui.state(),u)}
      ${flagDetails(ui.state(),u)}
      ${!u.solo && (u.enthuse||u.dispirit)?'<div class="hint">'+[u.enthuse?'Enthuse +1 Ld':'',u.dispirit?'Dispirit −1 Ld':''].filter(Boolean).join(' · ')+'</div>':''}
      ${mountDetails(u)}
      ${characterPanel(u)}
      ${u.engine?enginePanel(u):''}
      ${!B.led(u) && !u.engine?'<p class="hint">Leader slain · one simple manoeuvre only.</p>':''}
      ${B.engaged(u) && !u.routing?contactList(u):''}
      ${ui.lesson()?'':orders(u)}`
    $('#log').innerHTML=`<h3>${icon('log',22)} Battle log<span class="spacer"></span>${tool('report','Open battle report','expand')}</h3>
      <div class="entries">${ui.records().map(logLine).reverse().join('')}</div>`
  }
  function playbackButton() {
    return ui.playing()?tool('play','Pause','pause','replay-btn'):tool('play','Play','play','replay-btn')
  }
  // Keep the range input under the pointer while scrubbing.
  function updatePlayback() {
    const footer=$('footer')
    footer.querySelector('[data-act=backEvent]').disabled=!ui.historyIndex()
    footer.querySelector('[data-act=forward]').disabled=ui.historyIndex()===ui.last()
    footer.querySelector('[data-act=play]').outerHTML=playbackButton()
  }
  function renderFooter() {
    const s=ui.state()
    if(ui.reviewing()) {
      const idx=ui.historyIndex()
      $('footer').innerHTML=`${tool('backEvent','Previous event','prev','replay-btn',idx?'':'disabled')}
        ${playbackButton()}
        ${tool('forward','Next event','next','replay-btn',idx<ui.last()?'':'disabled')}
        <input type="range" min="0" max="${ui.last()}" value="${idx}" id="scrub" aria-label="Battle timeline">
        ${button('return',ui.trial()?'Return to trial':'Return to battle','gold')}`
      return
    }
    const sequence=B.turnOrder.filter(i=>(i!==B.MAGIC || s.magic) && (i!==B.SHOOT || s.emplacements || s.units.some(u=>u.range)))
    $('footer').innerHTML=`<div class="turn" >${banner(B.actor(s))}<div><div class="eyebrow">Turn ${s.turn} / ${s.turnLimit??B.turns}</div>
      <h2>${B.sideNames(s)[B.actor(s)]}</h2></div></div>
      <div class="phases">${s.winner!==null?'<h2>'+resultText()+'</h2>':sequence.map(i=>`<div class="phase ${s.phase===i?'current':''}">
      ${icon(sequence.indexOf(i)<sequence.indexOf(s.phase)?'check':phaseIcons[i],21)}${B.phases[i]}</div>`).join('<i></i>')}</div>
      ${s.winner!==null?button('report',(ui.trial()?'Trial report ':'Battle report ')+icon('log'),'gold'):phaseButton(s)}`
  }
  function aim(id,aimHero=false) {
    const v=B.unit(ui.state(),id)
    if(!B.friendlyFire(ui.state(),v)) return ui.commit({kind:'shoot',id:ui.selected(),target:id,aimHero})
    const names=B.engagement(ui.state(),v).map(f=>f.name).join(', ')
    modal.className=''
    modal.innerHTML=tool('close','Close','close','close')+
      '<div class="eyebrow">Friendly fire · p. 56</div><h2>Shoot into combat?</h2><p>Every hit may strike any regiment in this fight, including your own troops.</p><p>'+names+'.</p>'+
      actButton(aimHero?'riskhero':'risk',{target:id},icon('shoot')+'Fire into combat','gold')+button('close','Cancel','exit')
    modal.showModal()
  }
  function trialPrompt(s) {
    const i=ui.historyIndex(),recs=ui.records(),next=recs[ui.trials.nextOrder(recs,i)]?.entry.message
    return `<h2>Try alternate orders</h2>
      <p><strong>After event ${i+1} · ${entryTitle(s)}</strong><br>Next to act · ${B.sideNames(s)[B.actor(s)]}${s.pending?' · Decision pending':''}</p>
      ${next?'<div class="original-order"><div class="eyebrow">Original next event</div>'+next+'</div>':''}
      <p>Command both armies or let the computer take one order at a time. Repeating the same orders gives the same dice rolls.</p>
      <p>Your original battle stays intact. The trial lasts only in this tab.</p>
      ${button('begin-trial','Start trial '+icon('next'),'gold')}`
  }
  function compareTrial() {
    const {records:original,historyIndex:i}=ui.trial()
    const {orders,aligned,final,current:s,reference:end,originalNext,trialNext}=ui.trials.compare(original,i,ui.records())
    const next=(label,text)=>`<div class="original-order"><div class="eyebrow">${label} · Next event</div>${text}</div>`
    const heading=final?'Final scores':!aligned?'Latest positions':!orders?'Starting position':'After '+orders+(orders===1?' order':' orders')
    const status=s=>s.winner===null?entryTitle(s):verdict(s)
    return `<h2>Trial from event ${i+1}</h2>
      ${next('Original',originalNext||'No further orders recorded.')}
      ${next('Trial',trialNext||'No orders yet.')}
      <h3>${heading}</h3>
      <table class="comparison"><thead><tr><th>Points</th><th>Original</th><th>Trial</th></tr></thead>
      <tbody><tr><th>Progress</th><td>${status(end)}</td><td>${status(s)}</td></tr>
      ${B.sideNames(s).map((army,k)=>`<tr><th>${army}</th><td>${B.points(end,k)}</td><td>${B.points(s,k)}</td></tr>`).join('')}</tbody></table>
      <p>Restarting or returning to the original report discards this trial.</p>
      ${button('discard-trial',icon('prev')+'Return to original report','gold')}
      ${button('retry-trial',icon('reset',16)+'Restart trial','exit')}`
  }
  function showDialog(which) {
    modal.className=''
    if(which==='tutorial') return showChapters()
    if(which==='guide') return showReference()
    if(ui.lesson() && which==='new') return showChapters()
    if(ui.trial() && which==='new') which='compare'
    pausePlayback()

    const u=ui.active(),s=ui.state(),ai=ui.computer(),layout=B.scenarioFor(s.scenario)
    if(which==='command') return openBook(u.hero.wizard?'Wizard orders':'Hero orders',commandPanel(s,u))
    const content={
      try:which==='try'?trialPrompt(s):'',
      compare:which==='compare'?compareTrial():'',
      face:`<h2>Turn freely</h2><label>Degrees<input id="amount" type="number" min="0" max="180" value="90" required></label>
        <div class="buttons">${actButton('issue',{order:'turn',dir:'left'},'Left','paperbtn','','left-turn')}${actButton('issue',{order:'turn'},'Right','paperbtn active','','issue-turn')}</div>`,
      scenario:`<h2>${layout.name}</h2>${layout.roster?`<p>${layout.deployment} ${layout.opening}</p>
        <p>${s.hatred?'Dwarf hatred is active. Holding back from a charge or shot can require a Cool test.':'Choose Faction psychology under New battle to try Dwarf hatred.'}</p>
        <p>${s.animosity?'Orc animosity is active. The Boyz start within 12″ of each other.':'Choose Orc animosity under New battle to let the Boyz quarrel.'}</p>
        <p>Within 15″, bolts turn a 5+ save into a 6+. Further out, the Boyz keep their shields and armour at 5+ and the Dwarfs need 5+ to hit. Open the report to see each file’s range.</p>`:`<p>Alderheim guards the road against the Red Fang Clan. ${s.characters?'Konrad Vale joins the Spearmen and Gruk Ironjaw joins the Orc Warriors. Each crown marks a general.':'This earlier deployment has no generals. Choose New battle to include them.'} ${s.magic?'Stars mark the wizards in the Swordsmen and Black Tusks.':'Choose New battle to add wizards.'} ${s.emplacements?'The Cannon and Stone Thrower fire during Shooting.':'Choose New battle to include war machines.'} A gold weapon marks the ordinary officer.</p>`}
        <p>Score surviving troops after both armies finish turn ${s.turnLimit??B.turns}.${s.characters?' Each slain enemy general earns 50 points.':''} A lead of more than 10% wins, otherwise the game is drawn (p. 142). Routers score nothing. Troops rallied on turn ${s.turnLimit??B.turns} count half. Break or destroy the entire opposing force to win early.</p>
        ${B.sideNames(s).map((name,i)=>'<h3>'+name+'</h3><p>'+B.strength(s,i)+' troops standing · '+B.points(s,i)+' points</p>').join('')}
        ${flagSummary(s)}
        <p>${layout.width}″ × ${layout.height}″ table. Woods slow movement. The ruined tower is impassable. The cart track and rocks are decorative.</p>
        <p><a href="prototype.html">Open the original prototype</a> · separate save</p>`,
      new:`<h2>New battle</h2>
        ${B.scenarios.filter(other=>other.id!==scenario.id).map(other=>
          `<a class="scenario-link" href="${other.href}">${icon('charge',23)}<span><strong>${other.name}</strong><small>${other.description} · separate save</small></span>${icon('next')}</a>`).join('')}
        ${scenario.roster?`<p>Restart ${battleName} with 20 Dwarf Crossbowmen (260 points) and 30 Orc Boyz (255 points)? This replaces only this report.</p>
        <label class="flag-preset"><input type="checkbox" id="hatred"><span><strong>Faction psychology · Dwarf hatred</strong><small>Test Cool to resist charging or shooting Orcs. Gain +1 to hit in melee and +1 Leadership against rout when pushed back. Pursuit is compulsory.</small></span></label>
        <label class="flag-preset"><input type="checkbox" id="animosity"><span><strong>Faction psychology · Orc animosity</strong><small>Nearby Boyz may trade insults, lose reserve moves or charge each other. Dwarfs within 12″ stop the quarrel.</small></span></label>`:`
        <p>Restart ${battleName} with generals, wizards and war machines? This replaces the current report.</p>
        <label class="flag-preset"><input type="checkbox" id="standards"><span><strong>Fight for the colours</strong><small>Give each side two infantry standards. Hold the front rank for +1 or risk a fight over a fallen flag worth 50 points.</small></span></label>
        ${prepareBooks()}`}
        <label><input type="radio" name="ai" value="yes" ${ai?'checked':''}>Command ${B.sideNames(s)[0]} against the computer</label>
        <label><input type="radio" name="ai" value="no" ${!ai?'checked':''}>Two players on this device</label>
        ${button('start','Start battle '+icon('next'),'gold')}`,
      result:`<h2>${resultText()}</h2><p>Survivor points${s.characters?' and bonuses for slain enemy generals':''}. A lead of 10% or less is a draw.</p>${flagSummary(s)}${button('report',(ui.trial()?'Review trial ':'Review battle ')+icon('log'),'gold')}${ui.trial()?button('compare','Compare with original','exit'):''}`
    }
    modal.innerHTML=tool('close','Close','close','close')+'<div class="eyebrow">Third edition · '+(which==='scenario'?layout.name:content[which]?battleName:u.name)+'</div>'+
      (content[which] || (which==='options'?optionsPanel(u):actionPanel(which,u)))
    if(!modal.open) modal.showModal()
    modal.scrollTop=0
  }

  return {renderAside,renderFooter,updatePlayback,renderLesson,showDialog,showReference,showChapters,chooseSpell,
    openBook,aim,resultText}
}
