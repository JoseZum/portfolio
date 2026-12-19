import { asset } from './assets.js'
import { edition } from './edition.js'
import { art, arrow } from './pages.js'

// The URL selects a study in the development reader. Saved books carry their
// own setting and old Studio drafts (which have no front field) stay unchanged.
export function frontStyle() {
  const value = edition ? edition.front || 'classic' :
    document.documentElement.dataset.front || new URLSearchParams(location.search).get('front') || 'manuscript'
  return ['copy','manuscript'].includes(value) ? value : 'classic'
}

const assetPath = name => asset('art/opening/'+name+'.webp')
function pictures(items,copy=false) {
  return items.map(([name,x,y,w,h,desc]) => {
    const file=(copy?'copy-':'')+name
    return `<img class="illumination ${file}" alt="${desc||''}" draggable="false"
      style="left:${x}%;top:${y}%;width:${w}%;${h?'height:'+h+'%':''}"
      src="${assetPath(file)}">`
  }).join('')
}

function nameplate(copy) {
  const name = '<span>José Fabián</span> <span>Zumbado Ruiz</span>'
  if (!copy) return `<div class="rubric" lang="la">Ex Libris</div><h1>${name}</h1>`
  return pictures([['rubric',47.4,6.9,24.2,5.3,'Ex Libris'],['signature',28.1,13.1,66.9,24.3,'José Fabián Zumbado Ruiz']],true)+
    `<h1 aria-label="José Fabián Zumbado Ruiz">${name}</h1>`
}

export function openingArt(style,side,t,menu) {
  const copy=style==='copy'
  if(side==='left'){
    const layers=copy ? pictures([
      ['scroll',4.9,3.2,34,79],['stars',28,12.4,68.3,26.1],
      ['scribe',20.5,36,76.5,43.1,t('A scholar writing under the stars','Un escriba bajo las estrellas')],
      ['foot',4.7,78.6,90.1,14.3],['hare-a',19.5,79.46,20.9,11],['hare-b',70.76,79.09,20.5,11.7],
      ['shield',48.37,79.26,15.2,12.6,t('Castle shield','Escudo del castillo')],
    ],true) : pictures([
      ['tendril',4,3.5,34.1,88.4],['florets',22.8,9.6,72.3,27.6],
      ['patmos',20.7,35.2,75.1,43.1,t('Nuremberg under a field of stars','Núremberg bajo un cielo estrellado')],
      ['sol',28,40.1,15.1,13.3],['luna',66.5,40,6.3,8.6],
      ['evangelist',30.4,46.1,36.6,33.9,t('John writing on Patmos','Juan escribiendo en Patmos')],
      ['device',36,79.9,42.7,12.7],['castle',51.1,79.3,13.3,13.2,t('Scholarly device with castle','Emblema con castillo')],
      ['dancer-a',27.2,79.4,11.8,12.1,t('Dancing hare','Liebre bailando')],
      ['dancer-b',76.4,79.8,11.8,12.1,t('Dancing hare','Liebre bailando')],
    ])
    const facsimile = copy && !edition?.liveType
    return `<div class="plate${facsimile?' pictured':''}">${layers}${nameplate(facsimile)}</div>
      <a href="#contents" class="to-index">${t('Contents','Índice')} ${arrow}</a>`
  }
  const layers=copy ? pictures([
    ['briar',3.7,3.4,55,78.6],['berries',6.1,75.9,70.2,13.9],
    ['capital',13.3,7.6,30,25.1],['trumpeter',8.57,37.5,21.8,13.4],
    ['lector',12.1,61.7,17.3,18.3],['orbits',54.9,5.5,39,29.3],
    ['compass',61,67,28.4,21.5],['polar',81,33,7.1,5],
  ],true) : art('bruges','vine register-vine')+pictures([
    ['letter-d',14,9.4,29.4,20.5],['rete',63.3,6.6,28.7],
    ['flutist',13.7,61.3,13.7,15.6],['orb',43.9,83.5,6.8],
  ])
  return `${layers}
    <nav class="contents${menu.style}" aria-labelledby="index-title" id="contents">
      <div class="incipit" lang="la" aria-hidden="true">e capitulis</div>
      <h2 id="index-title">${t('Table of Contents','Índice de capítulos')}</h2>
      <div class="entries">${menu.entries}</div>${menu.pager}
    </nav>`
}
