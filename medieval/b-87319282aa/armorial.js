// The catalogue of emblems is large, and only the armorial, the charts and Studio draw from it.
// reader.js asks for it when an opening needs it, or once the first opening has loaded.
let emblems = {}, asked
export const loadEmblems = () => asked ||= import('./emblems.js').then((data) => { emblems = data.emblems })

// One ground colour per escutcheon. The light charges take the colour of the actual leaf.
const palette = {
  vermilion: ['#c3452b','#fff4bf'], azure: ['#406bc4','#fff5c8'],
  gold: ['#ffcd48','#772321'], sable: ['#3c3634','#fff4c5'],
  vert: ['#427952','#fff3bb'], ivory: ['#fff9db','#332729'],
  madder: ['#952735','#ffda62'], indigo: ['#233e82','#ffdc69'],
}
const shapes = [
  'M7 8 Q58 10 153 7 L152 85 Q151 145 81 176 Q7 149 8 87 Z',
  'M8 9 Q81 6 152 8 L150 92 Q146 145 77 176 Q11 142 10 92 Z',
  'M7 7 L154 9 L150 76 C147 127 121 160 82 175 C43 163 9 132 9 77 Z',
  'M9 8 L152 7 Q156 58 152 104 C150 144 116 166 80 176 C42 165 10 139 9 103 Z',
]
let catalogue = null
const listed = () => catalogue || (Object.keys(emblems).length ? catalogue = Object.keys(emblems).map(id=>{
  const {name,title,group,color} = emblems[id]
  return {id,name,title,group,color}
}) : [])
const left = ['python','typescript','postgresql','fastapi','docker','mongodb','apacheairflow','apachespark','react']
const right = ['aws-ec2','aws-fargate','aws-lambda',
  'aws-s3','aws-dynamodb','aws-rds','aws-aurora',
  'aws-cloudfront','aws-sagemaker','aws-bedrock']
const escape = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

