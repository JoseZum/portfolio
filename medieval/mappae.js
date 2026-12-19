import { asset } from './assets.js'
import { heraldry } from './armorial.js'

// Two double-page charts of the systems behind TEE Voting and UFC Picks.
// Every realm is a provider, every town or castle a service, every road or sea lane a call
// between them. One drawing spans the opening: each leaf shows its own half of the same
// coordinates, 2000 × 1258 units, so one unit is a tenth of a cqw on either leaf.
const W = 2000, H = 1258
const INK = '#3a2418'
const n = v => Math.round(v * 10) / 10

function random(seed) {
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
}

// A closed coast whose radius wanders over a few harmonics: low ones make capes and bays,
// high ones the crinkle of a shore drawn by hand. Offsets give the water lines.
function coast(land, grow = 0) {
  const { x, y, rx, ry, seed, rough = .2 } = land
  const rand = random(seed)
  const waves = [2, 3, 4, 5, 7, 9, 13, 19, 29].map(k => [k, rand() * 6.283, (rand() * .7 + .3) * rough / k ** .62])
  const count = 120
  return Array.from({ length: count }, (_, i) => {
    const a = i / count * 6.283
    const r = 1 + waves.reduce((sum, [k, p, amp]) => sum + amp * (grow && k > 9 ? .35 : 1) * Math.sin(k * a + p), 0)
    return [x + Math.cos(a) * (rx * r + grow), y + Math.sin(a) * (ry * r + grow * .9)]
  })
}
function smooth(pts, closed = true) {
  const k = pts.length
  const p = i => pts[closed ? (i + k) % k : Math.max(0, Math.min(k - 1, i))]
  let d = `M${n(p(0)[0])} ${n(p(0)[1])}`
  for (let i = 0; i < (closed ? k : k - 1); i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`
  }
  return d + (closed ? 'Z' : '')
}

// ——— Pictures drawn with the pen. (x, y) is the foot of each one.
const stroke = (w = 2.2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
function hill(x, y, w, h) {
  const ridge = `M${n(x - w / 2)} ${y}Q${n(x - w * .2)} ${n(y - h * 1.15)} ${n(x + w * .04)} ${n(y - h)}Q${n(x + w * .26)} ${n(y - h * .9)} ${n(x + w / 2)} ${y}`
  let hatch = ''
  for (let i = 1; i < 5; i++) {
    const t = i / 5
    hatch += `M${n(x + w * (.04 + t * .4))} ${n(y - h * (1 - t) * .96)}l${n(-w * .07)} ${n(h * (.36 - t * .05))}`
  }
  return `<path d="${ridge}" fill="#cdb27e" fill-opacity=".55" ${stroke(2)}/><path d="${hatch}" fill="none" ${stroke(1.3)} opacity=".8"/>`
}
function tree(x, y, s, rand) {
  const r = s * (.8 + rand() * .4)
  let crown = ''
  for (let i = 0; i <= 7; i++) {
    const a = Math.PI * (1.05 + i / 7 * .9) + (rand() - .5) * .2
    crown += `${i ? 'L' : 'M'}${n(x + Math.cos(a) * r)} ${n(y - r * 1.3 + Math.sin(a) * r * 1.1)}`
  }
  return `<path d="M${x} ${y}v${n(-r * .9)}" fill="none" ${stroke(1.6)}/><path d="${crown}Q${n(x + r * .3)} ${n(y - r * .2)} ${n(x - r)} ${n(y - r * 1.3)}Z" fill="#6f8a4c" fill-opacity=".62" ${stroke(1.5)}/>`
}
function waves(x, y) {
  return `<path d="M${x} ${y}q5 -5 10 0t10 0" fill="none" stroke="${INK}" stroke-width="1.3" opacity=".55"/>`
}
function tower(x, y, w, h, roof = '#b4432c', flag) {
  const top = y - h
  const cone = roof ? `<path d="M${n(x - w / 2 - 3)} ${n(top)}L${x} ${n(top - w * 1.05)}L${n(x + w / 2 + 3)} ${n(top)}Z" fill="${roof}" ${stroke(2)}/>
    <path d="M${x} ${n(top - w * 1.05)}L${n(x + w * .32)} ${n(top)}" fill="none" ${stroke(1.1)} opacity=".6"/>` :
    `<path d="M${n(x - w / 2 - 2)} ${n(top)}v-7h${n(w / 5)}v5h${n(w / 5)}v-5h${n(w / 5)}v5h${n(w / 5)}v-5h${n(w / 5 + 4)}v7" fill="#d8b783" ${stroke(1.8)}/>`
  const pole = roof ? top - w * 1.05 : top - 7
  const pennant = flag ? `<path d="M${x} ${n(pole)}v-20" ${stroke(1.4)}/><path d="M${x} ${n(pole - 20)}q9 1 18 5l-18 5z" fill="${flag}" ${stroke(1.2)}/>` : ''
  return `<path d="M${n(x - w / 2)} ${y}L${n(x - w / 2 + 1.5)} ${n(top)}H${n(x + w / 2 - 1.5)}L${n(x + w / 2)} ${y}Z" fill="#dcbd8b" ${stroke()}/>
    <path d="M${n(x + w * .18)} ${y}L${n(x + w * .2)} ${n(top)}H${n(x + w / 2 - 1.5)}L${n(x + w / 2)} ${y}Z" fill="#8f6a43" opacity=".35"/>
    <path d="M${n(x - 2)} ${n(top + h * .3)}v${n(h * .14)}M${n(x - 2)} ${n(top + h * .62)}v${n(h * .12)}" ${stroke(2.6)}/>${cone}${pennant}`
}
function wall(x1, x2, y, h) {
  let merlons = ''
  for (let x = x1; x < x2 - 4; x += 9) merlons += `M${n(x)} ${n(y - h)}v-5h5v5`
  return `<path d="M${n(x1)} ${y}V${n(y - h)}H${n(x2)}V${y}Z" fill="#cfae7b" ${stroke(2)}/><path d="${merlons}" fill="none" ${stroke(1.6)}/>`
}
function gateway(x, y, w, h) {
  return `<path d="M${n(x - w / 2)} ${y}V${n(y - h * .6)}Q${x} ${n(y - h * 1.15)} ${n(x + w / 2)} ${n(y - h * .6)}V${y}Z" fill="#3b2a20" ${stroke(1.8)}/>
    <path d="M${n(x - w / 4)} ${y}V${n(y - h * .75)}M${x} ${y}V${n(y - h * .85)}M${n(x + w / 4)} ${y}V${n(y - h * .75)}M${n(x - w / 2)} ${n(y - h * .35)}H${n(x + w / 2)}" stroke="#c9a46c" stroke-width="1.2"/>`
}
function town(x, y, s = 1, roofs = ['#b4432c', '#5d6f8c', '#b4432c', '#a04a2d'], flag) {
  const k = v => n(v * s)
  return `<g transform="translate(${x} ${y})">${tower(k(-34), 0, k(17), k(46), roofs[1])}${tower(k(30), 0, k(16), k(40), roofs[2])}
    ${tower(k(-6), k(-8), k(20), k(62), roofs[0], flag)}${wall(k(-44), k(44), 0, k(22))}${gateway(0, 0, k(14), k(18))}
    ${tower(k(-46), 0, k(13), k(30), roofs[3])}${tower(k(47), 0, k(13), k(28), '')}</g>`
}
function tents(x, y, colors) {
  const tent = (dx, dy, s, c) => {
    const w = 30 * s, h = 36 * s, b = y + dy, cx = x + dx
    let stripes = ''
    for (let i = -2; i <= 2; i += 2) stripes += `M${n(cx)} ${n(b - h)}L${n(cx + i * w / 6)} ${b}`
    return `<path d="M${n(cx - w / 2)} ${b}L${n(cx)} ${n(b - h)}L${n(cx + w / 2)} ${b}Q${cx} ${n(b + 5 * s)} ${n(cx - w / 2)} ${b}Z" fill="#efe1c2" ${stroke(2)}/>
      <path d="M${n(cx)} ${n(b - h)}L${n(cx - w / 6)} ${b}L${n(cx + w / 6)} ${b}Z" fill="${c}" opacity=".85"/>
      <path d="${stripes}" fill="none" ${stroke(1.2)}/><path d="M${n(cx - 4 * s)} ${b}l${n(4 * s)} ${n(-10 * s)}l${n(4 * s)} ${n(10 * s)}" fill="#3b2a20"/>
      <path d="M${cx} ${n(b - h)}v-12" ${stroke(1.3)}/><path d="M${cx} ${n(b - h - 12)}l12 3.5-12 3.5z" fill="${c}" ${stroke(1)}/>`
  }
  return tent(-44, 6, .9, colors[0]) + tent(40, 8, .85, colors[1]) + tent(-6, -14, 1.1, colors[2]) + tent(-2, 18, 1, colors[0])
}
function well(x, y) {
  return `<g transform="translate(${x} ${y})"><path d="M-26 0V-30H26V0Q0 9 -26 0Z" fill="#c7b39a" ${stroke()}/>
    <ellipse cx="0" cy="-30" rx="26" ry="7" fill="#3a3340" ${stroke(2)}/>
    <path d="M-26 -14H26M-26 -22H-10M4 -22H26M-18 -6H-2M10 -6H24M-14 -14V-22M8 -14V-22M-6 -6V-14M14 -6V-14" fill="none" ${stroke(1.2)}/>
    <path d="M-22 -32V-70M22 -32V-70M-30 -70L0 -88L30 -70Z" fill="#b4432c" ${stroke(2)}/>
    <path d="M-22 -60H22M2 -60V-44" fill="none" ${stroke(1.4)}/><path d="M-5 -44h14l-2 9h-10z" fill="#8f6a43" ${stroke(1.4)}/></g>`
}
function beacon(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">${tower(0, 0, 15, 40, '')}
    <path d="M-9 -47h18l-3 6h-12z" fill="#5a4030" ${stroke(1.4)}/>
    <path d="M-7 -48q-3 -10 4 -17q-1 8 4 9q1 -7 6 -9q-1 9 -4 17z" fill="#e09a3a" ${stroke(1.2)}/>
    <path d="M-2 -49q0 -6 3 -9q0 5 2 9z" fill="#f3d46a"/></g>`
}
function belfry(x, y, color) {
  return `<g transform="translate(${x} ${y})"><path d="M-16 0L-14 -92H14L16 0Z" fill="#dcbd8b" ${stroke()}/>
    <path d="M4 0L5 -92H14L16 0Z" fill="#8f6a43" opacity=".35"/>
    <path d="M-9 -66V-82Q0 -92 9 -82V-66Z" fill="#2e2219" ${stroke(1.5)}/>
    <path d="M-5 -68q0 -10 5 -11q5 1 5 11z" fill="#d1a04a" ${stroke(1.2)}/>
    <path d="M-19 -92L0 -134L19 -92Z" fill="${color}" ${stroke(2)}/><path d="M-4 -30v10M-4 -50v10" ${stroke(2.4)}/>
    <path d="M0 -134v-14" ${stroke(1.3)}/><path d="M0 -148l14 4-14 4z" fill="${color}" ${stroke(1)}/></g>`
}
function castle(x, y, flag) {
  return `<g transform="translate(${x} ${y})">${tower(-48, 2, 22, 58, '#5d6f8c')}${tower(48, 2, 22, 62, '#5d6f8c')}
    ${tower(0, -18, 40, 82, '', '')}${wall(-40, 40, 2, 34)}${gateway(0, 2, 18, 24)}
    <path d="M0 -107v-30" ${stroke(1.6)}/><path d="M0 -137h30l-8 9 8 9h-30z" fill="${flag}" ${stroke(1.3)}/>
    <path d="M12 -136l-6 8h5l-4 8 9-10h-5l4-6z" fill="#f3d46a"/></g>`
}
function gatehouse(x, y) {
  const colors = ['#3f6fc2', '#c4412f', '#e0b43c', '#3f8a4c']
  return `<g transform="translate(${x} ${y})">${tower(-30, 0, 24, 66, '#b4432c', colors[0])}${tower(30, 0, 24, 66, '#b4432c', colors[1])}
    ${wall(-20, 20, 0, 44)}${gateway(0, 0, 22, 32)}
    <path d="M-20 -50h40" ${stroke(1.4)}/>${colors.map((c, i) => `<path d="M${-16 + i * 9} -50v15l3.5 -4 3.5 4v-15z" fill="${c}" ${stroke(.9)}/>`).join('')}</g>`
}
function ship(x, y, s = 1, flip = false, sail = '#efe1c2') {
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">
    <path d="M-34 -8Q-30 6 -12 8H16Q32 6 38 -12L22 -6H-20Z" fill="#8f5f3a" ${stroke(2)}/>
    <path d="M-28 -4H30" stroke="#5a3a24" stroke-width="1.2"/>
    <path d="M0 -8V-62" ${stroke(2)}/><path d="M-16 -56Q0 -60 16 -56Q20 -36 16 -18Q0 -14 -16 -18Q-20 -36 -16 -56Z" fill="${sail}" ${stroke(1.8)}/>
    <path d="M0 -54V-20M-15 -37H15" stroke="#b4432c" stroke-width="3"/>
    <path d="M0 -62l13 3.5-13 3.5z" fill="#b4432c" ${stroke(1)}/>${waves(-30, 12)}${waves(10, 13)}</g>`
}

const scaled = (x, y, k, svg) => `<g transform="translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})">${svg}</g>`

// ——— The compass rose of the portolan charts and its wind lines.
function rose(x, y, r) {
  const point = (a, len, w, light, dark) => {
    const c = Math.cos(a), s = Math.sin(a), px = -s * w, py = c * w
    const tip = [x + c * len, y + s * len]
    return `<path d="M${x} ${y}L${n(x + px)} ${n(y + py)}L${n(tip[0])} ${n(tip[1])}Z" fill="${light}" ${stroke(1.2)}/>
      <path d="M${x} ${y}L${n(x - px)} ${n(y - py)}L${n(tip[0])} ${n(tip[1])}Z" fill="${dark}" ${stroke(1.2)}/>`
  }
  let points = ''
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8 - Math.PI / 2
    if (i % 2) points = point(a, r * .62, r * .09, '#e8d6a8', '#3f6f4f') + points
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2
    points += point(a, i % 2 ? r * .78 : r, r * (i % 2 ? .12 : .15), '#f3e3b8', i % 2 ? '#a3392a' : INK)
  }
  const lily = `<path d="M${x} ${n(y - r - 2)}c-5 -10 -14 -11 -16 -22c8 3 12 8 16 12c-2 -9 -2 -17 0 -26c2 9 2 17 0 26c4 -4 8 -9 16 -12c-2 11 -11 12 -16 22z" fill="#a3392a" ${stroke(1.4)}/>`
  const cross = `<path d="M${n(x + r + 6)} ${y}h18M${n(x + r + 15)} ${y - 9}v18" ${stroke(2.6)}/>`
  return `<g><circle cx="${x}" cy="${y}" r="${n(r * .9)}" fill="none" ${stroke(1.4)}/><circle cx="${x}" cy="${y}" r="${n(r * .84)}" fill="none" stroke="#a3392a" stroke-width="1.2"/>
    ${points}<circle cx="${x}" cy="${y}" r="${n(r * .07)}" fill="#c99a3a" ${stroke(1.2)}/>${lily}${cross}</g>`
}
function rhumbs(x, y) {
  let d = ['', '', '']
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16
    d[i % 4 === 0 ? 0 : i % 2 ? 2 : 1] += `M${x} ${y}l${n(Math.cos(a) * 2600)} ${n(Math.sin(a) * 2600)}`
  }
  return `<g fill="none" stroke-width="1" opacity=".3"><path d="${d[0]}" stroke="${INK}"/><path d="${d[1]}" stroke="#3f6f4f"/><path d="${d[2]}" stroke="#a3392a"/></g>`
}

// ——— Routes: roads on land are dotted like a pilgrims' road map, sea lanes are dashed.
function bezier(a, b, bend) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1]
  return [mx - dy * bend, my + dx * bend]
}
const lane = kind => kind === 'road' ? 'stroke="#8b2416" stroke-width="4.4" stroke-dasharray=".1 11"' :
  kind === 'air' ? `stroke="${INK}" stroke-width="2" stroke-dasharray="2 7"` : `stroke="${INK}" stroke-width="2.4" stroke-dasharray="13 7"`
function route(r) {
  const { a, b, bend = .12, kind = 'sea', both } = r
  const c = bezier(a, b, bend)
  const head = (tip, from) => {
    const ang = Math.atan2(tip[1] - from[1], tip[0] - from[0]), l = 16, w = 7
    const back = [tip[0] - Math.cos(ang) * l, tip[1] - Math.sin(ang) * l]
    return `<path d="M${n(tip[0])} ${n(tip[1])}L${n(back[0] - Math.sin(ang) * w)} ${n(back[1] + Math.cos(ang) * w)}Q${n(back[0] + Math.cos(ang) * 4)} ${n(back[1] + Math.sin(ang) * 4)} ${n(back[0] + Math.sin(ang) * w)} ${n(back[1] - Math.cos(ang) * w)}Z" fill="${kind === 'road' ? '#8b2416' : INK}"/>`
  }
  return `<path d="M${n(a[0])} ${n(a[1])}Q${n(c[0])} ${n(c[1])} ${n(b[0])} ${n(b[1])}" fill="none" stroke-linecap="round" ${lane(kind)}/>
    ${head(b, c)}${both ? head(a, c) : ''}`
}
// The label sits beside the lane, on the outside of its curve.
const middle = ({ a, b, bend = .12, off = 22 }) => {
  const c = bezier(a, b, bend)
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const side = bend < 0 ? -1 : 1
  return [(a[0] + 2 * c[0] + b[0]) / 4 - (b[1] - a[1]) / len * off * side, (a[1] + 2 * c[1] + b[1]) / 4 + (b[0] - a[0]) / len * off * side]
}

// ——— Heraldry from the armorial: the same cut, pen and pigments as Chapter V.
const crests = new Map()
const charges = {
  vercel: '<path d="M80 34 L124 114 H36 Z" fill="#fff5cd" stroke="#352119" stroke-width="3"/>',
  key: '<g fill="#ffcd48" stroke="#352119" stroke-width="3"><circle cx="80" cy="52" r="20"/><circle cx="80" cy="52" r="8" fill="#406bc4"/><path d="M74 70h12v62l-6 8-6-8zM86 102h16v9H86zM86 118h11v9H86z"/></g>',
  sun: '<g fill="#ffcd48" stroke="#352119" stroke-width="3"><circle cx="80" cy="80" r="26"/>' +
    Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 80 80)" d="M74 52 L80 26 L86 52Z"/>`).join('') + '</g>',
  quarterly: '<path d="M0 0H80V88H0Z" fill="#406bc4"/><path d="M80 0H160V88H80Z" fill="#c3452b"/><path d="M0 88H80V184H0Z" fill="#ffcd48"/><path d="M80 88H160V184H80Z" fill="#427952"/><path d="M80 0V184M0 88H160" stroke="#352119" stroke-width="3"/>',
}
function crest(symbol, pigment = 'original', form = 0) {
  const key = symbol + '-' + pigment + '-' + form
  if (!crests.has(key)) {
    const own = charges[symbol]
    const svg = own ? heraldry.shieldSVG('', pigment, form, true).replace('<g clip-path="url(#field)">', '$&' + own) :
      heraldry.shieldSVG(symbol, pigment, form, true)
    crests.set(key, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) + '#map-' + key + '.svg')
  }
  return crests.get(key)
}

