import { names, contents, getPages, art, projectPlates, researchPlates } from './pages.js'
import { recordLeaf } from './research.js'
import { frontStyle, openingArt } from './opening.js'
import { armorialPage, heraldry } from './armorial.js'
import { mapLeaf } from './mappae.js'

// A chapter owns ordered leaves. Physical sides and opening numbers are derived, never edit keys.
export function originalChapters() {
  const chapters = names.slice(1).map((id,i) => ({
    id, source:id, entry:i, lead:id+'/left',
    pages:['left','right'].map(side => ({id:id+'/'+side, source:id, side})),
  }))
  // A chart of each larger system follows the list of works.
  const works = chapters.find(c => c.id === 'projects')
  for (const map of ['tee', 'ufc']) {
    for (const side of ['left', 'right']) works.pages.push({ id: 'projects/map-'+map+'-'+side, source: 'projects', map, side })
  }
  const research = chapters.find(c => c.id === 'research')
  for (const side of ['left', 'right']) {
    research.pages.push({ id: 'research/plates-' + side, source: 'research', plates: true, side })
  }
  for (const [i,record] of ['observations','trial','results','mistakes'].entries()) {
    research.pages.push({ id:'research/'+record, source:'research', record, side:i%2?'right':'left' })
  }
  if (document.documentElement.hasAttribute('data-atlas')) {
    const chapter = chapters.find(c=>c.id==='armorial')
    chapter.pages = heraldry.pages(heraldry.catalogue.map(s=>s.id)).map((page,i)=>({
      ...page,id:'armorial/'+i,
    }))
    chapter.lead = chapter.pages[0].id
  }
  return chapters
}
export function roman(n) {
  let result = ''
  for (const [value, glyph] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]) {
    while (n >= value) { result += glyph; n -= value }
  }
  return result
}
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const entryKey = (ch, field = 'entry-title') => 'index/right:'+field+':'+ch.entry
export const projectPage = p => p.source === 'projects' && p.side === 'right' && !p.map
export const workPrefix = p => p.id === 'projects/right' ? 'projects/' : p.id+'/'
const numberOf = p => names.indexOf(p.source)
const front = ['left','right'].map(side => ({id:'index/'+side,source:'index',side}))
export const contentsLimit = 7

export function arrange(chapters) {
  const openings = [{slug:'index', pages:front, offset:0, number:0}]
  for (const [index,chapter] of chapters.entries()) {
    for (let offset = 0; offset < chapter.pages.length; offset += 2) {
      const pages = chapter.pages.slice(offset,offset+2)
      if (pages.length === 1) pages.push({id:'spare-'+pages[0].id.replace('/','-'),source:'blank',side:'right',spare:true})
      openings.push({chapter, pages, offset, number:index+1,
        slug: offset ? chapter.id+'-folio-'+(offset+1) : chapter.id})
    }
  }
  return openings
}

export function chapterInfo(ch, data, lang, t) {
  const base = contents(t)[names.indexOf(ch.source)-1]
  const value = (key,fallback) => data?.changes[key]?.[lang] ?? fallback
  const title = value(entryKey(ch),ch.title || base?.[1] || t('New chapter','Nuevo capítulo'))
  const note = value(entryKey(ch,'note'),ch.note ?? (base ? base[2]+'.' : ''))
  return {title,note}
}

function menuFor(chapters, key, t) {
  const count = Math.max(1,Math.ceil(chapters.length/contentsLimit))
  const at = Math.min(Math.max(parseInt(key,10) || 1,1),count)
  const start = (at-1)*contentsLimit
  const group = chapters.slice(start,start+contentsLimit)
  const entries = group.map((ch,i) => {
    const {title,note} = chapterInfo(ch,null,'en',t)
    return `<a class="entry" data-entry="${ch.entry}" href="#${ch.id}">
      <span class="numeral" aria-hidden="true">${roman(start+i+1)}.</span>
      <span class="entry-copy"><span class="entry-title">${esc(title)}</span>
      <span class="note">${esc(note)}</span></span>
    </a>`
  }).join('')
  const link = (n, text, label) => n < 1 || n > count ? '' :
    `<a href="#contents/${n}" aria-label="${label}">${text}</a>`
  const pager = count === 1 ? '' : `<div class="contents-turn">${link(at-1,'←',t('Previous contents','Índice anterior'))}<span>${at} / ${count}</span>${link(at+1,'→',t('More chapters','Más capítulos'))}</div>`
  return {entries,pager,style:group.length > 5 ? ' crowded rows-'+group.length : ''}
}

