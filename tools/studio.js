'use strict'
const $ = id => document.getElementById(id)
const on = (id, fn) => $(id).addEventListener('click', fn)
// Keep the pristine shell, without serializing a second copy of the book on startup.
const packedBook = $('source').textContent
const source = JSON.parse(packedBook)
const frame = $('folio')
const initial = JSON.parse($('project').textContent)
$('source').textContent = $('project').textContent = ''
const template = '<!doctype html>\n' + document.documentElement.outerHTML
let draft = initial, db, timer, messageTimer, revision = 0
let doc, win, api, selected = null, side = 'left', guide, reading = false
let pen = null, uploadFor, fitRequest, rendering = false
const past = [], future = []
const iconPaths = {
  folder:'M3 6h7l2 2h9v12H3zM3 10h18',
  shield:'M4 3h16v9q0 6-8 10-8-4-8-10z',
  shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.7 0 3-1.4 4-3m4-6c1.1-1.7 2.4-3 4-3h3m-3-3 3 3-3 3',
  eraser:'M4 14l9-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-9 9H8l-4-4a2 2 0 0 1 0-3ZM9 9l8 8m-6 4h10',
  move:'M2 12h20m-3-3 3 3-3 3M5 9l-3 3 3 3M12 2v20m-3-3 3 3 3-3M9 5l3-3 3 3',
  pages:'M7 3h13v15H7zM4 6v15h13M10 7h7m-7 4h7m-7 4h4',
  plus:'M12 4v16M4 12h16',duplicate:'M8 8h12v13H8zM4 16V3h12',
  grip:'M9 5v1m6-1v1M9 11v1m6-1v1M9 17v1m6-1v1',
  book:'M12 6C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 2v14M6 8l3 1m6 0 3-1',
  undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',redo:'m15 5 6 6-6 6m5-6H10q-7 0-7 8',
  desktop:'M2 4h20v13H2zM9 21h6m-3-4v4',phone:'M6 2h12v20H6zM11 19h2',
  eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',
  type:'M4 7V4h16v3M12 4v16m-4 0h8',image:'M3 4h18v16H3zM3 17l5-5 4 4 4-6 5 7M10 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',close:'m6 6 12 12M6 18 18 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',reset:'M3 5v6h6M4 10a8 8 0 1 1 2 8',
  pen:'m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4'
}
function icon(name) {
  return `<svg width="100%" height="100%" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`
}
document.querySelectorAll('i[data-icon]').forEach(i => i.innerHTML = icon(i.dataset.icon))
function tell(message) {
  $('notice').hidden = false
  $('notice').textContent = message
  clearTimeout(messageTimer)
  messageTimer = setTimeout(() => $('notice').hidden = true, 3800)
}
function status(message, problem = false) {
  $('saved').textContent = message
  $('saved').toggleAttribute('data-problem', problem)
  if (problem) tell(message)
}

// Each downloaded editable copy gets a fresh key and always carries its own baseline.
const key = initial.id + ':' + location.pathname
async function restore() {
  try {
    db = await new Promise((resolve, reject) => {
      const open = indexedDB.open('medieval-studio', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('drafts')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    draft = await new Promise((resolve, reject) => {
      const req = db.transaction('drafts').objectStore('drafts').get(key)
      req.onsuccess = () => resolve(req.result || initial)
      req.onerror = () => reject(req.error)
    })
    status('Saved locally')
  } catch {
    db = null
    status('Use Save copy to keep changes', true)
  }
}
function saveNow() {
  clearTimeout(timer)
  timer = null
  if (!db) return
  const serial = revision
  const fault = () => status('Storage full · use Save copy', true)
  try {
    const tx = db.transaction('drafts','readwrite')
    tx.oncomplete = () => { if (serial === revision) status('Saved locally') }
    tx.onabort = fault
    tx.objectStore('drafts').put(draft, key)
  } catch { fault() }
}
function changed() {
  revision++
  $('undo').disabled = !past.length
  $('redo').disabled = !future.length
  if (db) {
    status('Saving…')
    clearTimeout(timer)
    timer = setTimeout(saveNow, 160)
  }
}
window.addEventListener('pagehide', () => { if (timer) saveNow() })
document.addEventListener('visibilitychange', () => { if (document.hidden && timer) saveNow() })
const id = () => crypto.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2))
const encode = data => JSON.stringify(data).replaceAll('<','\\u003c')
// Offline editions only carry the displayed opening. Keep both sets of original
// plates in editable copies so switching and undo still work without a server.
const scoreTag = '<script type="application/json" id="codex-score">'
const scoreAt = source.indexOf(scoreTag)
const scoreEnd = scoreAt<0 ? -1 : source.indexOf('</'+'script>',scoreAt)
const silentBook = scoreAt<0 ? source : source.slice(0,scoreAt)+source.slice(scoreEnd+9)
// Keep the audio out of srcdoc. The frame only asks for it when the score is opened.
if (scoreAt>=0) frame.readScore = ()=>JSON.parse(source.slice(scoreAt+scoreTag.length,scoreEnd))
function readerHTML(privateCopy) {
  const front=draft.front || 'classic'
  const html = privateCopy ? source : silentBook
  return html.replace(/,"art\/opening\/([\w-]+)\.webp":\["image\/webp","[^"]+"\]/g,
    (record,name) => name==='rete' || (front!=='classic' && name.startsWith('copy-')===(front==='copy')) ? record : '')
}
function download(editable,privateCopy=false) {
  const data = encode(editable ? {...draft,id:id()} : withUsedFonts(draft))
  // These markers occur in the static shell before the inline editor script.
  const after = marker => template.indexOf(marker) + marker.length
  const projectAt = after('id="project">'), bookAt = after('id="source">')
  const html = editable ? source : readerHTML(privateCopy)
  const head = html.indexOf('<head>') + 6
  const parts = editable
    ? [template.slice(0,projectAt),data,template.slice(projectAt,bookAt),packedBook,template.slice(bookAt)]
    : [html.slice(0,head),'<script type="application/json" id="codex-edition">',data,'</'+'script>',html.slice(head)]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(parts, {type:'text/html;charset=utf-8'}))
  a.download = editable ? 'Medieval-Editor.html' : privateCopy ? 'Medieval-Private.html' : 'index.html'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  tell(editable ? 'Editable HTML ready. Open it to continue later.' : privateCopy ?
    'Private reader saved with the soundtrack.' : 'Public reader exported without private music or editing controls.')
}
on('save', () => download(true))
on('export', () => download(false))
$('privateBook').hidden = scoreAt < 0
if (scoreAt >= 0) $('export').title = 'Export the public reader without the soundtrack'
on('privateBook',()=>download(false,true))
on('info', () => $('about').showModal())