// ——— The two charts. Coordinates span the opening; keep clear of the language buttons at
// the top of the right leaf and of the turning controls along the foot of both leaves.
const TOP = 96, FOOT = 1112
const KEY = [80, 304, 28] // x, first row and row spacing of the key under the title

function tee(t) {
  return {
    name: 'tee',
    title: ['Mappa Comitiorum', 'TEE Voting System', 'Tribunal Electoral Estudiantil · TEC'],
    cartouche: [292, 196],
    key: [[null, t('Realms are platforms; towns are services', 'Reinos: plataformas · villas: servicios')],
      ['road', t('Road: a call inside one platform', 'Camino: llamada dentro de una plataforma')],
      ['sea', t('Sea lane: a call between platforms', 'Ruta: llamada entre plataformas')],
      ['air', t('Flight: telemetry', 'Vuelo: telemetría')]],
    rose: [820, 262, 62],
    sea: [[1188, 628, 'Mare<br>Interretiale']],
    lands: [
      { x: 520, y: 708, rx: 400, ry: 282, seed: 7, rough: .23, tint: '#c3452b', name: 'Regnum Vercellæ', sub: 'Vercel', at: [676, 552],
        hills: [[212, 884, 70, 34], [272, 910, 58, 28], [808, 612, 64, 30], [858, 652, 50, 24], [552, 958, 56, 26]],
        trees: [[470, 930, 6], [214, 610, 5]] },
      { x: 1462, y: 268, rx: 262, ry: 138, seed: 21, tint: '#406bc4', name: 'Azuria', sub: 'Microsoft Entra ID', at: [1338, 226],
        note: t('Institutional sign-in', 'Inicio de sesión institucional'),
        hills: [[1300, 340, 52, 24], [1712, 318, 52, 24]], trees: [[1660, 214, 3]] },
      { x: 1584, y: 708, rx: 302, ry: 186, seed: 5, tint: '#427952', name: 'Supabasia', sub: 'Supabase', at: [1806, 598],
        hills: [[1372, 808, 60, 28], [1812, 822, 70, 32], [1860, 776, 50, 24]], trees: [[1470, 858, 4], [1792, 682, 3]] },
      { x: 1256, y: 1008, rx: 204, ry: 84, seed: 33, rough: .18, tint: '#d98c2a', name: 'Specula', sub: 'Grafana Cloud', at: [1352, 960],
        note: t('Logs, metrics and traces, never a vote', 'Logs, métricas y trazas, nunca un voto'),
        hills: [[1436, 1046, 40, 18]], trees: [] },
      { x: 174, y: 1012, rx: 136, ry: 80, seed: 12, rough: .18, tint: '#7a5a8c', name: 'Cartago', sub: t('Students of the TEC', 'Estudiantes del TEC'), at: [174, 1036],
        hills: [], trees: [[268, 1006, 3]] },
    ],
    pictures: [
      town(174, 982, .74, undefined, '#7a5a8c'),
      scaled(706, 800, 1.35, tents(706, 800, ['#c3452b', '#406bc4', '#d98c2a'])),
      wall(1548, 1626, 336, 26) + tower(1540, 336, 22, 58, '#5d6f8c') + tower(1634, 336, 22, 62, '#5d6f8c') + tower(1588, 336, 36, 106, '#406bc4', '#ffcd48'),
      ship(1214, 806, .9) + ship(872, 1026, .78, true),
    ],
    places: [
      { x: 360, y: 610, art: 'keep', w: 170, label: 'Next.js', at: [360, 770], crest: ['vercel', 'sable', 1], cat: [246, 600],
        note: t('The frontend where students vote', 'El frontend donde votan los estudiantes') },
      { x: 706, y: 800, label: 'Express', at: [706, 862], crest: ['express', 'ivory', 2], cat: [812, 734],
        note: t('Serverless functions: identity, roll, ballot and count', 'Funciones serverless: identidad, padrón, voto y escrutinio') },
      { x: 1588, y: 300, crest: ['key', 'azure', 0], cat: [1690, 262] },
      { x: 1594, y: 684, art: 'map-elephant', w: 272, label: 'PostgreSQL', at: [1594, 842], crest: ['postgresql', 'original', 3], cat: [1412, 640],
        note: t('Roll, anonymous ballots and the custodians’ chest', 'Padrón, votos anónimos y arca de los custodios') },
      { x: 1178, y: 974, art: 'map-lanterna', w: 60, crest: ['sun', 'vermilion', 1], cat: [1110, 930] },
      { x: 1790, y: 962, art: 'map-serpent', w: 206, label: 'Hic sunt dracones', latin: true, at: [1790, 1034],
        note: t('Double votes drown here: unique indexes and locks', 'Aquí se ahogan los votos dobles: índices únicos y bloqueos') },
    ],
    routes: [
      { a: [214, 950], b: [314, 778], bend: -.22, label: 'HTTPS' },
      { a: [444, 700], b: [640, 776], kind: 'road', bend: -.14, label: 'API' },
      { a: [446, 522], b: [1500, 306], bend: .07, label: t('MSAL · sign-in', 'MSAL · inicio de sesión'), at: [868, 432] },
      { a: [764, 740], b: [1540, 356], bend: -.05, label: t('JWKS · seal check', 'JWKS · cotejo del sello') },
      { a: [790, 792], b: [1446, 722], bend: .05, label: 'SQL · TLS', both: true },
      { a: [762, 864], b: [1140, 940], kind: 'air', bend: .16, label: 'OTLP', bird: [-96, -30] },
    ],
  }
}

