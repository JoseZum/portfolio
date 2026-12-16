// A local folder is browsed as File references. Thumbnails are lazy and
// temporary. Only the selected picture goes into the book.
;(() => {
  const panel = $('library'), grid = $('gallery'), picker = $('folderPicker')
  let files = [], folderMode = false
  const urls = new Map()
  function dispose() {
    grid.replaceChildren()
    for (const url of urls.values()) URL.revokeObjectURL(url)
    urls.clear()
  }
  function drawGallery() {
    grid.replaceChildren()
    const query = $('filterImages').value.trim().toLowerCase()
    pressed($('onSpread'),!folderMode)
    pressed($('browseFolder'),folderMode)
    const entries = folderMode ? files : [...spread().querySelectorAll('img[data-piece]')].filter(el=>el.style.display!=='none')
    const cards = document.createDocumentFragment()
    for (const entry of entries) {
      const name = folderMode ? entry.name.replace(/\.[^.]+$/,'').replaceAll('_',' ')
        : (entry.alt || entry.dataset.original || 'Added image')
      if (!name.toLowerCase().includes(query)) continue
      const card = document.createElement('button'), img = document.createElement('img'), label = document.createElement('span')
      img.loading = 'lazy'
      img.decoding = 'async'
      img.alt = ''
      if (folderMode) {
        if (!urls.has(entry)) urls.set(entry,URL.createObjectURL(entry))
        img.src = urls.get(entry)
        card.onclick = () => { panel.close();addImage(entry) }
      } else {
        img.src = entry.src
        if (entry.dataset.mask) img.style.mask = `url("${entry.dataset.mask}") center / contain no-repeat`
        card.onclick = () => { panel.close(); choose(entry,true); retouch(entry) }
      }
      label.textContent = name
      card.title = (folderMode ? 'Add ' : 'Erase edges of ')+name
      card.append(img,label)
      cards.append(card)
    }
    $('libraryHint').textContent = !cards.childElementCount ? 'No matching pictures. Try another name or open a folder.'
      : folderMode ? cards.childElementCount+' pictures · Choose one to add it to the '+side+' page.'
      : 'Choose an image to erase its edges. To add local art, open a folder such as Medieval-Assets / KCD.'
    grid.append(cards)
    grid.scrollTop = 0
  }
  function open(folder) {
    folderMode = folder
    $('filterImages').value = ''
    $('browseFolder').textContent = files.length && !folder ? 'Recent folder' : 'Open folder'
    drawGallery()
  }
  on('images',()=>{endTyping(); open(false); panel.showModal()})
  on('onSpread',()=>open(false))
  on('browseFolder',()=>{
    if (files.length && !folderMode) return open(true)
    picker.value = ''
    picker.click()
  })
  picker.onchange = ()=>{
    dispose()
    files = [...picker.files].filter(f=>/^image\/(png|gif|webp|jpeg)$/i.test(f.type))
    open(true)
  }
  $('filterImages').oninput = drawGallery
  on('closeLibrary',()=>panel.close())
  panel.onclose = dispose
})()
