// Stored names are stable keys. File names are only labels, never CSS.
export const faces = {
  fraktur: ['UnifrakturMaguntia','Fraktur, serif','unifrakturmaguntia'],
  blackletter: ['Gothic · Textura','Textura, serif','missaali'],
  hand: ['Cursive · Aboensis','Cursiva, serif','aboensis'],
  body: ['Book · Fell English','Fell, Georgia, serif','im-fell-english'],
  roman: ['Serif · Garamond','Garamond, Georgia, serif','eb-garamond'],
  capitals: ['Cinzel Decorative','Capitals, serif','cinzel'],
  italic: ['Fell English · Italic','FellItalic, serif','fell-italic'],
}
const registered = new Map()
export function registerFonts(library={}) {
  for (const [key,entry] of Object.entries(library)) {
    if (registered.has(key) || !/^type-[\w-]+$/.test(key) || !entry.src.startsWith('data:font/')) continue
    const face = new FontFace(key,'url("'+entry.src+'")')
    document.fonts.add(face)
    registered.set(key,face)
  }
}
export function applyLettering(el,key) {
  const family = Object.hasOwn(faces,key) ? faces[key][1] : registered.has(key) ? key+', serif' : null
  if (!family) return
  el.style.setProperty('--ink-face',family)
  el.dataset.lettering = key
}

// Runs refer to plain text offsets in one translation. Re-anchor unchanged
// words after editing the surrounding sentence instead of styling other words.
export function runsFor(record,text) {
  if (!record) return []
  if (record.text===text) return record.runs
  const runs = []
  let from=0
  for (const run of record.runs) {
    const word = record.text.slice(run.start,run.end)
    const start = text.startsWith(word,run.start) && run.start>=from ? run.start : text.indexOf(word,from)
    if (start<0) continue
    from=start+word.length
    runs.push({...run,start,end:from})
  }
  return runs
}
export function restoreRuns(el,edit,lang) {
  const saved = edit?.words?.[lang]
  if (!saved) return
  const text = el.textContent
  const nodes = []
  let from=0
  for (const {start,end,font} of runsFor(saved,text)) {
    if (start>from) nodes.push(text.slice(from,start))
    const span = document.createElement('span')
    span.className='typed-word'
    span.textContent = text.slice(start,end)
    applyLettering(span,font)
    nodes.push(span)
    from=end
  }
  el.replaceChildren(...nodes,text.slice(from))
}