// Store only the changed record on each gesture. Untouched pictures are shared by undo states.
let group = '', groupedAt = 0
function commit(next, label = '') {
  const now = performance.now()
  if (!label || label !== group || now - groupedAt > 1100) {
    past.push(draft)
    if (past.length > 60) past.shift()
  }
  group = label
  groupedAt = now
  future.length = 0
  const spare = api?.current.pages.find(p=>p.spare)
  if (spare && next.chapters === draft.chapters &&
      (next.extras.some(e=>e.scope===spare.id) || Object.keys(next.changes).some(k=>k.startsWith(spare.id+':')))) {
    next = {...next,chapters:next.chapters.map(c=>c===api.current.chapter
      ? {...c,pages:[...c.pages,{...spare,spare:false}]} : c)}
  }
  draft = next
  changed()
}
function prune(data) {
  const used = new Set(Object.values(data.changes).flatMap(edit => [edit.image,edit.mask]))
  return {...data, images:Object.fromEntries(Object.entries(data.images).filter(([k]) => used.has(k)))}
}
function store(change, label) {
  const row = {...record(), ...change}
  const changes = {...draft.changes, [selected]:row}
  if (lang() in change) syncTitle(changes,selected,change[lang()])
  commit({...draft,changes}, label && selected+label)
  api.keep(draft)
}
function patch(change, label = '', refresh = false) {
  if (!selected) return
  store(change, label)
  if (refresh) rebuild()
  else api.change(draft, false)
  track()
}
// A piece is lifted while it moves: the page shows it as it goes and the 3D leaf is repainted
// once, where it lands, instead of on every mouse event.
function land(el, change, label = '', reflow = false) {
  if (!selected) return
  store(change, label)
  api.land(el, draft, reflow)
  track()
}
function travel(from, to) {
  if (!from.length) return
  endTyping()
  group = ''
  to.push(draft)
  draft = from.pop()
  changed()
  rebuild()
  if ($('organizer').open) drawOrder()
}
on('undo', () => travel(past,future))
on('redo', () => travel(future,past))
const lang = () => doc.documentElement.lang
const small = () => win.matchMedia('(max-width:930px)').matches
const spread = () => doc.getElementById('spread')
const chapter = () => api.current.slug
const leaf = () => spread().querySelector(side === 'left' ? '.verso' : '.recto')
const pieces = () => [...leaf().querySelectorAll('[data-piece]')]
const piece = () => selected && spread().querySelector(`[data-piece="${CSS.escape(selected)}"]`)
const record = () => draft.changes[selected] || {}
const place = () => small() ? record().phone ?? record() : record()
const isPhoto = el => el?.tagName === 'IMG'
const pressed = (el, flag) => el.setAttribute('aria-pressed', String(flag))
const scope = () => leaf().dataset.scope
// The page shows a line as it is written. The 3D leaf around it is repainted when the hand
// pauses, and the line itself once it is left.
let typing = null
function endTyping() {
  const el = doc?.querySelector('[contenteditable]')
  if (el) {
    el.removeAttribute('contenteditable')
    el.removeAttribute('spellcheck')
    win.getSelection()?.removeAllRanges()
    api.restoreRuns(el,draft.changes[el.dataset.piece],lang())
  }
  // A page written anew since has painted everything already.
  const line = typing?.el || el
  if (typing) clearTimeout(typing.timer)
  if (line?.isConnected) api.land(line, draft, !!typing)
  typing = null
}
function choose(el, reveal = false) {
  clearFontGroup()
  if (selected !== el?.dataset.piece) {
    endTyping()
    group = ''
    selected = el?.dataset.piece ?? null
    if (el) side = el.closest('.verso') ? 'left' : 'right'
    $('scroll').scrollTop = 0
    if (innerWidth <= 680) document.querySelector('aside').scrollTop = 0
    show()
  }
  if (reveal && el && small()) el.scrollIntoView({block:'center'})
}
// Match the permanent page, including the different project views on one leaf.
// The slider updates its readout immediately and repaints only on release.
const paperKey = () => leaf().dataset.page + ':paper'
const paperSliders = {wear:'amount',yellow:'yellow',dark:'dark'}
function showWear() {
  const wear = draft.changes[paperKey()]
  for (const [key,field] of Object.entries(paperSliders)) {
    const input = $(key+'Amount')
    input.value = wear?.[field] ?? api.defaultWear[field]
    $(key+'Out').value = input.value+'%'
    input.disabled = field!=='amount' && wear?.amount===0
  }
  $('resetWear').disabled = !wear
}
function applyWear(settings) {
  endTyping()
  const key = paperKey()
  const changes = {...draft.changes}
  if (settings) changes[key] = {...changes[key],...settings}
  else delete changes[key]
  commit({...draft,changes})
  api.paper(leaf(),draft)
  showWear()
}
for (const [key,field] of Object.entries(paperSliders)) {
  const input = $(key+'Amount')
  input.oninput = () => $(key+'Out').value = input.value+'%'
  input.onchange = () => applyWear({[field]:input.valueAsNumber})
}
on('shuffleWear',()=>{
  const wear = draft.changes[paperKey()]
  applyWear({variant:id(),amount:wear?.amount || api.defaultWear.amount})
})
on('shuffleBook',()=>{
  endTyping()
  commit({...draft,paperSeed:id()})
  rebuild()
})
on('resetWear',()=>applyWear(null))

