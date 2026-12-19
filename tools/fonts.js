// One undo step for any number of lines, including inscriptions drawn on shields.
const markedFonts = new Set()
const fontButton = $('fonts')
const fontDesk = $('fontDesk')
const fontScope = $('fontScope')
const facePreviews = new Map()
let listedFonts, choice, checked, words
function highlightedWords() {
  const el=piece()
  if (!el || markedFonts.size || isPhoto(el) || el.matches('.bearing,[data-automatic]')) return
  const text=el.textContent
  let {selectionStart:start,selectionEnd:end}=$('copy')
  const selection=win.getSelection()
  if (el.isContentEditable && selection.rangeCount && !selection.isCollapsed && el.contains(selection.anchorNode) && el.contains(selection.focusNode)) {
    const range=selection.getRangeAt(0)
    const before=doc.createRange()
    before.selectNodeContents(el)
    before.setEnd(range.startContainer,range.startOffset)
    start=before.toString().length
    end=start+range.toString().length
  }
  if (start<end && end<=text.length && end-start<text.length) return {start,end,text,key:selected}
}
function formatWords(font,{start,end,text,key}) {
  const row=draft.changes[key] || {}
  const runs=[]
  for (const run of api.runsFor(row.words?.[lang()],text)) {
    if (run.start<start) runs.push({...run,end:Math.min(start,run.end)})
    if (run.end>end) runs.push({...run,start:Math.max(end,run.start)})
  }
  if (font) runs.push({font,start,end})
  runs.sort((a,b)=>a.start-b.start)
  return {...row,words:{...row.words,[lang()]:{text,runs}}}
}
const fontItems = ()=>[...spread().querySelectorAll('[data-piece]:not(img)')].filter(el=>el.style.display!=='none')
const customFaces = ()=>Object.entries(draft.fonts || {}).map(([key,font])=>[key,font.name,font.src])
const optionsForFonts = ()=>[
  ['','Original lettering'],
  ...customFaces(),
  ...Object.entries(api.faces).map(([key,[name,,file]])=>[key,name,win.codexResources['fonts/'+file+'.woff2']]),
]
function withUsedFonts(data) {
  const keys = new Set([data.bookFont,...Object.values(data.changes).map(rule=>rule.font)])
  for (const row of Object.values(data.changes)) {
    for (const translation of Object.values(row.words || {})) {
      for (const run of translation.runs) keys.add(run.font)
    }
  }
  const fonts = Object.fromEntries(Object.entries(data.fonts || {}).filter(([key])=>keys.has(key)))
  return {...data,fonts}
}
function paintGroup() {
  for (const el of spread().querySelectorAll('[data-grouped]')) el.removeAttribute('data-grouped')
  if (markedFonts.size) {
    for (const el of fontItems()) el.toggleAttribute('data-grouped',markedFonts.has(el.dataset.piece))
  }
  fontButton.lastChild.textContent = markedFonts.size ? 'Fonts ('+markedFonts.size+')' : 'Fonts'
}
function clearFontGroup() {
  if (!markedFonts.size) return
  markedFonts.clear()
  paintGroup()
}
function groupFont(el) {
  endTyping()
  if (!markedFonts.size && piece() && !isPhoto(piece())) markedFonts.add(selected)
  const key = el.dataset.piece
  if (markedFonts.has(key)) markedFonts.delete(key)
  else markedFonts.add(key)
  selected = [...markedFonts].at(-1) || null
  $('scroll').scrollTop = 0
  show()
}
function syncFonts() {
  if (!$('font').options.length || listedFonts!==draft.fonts) {
    listedFonts = draft.fonts
    $('font').replaceChildren(...optionsForFonts().map(([key,name])=>new Option(name,key)))
  }
  if (markedFonts.size && !selected) clearFontGroup()
  else if (markedFonts.size) paintGroup()
}
function setSelectedFont(key) {
  if (!selected) return
  words = highlightedWords()
  applyLetteringTo(key,words?'words':'selection',markedFonts.size?markedFonts:new Set([selected]))
}
function applyLetteringTo(font,mode,ids) {
  endTyping()
  const changes = {...draft.changes}
  const next = {...draft,changes}
  if (mode==='words' && words) {
    changes[words.key]=formatWords(font,words)
    $('copy').setSelectionRange(0,0)
  } else if (mode==='selection') {
    for (const key of ids) changes[key] = {...changes[key],font,words:undefined}
  } else {
    // A page rule also covers unseen project variants and diagram steps.
    const book = mode==='book'
    const pages = mode==='chapter' ? api.current.chapter.pages :
      api.current.pages.filter((p,i)=>mode==='spread'||mode===(i?'right':'left'))
    const covers = key=>book || pages.some(p=>key===p.id || api.plateKeys.some(name=>key===name+'@'+p.id) ||
      (api.projectPage(p) && key!== 'projects/left' && key.startsWith(api.workPrefix(p))))
    const included = new Set(draft.extras.filter(e=>covers(e.scope)).map(e=>e.id))
    for (const [key,old] of Object.entries(changes)) {
      if ((old.font==null && !old.words) || (!included.has(key) && !covers(key.split(':')[0]))) continue
      const {font:discard,words:discardWords,...rest} = old
      if (Object.keys(rest).length) changes[key]=rest
      else delete changes[key]
    }
    if (book) next.bookFont=font
    else for (const p of pages) changes[p.id+':lettering'] = {font}
  }
  commit(next)
  rebuild()
  if (doc.getElementById('book').dataset.reading==='plain') tell('Applied. Choose Manuscript to see your lettering.')
}
function previewFace(key,url) {
  if (!key) return 'Georgia,serif'
  if (!facePreviews.has(key)) {
    const family = 'Sample-'+key
    const face = new FontFace(family,'url("'+url+'")')
    document.fonts.add(face)
    facePreviews.set(key,family)
  }
  return facePreviews.get(key)
}
function listFaces() {
  const list = $('faceList')
  const term = $('filterFaces').value.toLowerCase()
  const sample = fontScope.value==='words' ? words.text.slice(words.start,words.end) :
    fontItems().find(el=>checked.has(el.dataset.piece))?.textContent.trim()
  const text = sample || 'José Fabián · Ex Libris'
  list.replaceChildren()
  for (const [key,name,url] of optionsForFonts()) {
    if (term && !name.toLowerCase().includes(term)) continue
    const row = document.createElement('button')
    row.dataset.face = key
    row.innerHTML = '<small></small><span></span>'
    row.firstChild.textContent = name
    row.lastChild.textContent = key ? text.slice(0,72) : 'As written'
    row.lastChild.style.fontFamily = previewFace(key,url)
    pressed(row,choice===key)
    row.onclick = ()=>{choice=key; fontSummary()}
    list.append(row)
  }
  if (!list.children.length) list.textContent='No matching font.'
}
function fontSummary() {
  const mode = fontScope.value
  let count = 0
  for (const box of $('textPieces').querySelectorAll('input')) {
    box.checked = mode==='words' ? box.value===words.key : mode==='selection' ? checked.has(box.value) :
      !['left','right'].includes(mode) || mode===box.dataset.side
    if (box.checked) count++
  }
  $('typeSummary').textContent = mode==='words' ? '“'+words.text.slice(words.start,words.end).slice(0,35)+'”' :
    mode==='book' ? 'All chapters and the opening' :
    mode==='chapter' ? 'All pages in this chapter' : count+' text item'+(count===1?'':'s')
  $('applyFont').disabled = !count && mode==='selection'
  for (const row of $('faceList').querySelectorAll('button')) pressed(row,choice===row.dataset.face)
  $('fontChoice').textContent = optionsForFonts().find(([key])=>key===choice)?.[1] || ''
}
function listText() {
  const container = $('textPieces')
  container.replaceChildren()
  for (const el of fontItems()) {
    const label = document.createElement('label')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.dataset.side = el.closest('.verso') ? 'left' : 'right'
    box.value = el.dataset.piece
    box.onchange = ()=>{
      fontScope.value='selection'
      checked = new Set([...container.querySelectorAll(':checked')].map(input=>input.value))
      fontSummary()
      listFaces()
    }
    const text = document.createElement('span')
    text.textContent = el.textContent.trim() || 'Empty inscription'
    text.title = text.textContent
    label.append(box,text)
    container.append(label)
  }
}
on('fonts',()=>{
  words = highlightedWords()
  endTyping()
  const start = piece()
  checked = new Set(markedFonts)
  if (start && !isPhoto(start)) checked.add(selected)
  fontScope.querySelector('[value=chapter]').disabled = !api.current.chapter
  fontScope.querySelector('[value=words]').hidden = !words
  fontScope.value = words?'words':'selection'
  choice = start?.dataset.lettering || ''
  $('filterFaces').value = ''
  $('faceHelp').textContent = 'TTF, OTF, WOFF or WOFF2. You can drop files here.'
  listText()
  listFaces()
  fontSummary()
  fontDesk.showModal()
  const sample = $('faceList').querySelector('[aria-pressed=true]')
  if (sample) $('faceList').scrollTop = sample.offsetTop - 4
  const first = $('textPieces').querySelector(':checked')
  $('textPieces').scrollTop = first ? first.parentNode.offsetTop - 4 : 0
})
fontScope.onchange = ()=>{fontSummary();listFaces()}
$('filterFaces').oninput = listFaces
on('clearMarked',()=>{checked.clear();fontScope.value='selection';fontSummary();listFaces()})
on('closeFonts',()=>fontDesk.close())
on('applyFont',()=>{
  fontDesk.close()
  clearFontGroup()
  applyLetteringTo(choice,fontScope.value,checked)
})
async function importFonts(files) {
  const batch = [...files].filter(f=>/\.(ttf|otf|woff2?)$/i.test(f.name))
  if (!batch.length) { $('faceHelp').textContent='Select .ttf, .otf, .woff or .woff2 files.'; return }
  const added = {}
  let first, skipped=0
  const controls = ['pickFonts','pickFontFolder','applyFont'].map($)
  controls.forEach(control=>control.disabled=true)
  for (const [i,file] of batch.entries()) {
    $('faceHelp').textContent = 'Reading font '+(i+1)+' of '+batch.length+'…'
    try {
      const bytes = await file.arrayBuffer()
      const digest = await crypto.subtle.digest('SHA-256',bytes)
      const key = 'type-'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
      if (!draft.fonts?.[key] && !added[key]) {
        await new FontFace(key,bytes).load()
        const ext = file.name.split('.').pop().toLowerCase()
        const src = await new Promise((resolve,reject)=>{
          const reader = new FileReader()
          reader.onload = ()=>resolve(reader.result)
          reader.onerror = reject
          reader.readAsDataURL(new Blob([bytes],{type:'font/'+ext}))
        })
        added[key] = {src,name:file.name.slice(0,-ext.length-1)}
      }
      first ??= key
    } catch { skipped++ }
  }
  if (Object.keys(added).length) {
    commit({...draft,fonts:{...draft.fonts,...added}})
    api.keep(draft)
    syncFonts()
  }
  if (first) choice = first
  controls.forEach(control=>control.disabled=false)
  $('filterFaces').value=''
  listFaces()
  fontSummary()
  $('faceList').scrollTop=0
  $('faceHelp').textContent = Object.keys(added).length+' added. '+(skipped?skipped+' unreadable. ':'')+'Duplicates are kept once.'
}
for (const [button,field] of [['pickFonts','fontFiles'],['pickFontFolder','fontFolder']]) {
  on(button,()=>$(field).click())
  $(field).onchange = e=>{importFonts(e.target.files);e.target.value=''}
}
fontDesk.ondragover=e=>e.preventDefault()
fontDesk.ondrop=e=>{e.preventDefault();importFonts(e.dataTransfer.files)}