function ufc(t) {
  return {
    name: 'ufc',
    title: ['Mappa Certaminum', 'UFC Picks', t('Predictions, scores and standings', 'Pronósticos, puntos y clasificación')],
    cartouche: [292, 196],
    key: [[null, t('Realms are platforms; towns are services', 'Reinos: plataformas · villas: servicios')],
      ['road', t('Road: a call inside one platform', 'Camino: llamada dentro de una plataforma')],
      ['sea', t('Sea lane: a call between platforms', 'Ruta: llamada entre plataformas')]],
    rose: [1090, 446, 54],
    sea: [[870, 532, 'Mare<br>Interretiale']],
    lands: [
      { x: 420, y: 640, rx: 332, ry: 250, seed: 9, rough: .23, tint: '#c3452b', name: 'Regnum Vercellæ', sub: 'Vercel', at: [472, 494],
        hills: [[196, 762, 60, 28], [624, 806, 56, 26], [664, 764, 46, 22]], trees: [[300, 866, 6], [612, 560, 4]] },
      { x: 176, y: 1012, rx: 128, ry: 76, seed: 31, rough: .18, tint: '#7a5a8c', name: 'Theatrum', sub: t('Fans', 'Aficionados'), at: [176, 1048],
        hills: [], trees: [[262, 1010, 3]] },
      { x: 640, y: 1012, rx: 172, ry: 78, seed: 27, rough: .18, tint: '#406bc4', name: 'Googlia', sub: 'Google · OpenID Connect', at: [580, 1040],
        hills: [], trees: [[790, 1030, 3]] },
      { x: 1250, y: 252, rx: 232, ry: 122, seed: 41, tint: '#d98c2a', name: 'Amazonia', sub: 'Amazon Web Services', at: [1148, 204],
        hills: [[1100, 318, 46, 22], [1430, 196, 48, 22]], trees: [[1196, 326, 3]] },
      { x: 1772, y: 328, rx: 182, ry: 168, seed: 17, tint: '#427952', name: 'Mons Atlas', sub: 'MongoDB Atlas', at: [1772, 174],
        note: t('Events, cards, picks and standings', 'Eventos, carteleras, pronósticos y tabla'), noteAt: [1772, 462],
        hills: [[1650, 426, 60, 40], [1890, 430, 56, 36]], trees: [] },
      { x: 1400, y: 690, rx: 242, ry: 160, seed: 3, tint: '#6d4f9c', name: 'Renderia', sub: 'Render', at: [1250, 618],
        hills: [[1300, 780, 52, 24], [1556, 772, 52, 24]], trees: [[1540, 636, 3]] },
      { x: 1572, y: 1000, rx: 262, ry: 92, seed: 19, rough: .18, tint: '#4b4b55', name: 'Githubia', sub: 'GitHub Actions', at: [1362, 1006],
        note: t('Calls the scrapers at their hour', 'Llama a los scrapers a su hora'), noteAt: [1362, 1068], hills: [], trees: [] },
      { x: 1876, y: 744, rx: 96, ry: 186, seed: 23, rough: .14, tint: '#8f6a43', name: 'Fontes', sub: t('The sources', 'Las fuentes'), at: [1872, 530],
        hills: [], trees: [] },
    ],
    pictures: [
      town(176, 988, .7, ['#c4412f', '#3f6fc2', '#e0b43c', '#a04a2d'], '#e0b43c'),
      scaled(1336, 292, 1.15, well(1336, 292)),
      beacon(744, 452, .9) + beacon(856, 352, .9) + beacon(1094, 300, .95),
      castle(1430, 724, '#009688'),
      gatehouse(718, 1000),
      belfry(1500, 1004, '#4b4b55'),
      town(1876, 636, .46) + town(1876, 752, .46, ['#3f6fc2', '#b4432c', '#5d6f8c', '#b4432c']) + town(1876, 868, .46),
    ],
    islets: [[744, 460, 34, 13, 4], [856, 360, 34, 13, 8]],
    places: [
      { x: 400, y: 624, art: 'gate', w: 134, label: 'Next.js', at: [400, 730], crest: ['vercel', 'sable', 1], cat: [504, 584],
        note: t('Picks, countdowns and leaderboards', 'Pronósticos, cuenta regresiva y clasificación') },
      { x: 1336, y: 292, label: 'S3', at: [1336, 318], crest: ['aws-s3', 'original', 0], cat: [1414, 236],
        note: t('Posters and portraits', 'Carteles y retratos') },
      { x: 856, y: 352, label: 'CloudFront', at: [856, 392], crest: ['aws-cloudfront', 'original', 2], cat: [906, 312],
        note: t('Images from the edge', 'Imágenes desde el borde') },
      { x: 1764, y: 334, art: 'map-atlas', w: 290, crest: ['mongodb', 'original', 1], cat: [1906, 250] },
      { x: 1430, y: 724, label: 'FastAPI', at: [1430, 750], crest: ['fastapi', 'original', 2], cat: [1528, 642],
        note: t('Scores picks and locks each bout as its section starts', 'Puntúa y cierra cada pelea cuando empieza su sección') },
      { x: 718, y: 1000, crest: ['quarterly', 'ivory', 3], cat: [796, 960] },
      { x: 1500, y: 1004, crest: ['githubactions', 'original', 0], cat: [1448, 926] },
      { x: 1712, y: 988, art: 'map-carrack', w: 128, label: 'Scrapy', at: [1806, 1062], crest: ['scrapy', 'original', 1], cat: [1882, 996] },
      { x: 1810, y: 1018, art: 'map-cog', w: 62 },
      { x: 880, y: 770, art: 'map-lionfish', w: 180, label: 'Hic sunt leones', latin: true, at: [880, 852],
        note: t('Scrapy’s net hauls the cards out of ESPN', 'La red de Scrapy saca las carteleras de ESPN') },
      { x: 1876, y: 636, label: 'ESPN', at: [1876, 660] },
      { x: 1876, y: 752, label: 'UFC', at: [1876, 776] },
      { x: 1876, y: 868, label: 'Wikipedia', at: [1876, 892] },
    ],
    routes: [
      { a: [210, 950], b: [326, 716], bend: -.22, label: 'HTTPS' },
      { a: [484, 600], b: [1336, 694], bend: -.06, label: t('API · JWT bearer', 'API · JWT bearer') },
      { a: [436, 742], b: [636, 944], bend: .14, label: 'OIDC' },
      { a: [780, 962], b: [1364, 772], bend: .08, label: t('Google token → own JWT', 'token de Google → JWT propio') },
      { a: [1508, 606], b: [1690, 448], bend: -.16, label: t('read · write', 'lectura · escritura'), both: true },
      { a: [470, 548], b: [1294, 280], bend: -.1, label: t('images', 'imágenes'), off: -24 },
      { a: [1520, 968], b: [1652, 984], kind: 'road', bend: -.3, label: 'cron', off: 18 },
      { a: [1772, 958], b: [1846, 884], bend: .3, label: 'ETL', both: true },
      { a: [1730, 934], b: [1772, 488], bend: .12, label: 'upsert', at: [1708, 712] },
      { a: [1690, 934], b: [1396, 330], bend: .2, label: t('posters · portraits', 'carteles · retratos'), at: [1640, 516] },
    ],
  }
}

