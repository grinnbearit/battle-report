// Thornford skirmish rules. Coordinates are inches. Facing runs clockwise from north.
const Battle = (() => {
  const sides = ['Alderheim', 'Red Fang Clan']
  const phases = ['Movement', 'Shooting', 'Combat', 'Morale']
  const terrain = [
    [2.7, 14.8, 5.8, 13], [6, 14, 3.4, 7.3],
    [42.7, 15.4, 7, 4.6], [45.2, 12.5, 3.5, 3],
    [45.5, 2, 5, 4], [3, 29.6, 6, 5], [44.5, 29, 7, 6]
  ].map(([x,y,w,h]) => ({x,y,w,h,a:0}))
  const rad = Math.PI / 180
  const dist = (u,v) => Math.hypot(u.x-v.x,u.y-v.y)
  const bearing = (u,v) => Math.atan2(v.x-u.x, u.y-v.y)/rad
  const angle = (u,v) => Math.abs(((bearing(u,v)-u.a+540)%360+360)%360-180)
  const offset = (u,d,a=u.a) => ({x:u.x+d*Math.sin(a*rad),y:u.y-d*Math.cos(a*rad)})
  const live = s => s.units.filter(u => u.n>0)
  const foes = (s,u) => live(s).filter(v => v.side!==u.side)
  const friendlies = s => live(s).filter(u => u.side===s.side)
  const unit = (s,id) => s.units.find(u=>u.id===id)
  function formation(id,name,portrait,weapon,gear,x,y,a,files,rows,stats) {
    const [m,ws,bs,str,t,save,ld] = stats
    const mounted = portrait%4===3
    const size = mounted ? 1.32 : 1
    const ranged = bs>0
    return {id,name,portrait,weapon,gear,x,y,a,files,rows,m,ws,bs,str,t,save,ld,
      type: mounted?'Cavalry':ranged?'Archers':'Infantry',side:portrait>=4?1:0,
      w:files*size,h:rows*size*(mounted?1.15:1),n:files*rows,max:files*rows,
      range:ranged?24:0,foe:null,moved:false,acted:false,charged:false,lost:0}
  }
  function start(seed=1) {
    const units = [
      formation('guard','King’s Guard',1,'sword','Swords, shields, plate',23.4,22.5,0,5,4,[5,5,0,4,4,4,9]),
      formation('horse','Outriders',3,'horse','Sabres, light armour',10.75,24,12,4,2,[9,4,0,4,3,5,8]),
      formation('pike','Spearmen',0,'spear','Spears, shields, mail',16.9,21.2,8,5,4,[5,4,0,3,3,5,8]),
      formation('bow','Longbowmen',2,'bow','Longbows, light armour',31.7,24.5,-5,6,2,[5,3,4,3,3,6,7]),
      formation('knight','Knights',3,'horse','Lances, shields, plate',40.3,22.1,-20,4,2,[8,5,0,4,4,4,8]),
      formation('chief','Black Tusks',5,'axe','Great axes, heavy mail',24.5,8.8,180,5,4,[5,5,0,5,4,5,9]),
      formation('wolf','Wolf Riders',7,'horse','Spears, hides',10.9,7.7,167,4,2,[9,4,0,4,3,6,7]),
      formation('goblin','Goblin Bows',6,'bow','Short bows, hides',17.8,6.1,174,6,2,[5,3,4,3,3,6,7]),
      formation('orc','Orc Warriors',4,'axe','Axes, shields, mail',32.5,9,188,5,4,[5,4,0,4,4,5,8]),
      formation('boar','Boar Riders',7,'horse','Cleavers, heavy mail',40.2,7,202,4,2,[8,4,0,5,4,5,8])
    ]
    return {units,seed,turn:1,side:0,phase:0,winner:null}
  }

  // Separating axes of oriented rectangular bases, swept continuously along the move.
  function extent(u,a) {
    return (Math.abs(Math.cos((a-u.a)*rad))*u.h + Math.abs(Math.sin((a-u.a)*rad))*u.w)/2
  }
  function intersects(u,v,to=u,pad=0.025) {
    let lo=0,hi=1
    for(const a of [u.a,u.a+90,v.a,v.a+90]) {
      const x=Math.sin(a*rad), y=-Math.cos(a*rad)
      const r=extent(u,a)+extent(v,a)+pad
      const p=(v.x-u.x)*x+(v.y-u.y)*y
      const d=(to.x-u.x)*x+(to.y-u.y)*y
      if(Math.abs(d)<1e-8) { if(Math.abs(p)>r) return false }
      else {
        const t=(p-r)/d, q=(p+r)/d
        lo=Math.max(lo,Math.min(t,q))
        hi=Math.min(hi,Math.max(t,q))
        if(lo>hi) return false
      }
    }
    return true
  }
  function blocked(s,u,p,except) {
    const x=extent(u,90),y=extent(u,0)
    if(p.x<x || p.x>48-x || p.y<y || p.y>32-y) return 'Keep the formation on the field.'
    if(terrain.some(t=>intersects(u,t,p))) return 'Woods and ruins block this path.'
    if(live(s).some(v=>v.id!==u.id && v.id!==except && intersects(u,v,p))) return 'Another formation blocks this path.'
    return ''
  }
  function moveError(s,u,p) {
    if(dist(u,p)>u.m+.001) return 'Beyond movement range.'
    if(dist(u,p)<.05) return 'Choose a destination.'
    if(angle(u,p)>60.01) return 'Move inside the forward arc or turn first.'
    return blocked(s,u,p)
  }
  function pivotError(s,u,a) {
    const delta=((a-u.a+540)%360+360)%360-180
    const steps=Math.ceil(Math.abs(delta)/3)||1
    for(let i=1;i<=steps;i++) {
      const error=blocked(s,{...u,a:u.a+delta*i/steps},u)
      if(error) return 'Too little space to turn.'
    }
    return ''
  }
  function route(s,u,v) {
    if(!v || !v.n || u.side===v.side || v.foe || u.foe || angle(u,v)>60) return null
    let lo=0,hi=dist(u,v)
    const a=bearing(u,v)
    for(let i=0;i<18;i++) {
      const mid=(lo+hi)/2
      if(intersects({...u,...offset(u,mid,a)},v,undefined,.07)) hi=mid
      else lo=mid
    }
    const p=offset(u,lo,a)
    return lo<=2*u.m && !blocked(s,u,p,v.id) ? p : null
  }
  function canShoot(u,v) {
    return !!(u.range && v && v.n && v.side!==u.side && !u.foe && !v.foe && dist(u,v)<=u.range &&
      angle(u,v)<=90 && !terrain.some(t=>intersects({...u,w:0,h:0},t,v)))
  }
  function targets(s,u) {
    return foes(s,u).filter(v=> s.phase===0 ? route(s,u,v) : s.phase===1 ? canShoot(u,v) : s.phase===2 && u.foe===v.id)
  }
  function ready(s,u) {
    return !!(u && s.winner===null && u.n && s.side===u.side && (s.phase===0 ?
      !u.moved && !u.foe : !u.acted && targets(s,u).length))
  }
  function die(s) {
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
    return 1+Math.floor(s.seed/4294967296*6)
  }
  function strike(s,u,v,ranged) {
    const dice=Math.min(u.n,ranged ? u.max : u.files*2)
    const hit=Math.max(2,Math.min(6,ranged ? 8-u.bs : 4+Math.sign(v.ws-u.ws)-(u.charged?1:0)))
    const wound=Math.max(2,Math.min(6,4+v.t-u.str))
    const log=[]
    let count=dice
    for(const [name,threshold] of [['Hit',hit],['Wound',wound],['Save',v.save]]) {
      if(!count) break
      const rolls=Array.from({length:count},()=>die(s))
      const passed=rolls.filter(n=>n>=threshold).length
      count=name==='Save'?count-passed:passed
      log.push({name,threshold,rolls})
    }
    return {loss:Math.min(v.n,count),log}
  }
  function score(s) {
    return [0,1].map(side=>s.units.filter(u=>u.side!==side).reduce((a,u)=>a+u.max-u.n,0))
  }
  function checkWin(s) {
    if(!friendlies(s).length || !live(s).some(u=>u.side!==s.side) || (s.turn===6 && s.side===1 && s.phase===4)) {
      const [a,b]=score(s)
      s.winner=a===b?2:a>b?0:1
      if(s.phase===4) s.phase=3
    }
  }
  function lose(s,u,n) {
    u.n-=n
    u.lost+=n
    if(!u.n && u.foe) {
      unit(s,u.foe).foe=null
      u.foe=null
    }
  }
  // A command always produces a fresh position and a report entry, or an error.
  function play(state,cmd) {
    const s=structuredClone(state)
    const u=unit(s,cmd.id), v=unit(s,cmd.target)
    const {kind,p}=cmd
    let message='', rolls=[],arrow=null
    if(s.winner!==null) return {error:'Battle complete.'}
    if(kind==='end') {
      if(s.phase===2 && friendlies(s).some(f=>ready(s,f))) return {error:'Resolve the remaining fights.'}
      s.phase++
      if(s.phase===3) {
        const checks=[]
        for(const f of live(s)) {
          if(f.lost >= (f.n+f.lost)/4) {
            const dice=[die(s),die(s)]
            const failed=dice[0]+dice[1]>f.ld
            if(failed) lose(s,f,f.n)
            checks.push(f.name+(failed?' rout!':' stand firm.'))
            rolls.push({name:f.name+' ≤ '+f.ld,rolls:dice})
          }
        }
        message=checks.join(' ')||'No morale tests required.'
      }
      checkWin(s)
      if(s.phase===4) {
        s.phase=0
        s.side=1-s.side
        if(!s.side) s.turn++
        for(const f of s.units) Object.assign(f,{acted:false,moved:false,charged:false,lost:0})
      }
      message ||= sides[s.side]+' begin '+phases[s.phase].toLowerCase()+'.'
    } else {
      if(!ready(s,u)) return {error:'This formation has no orders available.'}
      if(s.phase===0) {
        if(kind==='move' || kind==='charge') {
          const dest=kind==='move'?p:route(s,u,v)
          if(!dest) return {error:'No clear charge in range.'}
          const error=kind==='move' && moveError(s,u,dest)
          if(error) return {error}
          arrow=[u.x,u.y,dest.x,dest.y]
          if(kind==='charge') {
            u.foe=v.id
            v.foe=u.id
            u.charged=true
            message=u.name+' charge '+v.name+'!'
          } else message=u.name+' advance '+dist(u,dest).toFixed(1)+'″.'
          u.x=dest.x
          u.y=dest.y
        } else if(kind==='turn') {
          const error=pivotError(s,u,cmd.a)
          if(error) return {error}
          u.a=cmd.a
          message=u.name+' turn to face '+Math.round((u.a+360)%360)+'°.'
        } else if(kind==='hold') message=u.name+' hold position.'
        else return {error:'Invalid movement order.'}
        u.moved=true
      } else if(s.phase===1 && kind==='shoot' && canShoot(u,v)) {
        const hit=strike(s,u,v,true)
        lose(s,v,hit.loss)
        rolls=hit.log
        message=u.name+' fire on '+v.name+'. '+hit.loss+' slain.'
        arrow=[u.x,u.y,v.x,v.y]
        u.acted=true
      } else if(s.phase===2 && kind==='fight' && u.foe && u.foe===v?.id) {
        const atk=strike(s,u,v,false),def=strike(s,v,u,false)
        lose(s,u,def.loss)
        lose(s,v,atk.loss)
        rolls=[...atk.log,...def.log.map(r=>({...r,name:'Return '+r.name.toLowerCase()}))]
        message=u.name+' lose '+def.loss+' in melee. '+v.name+' lose '+atk.loss+'.'
        u.acted=v.acted=true
      } else return {error:'Invalid target.'}
      checkWin(s)
    }
    return {state:s,entry:{kind,message,rolls,arrow,id:u?.id,target:v?.id}}
  }
  function plan(s) {
    const u=friendlies(s).find(f=>ready(s,f))
    if(!u) return {kind:'end'}
    const byDistance=(a,b)=>dist(a,u)-dist(b,u)
    const v=targets(s,u).sort(byDistance)[0]
    if(v) return {id:u.id,kind:['charge','shoot','fight'][s.phase],target:v.id}
    const enemy=foes(s,u).filter(f=>!f.foe).sort(byDistance)[0]
    if(!enemy || canShoot(u,enemy)) return {id:u.id,kind:'hold'}
    if(angle(u,enemy)>58 && !pivotError(s,u,bearing(u,enemy))) return {id:u.id,kind:'turn',a:bearing(u,enemy)}
    let best=dist(u,enemy), action={id:u.id,kind:'hold'}
    for(let a=-60;a<=60;a+=10) for(let d=u.m;d>=.5;d-=.5) {
      const p=offset(u,d,u.a+a)
      if(dist(p,enemy)<best && !moveError(s,u,p)) {
        best=dist(p,enemy)
        action={id:u.id,kind:'move',p}
      }
    }
    return action
  }
  return {start,play,plan,sides,phases,terrain,ready,targets,live,unit,friendlies,score,dist,offset,bearing,moveError,pivotError,route,canShoot,blocked}
})()
if(typeof module!=='undefined') module.exports=Battle
