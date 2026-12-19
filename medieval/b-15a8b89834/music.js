import { asset } from './assets.js'

// A short, open courtyard. A few strong stone reflections arrive first,
// then diffuse sound dies away. The source remains off to the left.
function courtyard(ctx) {
  const rate = ctx.sampleRate
  const ir = ctx.createBuffer(2,Math.round(rate*1.32),rate)
  for (let c=0;c<2;c++) {
    const samples = ir.getChannelData(c)
    for (const [delay,gain] of [[.036,.6],[.077,.36],[.126,.22],[.184,.12]]) {
      samples[Math.round((delay+c*.007)*rate)] = gain
    }
    for (let i=Math.round(rate*.052);i<samples.length;i++) {
      samples[i] += (Math.random()*2-1)*.022*Math.exp(-4.8*i/rate)
    }
  }
  return ir
}
function acoustics(audio) {
  const ctx = new AudioContext()
  const sound = ctx.createMediaElementSource(audio)
  const filter = ctx.createBiquadFilter(), pan = ctx.createStereoPanner()
  const level = ctx.createGain(), wet = ctx.createGain(), walls = ctx.createConvolver()
  filter.type = 'lowpass'
  filter.Q.value = -.8
  walls.buffer = courtyard(ctx)
  sound.connect(filter).connect(pan).connect(level).connect(ctx.destination)
  filter.connect(walls).connect(wet).connect(level)
  level.gain.value = 0
  wet.gain.value = 0
  return {
    resume:()=>ctx.resume(),
    mix(volume,distance) {
      const slide = (value,n)=>value.setTargetAtTime(n,ctx.currentTime,.06)
      slide(filter.frequency,19000 * Math.pow(.095,distance))
      slide(pan.pan,-.39*distance)
      slide(wet.gain,.52*distance)
      slide(level.gain,volume*(1-.42*distance))
    },
  }
}

