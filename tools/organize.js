// Editor-only outline. A move changes order and ownership, never the stored ink.
let chapterId, pageId, dragging
const chapterRow = () => draft.chapters.find(c=>c.id===chapterId)
const pageRow = () => chapterRow()?.pages.find(p=>p.id===pageId)
const newId = prefix => prefix+'-'+id().slice(0,12)
const heading = p => (api.projectPage(p) ? api.workPrefix(p)+'tee' : p.id)+':h2:0'
function titleTwin(key) {
  for (const c of draft.chapters) {
    if (!c.lead) continue
    const title = c.lead+':h2:0', entry = api.entryKey(c)
    if (key===title) return entry
    if (key===entry) return title
  }
}
function syncTitle(changes,key,value) {
  const twin = titleTwin(key)
  if (!twin) return
  changes[twin] = {...changes[twin],[lang()]:value}
  delete changes[twin].removed
}
function setText(changes,key,value) {
  changes[key] = {...changes[key],[lang()]:value}
  delete changes[key].removed
  syncTitle(changes,key,value)
}
function selectOrder(c,p) {
  chapterId = c.id
  pageId = (p || c.pages[0]).id
  drawOrder()
}
function applyOrder(chapters, next = draft) {
  endTyping()
  selected = null
  commit({...next,chapters})
  rebuild(pageId)
  drawOrder()
}
function duplicate(whole) {
  const source = chapterRow()
  const originals = whole ? source.pages : [pageRow()]
  const ids = new Map(originals.map(p=>[p.id,newId('page')]))
  const changes = {...draft.changes}, extras = [...draft.extras]
  const copies = originals.map(p => {
    const copy = {...p,id:ids.get(p.id)}
    if (p.source==='projects' && p.side==='left') {
      const partner = p.partner || 'projects/right'
      copy.partner = ids.get(partner) || partner
    }
    // All project variants and diagram steps travel with their leaf. Image bytes can be shared.
    const scope = key => {
      if (key===p.id) return copy.id
      const plate = api.plateKeys.find(name=>key===name+'@'+p.id)
      if (plate) return plate+'@'+copy.id
      if (!api.projectPage(p) || !key.startsWith(api.workPrefix(p))) return
      const work = key.slice(api.workPrefix(p).length)
      if (!['left','right'].includes(work)) return api.workPrefix(copy)+work
    }
    for (const [key,row] of Object.entries(draft.changes)) {
      const i = key.indexOf(':')
      if (i<0) continue
      const dest = scope(key.slice(0,i))
      if (dest) changes[dest+key.slice(i)] = {...row}
    }
    for (const item of draft.extras) {
      const dest = scope(item.scope)
      if (!dest) continue
      const itemId = 'add-'+id()
      extras.push({...item,id:itemId,scope:dest})
      changes[itemId] = {...draft.changes[item.id]}
    }
    return copy
  })
  const chapters = [...draft.chapters]
  const i = chapters.indexOf(source)
  if (whole) {
    const next = {...source,id:newId('chapter'),pages:copies,lead:ids.get(source.lead)}
    next.entry = next.id
    for (const kind of ['entry-title','note','numeral']) {
      const row = changes[api.entryKey(source,kind)]
      if (row) changes[api.entryKey(next,kind)] = {...row}
    }
    chapters.splice(i+1,0,next)
    chapterId = next.id
  } else {
    const pages = [...source.pages]
    pages.splice(pages.indexOf(originals[0])+1,0,copies[0])
    chapters[i] = {...source,pages}
  }
  pageId = copies[0].id
  applyOrder(chapters,{...draft,changes,extras})
}

function moveRow(kind, from, to, after) {
  if (from===to) return
  const whole = kind==='chapter', c = chapterRow()
  const rows = [...(whole?draft.chapters:c.pages)]
  const item = rows.find(row=>row.id===from)
  if (!item) return
  rows.splice(rows.indexOf(item),1)
  rows.splice(rows.findIndex(row=>row.id===to)+(after?1:0),0,item)
  if (whole) {
    if (chapterId!==item.id) pageId = item.pages[0].id
    chapterId = item.id
    applyOrder(rows)
  } else {
    pageId = from
    applyOrder(draft.chapters.map(row=>row===c?{...c,pages:rows}:row))
  }
}
function moveToChapter(from,to) {
  const source = chapterRow()
  if (source.id===to) return
  const p = source.pages.find(row=>row.id===from)
  if (!p) return
  // A sole leaf leaves a usable blank in its old chapter.
  const remaining = source.pages.filter(row=>row!==p)
  if (!remaining.length) remaining.push({source:'blank',side:'left',id:newId('page')})
  chapterId = to
  pageId = p.id
  applyOrder(draft.chapters.map(c=>{
    if (c===source) return {...c,lead:c.lead===p.id?null:c.lead,pages:remaining}
    if (c.id===to) return {...c,pages:[...c.pages,p]}
    return c
  }))
}

