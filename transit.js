// Intersection of two disks, normalized to a uniformly luminous star of radius 1.
export function occultation(r, distance) {
  const d = Math.abs(distance)
  if (d >= 1 + r) return 0
  if (d <= 1 - r) return r * r
  const chord = (1 + d * d - r * r) / (2 * d)
  const angle = (x) => Math.acos(Math.max(-1, Math.min(1, x)))
  return (
    (angle(chord) + r * r * angle((d - chord) / r) - d * Math.sqrt(Math.max(0, 1 - chord * chord))) / Math.PI
  )
}

export function instrument(t, art) {
  return `<article id="detail" class="exo-lesson">
    ${art('sprig','exo-flourish exo-west')}${art('sprig','exo-flourish exo-east')}
    <h2>${t('A planetary transit','El tránsito planetario')}</h2>
    <figure class="transit">
      <figcaption>${t('Light blocked', 'Luz bloqueada')} · <output id="reading" for="radius position"></output></figcaption>
      <div class="exo-panels">
        <div>${art('exo-star','exo-panel')}
          <p class="exo-step">${t('A star shines.', 'Una estrella brilla.')}</p></div>
        <div>${art('exo-sun','exo-panel')}
          <svg viewBox="0 0 390 312" aria-hidden="true">
            <path stroke="#ebc06b" d="M25 156H365" stroke-width="2" stroke-dasharray="5 9"/>
            <circle id="planet" cx="195" cy="156" r="24" stroke="#ecc575" stroke-width="2" fill="#1c1620"/>
          </svg>
          <p class="exo-step">${t('A planet crosses its face.', 'Un planeta pasa por delante.')}</p></div>
        <div>${art('exo-chart','exo-panel')}
          <svg viewBox="0 0 390 312" aria-hidden="true">
            <path d="M27 74H363M27 228H363" stroke="#753822" stroke-dasharray="6 7" stroke-width="1.5" fill="none"/>
            <path id="curve" stroke="#862211" stroke-width="6" stroke-linejoin="round" fill="none"/>
            <path id="cursor" stroke="#1c334a" stroke-width="2.4"/>
            <circle id="sample" stroke="#e6af54" stroke-width="2" fill="#1c334a" r="10"/>
          </svg>
          <p class="exo-step">${t('The light dips.', 'El brillo disminuye.')}</p></div>
      </div>
      ${art('exo-roll','exo-roll')}
      <p class="exo-lesson-text">${t(
        'Centre the planet. Increase its radius from 10% to 20%. It now blocks four times as much light.',
        'Centrá el planeta y subí el radio del 10 % al 20 %. Ahora bloquea cuatro veces más luz.',
      )}</p>
      <div class="exo-dial">
        ${art('opening/rete','exo-rete')}
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <path id="alidade" stroke="#772712" stroke-width="2.4" fill="#d79e44"/>
          <circle cx="100" cy="100" r="5" fill="#e3b65c" stroke="#44220f" stroke-width="2"/>
        </svg>
      </div>
      <div class="control radius-row">
        <label for="radius">${t('Radius', 'Radio')}</label><input id="radius" type="range" min="3" max="40" value="21"><span id="ratio"></span>
      </div>
      <div class="control position-row">
        <label for="position">${t('Position', 'Posición')}</label><input id="position" type="range" min="-160" max="160" value="-42">
        <button id="play" type="button">${t('Play', 'Iniciar')}</button>
      </div>
      <p class="fine">${t('Simulation with uniform brightness. Radius relative to the star.', 'Simulación con brillo uniforme. Radio relativo al de la estrella.')}</p>
    </figure>
  </article>`
}

export function startInstrument(t, root = document) {
  const find = id => root.querySelector(`[id="${id}"],[id="${id}-second"]`)
  const radius = find('radius'),
    position = find('position'),
    play = find('play')
  const planet = find('planet'), cursor = find('cursor'), sample = find('sample')
  const alidade = find('alidade'), output = find('reading')
  let frame, started
  // The solar disc and the plot share a single position in units of stellar radii.
  const starRadius = 88
  const y = (r, x) => 74 + (occultation(r, x) * 154) / 0.16
  function showPoint() {
    const r = radius.valueAsNumber / 100,
      x = position.valueAsNumber / 100
    const sx = 195 + x * 105,
      sy = y(r, x)
    planet.setAttribute('cx', 195 + starRadius * x)
    cursor.setAttribute('d', `M${sx} 38V268`)
    // The pointer sweeps over a facsimile of an engraved astrolabe.
    const angle = (x / 1.6 - 1) * Math.PI / 2
    const cos = Math.cos(angle), sin = Math.sin(angle)
    const point = (u, v) => [100 + u * cos - v * sin, 100 + u * sin + v * cos].join(',')
    alidade.setAttribute('d', `M${point(-67,-2)} L${point(76,-2)} ${point(74,-7)} ${point(96,0)} ${point(74,7)} ${point(76,2)} ${point(-67,2)}Z`)
    sample.setAttribute('cx', sx)
    sample.setAttribute('cy', sy)
    const blocked = (occultation(r, x) * 100).toFixed(2).replace('.', t('.', ',')) + '%'
    if (output.textContent !== blocked) output.textContent = blocked
  }
  function plot() {
    const r = radius.valueAsNumber / 100
    find('ratio').textContent = radius.value + '%'
    radius.setAttribute('aria-valuetext', radius.value + '%')
    planet.setAttribute('r', starRadius * r)
    let d = 'M'
    for (let i = -160; i <= 160; i++) d += `${195 + i * 1.05},${y(r, i / 100).toFixed(3)} `
    find('curve').setAttribute('d', d)
    showPoint()
  }
  function stop() {
    cancelAnimationFrame(frame)
    frame = null
    play.textContent = t('Play', 'Iniciar')
  }
  function tick(now) {
    const value = Math.round((now - started) / 18) - 160
    position.value = value
    showPoint()
    if (value >= 160) stop()
    else frame = requestAnimationFrame(tick)
  }
  radius.oninput = plot
  position.oninput = () => {
    stop()
    delete play.dataset.paused
    showPoint()
  }
  play.onclick = () => {
    if (frame) {
      stop()
      play.dataset.paused = 'yes'
      play.textContent = t('Resume', 'Seguir')
      return
    }
    started = performance.now() - (play.dataset.paused ? position.valueAsNumber + 160 : 0) * 18
    delete play.dataset.paused
    play.textContent = t('Pause', 'Pausa')
    frame = requestAnimationFrame(tick)
  }
  plot()
  return stop
}