// A few flakes of missing pigment, an uneven pen line, and slight variations
// in the cut. Keep the emblem itself in vector form all the way to print size.
function flakes(seed) {
  let path = ''
  const rand = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296
  for (let i=0;i<290;i++) {
    const x = Math.floor(rand()*160), y = Math.floor(rand()*180)
    path += 'M'+x+' '+y+(i%13 ? 'l1 0-1 1z' : 'l2 -1 1 1-2 2z')
  }
  return path
}
const flecks = shapes.map((_,i)=>flakes(73+i))
function charge(id,ink) {
  if (!Object.hasOwn(emblems,id)) return ''
  const {path,shift,even} = emblems[id]
  const symbol = '<path fill="'+ink+'" fill-rule="'+(even?'evenodd':'nonzero')+'" d="'+path+'"/>'
  const aws = id.startsWith('aws-')
  const [x,y] = shift || [0,0]
  const scale = aws ? 1.64 : 3.52
  const half = aws ? 40 : 12
  return '<g transform="translate(80 76) scale('+scale+') translate('+(x-half)+' '+(y-half)+')">'+symbol+'</g>'
}
function inks(pigment,id) {
  if (pigment==='original') {
    const color = emblems[id]?.color || '#406bc4'
    if (id==='python') return [color,'#ffdc49']
    if (id==='react') return ['#222e37',color]
    if (id.startsWith('aws-')) return [color,'#fffdf1']
    return inks(color)
  }
  if (!/^#[a-f0-9]{6}$/i.test(pigment)) return Object.hasOwn(palette,pigment) ? palette[pigment] : palette.azure
  const [r,g,b] = pigment.slice(1).match(/../g).map(hex=>parseInt(hex,16))
  return [pigment, .3*r+.58*g+.12*b > 157 ? '#391f16' : '#fff5cd']
}
function shieldSVG(id,pigment,form,small=false) {
  const [ground,ink] = inks(pigment,id)
  const cut = shapes[form] || shapes[0]
  const emblem = charge(id,ink)
  const edge = '#352119'
  const aws = id.startsWith('aws-')
  const nib = aws ? 1.96 : .8
  const weight = aws ? .7 : id==='apacheairflow' ? .48 : .06
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 184" width="560" height="644">
    <defs>
      <clipPath id="field"><path d="${cut}"/></clipPath>
      <filter id="quill" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".081 .096" numOctaves="3" seed="${form+5}" result="paper"/>
        <feDisplacementMap in="SourceGraphic" in2="paper" scale="4.1" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>
    <g ${small?'':'filter="url(#quill)"'}>
    <path d="${cut}" fill="${ground}" fill-opacity=".88" stroke="${edge}" stroke-width="3.6" stroke-linejoin="round"/>
    <g clip-path="url(#field)">
      <path d="${cut}" fill="none" stroke="${edge}" stroke-width="8" opacity=".14"/>
      <g transform="translate(.55 .85)" stroke="#301914" stroke-width="${nib}" opacity=".88" stroke-linejoin="round">${emblem}</g>
      <g stroke="${ink}" stroke-width="${weight}" stroke-linejoin="round">${emblem}</g>
      ${small?'':'<path fill="#fffce5" opacity=".61" d="'+flecks[form]+'"/><path fill="#1d0e02" opacity=".36" transform="scale(-1 1) translate(-160 7)" d="'+flecks[(form+1)%4]+'"/>'}
    </g>
    <g stroke="${edge}" fill="none" stroke-width="1.1" stroke-linecap="round">
      <path d="M4 7 Q55 9 103 8 T156 6 M8 4 L7 48 M153 4 L153 34 M79 174 l3 5"/>
      <path d="${cut}" transform="translate(-1.8 1.4)" opacity=".67"/>
      <path d="M14 12 Q11 49 14 90 M16 12 Q41 14 85 11 M150 47 L148 81 M26 135 Q39 151 74 167" opacity=".48"/>
      <path d="M16 109l-4 -12m8 21-6 -13m9 19-5 -11m9 19-5 -13m10 20-5 -12m13 19-7 -14m13 20-6 -13m14 18-8 -12m16 17-9 -13m16 16-10 -11m17 15-8 -10" opacity=".52"/>
    </g>
    </g>
  </svg>`
}

const cache = new Map()
function shieldURL(symbol,pigment,form) {
  const key = symbol+'-'+pigment+'-'+form
  if (!cache.has(key)) {
    // The small engraving keeps the heraldry without running a turbulence filter on every shield.
    const small = document.documentElement.hasAttribute('data-phone')
    const blob = new Blob([shieldSVG(symbol,pigment,form,small)],{type:'image/svg+xml'})
    cache.set(key,URL.createObjectURL(blob)+'#'+key+'.svg')
  }
  return cache.get(key)
}
export function setBearing(el,edit={}) {
  const data = el.dataset
  const symbol = edit.symbol ?? data.symbol ?? ''
  const pigment = edit.pigment ?? data.pigment ?? 'azure'
  const form = Number(edit.form ?? data.form ?? 0)
  const name = edit.label ?? data.label ?? emblems[symbol]?.name ?? ''
  Object.assign(data,{symbol,pigment,form})
  const img = el.querySelector('img') || document.createElement('img')
  img.src = shieldURL(symbol,pigment,form)
  img.draggable = false
  img.alt = name ? '' : emblems[symbol]?.name || ''
  const caption = el.querySelector('figcaption') || document.createElement('figcaption')
  caption.textContent = name
  el.replaceChildren(caption,img)
  el.style.setProperty('--letters',name.length>22 ? '2.6cqw' : name.length>14 ? '3cqw' : name.length>9 ? '3.48cqw' : '3.9cqw')
}

// Nine shields fit a leaf. Pages store only the stable IDs of the symbols.
function pages(symbols) {
  const leaves = []
  for (let i=0;i<symbols.length;i+=9) {
    const part = symbols.slice(i,i+9)
    const title = part.every(id=>id.startsWith('aws-')) ? 'Amazon Web Services' : 'Armorial'
    leaves.push({title,source:'armorial',side:leaves.length%2?'right':'left',symbols:part})
  }
  return leaves
}
export function armorialPage(side,page={}) {
  const first = side==='left'
  const marks = page.symbols || (first?left:right)
  const heading = page.title || (first?'Armorial':'Amazon Web Services')
  const figures = marks.map((id,i)=>{
    const form = (i+(first?0:2))%4
    const symbol = Object.hasOwn(emblems,id) ? id : ''
    const name = marks===right && id==='aws-fargate' ? ' data-label="ECS Fargate"' : ''
    return `<figure class="bearing" data-symbol="${symbol}" data-pigment="original" data-form="${form}"${name}></figure>`
  }).join('')
  return `<section class="roll"><h2>${escape(heading)}</h2><div class="bearings${marks.length===10?' ten':''}">${figures}</div></section>`
}

export const heraldry = {get catalogue() { return listed() },palette,shieldSVG,pages}