function clearMarkers() {
  for (const el of $('organizer').querySelectorAll('.before,.after,.receive')) el.classList.remove('before','after','receive')
}
function orderRow(kind,row,rows,i,label,ordinal) {
  const whole = kind==='chapter'
  const active = row.id===(whole?chapterId:pageId)
  const el = document.createElement('div')
  el.className = 'orderItem'+(active?' active':'')
  el.dataset.row = row.id
  el.draggable = true
  const grip = document.createElement('i')
  grip.innerHTML = icon('grip')
  const select = document.createElement('button')
  select.className = 'selectItem'
  select.setAttribute('aria-pressed',active)
  const number = document.createElement('small')
  number.textContent = ordinal
  const title = document.createElement('span')
  title.textContent = label
  select.title = label
  select.append(number,title)
  el.append(grip,select)
  select.onclick = () => whole ? selectOrder(row) : selectOrder(chapterRow(),row)
  for (const offset of [-1,1]) {
    const neighbor = rows[i+offset]
    const btn = document.createElement('button')
    btn.className = 'shift'
    btn.innerHTML = icon(offset<0?'left':'right')
    btn.title = 'Move '+kind+(offset<0?' up':' down')
    btn.setAttribute('aria-label',btn.title)
    btn.disabled = !neighbor
    btn.onclick = () => moveRow(kind,row.id,neighbor.id,offset>0)
    el.append(btn)
  }
  el.ondragstart = e => {
    dragging = {kind,id:row.id,i}
    e.dataTransfer.setData('text/plain',row.id)
    e.dataTransfer.effectAllowed = 'move'
    el.classList.add('dragging')
  }
  el.ondragend = () => {
    el.classList.remove('dragging')
    clearMarkers()
    dragging = null
  }
  function where(e) {
    if (!dragging || dragging.id===row.id) return
    if (dragging.kind!==kind) return whole && row.id!==chapterId?'receive':null
    const bounds = el.getBoundingClientRect()
    const y = (e.clientY-bounds.top)/bounds.height
    return (y>.6 || (y>=.4 && dragging.i<i))?'after':'before'
  }
  el.ondragover = e => {
    const marker = where(e)
    clearMarkers()
    if (!marker) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    el.classList.add(marker)
  }
  el.ondrop = e => {
    const marker = where(e)
    if (!marker) return
    e.preventDefault()
    const from = dragging.id
    clearMarkers()
    dragging = null
    if (marker==='receive') moveToChapter(from,row.id)
    else moveRow(kind,from,row.id,marker==='after')
  }
  return el
}
function drawOrder() {
  const rows = draft.chapters
  if (!chapterRow()) chapterId = api.current.chapter?.id || rows[0].id
  const c = chapterRow()
  if (!pageRow()) pageId = c.pages[0].id
  const start = 3+rows.slice(0,rows.indexOf(c)).reduce((sum,ch)=>sum+Math.ceil(ch.pages.length/2)*2,0)
  $('chapters').replaceChildren(...rows.map((row,i)=>orderRow('chapter',row,rows,i,api.info(row).title,api.roman(i+1)+'.')))
  $('pages').replaceChildren(...c.pages.map((row,i)=>orderRow('page',row,c.pages,i,api.pageTitle(row),api.roman(start+i).toLowerCase())))
  $('undoOrder').disabled = !past.length
  $('redoOrder').disabled = !future.length
  $('deleteChapter').disabled = rows.length<=1
  $('deletePage').disabled = c.pages.length<=1
  $('renamePage').disabled = pageRow().source==='blank'
  $('orderStatus').textContent = rows.length+' chapter'+(rows.length===1?'':'s')+' · '+rows.reduce((n,ch)=>n+ch.pages.length,0)+' pages'
  for (const el of $('organizer').querySelectorAll('.active')) el.scrollIntoView({block:'nearest'})
}

