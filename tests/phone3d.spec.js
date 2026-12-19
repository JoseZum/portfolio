import { test, expect } from '@playwright/test'

// Touches in the page's own pixels: the phone lays out the 1000-pixel desk, wider than its screen.
const touch = (page, strokes) => page.evaluate(async (strokes) => {
  const W = innerWidth, H = innerHeight
  const fire = (type, id, [x, y], target) => target.dispatchEvent(new PointerEvent(type, {
    pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x * W, clientY: y * H, bubbles: true, cancelable: true, button: 0 }))
  const targets = strokes.map(([[x, y]]) => document.elementFromPoint(x * W, y * H) || document.body)
  strokes.forEach((s, i) => fire('pointerdown', i + 1, s[0], targets[i]))
  for (let k = 1; k <= 8; k++) {
    strokes.forEach((s, i) => fire('pointermove', i + 1, [s[0][0] + (s[1][0] - s[0][0]) * k / 8, s[0][1] + (s[1][1] - s[0][1]) * k / 8], targets[i]))
    await new Promise((r) => setTimeout(r, 16))
  }
  strokes.forEach((s, i) => fire('pointerup', i + 1, s[1], targets[i]))
}, strokes)
const tap = [[[0.5, 0.45], [0.5, 0.45]]]
const camera = (page) => page.evaluate(() => {
  const { view, leafFit, leafView } = window.__codex
  return { mode: leafView.mode, side: leafView.side, zoom: +(view.tzoom / leafFit.zoom).toFixed(3), x: Math.sign(Math.round(view.tfocus[0])) }
})
// The camera has taken up the framing its mode asks for, and stopped there.
const still = (page, chapter = null) => page.waitForFunction((chapter) => {
  const { view, turn, leafFit, leafView, open } = window.__codex
  // Two consecutive right leaves share a camera pose while the destination is still painting.
  if (chapter !== null && open?.chapter !== chapter) return false
  const whole = leafView.mode === 'whole' || innerHeight < innerWidth
  const aimed = leafView.mode === 'free' || (view.tzoom === (whole ? 1 : leafFit.zoom) && view.tfocus[0] === (whole ? 0 : leafView.side * leafFit.x))
  return leafFit.zoom > 0 && aimed && !turn && Math.abs(view.zoom - view.tzoom) < 0.002 && Math.hypot(view.focus[0] - view.tfocus[0], view.focus[1] - view.tfocus[1]) < 0.5
}, chapter)
const opening = (page, slug) => expect(page.locator('#book')).toHaveAttribute('data-opening', slug)

test('A phone reads the lit book one leaf at a time, by swipe, tap, pinch and link', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#projects-folio-3')
  await page.waitForFunction(() => document.documentElement.classList.contains('gl'))
  expect(await page.evaluate(() => document.documentElement.hasAttribute('data-phone') && innerWidth > 930)).toBe(true)
  await still(page)
  expect(await camera(page)).toEqual({ mode: 'leaf', side: -1, zoom: 1, x: -1 })
  const width = await page.evaluate(() => innerWidth)
  expect((await page.locator('#spread > .leaf').first().boundingBox()).width).toBeGreaterThan(width * 0.85)

  // A swipe moves to the facing leaf, the next one turns the page and frames its first leaf.
  await touch(page, [[[0.7, 0.5], [0.25, 0.5]]])
  await still(page)
  expect(await camera(page)).toMatchObject({ mode: 'leaf', side: 1, x: 1 })
  await opening(page, 'projects-folio-3')
  await touch(page, [[[0.6, 0.5], [0.15, 0.5]]])
  await opening(page, 'projects-folio-5')
  await still(page)
  expect(await camera(page)).toMatchObject({ side: -1, x: -1 })
  // Back from a first leaf: the previous opening, from its last leaf.
  await touch(page, [[[0.3, 0.5], [0.8, 0.5]]])
  await opening(page, 'projects-folio-3')
  await still(page)
  expect(await camera(page)).toMatchObject({ side: 1, x: 1 })

  // A double tap shows the whole opening; two fingers lean in toward the spot between them.
  await touch(page, tap)
  await touch(page, tap)
  await still(page)
  expect(await camera(page)).toMatchObject({ mode: 'whole', x: 0 })
  await touch(page, [[[0.45, 0.5], [0.2, 0.4]], [[0.55, 0.5], [0.8, 0.6]]])
  const close = await camera(page)
  expect(close.mode).toBe('free')
  expect(close.zoom).toBeLessThan(0.5)
  expect(await page.evaluate(() => window.__codex.view.focus.every((v) => Math.abs(v) < 2))).toBe(true)
  await touch(page, tap)
  await touch(page, tap)
  await still(page)
  expect((await camera(page)).mode).toBe('leaf')

  // The painted page's links are live: its HTML lies projected over it.
  if ((await camera(page)).side < 0) {
    await touch(page, [[[0.7, 0.5], [0.25, 0.5]]])
    await still(page)
  }
  await page.locator('#tools .next').tap()
  await opening(page, 'projects-folio-5')

  // Held sideways, the phone shows the whole opening.
  await page.setViewportSize({ width: 915, height: 412 })
  await page.waitForFunction(() => window.__codex.view.tzoom === 1 && window.__codex.view.tfocus.every((v) => v === 0))
  expect(errors).toEqual([])
})

