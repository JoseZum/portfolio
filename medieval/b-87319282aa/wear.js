import { asset } from './assets.js'

// Marks belong to the leaf. Its permanent ID survives chapter moves, translations
// and the off-screen rendering of the reverse of a turning page.
export const defaultWear = {amount:60,yellow:62,dark:55}
export const patinaSheet = 'art/patina.webp'
const sheet = 'art/wear.webp'
const marks = new WeakMap()
const count = 4

function random(seed) {
  let state = 2166136261
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0),16777619)
  const unit = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  const between = (a,b) => a+(b-a)*unit()
  const pick = items => items[Math.floor(unit()*items.length)]
  return {between,pick}
}

// Changes in the colour of the skin, deposits and handling marks have their
// own random stream. Turning a layer off never moves the other two.
function patina(id,seed,yellow,dark) {
  const {between,pick} = random('patina/'+seed)
  const list = []
  const outer = id.endsWith('/right') ? 1 : id.endsWith('/left') ? 0 : pick([0,1])
  const margin = inset => outer ? 1-inset : inset
  const out = outer ? 1 : -1
  const warmth = yellow/60 * between(.53,1.22)
  const grime = dark/60 * between(.65,1.24)
  const add = (tile,x,y,width,ratio,angle,weight,flip=pick([-1,1])) => {
    const layer = tile < 8 ? 'yellow' : 'dark'
    const strength = weight * (layer==='yellow' ? warmth : grime)
    if (strength) list.push({tile,layer,x,y,width,ratio,angle,flip,strength})
  }

  // A broad wash crosses the writing field. The darker side of the scan
  // faces the fore-edge. A second, shorter wash settles along a different cut.
  add(pick([0,1,2,3]),between(.38,.62),between(.33,.67),between(1.45,1.84),1.2,between(-.45,.45),.92,out)
  add(pick([0,1,2,3]),between(.2,.8),pick([.09,.86]),between(.77,1.32),between(.52,.92),between(-1,1),.86)
  add(pick([4,5,6,7]),margin(between(.04,.21)),between(.14,.83),between(.5,.91),1.18,between(-1.2,1.2),1.34)
  add(pick([4,5,7]),between(.22,.8),between(.12,.89),between(.32,.74),between(.6,1.1),between(-3,3),.75)
  add(pick([4,5,6]),between(.12,.88),pick([.04,.94]),between(.2,.46),1,between(-1,1),1.35)

  // Ash-grey rubbing in the margins, with smaller, stronger thumb marks
  // clustered near the turning corner. Keep the centre low in contrast.
  add(pick([8,9,11]),between(.22,.77),between(.22,.78),between(.82,1.4),between(.51,.88),between(-1.5,1.5),.31)
  add(pick([9,11,15]),margin(between(.01,.09)),between(.13,.84),between(.33,.62),1.7,between(-.4,.4),.83,out)
  add(pick([8,12,13,15]),margin(between(.02,.095)),between(.74,.88),between(.25,.46),between(.44,.87),between(-.55,.55),1.04,out)
  add(pick([10,12,13,14]),between(.19,.81),pick([.013,1]),between(.17,.38),between(.35,.63),between(-.42,.42),.86)
  add(pick([8,11,13,15]),margin(between(.01,.12)),between(.06,.8),between(.15,.29),between(.6,1.22),between(-2,2),1.17)
  add(pick([8,11,13]),between(.23,.8),between(.1,.87),between(.13,.36),between(.42,.95),between(-2,2),.39)
  return list
}