function removeRow(whole) {
  const c = chapterRow(), p = pageRow()
  const removed = whole?c.pages:[p]
  const owns = key => removed.some(row=>row.id===key || api.plateKeys.some(name=>key===name+'@'+row.id) || (api.projectPage(row) &&
    key.startsWith(api.workPrefix(row)) && !['left','right'].includes(key.slice(api.workPrefix(row).length))))
  const changes = {...draft.changes}
  const extras = draft.extras.filter(item=>{
    if (!owns(item.scope)) return true
    delete changes[item.id]
    return false
  })
  for (const k of Object.keys(changes)) if (owns(k.split(':')[0])) delete changes[k]
  if (whole) for (const kind of ['entry-title','note','numeral']) delete changes[api.entryKey(c,kind)]
  const pages = c.pages.filter(row=>row!==p)
  const chapters = whole ? draft.chapters.filter(row=>row!==c) :
    draft.chapters.map(row=>row===c?{...row,pages,lead:c.lead===p.id?null:c.lead}:row)
  const next = whole?chapters[Math.min(draft.chapters.indexOf(c),chapters.length-1)]:chapters.find(row=>row.id===c.id)
  chapterId = next.id
  pageId = next.pages[0].id
  applyOrder(chapters,prune({...draft,extras,changes}))
}

function nameRow(action,whole) {
  const adding = action==='Add', removing = action==='Remove'
  const noun = whole?'chapter':'page'
  const c = chapterRow(), p = pageRow()
  const caption = whole?api.info(c).title:api.pageTitle(p)
  $('namingTitle').textContent = action+' '+noun
  $('nameLabel').textContent = (whole?'Chapter title':'Page title')+(adding?'':' · '+lang().toUpperCase())
  $('fields').hidden = removing
  $('deleteNotice').hidden = !removing
  $('deleteNotice').textContent = 'Remove “'+caption+'”'+(whole?' and all its pages':'')+' from this book? You can undo this change.'
  $('newName').disabled = removing
  $('newName').value = adding?'':caption
  $('noteField').hidden = !adding && !whole
  $('noteLabel').textContent = whole?'Contents note (optional)':'Opening paragraph (optional)'
  $('newNote').value = whole && !adding?api.info(c).note:''
  $('acceptName').textContent = adding || removing?action+' '+noun:'Save changes'
  $('nameForm').onsubmit = e => {
    e.preventDefault()
    const title = $('newName').value.trim(), text = $('newNote').value.trim()
    if (!removing && !title) return $('newName').focus()
    $('naming').close()
    if (removing) return removeRow(whole)
    const chapters = [...draft.chapters]
    if (adding) {
      const page = {id:newId('page'),source:'paper',side:whole || c.pages.length%2===0?'left':'right',title,text:whole?'':text}
      pageId = page.id
      if (whole) {
        chapterId = newId('chapter')
        chapters.push({id:chapterId,entry:chapterId,lead:page.id,title,note:text,pages:[page]})
      } else chapters[chapters.indexOf(c)] = {...c,pages:[...c.pages,page]}
      applyOrder(chapters)
    } else {
      const changes = {...draft.changes}
      if (title!==caption) setText(changes,whole?api.entryKey(c):heading(p),title)
      if (whole && text!==api.info(c).note) setText(changes,api.entryKey(c,'note'),text)
      applyOrder(chapters,{...draft,changes})
    }
  }
  $('naming').showModal()
  if (!removing) $('newName').select()
  else $('cancelName').focus()
}
on('organize',()=>{
  choose(null)
  $('organizer').showModal()
  const c = api.current.chapter || draft.chapters[0]
  selectOrder(c,c.pages.find(p=>p.id===leaf().dataset.page))
})
on('closeOrder',()=>$('organizer').close())
on('cancelName',()=>$('naming').close())
on('copyPage',()=>duplicate(false))
on('copyChapter',()=>duplicate(true))
for (const noun of ['Page','Chapter']) {
  on('new'+noun,()=>nameRow('Add',noun==='Chapter'))
  on('rename'+noun,()=>nameRow('Rename',noun==='Chapter'))
  on('delete'+noun,()=>nameRow('Remove',noun==='Chapter'))
}
on('undoOrder',()=>travel(past,future))
on('redoOrder',()=>travel(future,past))
on('viewIndex',()=>{
  const sheet = Math.floor(draft.chapters.indexOf(chapterRow())/api.contentsLimit)+1
  $('organizer').close()
  side = 'right'
  api.page('contents'+(sheet===1?'':'/'+sheet))
})
on('viewPage',()=>{
  const o = api.openings.find(o=>o.pages.some(p=>p.id===pageId))
  side = o.pages[0].id===pageId?'left':'right'
  $('organizer').close()
  if (small()) doc.addEventListener('codex:render',()=>leaf().scrollIntoView({block:'start'}),{once:true})
  api.page(o.slug)
})