test('Edge swipes, interrupted touches and links stay on the requested leaf', async ({ page }) => {
  await page.goto('/#projects')
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-lit'))
  const cdp = await page.context().newCDPSession(page)
  const [w, h] = await page.evaluate(() => [innerWidth, innerHeight])
  const point = (x,y,id=1) => ({ x: x*w, y: y*h, id })
  const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints})
  const swipe = async (from,to) => {
    await send('touchStart', point(from,.5))
    for (let i=1; i<=6; i++) await send('touchMove', point(from+(to-from)*i/6,.5))
    await send('touchEnd')
  }
  await swipe(.7,.2)
  await still(page)
  expect((await camera(page)).side).toBe(1)
  await swipe(.93,.35)
  await opening(page,'projects-folio-3')
  await still(page)
  await swipe(.08,.65)
  await opening(page,'projects')
  await still(page)
  expect((await camera(page)).side).toBe(1)
  await send('touchStart', point(.9,.5))
  await send('touchMove', point(.65,.5))
  await send('touchCancel')
  await swipe(.28,.8)
  await still(page)
  expect((await camera(page)).side).toBe(-1)
  await page.locator('.works a[href="#projects/album"]').tap()
  await expect(page.locator('#detail h2')).toHaveText('Album Bot')
  await still(page)
  expect((await camera(page)).side).toBe(1)
  await page.evaluate(() => { location.hash = 'contents' })
  await opening(page,'index')
  await still(page)
  expect((await camera(page)).side).toBe(1)
  await send('touchStart',point(.28,.47),point(.91,.52,2))
  await send('touchMove',point(.06,.44),point(.98,.56,2))
  await send('touchEnd')
  await still(page)
  expect((await camera(page)).mode).toBe('free')
  await swipe(.9,.22)
  await page.setViewportSize({ width:412, height:831 })
  await still(page)
  await opening(page,'index')
  expect((await camera(page)).mode).toBe('free')
  expect(await page.evaluate(() => [scrollX,scrollY,window.__codex.gl.getError()])).toEqual([0,0,0])
})

test('The map link frames the chart directly and shields do not turn the page', async ({ page }) => {
  await page.goto('/#projects/ufc')
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-lit'))
  await touch(page, [[[.85,.5],[.22,.5]]])
  await still(page)
  await page.locator('#detail .map-link').tap()
  await opening(page, 'projects-folio-5')
  await still(page, 4)
  expect((await camera(page)).side).toBe(1)
  await page.locator('.mappa-station .mappa-crest').last().tap()
  await expect(page.locator('.mappa-legend')).toContainText('standings')
  await page.locator('.mappa-station .mappa-town').last().tap()
  await expect(page.locator('.mappa-legend')).toContainText('Select a shield')
  expect((await camera(page)).side).toBe(1)
  await touch(page, [[[.26,.49],[.78,.49]]])
  await still(page)
  await page.locator('.election-return').tap()
  await opening(page, 'projects')
  await still(page, 2)
  expect((await camera(page)).side).toBe(1)
  await expect(page.locator('#detail h2')).toHaveText('UFC Picks')
})

test('?flat keeps the flowing codex on a phone', async ({ page }) => {
  await page.goto('/?flat#projects')
  await expect(page.locator('#book')).toHaveAttribute('data-chapter', 'projects')
  expect(await page.evaluate(() => [document.documentElement.hasAttribute('data-phone'), innerWidth])).toEqual([false, 412])
  await page.waitForTimeout(500)
  await expect(page.locator('html')).not.toHaveClass(/gl/)
})