$('front').onchange = $('liveType').onchange = () => {
  endTyping()
  selected = null
  commit({...draft,front:$('front').value,liveType:$('liveType').checked})
  rebuild()
}

function show() {
  $('frontTools').hidden = chapter() !== 'index'
  $('front').value = draft.front || 'classic'
  $('liveChoice').hidden = draft.front !== 'copy'
  $('liveType').checked = !!draft.liveType
  const el = piece()
  if (!el || el.style.display === 'none') selected = null
  if (selected) side = el.closest('.verso') ? 'left' : 'right'
  for (const id of ['left','right']) pressed($(id), side === id)
  for (const id of ['en','es']) pressed($(id), lang() === id)
  const language = lang().toUpperCase()
  $('guide').textContent = 'Text changes apply to '+language+'. Images appear in both languages.'
  $('properties').hidden = !selected
  $('welcome').hidden = !!selected
  showWear()
  syncFonts()
  if (selected) {
    const photo = isPhoto(el), shield = el.classList.contains('bearing')
    const numbered = el.hasAttribute('data-automatic')
    $('copy').readOnly = numbered
    $('remove').disabled = numbered
    $('copy').title = numbered ? 'Numbered automatically' : ''
    $('kind').textContent = shield ? 'Shield' : photo ? 'Image' : 'Text'
    $('moveAcross').hidden = !selected.startsWith('add-')
    $('moveAcross').textContent = side === 'left' ? 'Move to right page' : 'Move to left page'
    $('words').hidden = photo || shield
    $('fontField').hidden = photo
    $('editShield').hidden = !shield
    $('picture').hidden = !photo
    $('language').textContent = language
    const anchor = el.closest('a')
    const canLink = anchor && !anchor.href.startsWith('blob:') && !anchor.getAttribute('href').startsWith('#')
    $('urlField').hidden = !canLink && (photo || shield || !el.classList.contains('addition'))
    if (document.activeElement !== $('url')) $('url').value = canLink ? anchor.href : ''
    if (!photo) {
      if (document.activeElement !== $('copy')) $('copy').value = el.textContent
      $('font').value = el.dataset.lettering || ''
      for (const button of document.querySelectorAll('[data-color]')) pressed(button, (record().color || '') === button.dataset.color)
    } else {
      $('alt').value = el.alt
      $('angle').value = record().angle || 0
      $('angleOut').value = $('angle').value + '°'
    }
    $('reset').disabled = !draft.changes[selected] || selected.startsWith('add-') && !record().font && !record().x && !record().y && !record().phone && !record().angle && !record().size && !record().color
    showSize()
  }
  variants()
  list()
  track()
}
function showSize() {
  $('size').value = Math.round((place().size ?? 1)*100)
  $('sizeOut').value = $('size').value + '%'
}
function list() {
  $('items').replaceChildren()
  for (const el of pieces()) {
    const button = document.createElement('button')
    const text = document.createElement('span')
    if (isPhoto(el) || el.classList.contains('bearing')) {
      const thumbnail = document.createElement('img')
      thumbnail.src = isPhoto(el) ? el.src : el.querySelector('img')?.src || ''
      if (el.dataset.mask) thumbnail.style.mask = `url("${el.dataset.mask}") center / contain no-repeat`
      thumbnail.alt = ''
      button.append(thumbnail)
      text.textContent = isPhoto(el) ? el.alt || (recordFor(el).image ? 'Added image' : el.dataset.original)
        : el.textContent || el.dataset.original || 'Shield'
    } else {
      const type = document.createElement('i')
      type.innerHTML = icon('type')
      button.append(type)
      text.textContent = el.textContent.trim() || 'Empty text'
    }
    button.append(text)
    button.classList.toggle('selected', selected === el.dataset.piece)
    if (el.style.display === 'none') {
      button.className = 'removed'
      text.textContent = 'Restore ' + text.textContent
      button.onclick = () => {
        const changes = {...draft.changes}
        delete changes[el.dataset.piece]
        commit({...draft,changes})
        rebuild()
      }
    } else button.onclick = e => {
      if ((e.ctrlKey || e.metaKey) && !isPhoto(el)) groupFont(el)
      else choose(el,true)
    }
    if (isPhoto(el) && el.style.display !== 'none') {
      const row = document.createElement('div'), eraser = document.createElement('button')
      row.className = 'imageRow'
      eraser.title = 'Eraser'
      eraser.setAttribute('aria-label','Erase edges of '+text.textContent)
      eraser.innerHTML = icon('eraser')
      eraser.onclick = () => { choose(el,true); retouch(el) }
      row.append(button,eraser)
      $('items').append(row)
    } else $('items').append(button)
  }
}
const recordFor = el => draft.changes[el.dataset.piece] || {}
function menuOptions() {
  const menu = $('chapter')
  menu.replaceChildren()
  for (const o of api.openings) {
    let title = lang()==='es'?'Portada e índice':'Opening & contents'
    if (o.chapter) {
      title = api.roman(o.number)+'. '+api.info(o.chapter).title
      if (o.chapter.pages.length>2) title += ' · '+(o.offset/2+1)+'/'+Math.ceil(o.chapter.pages.length/2)
    }
    menu.add(new Option(title,o.slug))
  }
  menu.value = chapter()
  $('prev').disabled = menu.selectedIndex <= 0
  $('next').disabled = menu.selectedIndex === menu.length-1
}
let variantLeaf
function variants() {
  const options = $('variant')
  options.replaceChildren()
  const active = leaf()
  variantLeaf = [active,...spread().children].find(el=>el.matches('[data-work]') || el.querySelector('.diagram,.works'))
  if (variantLeaf?.querySelector('.diagram')) {
    for (const b of variantLeaf.querySelectorAll('[data-stage]')) {
      options.add(new Option(b.querySelector('[data-piece]:not(img)')?.textContent || b.textContent,b.dataset.stage))
    }
    options.value = variantLeaf.querySelector('[data-stage][aria-pressed=true]').dataset.stage
  } else if (variantLeaf) {
    const links = (variantLeaf.querySelector('.works') ? variantLeaf : spread()).querySelectorAll('.works a[href]')
    const hasPlate = spread().querySelector('.project-plate')
    const hasIndex = hasPlate || links.length && spread().querySelector('[data-work]')
    if (hasIndex) options.add(new Option(lang()==='es' ? 'Lista de proyectos' : 'Project list', chapter()))
    if (links.length) {
      for (const a of links) options.add(new Option(a.querySelector('.work-name').textContent, a.hash.slice(1)))
      options.value = hasIndex && !win.location.hash.includes('/') ? chapter() :
        [...links].find(a=>a.hasAttribute('aria-current'))?.hash.slice(1)
    } else if (variantLeaf.dataset.work) {
      for (const [key,name] of api.works) options.add(new Option(name,chapter()+'/'+key))
      options.value = chapter()+'/'+variantLeaf.dataset.work
    }
  }
  options.hidden = options.length === 0
}
function syncPage() {
  if (!api) return
  endTyping()
  if (!rendering) { selected = null; clearFontGroup() }
  menuOptions()
  show()
}
function page(slug) {
  side = 'left'
  api.page(slug)
}
$('chapter').onchange = e => page(e.target.value)
on('prev', () => page($('chapter').options[$('chapter').selectedIndex-1].value))
on('next', () => page($('chapter').options[$('chapter').selectedIndex+1].value))
$('variant').onchange = e => {
  if (e.target.value===chapter()) return page(chapter())
  const plate = api.plateKeys.includes(e.target.value.split('/')[1]) && spread().querySelector('.projects.layout-left')
  const target = variantLeaf.querySelector('.diagram') ? variantLeaf : plate || spread().querySelector('[data-work]')
  side = target?.classList.contains('verso') ? 'left' : 'right'
  if (e.target.value.includes('/')) api.page(e.target.value)
  else api.stage(e.target.value,variantLeaf)
}
for (const key of ['left','right']) on(key, () => {
  side = key
  choose(null)
  if (small()) leaf().scrollIntoView({block:'start'})
  show()
})
for (const key of ['en','es']) on(key, () => doc.querySelector(`button[lang="${key}"]`).click())
// Keep a full spread available on laptops even when the inspector takes up part of the window.
function fit() {
  const stage = $('stage')
  const scale = innerWidth <= 680 || document.body.classList.contains('phone') ? 1
    : Math.min(1, stage.clientWidth / 1080)
  if (!scale || scale === 1) frame.removeAttribute('style')
  else Object.assign(frame.style, {
    width: Math.round(stage.clientWidth / scale)+'px',
    height: Math.round(stage.clientHeight / scale)+'px',
    transform:'scale('+scale+')',
  })
}
new ResizeObserver(fit).observe($('stage'))
function layout(phone) {
  document.body.classList.toggle('phone', phone)
  fit()
  pressed($('narrow'),phone)
  pressed($('wide'),!phone)
}
on('wide', () => layout(false))
on('narrow', () => layout(true))
function setReading(flag) {
  reading = flag
  choose(null)
  document.body.classList.toggle('reading', reading)
  fit()
  api.design(!reading)
  if (!reading && small()) leaf().scrollIntoView({block:'start'})
}
on('preview', () => setReading(true))
on('edit', () => setReading(false))
function rebuild(target) {
  rendering = true
  try { api.change(draft, true, target) }
  finally { rendering = false }
  show()
}