const charts = { tee, ufc }

// ——— Drawing.
function ground(m, side) {
  const id = 'mp-' + m.name + '-' + side
  const x0 = side === 'left' ? 0 : 1000
  const ticks = Array.from({ length: 38 }, (_, i) => `M${n(58 + i * 49.7)} ${TOP}v11M${n(58 + i * 49.7)} ${FOOT - 11}v11`).join('')
  const frame = `<path d="M44 ${TOP}H1956V${FOOT}H44Z" fill="none" ${stroke(2.6)}/><path d="M57 ${TOP + 12}H1943V${FOOT - 12}H57Z" fill="none" ${stroke(1.1)}/>
    <path d="${ticks}" ${stroke(1.1)}/>`
  let halos = '', lands = '', decor = ''
  const all = [...m.lands, ...(m.islets || []).map(([x, y, rx, ry, seed]) => ({ x, y, rx, ry, seed, rough: .12, islet: true }))]
  for (const [i, land] of all.entries()) {
    const shape = smooth(coast(land))
    halos += [[30, 1, .2], [19, 1.2, .32], [9, 1.5, .48]].map(([g, w, o]) =>
      `<path d="${smooth(coast(land, g))}" fill="none" stroke="#4c6f74" stroke-width="${w}" opacity="${o}"/>`).join('')
    lands += `<path d="${shape}" fill="#e3cf9c" fill-opacity=".6" filter="url(#${id}-wash)"/>` +
      (land.tint ? `<clipPath id="${id}-${i}"><path d="${shape}"/></clipPath>
      <path d="${shape}" fill="none" stroke="${land.tint}" stroke-width="22" opacity=".26" clip-path="url(#${id}-${i})"/>` : '') +
      `<path d="${shape}" fill="none" ${stroke(land.islet ? 2 : 2.6)}/>`
    const rand = random(land.seed * 7)
    for (const [x, y, w, h] of land.hills || []) decor += hill(x, y, w, h)
    for (const [x, y, count] of land.trees || []) {
      for (let k = 0; k < count; k++) decor += tree(n(x + (rand() - .5) * count * 15), n(y + (rand() - .5) * 24), 9, rand)
    }
  }
  const rand = random(m.name.length * 101)
  let sea = ''
  for (let i = 0; i < 90; i++) {
    const x = 70 + rand() * 1860, y = TOP + 20 + rand() * (FOOT - TOP - 40)
    if (!all.some(l => ((x - l.x) / (l.rx * 1.32)) ** 2 + ((y - l.y) / (l.ry * 1.38)) ** 2 < 1)) sea += waves(n(x), n(y))
  }
  const [rx, ry, rr] = m.rose
  return `<svg class="mappa-ground" viewBox="${x0} 0 1000 ${H}" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <filter id="${id}-wash" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".011 .014" numOctaves="3" seed="${m.name.length}"/>
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.35"/>
        <feComposite in="SourceGraphic" operator="in"/>
      </filter>
      <clipPath id="${id}-frame"><path d="M57 ${TOP + 12}H1943V${FOOT - 12}H57Z"/></clipPath>
    </defs>
    <g clip-path="url(#${id}-frame)">${rhumbs(rx, ry)}${halos}${sea}${lands}${decor}
      ${m.routes.map(route).join('')}${m.pictures.join('')}${rose(rx, ry, rr)}${cartoucheFrame(m.cartouche)}
      ${m.key.map(([kind], i) => kind ? `<path d="M${KEY[0]} ${KEY[1] + i * KEY[2]}h56" fill="none" stroke-linecap="round" ${lane(kind)}/>` : '').join('')}</g>${frame}
  </svg>`
}
function cartoucheFrame([x, y]) {
  const w = 232, h = 86
  return `<path d="M${x - w} ${y - h}H${x + w}V${y + h}H${x - w}Z" fill="#f1e4c3" fill-opacity=".86" ${stroke(2.4)}/>
    <path d="M${x - w + 10} ${y - h + 10}H${x + w - 10}V${y + h - 10}H${x - w + 10}Z" fill="none" stroke="#8b2416" stroke-width="1.4"/>
    <path d="M${x - w} ${y - h + 28}q-28 -4 -24 -28q4 -20 24 -14M${x + w} ${y - h + 28}q28 -4 24 -28q-4 -20 -24 -14M${x - w} ${y + h - 28}q-28 4 -24 28q4 20 24 14M${x + w} ${y + h - 28}q28 4 24 28q-4 20 -24 14" fill="#d9c08a" ${stroke(2)}/>`
}