function pattern(id,seed) {
  const {between,pick} = random(seed)
  const list = []
  // Centres are fractions of the page. Width is measured across the skin so a
  // longer column on a phone never stretches the fibres vertically.
  const add = (tile,x,y,width,strength,angle=0) => {
    list.push({tile,x,y,width,strength,angle,flip:pick([-1,1])})
  }
  const outer = id.endsWith('/right') ? 1 : id.endsWith('/left') ? 0 : pick([0,1])
  const margin = inset => outer ? 1-inset : inset
  const spot = (x,y,w,weight) => {
    add(pick([3,5,6,10,11]),x,y,w,weight,between(-2,2))
    add(pick([0,1,3,11]),x+between(-.04,.04),y+between(-.025,.025),w*between(.23,.56),weight*.94,between(-3,3))
  }
  // A thumb along the fore-edge, a short crease or fold, and areas of handling.
  add(pick([8,9,12]),margin(between(.025,.12)),between(.87,.985),between(.31,.5),.87,between(-.7,.7))
  add(pick([13,15]),between(.1,.88),pick([.033,.968]),between(.22,.48),.73,between(-.46,.46))
  add(14,margin(between(.01,.05)),between(.16,.76),between(.36,.63),.68,between(-.09,.09))
  add(pick([4,7,10]),margin(between(.03,.14)),between(.03,.17),between(.12,.25),.68,between(-1,1))
  for (let i=0;i<4;i++) {
    const x = i<2 ? margin(between(.018,.14)) : between(.12,.93)
    const y = i<2 ? between(.18,.86) : i===2 ? between(.01,.13) : between(.81,.99)
    spot(x,y,between(.085,.235),between(.62,1.15))
  }
  // Isolated deposits are sparser in the writing field.
  spot(between(.16,.84),between(.24,.79),between(.13,.23),.47)
  add(pick([0,1,6]),between(.12,.86),between(.23,.84),between(.032,.087),.96,between(-3,3))
  if (id==='index/right') {
    // What remains of the old ground around the D. No backing rectangle.
    add(1,between(.176,.235),between(.248,.295),.14,.8,between(-1.3,1.3))
    add(0,between(.22,.27),between(.272,.321),.095,1,between(-1.2,1.2))
    add(2,between(.139,.188),between(.146,.184),.073,.68,between(-.04,.04))
  }
  return list
}

export function dressPaper(leaf, edition) {
  const id = leaf.dataset.page
  const {amount,yellow,dark,variant=0} = {...defaultWear,...edition?.changes[id+':paper']}
  const seed = id+'/'+variant+(edition?.paperSeed ? '/'+edition.paperSeed : '')
  const paper = leaf.querySelector('.vellum')
  const list = amount ? [...patina(id,seed,yellow,dark),...pattern(id,seed)] : []
  marks.set(leaf,list)
  const fragment = document.createDocumentFragment()
  if (list.length) paper.style.setProperty('--wear',`url("${asset(sheet)}")`)
  if (list.some(m=>m.layer)) paper.style.setProperty('--patina',`url("${asset(patinaSheet)}")`)
  for (const mark of list) {
    const {tile,x,y,width,strength,angle,flip,ratio=1,layer} = mark
    mark.alpha = Math.min(1,strength*amount/100) * (layer === 'dark' ? .7 : 1)
    const patch = document.createElement('div')
    patch.className = layer ? 'wear '+layer : 'wear'
    Object.assign(patch.style,{
      left:x*100+'%',top:y*100+'%',width:width*100+'%',opacity:mark.alpha,
      transform:`translate(-50%,-50%) rotate(${angle}rad) scale(${flip},${ratio})`,
      backgroundPosition:`${tile%count*100/(count-1)}% ${Math.floor(tile/count)*100/(count-1)}%`,
    })
    fragment.append(patch)
  }
  paper.replaceChildren(fragment)
}

export function paperMarks(leaf) {
  return marks.get(leaf)
}

// Stamp into albedo only. A stain discolours the skin without raising it like
// illumination. Clip partial editor repaints to keep the rest of the leaf intact.
export function paintPaper(ctx,page,rect) {
  const [x0,y0,x1,y1] = rect
  for (const {tile,x,y,width,alpha,angle,flip,ratio=1,layer} of page.marks || []) {
    const img = (layer ? page.patina : page.wear)?.img
    if (!img?.naturalWidth) continue
    const step = img.naturalWidth/count
    const cx = x*page.W, cy = y*page.H, w = width*page.W, r = w*.5*Math.hypot(1,ratio)
    if (cx+r<x0 || cx-r>x1 || cy+r<y0 || cy-r>y1) continue
    ctx.save()
    ctx.translate(cx,cy)
    ctx.rotate(angle)
    ctx.scale(flip,ratio)
    ctx.globalAlpha = alpha
    ctx.drawImage(img,tile%count*step,Math.floor(tile/count)*step,step,step,-w/2,-w/2,w,w)
    ctx.restore()
  }
}
export {sheet as wearSheet}