function track() {
  if (fitRequest) return
  fitRequest = requestAnimationFrame(updateGuide)
}
function updateGuide() {
  fitRequest = null
  const el = piece()
  guide.hidden = !el || reading
  if (!el || reading) return
  const rect = el.getBoundingClientRect()
  Object.assign(guide.style, {
    left: rect.left-3+'px', top: rect.top-3+'px',
    width: Math.max(18,rect.width+6)+'px', height: Math.max(18,rect.height+6)+'px',
  })
  const bounds = el.closest('.leaf').getBoundingClientRect()
  const overflow = rect.left < bounds.left-1 || rect.right > bounds.right+1 ||
    rect.top < bounds.top-1 || rect.bottom > bounds.bottom+1
  const tip = overflow ? 'Part of this item extends past the paper. Reduce its size or move it inward.'
    : small() ? 'Size and position apply to the phone layout.' : 'Drag to move. Pull the corner to resize.'
  if ($('tip').textContent !== tip) $('tip').textContent = tip
  $('tip').toggleAttribute('data-warning', overflow)
}
const clamp = (x, a, b) => Math.max(a, Math.min(b,x))
const round = n => Math.round(n * 1000)/1000
const position = props => small() ? {phone:props} : props
function adjust(el, attrs) {
  const {x = 0,y = 0,size = 1} = place()
  const edit = position({x,y,size,...attrs})
  Object.assign(edit, attrs.angle == null ? {} : {angle:attrs.angle})
  api.place(el,{...record(), ...edit})
  return edit
}
function setSize(size) {
  const el = piece()
  if (!el) return
  api.lift(el)
  store(adjust(el,{size}), 'size')
  $('reset').disabled = false
  showSize()
  track()
}
$('size').oninput = () => setSize(+$('size').value/100)
$('angle').oninput = () => {
  const el = piece(), angle = +$('angle').value
  api.lift(el)
  api.place(el, {...record(), angle})
  $('angleOut').value = angle+'°'
  store({angle}, 'angle')
  $('reset').disabled = false
  track()
}
// A slider is let go, or stepped with a key.
for (const id of ['size','angle']) $(id).onchange = () => {
  const el = piece()
  if (el) api.land(el, draft, id === 'size' && !isPhoto(el))
  track()
}
$('font').onchange = () => setSelectedFont($('font').value)
for (const button of document.querySelectorAll('[data-color]')) {
  button.onclick = () => patch({color:button.dataset.color},'',true)
}
$('alt').oninput = () => {
  piece().alt = $('alt').value
  patch({alt:$('alt').value},'alt')
  list()
}
$('url').onchange = () => {
  const url = $('url').value.trim()
  if (url && !/^(https?:\/\/|mailto:|tel:)/i.test(url)) {
    tell('Use a full web address, mailto: or tel: link.')
    $('url').value = piece().closest('a')?.href || ''
    return
  }
  if (!selected) return
  // A caption and its shield can be moved independently but share one address.
  const parts = piece()?.closest('a.external')?.querySelectorAll('[data-piece]')
  if (parts?.length > 1) {
    const changes = {...draft.changes}
    for (const part of parts) changes[part.dataset.piece] = {...recordFor(part), url}
    commit({...draft, changes})
    rebuild()
  } else patch({url},'',true)
}
function write(el, text) {
  if (!el || isPhoto(el)) return
  el.style.whiteSpace = 'pre-wrap'
  if (el.dataset.initial) el.toggleAttribute('data-drop', text.startsWith(el.dataset.initial) && leaf().querySelector('.work-initial').style.display!=='none')
  if (el.closest('.mail a')) {
    const mail = el.closest('.mail')
    mail.querySelector('a').href = 'mailto:'+text
    mail.querySelector('[data-email]').dataset.email = text
    $('url').value = 'mailto:'+text
  }
  api.lift(el)
  store({[lang()]:text,...(el.closest('.mail a') ? {url:''} : {})}, 'typing')
  track()
  if (typing) clearTimeout(typing.timer)
  typing = {el, timer: setTimeout(() => {
    typing = null
    if (!el.isConnected) return
    // Words can push the lines below: everything else is repainted, the line stays lifted.
    api.land(el, draft, true)
    if (el.isContentEditable) api.lift(el)
  }, 600)}
  if (titleTwin(selected)) menuOptions()
  if (document.activeElement !== $('copy')) $('copy').value = text
  const row = $('items').querySelector('.selected span')
  if (row) row.textContent = text || 'Empty text'
  $('reset').disabled = false
}
$('copy').oninput = () => {
  const el = piece()
  // Lifted before the words change, so the leaf is cleaned where the old ones were painted.
  api.lift(el)
  el.textContent = $('copy').value
  api.restoreRuns(el,record(),lang())
  write(el,el.textContent)
}
on('moveAcross', () => {
  side = side === 'left' ? 'right' : 'left'
  const extras = draft.extras.map(item => item.id === selected ? {...item, scope:scope()} : item)
  commit({...draft,extras})
  rebuild()
  if (small()) piece().scrollIntoView({block:'center'})
})
on('deselect', () => choose(null))
on('reset', () => {
  const changes = {...draft.changes}
  if (selected.startsWith('add-')) {
    const {en,es,image,alt,url,symbol,pigment,label,form} = record()
    changes[selected] = {en,es,image,alt,url,symbol,pigment,label,form}
  } else {
    delete changes[selected]
    const other = titleTwin(selected)
    if (other) {
      const {en,es,...style} = changes[other] || {}
      changes[other] = style
    }
  }
  commit(prune({...draft,changes}))
  rebuild()
})
function removePiece() {
  if (!selected || piece()?.hasAttribute('data-automatic')) return
  const changes = {...draft.changes}
  if (selected.startsWith('add-')) delete changes[selected]
  else changes[selected] = {removed:true}
  commit(prune({...draft,changes,extras:draft.extras.filter(item => item.id!==selected)}))
  selected = null
  rebuild()
  tell('Removed from both languages. Undo to restore.')
}
on('remove', removePiece)
function typeAt(el, x, y, all = false) {
  if (isPhoto(el) || el.classList.contains('bearing') || el.hasAttribute('data-automatic')) return
  el.setAttribute('contenteditable','plaintext-only')
  el.setAttribute('spellcheck','false')
  api.lift(el)
  el.focus({preventScroll:true})
  const sel = win.getSelection()
  let range = !all && doc.caretRangeFromPoint?.(x,y)
  if (!range || !el.contains(range.startContainer)) {
    range = doc.createRange()
    range.selectNodeContents(el)
    if (!all) range.collapse(false)
  }
  sel.removeAllRanges()
  sel.addRange(range)
}
function pointerDown(e) {
  if (reading || e.button !== 0 || e.target.closest('.contents-turn')) return
  const handle = e.target === guide.lastElementChild
  const moving = e.target === guide.firstElementChild
  const el = handle || moving ? piece() : e.target.closest('[data-piece]')
  if (!el) {
    const paper = e.target.closest('.leaf')
    if (paper) side = paper.classList.contains('verso') ? 'left' : 'right'
    choose(null)
    show()
    return
  }
  if (!handle && !moving && !isPhoto(el) && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    e.stopPropagation()
    groupFont(el)
    return
  }
  if (!handle && !moving && el.isContentEditable) return
  e.preventDefault()
  e.stopPropagation()
  choose(el)
  const r = el.getBoundingClientRect()
  const paper = el.closest('.leaf').getBoundingClientRect()
  const {x=0,y=0,size=1} = place()
  pen = {el, handle, moving, origin:[e.clientX,e.clientY], r, paper, x, y, size, pointer:e.pointerId}
  e.target.setPointerCapture?.(e.pointerId)
}
function pointerMove(e) {
  if (!pen || pen.pointer!==e.pointerId) return
  if (!pen.started) {
    if (Math.hypot(e.clientX-pen.origin[0],e.clientY-pen.origin[1])<3) return
    pen.started = true
    endTyping()
    api.lift(pen.el)
  }
  pen.sample = e
  if (!pen.raf) pen.raf = requestAnimationFrame(() => {
    pen.raf = 0
    applyDrag(pen.sample)
  })
}
function applyDrag(e) {
  const {el,handle,origin,r,paper,x,y,size} = pen
  const dx = e.clientX-origin[0], dy = e.clientY-origin[1]
  const midX = r.left + r.width/2, midY = r.top + r.height/2
  const radius = Math.max(16,Math.hypot(r.width,r.height)/2)
  const attrs = handle ? {size:round(clamp(size*Math.hypot(e.clientX-midX,e.clientY-midY)/radius,.2,2.5))}
    : {
      x:round(x + 100 * clamp(dx, paper.left-r.left, paper.right-r.right) / paper.width),
      y:round(y + 100 * clamp(dy, paper.top-r.top, paper.bottom-r.bottom) / paper.width),
    }
  pen.edit = adjust(el,attrs)
  if (handle) $('sizeOut').value = ($('size').value = Math.round(attrs.size*100))+'%'
  // The selection frame follows the same sample as the piece.
  if (fitRequest) cancelAnimationFrame(fitRequest)
  updateGuide()
}
function pointerUp(e) {
  if (!pen || pen.pointer!==e.pointerId) return
  if (pen.raf) cancelAnimationFrame(pen.raf)
  if (pen.started && e.type!=='pointercancel') applyDrag(e)
  const {el,handle,moving,edit,started} = pen
  pen = null
  if (started) {
    // Escape during a drag deselects it: that cancels the move, as a lost pointer does.
    if (e.type === 'pointercancel' || selected !== el.dataset.piece) rebuild()
    else { land(el, edit, '', handle && !isPhoto(el)); show() }
  } else if (!moving && !handle && e.type !== 'pointercancel') typeAt(el,e.clientX,e.clientY)
}
function keys(e) {
  if ($('fontDesk').open || doc?.querySelector('#songbook[open]')) return
  if (e.key === 'Escape' && reading) { e.preventDefault();setReading(false);return }
  if (reading || $('about').open || $('naming').open || $('retouch').open || $('library').open || $('shieldMaker').open) return
  if ($('organizer').open && !e.ctrlKey && !e.metaKey) return
  const cmd = e.ctrlKey || e.metaKey
  if (cmd && ['z','y','s'].includes(e.key.toLowerCase())) {
    e.preventDefault()
    const key = e.key.toLowerCase()
    if (key === 's') download(true)
    else if (key === 'y' || e.shiftKey) travel(future,past)
    else travel(past,future)
    return
  }
  if (e.key === 'Escape') { choose(null); return }
  if (e.target.closest?.('input,textarea,select,[contenteditable]')) return
  if (!selected) return
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault();removePiece();return }
  const dir = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if (dir) {
    e.preventDefault()
    const el = piece(), step = e.shiftKey ? 1.5 : .18
    api.lift(el)
    land(el, adjust(el,{x:round((place().x || 0)+dir[0]*step),y:round((place().y || 0)+dir[1]*step)}),'nudge')
  }
}
function insert(kind, edit, images = draft.images) {
  endTyping()
  const item = {id:'add-'+id(),kind,scope:scope()}
  selected = item.id
  commit({...draft,images,extras:[...draft.extras,item],changes:{...draft.changes,[selected]: edit}})
  rebuild()
  $('scroll').scrollTop = 0
  const el = piece()
  if (small()) el.scrollIntoView({block:'center'})
  if (kind === 'text') typeAt(el,0,0,true)
}
on('addText', () => insert('text',{[lang()]:lang()==='es'?'Escribí aquí':'Type here'}))
function picker(replacing) {
  uploadFor = replacing ? selected : null
  $('upload').value = ''
  $('upload').click()
}
on('replace', () => picker(true))
on('addImage', () => picker(false))
$('upload').onchange = () => addImage($('upload').files[0], uploadFor)
function asDataURL(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
async function addImage(file, replaceId, drop) {
  if (!file) return
  if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type) && !/\.(png|jpe?g|webp|gif)$/i.test(file.name)) return tell('Choose a PNG, JPEG, GIF or WebP picture.')
  const target = scope()
  const src = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    const scale = Math.min(1,2304 / Math.max(img.naturalWidth,img.naturalHeight))
    // Preserve existing static encodings byte for byte. Keep large files bounded.
    let photo = file
    if (scale < 1 || file.size > 4*1024*1024 || !/^image\/(png|webp|jpeg)$/i.test(file.type)) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1,Math.round(img.naturalWidth*scale))
      canvas.height = Math.max(1,Math.round(img.naturalHeight*scale))
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img,0,0,canvas.width,canvas.height)
      photo = await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.96))
    }
    const url = await asDataURL(photo)
    if (target!==scope()) return tell('The page changed. Please add the picture again.')
    // Repeated ornaments share their original bytes, never their local masks.
    const shared = Object.keys(draft.images).find(k => draft.images[k] === url)
    const image = shared || id()
    const images = shared ? draft.images : {...draft.images,[image]:url}
    if (replaceId) {
      const changes = {...draft.changes,[replaceId]:{...draft.changes[replaceId],image,mask:undefined}}
      commit(prune({...draft,changes,images}))
      rebuild()
    } else {
      const ratio = img.naturalHeight/img.naturalWidth
      const size = round(Math.min(.82,1.1/Math.min(1.5,ratio)))
      const paper = leaf().getBoundingClientRect()
      const x = drop ? clamp((drop.x-paper.left)/paper.width*100-50,-28,28) : 0
      const y = drop ? clamp((drop.y-paper.top-paper.height*.35)/paper.width*100-Math.min(ratio,1.5)*20,-36,35) : 0
      insert('image',{image,x:round(x),y:round(y),size,alt:''},images)
    }
    const added = piece()
    if (isPhoto(added)) {
      await added.decode()
      api.change(draft,false)
      track()
    }
  } catch (err) { console.warn('Image import:', err.message); tell('This picture could not be opened. Try another image.') }
  finally { URL.revokeObjectURL(src) }
}

