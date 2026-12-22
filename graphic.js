// A two-component bell surface, projected onto an oblique coordinate system.
const f=(x,y)=>Math.exp(-.5*(((x-.72)/.82)**2+((y-.32)/.86)**2))+
  .46*Math.exp(-.5*(((x+1.46)/.71)**2+((y+.06)/.93)**2))
const point=(x,y,z=f(x,y))=>[329+66*x+34*y,246+11*x-22*y-197*z]
const xy=(x,y,z)=>point(x,y,z).map(v=>+v.toFixed(1)).join(',')
const seq=(n,cb)=>Array.from({length:n+1},(_,i)=>cb(i/n,i)).join('')
export function surface(){
  const xmax=3.22, ymax=2.95, N=93, M=68
  const path=(d,attr='')=>'<path d="'+d+'" '+attr+'/>'
  const xLine=(y)=>'M'+seq(N,(t,i)=>(i?' L':'')+xy((2*t-1)*xmax,y))
  const grid=seq(12,t=>{
    const k=t*6-3
    return path('M'+xy(k,-3.3,0)+'L'+xy(k,3.3,0)+'M'+xy(-3.65,k,0)+'L'+xy(3.65,k,0))
  })
  const rows=seq(M,(t,i)=>{
    const y=(1-2*t)*ymax, prev=y+2*ymax/M
    if(!i)return path(xLine(y))
    const faces='M'+seq(N,(r,j)=>(j?' L':'')+xy((1-2*r)*xmax,prev))+'L'+xLine(y).slice(1)
    const side=seq(N,r=>{const x=(2*r-1)*xmax;return 'M'+xy(x,prev)+'L'+xy(x,y)})
    return path(faces+'Z','stroke="none" fill="url(#tint)" fill-opacity=".88"')+path(side,'stroke-width=".64"')+path(xLine(y),'stroke-width=".87"')
  })
  const a=point(.72,.32), b=point(-1.46,-.06)
  const marker=(p,label,offset)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="4.6" fill="#158669" stroke="white" stroke-width="1.6"/><text fill="#145e50" x="'+(p[0]+offset)+'" y="'+(p[1]-14)+'">'+label+'</text>'
  return `<svg class="surface" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 676 370" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="tint" gradientUnits="userSpaceOnUse" x1="214" y1="20" x2="363" y2="304">
        <stop stop-color="#caf1de"/><stop offset=".59" stop-color="#a3dcca"/><stop offset="1" stop-color="#eff7ec"/>
      </linearGradient>
      <radialGradient id="mesh"><stop stop-color="#065946"/><stop offset=".56" stop-color="#25866b"/><stop offset="1" stop-color="#6aaf96" stop-opacity=".5"/></radialGradient>
      <mask id="fade"><rect width="100%" height="100%" fill="url(#fadecolor)"/></mask>
      <radialGradient id="fadecolor" r=".51"><stop offset=".6" stop-color="white"/><stop offset="1" stop-color="#111"/></radialGradient>
      <marker id="tip" markerWidth="8" markerHeight="8" orient="auto" refX="5" refY="4"><path d="M1 1L6 4 1 7" stroke="#458b75" stroke-width="1"/></marker>
    </defs>
    <g stroke="#689782" stroke-width=".62" opacity=".42">${grid}</g>
    <g stroke="#438874" stroke-width="1" stroke-dasharray="3 4">
    <path d="M20 194L634 297M52 332L596 144"/>
    <path d="M226 250V48M390 304V25"/></g>
    <g stroke="#307c66" stroke-width=".95" marker-end="url(#tip)"><path d="M79 259L643 353"/><path d="M74 349L632 154"/><path d="M94 291V72"/></g>
    <g stroke="#28866d" stroke-linejoin="round" stroke-linecap="round" mask="url(#fade)">${rows}</g>
    <path d="M${xy(-1.46,-.06)}L${xy(-1.46,-.06,0)}M${xy(.72,.32)}L${xy(.72,.32,0)}" stroke="#16624f" stroke-width="1" stroke-dasharray="3 3"/>
    <g font-size="17" font-family="Georgia,serif" font-style="italic" fill="#28624f">
      <text x="72" y="59">f (x, y)</text><text x="651" y="356">x</text><text x="639" y="152">y</text>
      ${marker(a,'',4)}${marker(b,'',4)}
    </g>
  </svg>`
}
export function engraving(index) {
  const lines=seq(24,t=>{
    const d=[
      `M-6 ${47+52*t} Q23 ${25+84*t} 42 ${75+25*t} T94 ${38+57*t}`,
      `M-5 ${56+53*t} C 30 ${80-42*t} 45 ${14+50*t} 88 ${86+4*t}`,
      `M-2 ${52+42*t} Q23 ${80+50*t} 47 ${62+32*t} T92 ${50+48*t}`,
      `M-4 ${59+41*t} C 34 ${29+38*t} 35 ${115-47*t} 90 ${72-33*t}`
    ][index]
    return '<path d="'+d+'"/>'
  })
  return '<svg viewBox="0 0 80 110" fill="none" stroke="currentColor" stroke-width=".46" aria-hidden="true">'+lines+'</svg>'
}