const pct = (v, total) => n(v / total * 1000) / 10
const spot = ([x, y], x0) => `left:${pct(x - x0, 1000)}%;top:${pct(y, H)}%`
function place(p, x0) {
  let html = ''
  if (p.art) html += `<img class="mappa-art" src="${asset(`art/${p.art}.webp`)}" alt="" draggable="false" style="${spot([p.x, p.y], x0)};width:${p.w / 10}%">`
  if (p.crest) html += `<img class="mappa-crest" src="${crest(...p.crest)}" alt="" draggable="false" style="${spot(p.cat, x0)}">`
  if (p.label) html += `<p class="mappa-place${p.latin ? ' latin' : ''}"${p.latin ? ' lang="la"' : ''} style="${spot(p.at, x0)}">${p.label}</p>`
  if (p.note) html += `<p class="mappa-note" style="${spot([p.at[0], p.at[1] + 30], x0)}">${p.note}</p>`
  return html
}

export function mapLeaf(key, side, t, summary = '') {
  const m = charts[key](t)
  const x0 = side === 'left' ? 0 : 1000
  const here = x => x >= x0 && x < x0 + 1000
  const items = []
  if (here(m.cartouche[0])) {
    const [x, y] = m.cartouche
    const [latin, name, sub] = m.title
    items.push(`<h2 class="mappa-title" lang="la" style="${spot([x, y - 34], x0)}">${latin}</h2>
      <p class="mappa-work" style="${spot([x, y + 18], x0)}">${name}</p>
      <p class="mappa-sub" style="${spot([x, y + 52], x0)}">${sub}</p>`)
  }
  if (here(KEY[0])) {
    m.key.forEach(([kind, words], i) => items.push(`<p class="mappa-key${kind ? '' : ' lead'}" style="left:${pct(KEY[0] + (kind ? 70 : 0) - x0, 1000)}%;top:${pct(KEY[1] + i * KEY[2], H)}%">${words}</p>`))
  }
  for (const land of m.lands) {
    if (!here(land.at[0])) continue
    items.push(`<p class="mappa-realm" lang="la" style="${spot(land.at, x0)}">${land.name}</p>
      <p class="mappa-realm-sub" style="${spot([land.at[0], land.at[1] + 30], x0)}">${land.sub}</p>`)
    if (land.note) items.push(`<p class="mappa-note" style="${spot(land.noteAt || [land.at[0], land.at[1] + 62], x0)}">${land.note}</p>`)
  }
  for (const [x, y, name] of m.sea) if (here(x)) items.push(`<p class="mappa-sea" lang="la" style="${spot([x, y], x0)}">${name}</p>`)
  for (const r of m.routes) {
    const [x, y] = r.at || middle(r)
    if (here(x)) items.push(`<p class="mappa-route" style="${spot([x, y], x0)}">${r.label}</p>`)
    if (r.bird && here(x + r.bird[0])) {
      items.push(`<img class="mappa-art bird" src="${asset('art/falcon.webp')}" alt="" draggable="false" style="${spot([x + r.bird[0], y + r.bird[1]], x0)};width:6.4%">`)
    }
  }
  for (const p of m.places) if (here(p.x)) items.push(place(p, x0))
  const label = summary ? ` aria-label="${summary}"` : ''
  return `<article class="mappa mappa-${key} mappa-${side}"${label}>${ground(m, side)}${items.join('')}</article>`
}