export function createMusic(t) {
  const data = document.getElementById('codex-score')
  const readScore = document.querySelector('#codex-edition[data-studio]') && window.frameElement?.readScore
  if (!data && !readScore) return null
  const audio = new Audio()
  const menu = document.createElement('dialog')
  menu.id = 'songbook'
  menu.setAttribute('aria-labelledby','songs-title')
  document.body.append(menu)
  menu.addEventListener('pointerdown',event=>event.stopPropagation())
  const get = id=>menu.querySelector('#'+id)
  let songs, mix, current = 0, volume = 35, distance = 74, failed = false
  try {
    const prefs = JSON.parse(localStorage.getItem('codexMusic'))
    if (prefs) {
      if (Number.isFinite(prefs.volume)) volume = prefs.volume
      if (Number.isFinite(prefs.distance)) distance = prefs.distance
    }
  } catch {}
  const icons = {
    back:'M5 4h2v16H5zm15 0L8 12l12 8z',forward:'M17 4h2v16h-2zM4 4l12 8-12 8z',
    play:'M6 3l15 9-15 9z',pause:'M5 4h5v16H5zm9 0h5v16h-5z',
    notes:'M8 4l13-3v15c0 4-8 6-8 2 0-2 3-4 6-3V6L10 8v10c0 4-8 6-8 2 0-2 3-4 6-3z',
  }
  const icon = key=>'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'
  const stamp = s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
  function progress() {
    if (!menu.open) return
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0
    const bar = get('songPosition')
    bar.max = duration || 1
    bar.value = audio.currentTime
    bar.setAttribute('aria-valuetext',stamp(audio.currentTime)+' / '+stamp(duration))
    get('songClock').textContent = stamp(audio.currentTime)+' / '+stamp(duration)
  }
  function update() {
    const playing = !audio.paused && !failed
    const button = document.getElementById('music')
    if (button) {
      button.title = t('Music','Música')+' · '+songs[current].title
      button.classList.toggle('playing',playing)
    }
    if (!menu.open) return
    const play = get('songPlay')
    play.innerHTML = icon(playing?'pause':'play')
    play.setAttribute('aria-label',playing?t('Pause','Pausar'):t('Play','Reproducir'))
    menu.querySelectorAll('[data-song]').forEach((el,i)=>el.setAttribute('aria-current',String(i===current)))
    get('songNow').textContent = failed ? t('Playback failed. Try again.','No se pudo reproducir. Volvé a intentarlo.') : songs[current].title
    progress()
  }
  function blend() {
    if (mix) mix.mix(volume/100,distance/100)
    else audio.volume = volume/100
  }
  async function play(index) {
    if (!mix && typeof AudioContext!=='undefined' && typeof StereoPannerNode!=='undefined') {
      try { mix = acoustics(audio) } catch {}
    }
    failed = false
    if (index != null || !audio.src) {
      current = ((index ?? current) + songs.length) % songs.length
      const song = songs[current]
      // The Windows WebKit media backend can read MP3 files but not blobs.
      if (!song.url && !mix && song.fallback && document.baseURI.startsWith('file:')) {
        song.url = new URL(song.fallback,document.baseURI).href
      }
      if (!song.url) {
        const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(song.mp3) :
          Uint8Array.from(atob(song.mp3),c=>c.charCodeAt(0))
        song.url = URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}))
        delete song.mp3
      }
      audio.src = song.url
    }
    blend()
    try {
      await Promise.all([mix?.resume(),audio.play()])
    } catch (e) { if (e.name!=='AbortError') failed = true }
    update()
  }
  audio.onended = ()=>play(current+1)
  audio.onplay = audio.onpause = update
  audio.ontimeupdate = audio.ondurationchange = progress
  audio.onerror = ()=>{failed=true;update()}
  function open() {
    if (!songs) {
      songs = data ? JSON.parse(data.textContent) : readScore()
      if (data) data.textContent = ''
    }
    const label = t('Music','Música')
    menu.innerHTML = `
      <button id="closeSongs" aria-label="${t('Close','Cerrar')}" autofocus>×</button>
      <div class="song-heading">
        <img src="${asset('art/piper.webp')}" alt="">
        <div><h2 id="songs-title">${t('Music of the realm','Música del reino')}</h2>
        <p>Jan Valta &amp; Adam Sporka</p></div>
      </div>
      <div id="songList" role="group" aria-label="${label}"></div>
      <div class="song-transport">
        <button id="songBack" aria-label="${t('Previous track','Pista anterior')}">${icon('back')}</button>
        <button id="songPlay"></button>
        <button id="songNext" aria-label="${t('Next track','Pista siguiente')}">${icon('forward')}</button>
        <div><strong id="songNow" role="status"></strong><span id="songClock"></span></div>
      </div>
      <input id="songPosition" type="range" aria-label="${t('Position','Posición')}" min="0" step=".1">
      <label>${t('Volume','Volumen')}<input id="songVolume" type="range" value="${volume}"></label>
      <label>${t('Distance','Distancia')}<input id="songDistance" type="range" value="${distance}"></label>
      <div class="song-caption"><span>${t('At the desk','En la mesa')}</span><span>${t('Out in the courtyard','En el patio')}</span></div>
    `
    for (const [index,song] of songs.entries()) {
      const row = document.createElement('button')
      row.dataset.song = index
      row.innerHTML = '<span></span><span></span><small></small>'
      row.children[0].textContent = String(index+1).padStart(2,'0')
      row.children[1].textContent = song.title
      row.children[2].textContent = 'KCD '+song.game
      row.onclick = ()=>play(index)
      get('songList').append(row)
    }
    get('closeSongs').onclick = ()=>menu.close()
    get('songPlay').onclick = ()=>audio.paused ? play() : audio.pause()
    get('songBack').onclick = ()=>play(current-1)
    get('songNext').onclick = ()=>play(current+1)
    get('songPosition').oninput = e=>{ if (Number.isFinite(audio.duration)) audio.currentTime=e.target.valueAsNumber }
    get('songDistance').oninput = get('songVolume').oninput = ()=>{
      volume = get('songVolume').valueAsNumber
      distance = get('songDistance').valueAsNumber
      blend()
      try {localStorage.setItem('codexMusic',JSON.stringify({volume,distance}))} catch {}
    }
    menu.showModal()
    if (!audio.src) play()
    get('songDistance').disabled = !mix
    if (!mix) {
      get('songDistance').parentElement.style.display = 'none'
      menu.querySelector('.song-caption').style.display = 'none'
    }
    update()
  }
  menu.addEventListener('click', event=>{
    const r = menu.getBoundingClientRect()
    if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) menu.close()
  })
  return {
    open,
    get active() {return menu.open},
    button() {
      const title = t('Music','Música')
      return `<button id="music" aria-haspopup="dialog" aria-label="${title}" class="${audio.paused?'':'playing'}">${icon('notes')}<span>${title}</span></button>`
    },
  }
}