function attach() {
  win = frame.contentWindow
  doc = frame.contentDocument
  api = win.codexStudio
  draft = {...draft,chapters:api.chapters}
  const style = doc.createElement('style')
  style.textContent = `#selection{position:fixed;z-index:15;border:1.5px solid #9f3420;box-shadow:0 0 0 1px #ffeabd99;pointer-events:none}
    #selection[hidden]{display:none}
    #selection b,#selection i{position:absolute;background:#943423;border:2px solid #fff3dc;pointer-events:auto;touch-action:none}
    #selection i{border-radius:50%;left:-11px;top:-11px;width:22px;height:22px;cursor:move;display:grid;place-items:center;color:#fff}
    #selection i svg{width:14px;height:14px;pointer-events:none}
    #selection b{right:-7px;bottom:-7px;width:14px;height:14px;cursor:nwse-resize}
    [data-design] .glaze {pointer-events:none}
    [data-design] *:focus:not(:focus-visible){outline:none}
    [data-design] #spread [data-piece]:empty{min-width:1em;min-height:1em}
    [data-design] img[data-lifted]{filter:url(#lifted-ink)}`
  doc.head.append(style)
  // A picture carried over the 3D leaf is shown by the page, which cannot multiply it into the
  // vellum the way the paint does. Tint it by lit parchment and let its pale ground fall away.
  doc.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" aria-hidden="true" style="position:absolute">
    <filter id="lifted-ink" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values=".74 0 0 0 0  0 .61 0 0 0  0 0 .44 0 0  -.85 -2.86 -.29 0 4"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter></svg>`)
  guide = doc.createElement('div')
  guide.id = 'selection'
  guide.hidden = true
  guide.setAttribute('aria-hidden','true')
  const move = doc.createElement('i')
  move.innerHTML = icon('move')
  move.title = 'Drag to move'
  guide.append(move, doc.createElement('b'))
  guide.lastElementChild.title = 'Drag to resize'
  doc.body.append(guide)
  doc.addEventListener('codex:render',syncPage)
  doc.addEventListener('codex:stage',syncPage)
  doc.addEventListener('pointerdown',pointerDown,true)
  doc.addEventListener('pointermove',pointerMove,true)
  doc.addEventListener('pointerup',pointerUp,true)
  doc.addEventListener('pointercancel',pointerUp,true)
  doc.addEventListener('click',e => {
    if (reading || !e.isTrusted || !e.target.closest('#spread') || e.target.closest('.contents-turn')) return
    e.preventDefault()
    e.stopPropagation()
  },true)
  doc.addEventListener('input',e => {
    if (!reading && e.target.isContentEditable) write(e.target,e.target.innerText.replace(/\n$/, ''))
  },true)
  doc.addEventListener('keydown',keys,true)
  document.addEventListener('keydown',keys,true)
  doc.addEventListener('dragover',e => { if(!reading) e.preventDefault() })
  doc.addEventListener('drop',e => {
    if (reading) return
    e.preventDefault()
    const leaf = e.target.closest('.leaf')
    if (leaf) side = leaf.classList.contains('verso')?'left':'right'
    addImage(e.dataTransfer.files[0],null,{x:e.clientX,y:e.clientY})
  })
  for (const target of [document,doc]) target.addEventListener('paste',e=>{
    if (!reading && !document.querySelector('dialog[open]') && e.clipboardData?.files[0]) { e.preventDefault();addImage(e.clipboardData.files[0]) }
  })
  win.addEventListener('scroll',track,{passive:true})
  win.addEventListener('resize',track)
  win.matchMedia('(max-width:930px)').addEventListener('change', () => {
    rebuild()
    if (small()) (piece() || leaf()).scrollIntoView({block:selected?'center':'start'})
  })
  new ResizeObserver(track).observe(spread())
  new MutationObserver(track).observe(doc.getElementById('book'),{attributes:true,attributeFilter:['style']})
  doc.addEventListener('load',track,true)
  api.design(true)
  syncPage()
  $('head').inert = false
  document.querySelector('main').inert = false
}
async function openBook(){
  await restore()
  const html = silentBook.replace('<head>', () => '<head><script type="application/json" id="codex-edition" data-studio>'+encode(draft)+'</'+'script>')
  frame.srcdoc = html
  const start = performance.now()
  function ready(){
    if(frame.contentWindow?.codexStudio) attach()
    else if (performance.now()-start > 20000) tell('Unable to open the book. Open this file in Chrome or Edge.')
    else requestAnimationFrame(ready)
  }
  ready()
}
openBook()
