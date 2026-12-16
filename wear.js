import { asset } from './assets.js'

// Marks belong to the leaf. Its permanent ID survives chapter moves, translations
// and the off-screen rendering of the reverse of a turning page.
export const defaultWear = 60
const sheet = 'art/wear.webp'
const marks = new WeakMap()
const count = 4

function pattern(id, variant) {
  let state = 2166136261
  for (const c of id+'/'+variant) state = Math.imul(state ^ c.charCodeAt(0),16777619)
  const unit = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  const between = (a,b) => a+(b-a)*unit()
  const pick = items => items[Math.floor(unit()*items.length)]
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
  const {amount=defaultWear,variant=0} = edition?.changes[id+':paper'] || {}
  const paper = leaf.querySelector('.vellum')
  const list = amount ? pattern(id,variant) : []
  marks.set(leaf,list)
  const fragment = document.createDocumentFragment()
  if (list.length) paper.style.setProperty('--wear',`url("${asset(sheet)}")`)
  for (const mark of list) {
    const {tile,x,y,width,strength,angle,flip} = mark
    mark.alpha = Math.min(1,strength*amount/100)
    const patch = document.createElement('div')
    patch.className = 'wear'
    Object.assign(patch.style,{
      left:x*100+'%',top:y*100+'%',width:width*100+'%',opacity:mark.alpha,
      transform:`translate(-50%,-50%) rotate(${angle}rad) scaleX(${flip})`,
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
  const img = page.wear?.img
  if (!img?.naturalWidth) return
  const step = img.naturalWidth/count
  const [x0,y0,x1,y1] = rect
  for (const {tile,x,y,width,alpha,angle,flip} of page.marks) {
    const cx = x*page.W, cy = y*page.H, w = width*page.W, r = w*.71
    if (cx+r<x0 || cx-r>x1 || cy+r<y0 || cy-r>y1) continue
    ctx.save()
    ctx.translate(cx,cy)
    ctx.rotate(angle)
    ctx.scale(flip,1)
    ctx.globalAlpha = alpha
    ctx.drawImage(img,tile%count*step,Math.floor(tile/count)*step,step,step,-w/2,-w/2,w,w)
    ctx.restore()
  }
}
export {sheet as wearSheet}