function body(page, opening, openings, t, key, chapters, style) {
  const first = page.side === 'left'
  const number = roman(opening.number)
  if (page.source === 'blank') return ''
  if (page.source === 'armorial' && page.symbols) return armorialPage(page.side,page)
  if (page.map) {
    if (!first) return mapLeaf(page.map, t)
    const works = openings.find(o => o.pages.some(projectPage))
    return projectPlates.get(page.map)(t, works ? works.slug + '/' + page.map : 'contents')
  }
  if (page.record) return recordLeaf(page.record,t,art)
  if (page.source === 'research' && page.plates) return researchPlates(page.side, t)
  if (page.source === 'paper') {
    const rubric = first ? `<div class="rubric" lang="la">Capitulum ${number}.</div>` : ''
    return `<article class="text">${rubric}<h2>${esc(page.title)}</h2><p class="opening">${esc(page.text || '')}</p></article>`
  }
  const menu = !opening.number ? menuFor(chapters,key,t) : null
  if (menu && style !== 'classic') return openingArt(style,page.side,t,menu)
  let html = getPages(numberOf(page),t,key,number,menu)[first?0:1]
  if (page.source === 'projects' && first) {
    const target = openings.find(o => o.pages.some(p => p.id === (page.partner || 'projects/right'))) ||
      openings.find(o => o.pages.some(projectPage))
    if (target) html = html.replaceAll('href="#projects/',`href="#${target.slug}/`)
    else html = html.replace(/href="#projects\/[a-z]+"/g,'aria-disabled="true"')
  }
  html = html.replace(/href="#map\/([a-z]+)"/g, (_, map) => {
    const chart = openings.find(o => o.pages.some(p => p.map === map))
    return chart ? 'href="#'+chart.slug+'"' : 'aria-disabled="true"'
  })
  return html
}

export function openingHTML(openings, index, key, t, chapters) {
  const opening = openings[index]
  const style = index===0 ? frontStyle() : 'classic'
  return opening.pages.map((page, side) => {
    const n = index * 2 + 1 + side
    const work = projectPage(page) ? (['tee','ufc','album','bank','morpho'].includes(key) ? key : 'tee') : ''
    // Bare chapters keep the project list. Each illustrated selection owns its own editable ink.
    const plate = page.source==='projects' && page.side==='left' && opening.pages.some(projectPage) && projectPlates.get(key)
    const scope = plate ? key+'@'+page.id : work ? workPrefix(page)+work : page.id
    const content = plate ? plate(t,opening.slug) : body(page,opening,openings,t,work || key,chapters,style)
    const vine = page.source === 'systems' ? 'bruges' : 'troyes'
    const ornament = plate || page.map || style !== 'classic' || ['armorial','research'].includes(page.source) ? '' : page.side === 'left' ? art(vine,'vine') :
      ['paper','blank'].includes(page.source) ? art('sprig','sprig') : ''
    return `<section class="leaf ${side ? 'recto' : 'verso'} ${page.source} layout-${page.side}${style==='classic'?'':' illuminated '+style}"
      data-page="${page.id}" data-scope="${scope}"${work ? ' data-work="'+work+'"' : ''}${page.spare?' data-spare':''}
      aria-label="${t('Page','Página')} ${n}">
      <div class="vellum"></div>
      <div class="ink">
        ${ornament}
        ${content}
        <span class="number" aria-hidden="true">${roman(n).toLowerCase()}</span>
      </div>
      <div class="grain"></div>
    </section>`
  }).join('')
}

// Keep long edited captions inside the text column on a fixed-height desktop leaf.
// Measure after the manuscript fonts arrive, including in the off-screen page-turn press.
export function fitContents(root) {
  const nav = root.querySelector('.contents')
  if (!nav || matchMedia('(max-width:930px)').matches) return
  const labels = [...nav.querySelectorAll('.entry-title,.note')]
  for (const label of labels) label.removeAttribute('data-fit')
  const width = nav.closest('.leaf').clientWidth
  if (!width) return
  const fits = labels.map(label => {
    const available = label.clientWidth
    if (!available || label.scrollWidth <= available+1) return
    return (parseFloat(getComputedStyle(label).fontSize)*98/width)*available/label.scrollWidth
  })
  for (const [i,size] of fits.entries()) {
    if (!size) continue
    labels[i].style.setProperty('--fit',size+'cqw')
    labels[i].dataset.fit = ''
  }
}

// Same-side copies can face one another. Keep labels, SVG controls and ID references local.
export function localize(spread) {
  const used = new Set()
  for (const leaf of spread.children) {
    for (const el of leaf.querySelectorAll('[id]')) {
      const old = el.id
      if (used.has(old)) {
        el.id = old+'-second'
        for (const ref of leaf.querySelectorAll('[for]')) {
          ref.setAttribute('for',ref.getAttribute('for').split(' ').map(id=>id===old?el.id:id).join(' '))
        }
      }
      used.add(el.id)
    }
  }
}
