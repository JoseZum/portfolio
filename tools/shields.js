// The editor and the offline reader use the same vector artwork.
{
  const dialog = $('shieldMaker')
  const proof = $('shieldProof')
  const gallery = $('shieldResults')
  const search = $('findShield'), collection = $('shieldCollection')
  let edit, symbol, pigment, form, results
  const uri = svg => 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
  const find = key => api.heraldry.catalogue.find(item=>item.id===key)
  const thumbnails = new Map()
  function inscribe() {
    const name = $('shieldName').value
    proof.querySelector('span').textContent = name
    proof.querySelector('span').style.fontSize = name.length>14?'16px':''
  }
  function preview() {
    const {shieldSVG,palette} = api.heraldry
    proof.querySelector('img').src = uri(shieldSVG(symbol,pigment,form))
    inscribe()
    $('shieldChoice').textContent = find(symbol)?.title || find(symbol)?.name || 'Solid colour'
    for (const swatch of $('pigments').querySelectorAll('button')) pressed(swatch,swatch.dataset.ink===pigment)
    $('ownPigment').classList.toggle('active',pigment.startsWith('#'))
    pressed($('brandPigment'),pigment==='original')
    $('ownPigment').value = pigment==='original' ? find(symbol)?.color || '#406bc4' : palette[pigment]?.[0] || pigment
    $('ownPigment').style.setProperty('--chosen-color',$('ownPigment').value)
    for (const item of gallery.querySelectorAll('[aria-pressed=true]')) pressed(item,false)
    if (thumbnails.has(symbol)) pressed(thumbnails.get(symbol),true)
    pressed($('plainShield'),!symbol)
  }
  function select(key) {
    symbol = key
    $('shieldName').value = find(key)?.name || ''
    preview()
  }
  function filter() {
    const match = s=>s.toLowerCase().replace(/[^a-z0-9+#]/g,'')
    const term = match(search.value)
    results = api.heraldry.catalogue.filter(item=>{
      const aws = item.id.startsWith('aws-')
      if (collection.value && aws!==(collection.value==='aws')) return false
      return !term || match([item.id,item.name,item.title,item.group].join(' ')).includes(term)
    })
    const fragment = document.createDocumentFragment()
    for (const {id,name,title,group} of results) {
      if (thumbnails.has(id)) {
        const cached = thumbnails.get(id)
        pressed(cached,id===symbol)
        fragment.append(cached)
        continue
      }
      const button = document.createElement('button')
      button.dataset.symbol = id
      button.title = (title || name)+' · '+group
      pressed(button,id===symbol)
      const image = document.createElement('img')
      image.alt = ''
      image.loading = 'lazy'
      image.src = uri(api.heraldry.shieldSVG(id,'original',0,true))
      button.append(image,document.createTextNode(name))
      button.onclick = () => select(id)
      thumbnails.set(id,button)
      fragment.append(button)
    }
    if (!results.length) {
      const empty = document.createElement('p')
      empty.textContent = 'No matching emblem. Try another name or choose Solid colour.'
      fragment.append(empty)
    }
    gallery.replaceChildren(fragment)
    gallery.scrollTop = 0
    $('numShields').textContent = results.length+' emblem'+(results.length===1?'':'s')
    const count = Math.ceil(results.length/9)
    $('addShieldPages').hidden = !count || edit
    $('addShieldPages').textContent = 'Add results as '+count+' page'+(count===1?'':'s')
  }
  function openShield(changing) {
    endTyping()
    edit = changing
    const el = edit ? piece() : null
    symbol = el?.dataset.symbol ?? 'aws-s3'
    pigment = el?.dataset.pigment ?? 'original'
    form = Number(el?.dataset.form ?? 0)
    $('shieldTitle').textContent = edit?'Edit shield':'Add shield'
    $('applyShield').textContent = edit?'Apply':'Add shield'
    $('shieldName').value = el?.textContent ?? find(symbol)?.name ?? ''
    if (!$('pigments').querySelector('button')) {
      const font = new FontFace('ShieldHand','url("'+win.codexResources['fonts/aboensis.woff2']+'")')
      document.fonts.add(font)
      proof.style.backgroundImage = 'url("'+win.codexResources['art/vellum-recto.webp']+'")'
      for (const [name,[ground]] of Object.entries(api.heraldry.palette)) {
        const swatch = document.createElement('button')
        swatch.title = name[0].toUpperCase()+name.slice(1)
        swatch.setAttribute('aria-label',swatch.title)
        swatch.dataset.ink = name
        swatch.style.background = ground
        swatch.onclick = () => { pigment=name; preview() }
        $('ownPigment').before(swatch)
      }
    }
    search.value = collection.value = ''
    filter()
    preview()
    dialog.showModal()
    if (innerWidth>730) search.focus()
  }
  on('addShield',()=>openShield(false))
  on('editShield',()=>openShield(true))
  on('closeShield',()=>dialog.close())
  on('plainShield',()=>{
    if (pigment==='original') pigment = find(symbol)?.color || 'azure'
    select('')
  })
  on('brandPigment',()=>{pigment='original';preview()})
  search.oninput = collection.onchange = filter
  $('ownPigment').oninput = e=>{ pigment=e.target.value; preview() }
  $('shieldName').oninput = inscribe
  on('applyShield',()=>{
    const changes = {symbol,pigment,form,label:$('shieldName').value.trim()}
    dialog.close()
    if (edit) patch(changes,'',true)
    else insert('shield',changes)
  })
  on('addShieldPages',()=>{
    if (!results.length) return
    const chapters = [...draft.chapters]
    let c = chapters.find(ch=>ch.id==='armorial')
    const pages = api.heraldry.pages(results.map(item=>item.id)).map(p=>({...p,id:newId('page')}))
    if (!c) {
      c = {id:'armorial',source:'armorial',entry:'armorial',lead:pages[0].id,pages:[]}
      chapters.push(c)
    }
    chapters[chapters.indexOf(c)] = {...c,pages:[...c.pages,...pages]}
    dialog.close()
    selected = null
    side = c.pages.length%2?'right':'left'
    commit({...draft,chapters})
    rebuild(pages[0].id)
    tell('Added '+pages.length+' page'+(pages.length===1?'':'s')+' to Armorial. Undo to restore the previous order.')
  })
  on('shieldPNG',async()=>{
    const image = new Image()
    image.src = proof.querySelector('img').src
    const name = symbol || 'shield'
    try {
      await image.decode()
      const c = document.createElement('canvas')
      c.width = 1600
      c.height = 1840
      c.getContext('2d').drawImage(image,0,0,c.width,c.height)
      const png = await new Promise(resolve=>c.toBlob(resolve))
      const link = document.createElement('a')
      link.download = name+'.png'
      link.href = URL.createObjectURL(png)
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    } catch { tell('Could not export the shield. Try opening the editor in Chrome.') }
  })
}
