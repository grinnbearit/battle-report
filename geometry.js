// Oriented footprints, terrain, lines of sight and occupied bases.
function createGeometry(env) {
  const {live}=env
  const rad=Math.PI/180, eps=1e-6
  const sin=a=>Math.sin(a*rad),cos=a=>Math.cos(a*rad)
  const wrap=a=>((a%360)+540)%360-180
  const offset=(u,d,a=u.a)=>({x:u.x+sin(a)*d,y:u.y-cos(a)*d})
  const bearing=(u,v)=>Math.atan2(v.x-u.x,u.y-v.y)/rad
  const proj=(u,v,a)=>(v.x-u.x)*sin(a)-(v.y-u.y)*cos(a)
  const extent=(u,a)=>(Math.abs(cos(u.a-a))*u.h+Math.abs(sin(u.a-a))*u.w)/2

  // The separation is the Euclidean distance between oriented base edges.
  function corners(u) {
    return [-1,1].flatMap(i=>[-1,1].map(j=>offset(offset(u,i*u.h/2),j*u.w/2,u.a+90)))
  }
  function overlaps(u,v,pad=0) {
    return [u.a,u.a+90,v.a,v.a+90].every(a=>
      Math.abs(proj(u,v,a))<extent(u,a)+extent(v,a)+pad-eps)
  }
  function gap(u,v) {
    if(overlaps(u,v)) return 0
    const toBox=(p,b)=>Math.hypot(Math.max(0,Math.abs(proj(b,p,b.a))-b.h/2),
      Math.max(0,Math.abs(proj(b,p,b.a+90))-b.w/2))
    return Math.min(...corners(u).map(p=>toBox(p,v)),...corners(v).map(p=>toBox(p,u)))
  }
  function off(u,s) {
    const b=env.boardOf(s)
    return u.x<extent(u,90)-eps || u.x>b.width-extent(u,90)+eps ||
      u.y<extent(u,0)-eps || u.y>b.height-extent(u,0)+eps
  }
  const rough=(u,s)=>env.terrainOf(s).some(t=>t.type==='wood' && overlaps(u,t))
  const speed=(u,s)=>rough(u,s) && !u.solo?Math.ceil(u.m)/2:u.m // p.40, halve then round up to half-inches
  function obstruction(s,u,clearance=0,except=null) {
    if(off(u,s)) return 'field edge'
    if(env.terrainOf(s).some(t=>t.type==='ruin' && overlaps(u,t))) return 'ruins'
    for(const v of live(s)) {
      if(v.id===u.id || v.id===except) continue
      if(overlaps(u,v)) return v.name
      if(clearance && (v.side!==u.side || (clearance===4 && v.routing)) &&
        overlaps(u,v,clearance) && gap(u,v)<clearance-eps) return clearance+'″ from '+v.name
    }
    return ''
  }
  const depthOf=u=>u.depth??u.base
  function size(u) {
    u.files=Math.min(u.files,u.n)
    u.rows=u.n?Math.ceil(u.n/u.files):0
    u.w=u.files*u.base
    u.h=u.rows*depthOf(u)
    return u
  }
  // Shooting on a level table (pp. 50–57). Clip a sight segment against a
  // rotated box. A wholly intervening wood blocks even a grazing shot.
  function interval(from,to,box) {
    let lo=0,hi=1
    for(const a of [box.a,box.a+90]) {
      const x=proj(box,from,a),d=proj(from,to,a),r=extent(box,a)
      if(Math.abs(d)<eps) {
        if(Math.abs(x)>r-eps) return null
      } else {
        const t1=(-r-x)/d,t2=(r-x)/d
        lo=Math.max(lo,Math.min(t1,t2))
        hi=Math.min(hi,Math.max(t1,t2))
        if(hi-lo<eps) return null
      }
    }
    return [lo,hi]
  }
  function lane(u,p,q,blockers) {
    const d=Math.hypot(p.x-q.x,p.y-q.y),a=bearing(p,q)
    let cover=false
    const sides=[[],[]]
    const ray={x:(p.x+q.x)/2,y:(p.y+q.y)/2,h:d,w:0,a}
    for(const b of blockers) {
      const cut=interval(p,q,b)
      if(cut) {
        if(b.type!=='wood') return null
        const [lo,hi]=cut
        if(lo>eps && hi<1-eps || (hi-lo)*d>2+eps) return null
        if(hi>=1-eps) cover=true
        continue
      }
      const t=proj(p,b,a),span=extent(b,a)
      if(t+span<=eps || t-span>=d-eps) continue
      const side=proj(p,b,a+90)
      sides[Number(side>0)].push({b,lo:t-span,hi:t+span,clear:Math.abs(side)-extent(b,a+90)})
    }
    // Only paired obstacles straddling the shot form a gap (p. 51).
    for(const l of sides[0]) for(const r of sides[1]) {
      if(l.b.side!==1-u.side && r.b.side!==1-u.side) continue
      if(l.lo>r.hi || r.lo>l.hi) continue
      if([l,r].some(t=>t.clear<=2+eps && gap(ray,t.b)<=2+eps)) return null
    }
    return {cover}
  }
  function baseAt(u,i) {
    const row=Math.floor(i/u.files),n=Math.min(u.files,u.n-u.files*row)
    const centre=offset(offset(u,u.h/2-(row+.5)*depthOf(u)),(i%u.files-(n-1)/2)*u.base,u.a+90)
    return {...centre,w:u.base,h:depthOf(u),a:u.a}
  }
  return {rad,eps,sin,cos,wrap,offset,bearing,proj,extent,overlaps,gap,off,rough,speed,
    obstruction,depthOf,size,interval,lane,baseAt}
}
if(typeof module!=='undefined') module.exports=createGeometry
