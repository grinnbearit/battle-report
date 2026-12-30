// Third edition Battle Magic, pp. 145–156. The engine supplies its own
// geometry, seeded dice and casualty handling for both lessons and battles.
function createMagic({round,die,live,own,unit,gap,baseAt,heroSlot,engaged,engagement,opponents,
  lane,terrain,proj,scatter,pool,toDamage,casualties,loseHero,disconnect,closeRanks,breakUnits,test,clearPursuit}) {
  const spells={
    fireball:{name:'Fire Ball',cost:1,page:153,range:24,text:'D3 automatic S3 hits. Only riding animals give a 6+ save.'},
    dispirit:{name:'Dispirit',cost:2,page:153,range:24,save:true,text:'An enemy unit tests Will Power or loses 1 Leadership for the battle.'},
    enthuse:{name:'Enthuse',cost:2,page:153,range:24,text:'Give a friendly unit +1 Leadership for the battle.'},
    hammer:{name:'Hammerhand',cost:2,page:154,text:'Double your attacks at S5 until wounded.'},
    aura:{name:'Aura of Resistance',cost:1,page:153,text:'Gain a personal 5+ armour save.'},
    cure:{name:'Cure Light Injury',cost:1,page:153,text:'Heal one wound on yourself or a character in contact. Failure wounds the caster.'},
    leg:{name:'Leg Breaking',cost:1,page:155,range:24,save:true,text:'One T4 or weaker model tests Will Power. Remove a trooper or halve a character’s pace. A second break stops them.'}
  }
  const defaults=[['fireball','enthuse','dispirit'],['fireball','hammer','leg']]
  const valid=list=>Array.isArray(list) && list.length===3 && new Set(list).size===3 &&
    list.every(k=>Object.hasOwn(spells,k))
  function wizard(side,list=defaults[side]) {
    if(!valid(list)) throw Error('Prepare three different level 1 battle spells.')
    return {id:side?'murg':'elsa',name:side?'Murg Ashfang':'Elsa Stern',side,wizard:true,
      m:4,ws:4,bs:3,str:4,t:side?4:3,w:2,i:side?3:4,attacks:1,ld:8,cl:8,int:side?7:9,wp:9,
      save:7,shield:false,points:side?91:85,weapon:'staff',level:1,power:10,mp:10,spells:[...list]}
  }
  const caster=s=>own(s).find(u=>u.hero?.wizard)
  const threshold=h=>Math.max(h.int,h.mp)
  const will=(u,character=false)=>character || u.solo?u.hero.wp??7:u.hero?.wizard && u.hero.leads?u.hero.wp:7
  function blocked(s,u) {
    if(!u?.hero?.wizard || !u.n || u.side!==s.side) return 'Select your wizard.'
    if(u.routing) return 'A routing wizard cannot cast.'
    if(u.hero.wounded===round(s)) return 'Wounded in hand-to-hand combat this turn.'
    if(u.hero.used===round(s)) return 'Magic complete for this turn.'
    return ''
  }
  function canRest(s,u) {
    if(blocked(s,u)) return false
    const h=u.hero
    return h.mp<h.power && h.active!==round(s) && !engaged(u) && !u.pursuing
  }
  // A wound breaks Hammerhand even if the character survives the blow.
  function wounded(s,u,melee=false) {
    const h=u.hero
    if(!h?.wizard) return
    if(melee) h.wounded=round(s)
    if(h.hammer) {
      h.hammer=false
      h.attacks=1
      h.str=4
      if(u.solo) u.str=4
    }
  }
  function fireLine(s,u,v,character) {
    const p=baseAt(u,heroSlot(u)),inFight=engaged(u)
    if(inFight && !opponents(s,u).includes(v)) return
    if(!inFight && heroSlot(u)>=u.files) return
    if(character && !v.solo && !inFight && v.n-1>=5) return
    const blockers=[...terrain,...live(s).filter(f=>f!==u && f!==v)]
    const bases=character?[baseAt(v,heroSlot(v))]:Array.from({length:v.n},(_,i)=>baseAt(v,i))
    return bases.filter(q=>{
      if(inFight) return !character || gap(p,q)<1e-6
      if(!u.solo && proj(p,q,u.a)<Math.abs(proj(p,q,u.a+90))-1e-6) return false
      return lane(u,p,q,blockers)
    }).sort((a,b)=>gap(p,a)-gap(p,b))[0]
  }
  // Target discovery checks sight, not range. As with bows the player
  // commits before measuring. The engine validates the same list on play.
  function targets(s,u,key,combat=null) {
    if(blocked(s,u) || !u.hero.spells.includes(key)) return []
    const h=u.hero,out=[],p=baseAt(u,heroSlot(u))
    for(const v of live(s)) {
      const friend=u.side===v.side
      const add=(character=false,q=character?baseAt(v,heroSlot(v)):v,risk=false)=>{
        out.push({id:v.id,character,name:character?v.hero.name:v.name,d:gap(p,q),risk})
      }
      if(combat && (!combat.includes(v.id) || !engaged(v))) continue
      if(key==='fireball') {
        if(friend || !combat && (engaged(v) || engaged(u))) continue
        for(const character of v.solo?[true]:v.hero?[false,true]:[false]) {
          const q=fireLine(s,u,v,character)
          if(!q) continue
          add(character,q,engaged(v) && (!engaged(u) || heroSlot(u)>=u.files))
          if(character && !engaged(u) && (!v.solo || own(s,v.side).some(f=>
            f!==v && f.n-Number(!!f.hero)>=5 && gap(v,f)<=5))) out.at(-1).sheltered=true
        }
      } else if(combat) {
        // A broken leg removes an ordinary model. Character injuries cause
        // no casualties, so resolve those in the normal Magic phase.
        if(key==='leg' && !friend && !v.solo && v.t<=4) add()
      } else if(key==='dispirit' || key==='enthuse') {
        if(friend===(key==='enthuse') && !v.solo && !v[key] && (key!=='dispirit' || !v.dispiritTried)) add()
      } else if(key==='leg' && !friend) {
        if(!v.solo && !engaged(v) && v.t<=4) add()
        if(v.hero && v.hero.t<=4 && v.hero.m>0) add(true)
      } else if(key==='cure') {
        if(friend && v.hero?.w===1 && !engaged(v) && gap(p,baseAt(v,heroSlot(v)))<1e-6) add(true)
      } else if(v===u && ['hammer','aura'].includes(key) && !h[key]) add(true)
    }
    return out
  }
  function check(s,e,label,target) {
    const rolls=[die(s),die(s)],pass=rolls[0]+rolls[1]<=target
    e.rolls.push({name:label+' ≤ '+target,rolls,pass})
    e.notes.push(label+' · '+rolls.join(' + ')+' vs '+target+' · '+(pass?'passed.':'failed.'))
    return pass
  }
  function hurt(s,e,v,n,character) {
    if(!n) return 0
    if(character || v.solo) {
      const h=v.hero
      n=Math.min(n,h.w)
      h.w-=n
      wounded(s,v)
      e.notes.push(h.name+' suffers '+n+' wound'+(n===1?'':'s')+'.')
      if(!h.w) {loseHero(s,v,e);casualties(v,1)}
    } else {
      n=Math.min(n,v.n-Number(!!v.hero))
      casualties(v,n)
      e.notes.push(v.name+' lose '+n+' model'+(n===1?'':'s')+'.')
    }
    if(!v.n) for(const f of opponents(s,v)) disconnect(v,f)
    return n
  }
  function damage(s,e,group,losses,combat) {
    const broken=[]
    for(const [v,{loss,character}] of losses) {
      const before=v.missileTurn===round(s)?v.beforeMissiles:v.n
      const actual=hurt(s,e,v,loss,character)
      if(combat) {
        combat.totals[1-v.side]+=actual
        if(actual) e.notes.push('Magic adds '+actual+' to the opposing combat score.')
      }
      if(!v.n || v.routing || (before-v.n)*4<before) continue
      v.beforeMissiles=v.n
      if(combat) combat.test.push(v.id)
      else if(!test(s,e,v,'missile rout')) broken.push(v)
    }
    closeRanks(s,group)
    clearPursuit(s,broken)
    if(broken.length) {
      e.message+=' '+broken.map(f=>f.name).join(' and ')+' rout!'
      breakUnits(s,e,broken)
    }
  }
  function fireball(s,e,u,v,t,combat) {
    const roll=die(s),hits=Math.ceil(roll/2),group=engagement(s,v)
    e.rolls.push({name:'D3 · '+hits+' automatic S3 hits',rolls:[roll]})
    const counts=new Map(),losses=new Map()
    for(let i=0;i<hits;i++) {
      const f=!t.risk?v:engaged(u)?(die(s)<=3?u:v):scatter(s,e,group)
      if(t.risk && engaged(u)) e.notes.push('Fire into combat · hit on '+f.name+'.')
      counts.set(f,(counts.get(f)||0)+1)
    }
    for(const [f,count] of counts) {
      const character=f.solo || f===v && t.character
      const victim=character?f.hero:f
      const wounds=pool(s,e,victim.name+' · fire damage',count,toDamage(3,victim.t))
      const saved=f.mount && !character?pool(s,e,'Riding animal · save',wounds,6):0
      losses.set(f,{loss:wounds-saved,character})
    }
    e.notes.push(hits+' automatic S3 hits. No magic save or ordinary armour.')
    damage(s,e,group,losses,combat)
    const wounds=[...losses.values()].reduce((n,f)=>n+f.loss,0)
    if(!wounds) e.message+=' No wounds.'
  }
  function resist(s,e,u,v,key,character,attack,defence,combat=null) {
    const name=character?v.hero.name:v.name
    u.hero.mp-=attack
    if(defence) v.hero.mp-=defence
    if(key==='dispirit') v.dispiritTried=true
    const wp=will(v,character)
    e.notes.push('WP '+wp+' − '+attack+' enhancement + '+defence+' augmentation.')
    if(check(s,e,name+' · magic save',wp-attack+defence)) {
      e.message=name+' resists '+spells[key].name+'.'
      return
    }
    if(key==='dispirit') {
      v.dispirit=true
      e.message=v.name+' suffer −1 Leadership.'
    } else if(character) {
      const h=v.hero
      h.m=h.injured?0:h.m/2
      h.injured=true
      v.m=v.solo?h.m:Math.min(h.m,v.pace)
      e.message=h.name+' now moves '+h.m+'″.'
    } else {
      e.message=v.name+' lose one trooper to Leg Breaking.'
      damage(s,e,engagement(s,v),new Map([[v,{loss:1,character:false}]]),combat)
    }
  }
  function augment(s,e,cmd) {
    const {source,id,boost}=s.pending,u=unit(s,source),v=unit(s,id)
    if(cmd.kind!=='augment' || !Number.isInteger(cmd.value) || cmd.value<0 || cmd.value>v.hero.mp) return 'Choose available magic points.'
    s.pending=null
    resist(s,e,u,v,'leg',true,boost,cmd.value)
  }
  function cast(s,e,u,cmd,combat=null) {
    const reason=blocked(s,u)
    if(reason) return reason
    const h=u.hero,key=cmd.spell,spell=spells[key],boost=cmd.boost??0
    if(cmd.kind==='rest' && !combat) {
      if(!canRest(s,u)) return 'Rest requires a complete idle turn and room for one point.'
      h.mp++
      h.used=round(s)
      e.message=h.name+' rests and recovers 1 MP · '+h.mp+'/'+h.power+'.'
      return
    }
    if(cmd.kind!=='cast' || !h.spells.includes(key)) return 'Choose a prepared spell.'
    if(!Number.isInteger(boost) || boost<0 || boost && !spell.save || spell.cost+boost>h.mp) return 'Invalid magic point commitment.'
    const t=targets(s,u,key,combat?.ids).find(f=>f.id===cmd.target && f.character===!!cmd.character)
    if(!t) return 'Choose an eligible target.'
    if(t.risk && !cmd.risk) return 'Confirm the risk to friendly troops.'
    e.spell=key
    const v=unit(s,t.id),before=h.mp,limit=threshold(h)
    h.used=round(s)
    h.mp-=spell.cost
    if(u!==v) e.arrow=[u.x,u.y,v.x,v.y]
    e.notes.push(h.name+' · '+spell.name+' → '+t.name+' · '+before+' MP, cost '+spell.cost+'.')
    if(before<12 && !check(s,e,'Cast '+spell.name,limit)) {
      e.message=h.name+' fails to cast '+spell.name+'. Cost paid.'
      if(key==='cure') {
        hurt(s,e,u,1,true)
        clearPursuit(s,[])
      }
      return
    }
    const range=t.sheltered?spell.range/2:spell.range
    if(range) {
      e.notes.push('Range '+(+t.d.toFixed(2))+'″ of '+range+'″.')
      if(t.d>range+1e-6) {e.message=spell.name+' falls short.';return}
    }
    e.message=h.name+' casts '+spell.name+' on '+t.name+'.'
    if(spell.save) {
      if(t.character && v.hero.wizard && v.hero.mp>0) {
        s.pending={kind:'augment',source:u.id,id:v.id,side:v.side,boost}
        e.message=v.hero.name+' may augment the magic save.'
      } else resist(s,e,u,v,key,t.character,boost,0,combat)
    } else if(key==='fireball') fireball(s,e,u,v,t,combat)
    else if(key==='enthuse') v.enthuse=true
    else if(key==='cure') v.hero.w++
    else if(key==='hammer') {
      Object.assign(h,{hammer:true,attacks:2,str:5})
      if(u.solo) u.str=5
    } else if(key==='aura') {
      h.aura=true
      h.save=5
      if(u.solo) u.save=5
    }
  }
  function plan(s,u,combat=null) {
    const h=u.hero
    if(!blocked(s,u)) {
      const priorities=combat?['fireball','leg']:['cure','fireball','hammer','leg','dispirit','enthuse','aura']
      for(const key of priorities) {
        const spell=spells[key]
        if(!h.spells.includes(key) || h.mp<spell.cost) continue
        const t=targets(s,u,key,combat?.ids).filter(t=>!t.risk && (!spell.range || t.d<=(t.sheltered?spell.range/2:spell.range)))
          .sort((a,b)=>Number(b.character)-Number(a.character)||a.d-b.d)[0]
        if(t) return {kind:'cast',spell:key,id:u.id,target:t.id,character:t.character,boost:spell.save && h.mp>4?1:0}
      }
      if(!combat && canRest(s,u)) return {kind:'rest',id:u.id}
    }
    return combat?{kind:'defer',id:u.id}:{kind:'end'}
  }
  return {spells,defaults,valid,wizard,caster,threshold,blocked,canRest,wounded,targets,cast,augment,plan,will}
}
if(typeof module!=='undefined') module.exports=createMagic