// For screen readers: the architecture in words, once per opening.
export function mapSummary(key, t) {
  return key === 'tee' ?
    t('Architecture of the TEE Voting System: students reach a Next.js frontend on Vercel over HTTPS. It calls Express serverless functions on Vercel. Microsoft Entra ID signs users in with MSAL, and the functions validate its tokens with JWKS. The functions store data in Supabase PostgreSQL over TLS and send telemetry to Grafana Cloud with OTLP.',
      'Arquitectura del TEE Voting System: los estudiantes llegan por HTTPS a un frontend en Next.js alojado en Vercel. El frontend llama a funciones serverless de Express en Vercel. Microsoft Entra ID autentica con MSAL y las funciones validan sus tokens con JWKS. Las funciones guardan los datos en PostgreSQL de Supabase por TLS y envían telemetría a Grafana Cloud con OTLP.') :
    t('Architecture of UFC Picks: fans use a Next.js frontend on Vercel. Google OpenID Connect signs them in, and a FastAPI service on Render exchanges the Google token for its own JWT, scores picks and reads and writes MongoDB Atlas. Images live in Amazon S3 behind CloudFront. GitHub Actions runs Scrapy on a schedule to collect cards, results and portraits from ESPN, UFC and Wikipedia into MongoDB Atlas and S3.',
      'Arquitectura de UFC Picks: los aficionados usan un frontend en Next.js alojado en Vercel. Google OpenID Connect los autentica, y un servicio FastAPI en Render cambia el token de Google por un JWT propio, puntúa los pronósticos y lee y escribe en MongoDB Atlas. Las imágenes están en Amazon S3 detrás de CloudFront. GitHub Actions ejecuta Scrapy con horario para traer carteleras, resultados y retratos de ESPN, UFC y Wikipedia a MongoDB Atlas y S3.')
}
