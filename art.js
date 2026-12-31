// Small line icons for the controls and solid device silhouettes for the counters.
const icons = {
  magic:'<path d="M12 1l2.3 7.6L22 12l-7.7 2.4L12 23l-2.4-8.6L2 12l7.6-3.4ZM4 3v4M2 5h4m13 12v4m-2-2h4"/>',
  book:'<path d="M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15M5 9l4 .5M5 13l4 .5M19 9l-4 .5M19 13l-4 .5"/>',
  reset:'<path d="M3 4v6h6M3.6 10a8.5 8.5 0 1 1 .8 6"/>',
  shield:'<path d="M12 2q4 3 9 3c0 9-2 13-9 17C5 18 3 14 3 5q5 0 9-3Z"/><path d="M12 6v12"/>',
  army:'<path d="M5 22V3m0 2q4-3 8-.5t8-.5v11q-4 3-8 .5T5 16M3 22h4"/><circle cx="5" cy="2" r="1"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  minus:'<path d="M5 12h14"/>',
  fit:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  grid:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  ruler:'<path d="m2 16 14-14 6 6-14 14ZM6 12l2 2m1-5 3 3m0-6 2 2"/>',
  expand:'<path d="M14 4h6v6m0-6-7 7M4 14v6h6m-6 0 7-7"/>',
  close:'<path d="M5 5l14 14M19 5 5 19"/>',
  move:'<path d="M12 21V3l-5 5m5-5 5 5M3 12l9-9 9 9M7 17l5-5 5 5"/>',
  steps:'<path d="M5 2c-3 1-3 6 0 10l5-1C10 6 9 1 5 2Zm1 13 4-1 .5 3q-2 2-4 1Zm13-9c3 1 3 6 0 10l-5-1c0-5 1-10 5-9Zm-1 13-4-1-.5 3q2 2 4 1Z" fill="currentColor" stroke-width="1"/>',
  turn:'<path d="M3 11a9 9 0 1 1 5 9M3 4v7h7"/>',
  charge:'<path d="m3 21 6-6m-4-4 8 8m-6-6L18 2h4v4L11 17M3 5h7m-9 3h6m10 10h6m-9 3h6"/>',
  hold:'<path d="M12 2q4 3 9 3c0 9-2 13-9 17C5 18 3 14 3 5q5 0 9-3Z"/><path d="m8 12 3 3 5-6"/>',
  fight:'<path d="m3 3 4 1 11 12-2 2L4 7Zm18 18-4-4m-3 3 6-6M3 21l5-5M4 14l6 6m-4-4 3-4m3-3 5-5 4-1-1 4-5 5"/>',
  shoot:'<path d="M3 3q17 1 18 18ZM3 21 21 3m-5 0h5v5M3 17v4h4"/>',
  log:'<path d="M5 17V5a2.5 2.5 0 0 1 2.5-2.5h12A2.5 2.5 0 0 1 22 5v2h-5m3-4.5Q17 3 17 6v12a3 3 0 0 1-3 3H5q-3 0-3-4h9q0 4 3 4M8 8h6m-6 4h5"/>',
  undo:'<path d="M4 10h10q7 0 7 6 0 4-6 4h-4M9 5l-5 5 5 5"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  prev:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="3"/><path stroke-width="3" d="M8 8h0m8 0h0m-4 4h0m-4 4h0m8 0h0"/>',
  play:'<path d="M6 3v18l14-9Z" fill="currentColor"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  men:'<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M15 4a3 3 0 0 1 0 6m2 3q5 1 5 7"/>',
  sword:'<path d="m3 21 6-6m-4-4 8 8m-6-6L18 2h4v4L11 17"/>'
}
function icon(name,size=19) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'
}
function star(n,r,R) {
  return Array.from({length:n*2},(_,i)=> (Math.sin(i*Math.PI/n)*(i%2?r:R))+','+(-Math.cos(i*Math.PI/n)*(i%2?r:R))).join(' ')
}
function banner(side) {
  return `<svg width="39" height="50" viewBox="0 0 40 52" aria-hidden="true">
    <path fill="${side?'#952f29':'#234e80'}" stroke="#d2b066" stroke-width="1.2" d="M3 4h34v46L20 42 3 50Z"/>
    <path fill="none" stroke="#ecd196" stroke-width=".6" d="M6 5h28v40l-14-7-14 7Z"/>
    <path stroke="#d7b774" stroke-width="3" stroke-linecap="round" d="M1.5 3h37"/>
    <g transform="translate(20 22)" fill="#f7d990">${side?'<path d="M-12-11-5-4 0-6 5-4 12-11 10 1 5 5 4 11 1 7 0 12-2 7-4 11-5 5-10 1ZM-8-1-4 3-2 1ZM8-1 4 3 2 1Z" fill-rule="evenodd"/>':'<polygon points="'+star(12,6,12)+'"/><circle r="5" stroke="#775325"/>'}</g>
  </svg>`
}
const crest=`<svg viewBox="0 0 58 58" width="52" height="52" fill="#e6c282" aria-hidden="true">
  ${[1,-1].map(i=>`<g transform="translate(29 29) scale(${i} 1) rotate(-42)">
  <path d="M0-36-2.5-29-1.6 19h3.2l1-48ZM-9 17q9 4 18 0v4H1.5v9h-3v-9H-9Z"/><circle cy="31" r="3"/></g>`).join('')}
  <path d="M29 6Q42 12 49 11c0 19-2 29-20 40C11 40 9 30 9 11Q16 12 29 6Z" fill="#1e2422" stroke="#e6c282" stroke-width="2"/>
  <path d="M29 10Q39 15 45 14c0 15-2 23-16 33C15 37 13 29 13 14Q19 15 29 10Z" fill="none" stroke="#e6c282"/>
  <g transform="translate(29 27)"><polygon points="${star(12,6,13)}"/><circle r="4.7" stroke="#332d22"/></g>
</svg>`
const devices={
  trophy:'<g class="trophy"><title>Recovered or captured standard</title><circle r="11.5" fill="#242019"/><path d="M-6 9V-9" stroke="#fff" stroke-width="2"/><path d="M-5-7H9L5-2 9 3H-5Z" fill="#e7eff4"/><path d="M-4-5 2 1M2-5-4 1" stroke="#862516" stroke-width="2"/></g>',
  standard:'<g class="standard"><title>Regimental standard</title><circle r="11.5" fill="#362018"/><path d="M-6 9V-8" stroke="#fff4d4" stroke-width="2"/><circle cx="-6" cy="-8" r="1.6" fill="#ffde78"/><path d="M-5-7H9L5-2 9 3H-5Z" fill="#ffcf36"/><path d="M-1-5 2-2-1 1-4-2Z" fill="#862516"/></g>',
  spear:'<path d="M0-10-3-3-1.1-2v10h2.2V-2L3-3ZM-7-2-5 0v7h-2ZM7-2 5 0v7h2Z"/>',
  sword:'<path d="M0-10-2-6v9h-3v2h4v3h2V5h4V3H2v-9Z"/>',
  axe:'<path d="M-1-8v1q-3 1-5-1-3 5 0 9 2-3 5-3V9h2V-2q3 0 5 3 3-4 0-9-2 2-5 1v-1Z"/>',
  boar:'<path fill-rule="evenodd" d="M-8-9l5 3 3-2 3 2 5-3-1 6-2 1 1 5 4-3Q10 6 4 6L2 9h-4l-2-3Q-10 6-10 0l4 3 1-5-2-1ZM-5-2l3 1v2Zm10 0L2-1v2ZM-3 4l1 3h4l1-3Z"/>',
  horse:'<path d="m-3-8 3 2q8 0 8 12H-4q5-4 4-7l-5 4-3-2 5-7Zm1 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2M-5 7H9v2H-5Z" fill-rule="evenodd"/>',
  crossbow:'<path d="M-1.6-5H1.6V9H-1.6ZM-3-5 0-10 3-5Z"/><path d="M-9 1Q0-9 9 1L0 5Z" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round"/>',
  bow:'<path d="M-7-6Q4-5 6 7ZM-7 7 7-7M3-7h4v4" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round"/>'
}
// Keep the animal upright and the heraldry inside a double-depth base.
function mountedDevice(u,face) {
  const animal=u.weapon==='lance'?devices.horse:devices.boar
  return `<path d="M0-20 8-13 0-16-8-13ZM-8 12 0 16 8 12 0 20Z" opacity=".85"/>
    <g transform="rotate(${face})">${animal}</g>`
}
function compass() {
  return `<svg viewBox="-50 -67 100 117" width="90" height="104" fill="#332919" stroke="#332919">
  <g fill="none"><circle r="33"/><circle r="30"/><circle r="27" stroke-width="3" stroke-dasharray=".8 2.73"/></g>
  ${Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45}) scale(${i%2?.66:1})"><path d="M0-47 7 0H0Z"/><path d="M0-47-7 0H0Z" fill="#f6e7be"/></g>`).join('')}
  <circle r="4" fill="#f6e7be"/><text y="-49" x="0" stroke="none" font-size="18" font-weight="bold" text-anchor="middle">N</text></svg>`
}

// Battery counters face up in the formation’s local coordinates.
function engineDevice(key) {
  const carriage='<path d="M-11-2H11M-8-6V4M8-6V4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'
  return carriage+(key==='cannon'?
    '<path d="M-4-10H4V-7H3L4 3 2 5 1 10H-1L-2 5-4 3-3-7H-4Z" fill="currentColor" stroke="#2a2923"/><path d="M-2-5H2M-3 1H3" stroke="#473224"/>':
    '<path d="M-6 9V-7H6V9ZM0 7V-6" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cy="-7" r="4.5" stroke="#36291c" fill="currentColor"/><circle cy="-7" r="2" fill="#35291c"/>')
}
function engineCounter(u,w,h) {
  const crew=Array.from({length:u.n},(_,i)=>`<circle cx="${(i-(u.n-1)/2)*10}" cy="${h/2-6}" r="3.6" fill="#ffe299" stroke="#352417"/>`).join('')
  return `<rect x="${1-w/2}" y="${1-h/2}" width="${w-2}" height="${h-2}" fill="url(#${u.side?'red':'blue'})" stroke="#edd39e"/>
    <g color="#fff0c8" transform="translate(0 -5) scale(${Math.min(w/26,(h-13)/24)})">${engineDevice(u.engine)}</g>
    ${crew}${u.disabled?'<path d="M-14-16 14 13M14-16-14 13" stroke="#f7a060" stroke-width="5"/>':''}`
}
// A carved helmet and braided beard for the Dwarf regiments.
const dwarfPortrait=`<div class="portrait engine-art"><svg viewBox="0 0 96 96" aria-hidden="true">
  <path fill="#253e52" d="M0 0H96V96H0Z"/>
  <g stroke="#201d1a" stroke-width="2.4" stroke-linejoin="round">
    <path fill="#a77444" d="M0 96V76L20 60H76L96 76V96"/>
    <path fill="#c3b094" d="M18 40H78L74 72 59 88 48 95 37 88 22 72Z"/>
    <path fill="#c08250" d="M26 32H70V50L58 58H38L26 50Z"/>
    <path fill="#899091" d="M18 43Q16 9 48 6Q80 9 78 43L69 62 66 37H30L27 62Z"/>
    <path fill="#d8ae61" d="M17 28H79V38H54L53 50 48 54 43 50 42 38H17ZM41 28V6L48 2 55 6V28Z"/>
    <path fill="#344554" d="M48 12L53 20 48 28 43 20Z"/>
    <path fill="#f4e1b6" d="M32 41L42 44 37 46ZM64 41L54 44 59 46Z"/>
    <path fill="#ebd5ad" d="M48 53Q37 45 20 66L37 64 48 58 59 64 76 66Q59 45 48 53Z"/>
    <path fill="none" d="M29 67L38 80 36 65 48 88 60 65 58 80 67 67M43 66L48 70 53 66"/>
    <path fill="#dcaf5e" d="M39 78H57L55 86H41Z"/>
  </g></svg></div>`

function enginePortrait(key) {
  const wheel=(x,y,r)=>`<g transform="translate(${x} ${y})"><circle r="${r}" fill="#e9d5aa" stroke-width="4"/>
    ${Array.from({length:6},(_,i)=>`<path transform="rotate(${30*i})" d="M-${r} 0H${r}" stroke-width="1.5"/>`).join('')}
    <circle r="4" fill="#b58b46"/></g>`
  const gun=`<path d="M9 77 11 71 50 48 63 59 20 78Z" fill="#ba8e4c"/>
    <g transform="translate(57 45) rotate(-23)"><path d="M-28 0-23-9 26-6 27-8H34V8H27L26 6-23 9Z" fill="#4e4f49"/>
    <path d="M-17-6 23-4M-12 6 23 4" stroke="#eee0b9" stroke-width="1.5"/>
    <path d="M-19-9V9M-14-9V9M18-7V7" stroke-width="3"/><ellipse cx="33" rx="2.5" ry="7"/></g>
    ${wheel(47,62,19)}`
  const stone=`<path d="M12 69H88V76H12ZM23 68 51 25 79 68H71L51 37 31 68Z" fill="#ad8040"/>
    <path d="M81 69 24 22 28 17 88 65Z" fill="#be995d"/><circle cx="25" cy="16" r="9" fill="#675e4b"/>
    <path d="M12 17Q20 32 35 24" fill="none" stroke-width="5"/><path d="M23 23 18 66M29 26 22 68" stroke-width="1"/>
    ${wheel(25,72,10)}${wheel(76,72,10)}<circle cx="51" cy="43" r="4" fill="#ece0ba"/>`
  return `<svg class="portrait engine-art" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#32291e" stroke-linejoin="round" stroke-width="2.3">
    <path d="M9 82H93M19 86H73M30 89H59" stroke-width="1"/>${key==='cannon'?gun:stone}</g></svg>`
}
