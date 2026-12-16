// Keep only a lossless alpha mask. The source pixels, placement and both
// language versions stay intact. During a stroke WebGL stays completely idle.
const retouch = (() => {
  const dialog = $('retouch'), view = $('cutView'), canvas = $('cutSurface'), ring = $('brushRing')
  const preview = canvas.getContext('2d')
  const mask = document.createElement('canvas'), ink = mask.getContext('2d')
  const stamp = document.createElement('canvas')
  let target, sourceImage, startMask, stroke, drag, space, dirty, frameId, stampKey
  let scale, left, top, fitScale, area, mode, version = 0, saving = false
  let history = [], redo = []
  const setMode = value => {
    mode = value
    for (const tool of ['Erase','Restore','Pan']) pressed($('cut'+tool),tool===mode)
    view.toggleAttribute('data-pan',space || mode==='Pan')
    ring.hidden = true
  }
  for (const tool of ['Erase','Restore','Pan']) on('cut'+tool,()=>setMode(tool))
  for (const bg of ['checks','paper','dark']) on(bg,()=>{
    for (const key of ['checks','paper','dark']) pressed($(key),key===bg)
    canvas.dataset.bg = bg
  })
  const size = () => +$('brushSize').value
  function controls() {
    $('brushOut').value = size()+' px'
    $('softOut').value = $('brushSoft').value+'%'
    ring.style.width = ring.style.height = Math.max(2,size()*scale)+'px'
    $('cutUndo').disabled = !history.length
    $('cutRedo').disabled = !redo.length
    $('cutApply').disabled = !history.length || saving
  }
  $('brushSize').oninput = $('brushSoft').oninput = controls
  function placeImage() {
    const w = canvas.width*scale, h = canvas.height*scale
    left = clamp(left,Math.min(28,area.width/4)-w,area.width-28)
    top = clamp(top,Math.min(28,area.height/4)-h,area.height-28)
    Object.assign(canvas.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'})
    $('zoomOut').value = Math.round(100*scale)+'%'
    controls()
  }
  function fitImage() {
    if (!dialog.open) return
    area = view.getBoundingClientRect()
    scale = fitScale = Math.min((area.width-36)/canvas.width,(area.height-36)/canvas.height)
    left = (area.width-canvas.width*scale)/2
    top = (area.height-canvas.height*scale)/2
    placeImage()
  }
  new ResizeObserver(fitImage).observe(view)
  function zoom(by,x=area.width/2,y=area.height/2) {
    if (drag) return
    const next = clamp(scale*by,fitScale*.5,Math.max(12,fitScale*6))
    left = x - (x-left)*next/scale
    top = y - (y-top)*next/scale
    scale = next
    placeImage()
  }
  on('more',()=>zoom(1.4))
  on('less',()=>zoom(1/1.4))
  on('fitImage',fitImage)
  view.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY,-200,200)*.003),e.clientX-area.left,e.clientY-area.top)
  },{passive:false})

  function paint() {
    frameId = 0
    if (!dirty) return
    const [x,y,r,b] = dirty
    dirty = null
    const w = r-x, h = b-y
    if (w<=0 || h<=0) return
    preview.save()
    preview.beginPath()
    preview.rect(x,y,w,h)
    preview.clip()
    preview.clearRect(x,y,w,h)
    preview.drawImage(sourceImage,x,y,w,h,x,y,w,h)
    preview.globalCompositeOperation = 'destination-in'
    preview.drawImage(mask,x,y,w,h,x,y,w,h)
    preview.restore()
  }
  function dirtyBox(x,y,r,b) {
    if (dirty) {
      x = Math.min(x,dirty[0]); y = Math.min(y,dirty[1])
      r = Math.max(r,dirty[2]); b = Math.max(b,dirty[3])
    }
    dirty = [Math.max(0,Math.floor(x)),Math.max(0,Math.floor(y)),Math.min(canvas.width,Math.ceil(r)),Math.min(canvas.height,Math.ceil(b))]
    if (!frameId) frameId = requestAnimationFrame(paint)
  }
  function brush(s) {
    const key = s.size+':'+s.soft
    if (stampKey === key) return
    stampKey = key
    const w = stamp.width = stamp.height = Math.max(4,s.size)
    const ctx = stamp.getContext('2d'), r = w/2
    if (s.soft) {
      const fade = ctx.createRadialGradient(r,r,r*(1-s.soft),r,r,r)
      fade.addColorStop(0,'white')
      fade.addColorStop(1,'rgba(255,255,255,0)')
      ctx.fillStyle = fade
    } else ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.arc(r,r,r,0,2*Math.PI)
    ctx.fill()
  }
  // Positions use original picture pixels, so zoom and screen density never
  // alter an erasure. Interpolate samples even across very fast drags.
  function segment(s,index) {
    const [x,y] = s.points[index], [a,b] = s.points[index-1] || [x,y]
    const d = s.size, r = d/2
    const n = Math.max(1,Math.ceil(Math.hypot(x-a,y-b)/Math.max(.5,d*.16)))
    ink.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'
    for (let i=1;i<=n;i++) ink.drawImage(stamp,a+(x-a)*i/n-r,b+(y-b)*i/n-r,d,d)
    dirtyBox(Math.min(a,x)-r-2,Math.min(b,y)-r-2,Math.max(a,x)+r+2,Math.max(b,y)+r+2)
  }
  function fill(full) {
    ink.globalCompositeOperation = 'source-over'
    ink.clearRect(0,0,mask.width,mask.height)
    if (startMask && !full) ink.drawImage(startMask,0,0,mask.width,mask.height)
    else {
      ink.fillStyle = 'white'
      ink.fillRect(0,0,mask.width,mask.height)
    }
    dirtyBox(0,0,mask.width,mask.height)
  }
  function replay() {
    const from = history.findLastIndex(s=>s.reset)
    fill(from!==-1)
    for (const s of history.slice(from+1)) {
      brush(s)
      for (let i=0;i<s.points.length;i++) segment(s,i)
    }
    controls()
  }
  function step(from,to) {
    if (!from.length || drag || saving) return
    to.push(from.pop())
    replay()
  }
  on('cutUndo',()=>step(history,redo))
  on('cutRedo',()=>step(redo,history))
  on('cutReset',()=>{
    history.push({reset:true})
    redo = []
    replay()
  })
  function move(e) {
    if (saving || !area || (drag && e.pointerId!==drag.id)) return
    const x = e.clientX-area.left, y = e.clientY-area.top
    if (drag?.pan) {
      left = drag.left + x-drag.x
      top = drag.top + y-drag.y
      placeImage()
      return
    }
    ring.hidden = space || mode==='Pan'
    ring.style.transform = `translate(${x}px,${y}px)`
    if (!stroke) return
    const px = (x-left)/scale, py = (y-top)/scale
    const last = stroke.points.at(-1)
    if (last && Math.hypot(last[0]-px,last[1]-py)<.35) return
    stroke.points.push([px,py])
    segment(stroke,stroke.points.length-1)
  }
  view.onpointerdown = e=>{
    if (drag || saving || e.button>1) return
    e.preventDefault()
    view.setPointerCapture(e.pointerId)
    const pan = mode==='Pan' || space || e.button===1
    drag = {id:e.pointerId,pan,left,top,x:e.clientX-area.left,y:e.clientY-area.top}
    if (!pan) {
      stroke = {erase:mode==='Erase',size:size(),soft:$('brushSoft').value/100,points:[]}
      brush(stroke)
    }
    move(e)
  }
  view.onpointermove = move
  view.onpointerleave = ()=>ring.hidden=true
  view.onpointerup = view.onpointercancel = view.onlostpointercapture = e=>{
    if (e.pointerId!==drag?.id) return
    if (stroke) {
      if (e.type==='pointerup') {
        move(e)
        history.push(stroke)
        redo = []
      } else replay()
    }
    stroke = drag = null
    if (e.pointerType!=='mouse') ring.hidden = true
    controls()
  }
  dialog.onkeydown = e=>{
    if (e.key===' ' && !e.target.closest('button')) {
      e.preventDefault()
      space = true
      setMode(mode)
    }
    if ((e.metaKey || e.ctrlKey) && ['z','y'].includes(e.key.toLowerCase())) {
      e.preventDefault()
      $(e.shiftKey || e.key.toLowerCase()==='y' ? 'cutRedo' : 'cutUndo').click()
    }
    if (e.key==='[' || e.key===']') {
      $('brushSize').value = size() + (e.key==='['?-1:1)*Math.max(1,Math.round(size()*.12))
      controls()
    }
  }
  dialog.onkeyup = e=>{
    if (e.key===' ') {space=false; setMode(mode)}
  }
  function close() {
    ++version
    dialog.close()
    cancelAnimationFrame(frameId)
    frameId = 0
    dirty = drag = stroke = target = sourceImage = startMask = area = null
    history = []; redo = []
    mask.width = canvas.width = 1
    saving = space = false
  }
  dialog.oncancel = e=>{ e.preventDefault(); close() }
  on('cutCancel',close)
  on('cutApply',async()=>{
    if (drag || saving || !history.length) return
    const serial = version
    saving = true
    controls()
    try {
      const restoreAll = history.at(-1).reset
      const url = restoreAll ? null : await asDataURL(await new Promise(resolve=>mask.toBlob(resolve,'image/png')))
      if (serial!==version || !target?.isConnected || target!==piece()) return
      const key = url ? id() : null
      const images = url ? {...draft.images,[key]:url} : draft.images
      const changes = {...draft.changes,[selected]:{...record(),mask:key}}
      commit(prune({...draft,images,changes}))
      close()
      rebuild()
    } catch {
      saving = false
      controls()
      $('cutHint').textContent = 'Could not save the mask. Try applying again.'
    }
  })
  on('erase',()=>retouch(piece()))
  return async el=>{
    if (!isPhoto(el) || dialog.open) return
    const serial = ++version
    const alpha = el.dataset.mask ? new Image() : null
    if (alpha) alpha.src = el.dataset.mask
    try { await Promise.all([el.decode(),alpha?.decode()]) }
    catch { return tell('Could not open this picture.') }
    if (serial!==version || !el.isConnected || el!==piece()) return
    target = sourceImage = el
    startMask = alpha
    mask.width = canvas.width = el.naturalWidth
    mask.height = canvas.height = el.naturalHeight
    $('cutName').textContent = (el.alt || el.dataset.original || 'Image')+' · '+canvas.width+' × '+canvas.height
    $('brushSize').max = Math.max(64,Math.ceil(Math.max(canvas.width,canvas.height)/3))
    if (!$('brushSize').dataset.used) {
      $('brushSize').value = Math.max(4,Math.round(Math.min(canvas.width,canvas.height)/14))
      $('brushSize').dataset.used='true'
    }
    $('cutHint').textContent = 'Scroll to zoom. Hold Space to pan. Only this image changes.'
    setMode('Erase')
    dialog.showModal()
    dialog.tabIndex = -1
    dialog.focus()
    fitImage()
    fill(false)
  }
})()
