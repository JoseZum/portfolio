import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const errors = new WeakMap()
test.beforeEach(async ({ page }, info) => {
  // The phone suite reads what a phone without WebGL 2 gets: the flowing codex. phone3d.spec.js reads the lit book.
  if (info.project.name === 'phone') await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === 'webgl2' ? null : get.call(this, type, ...rest) }
  })
  const issues = []
  errors.set(page, issues)
  page.on('requestfailed', (req) => {
    if (req.resourceType() === 'script') issues.push([req.url(), req.failure()])
  })
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.url())
  })
})
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]))
const leaf = (page, id) => expect(page.locator('#book')).toHaveAttribute('data-chapter', id)

test('Illustrated index, keyboard, history and language', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#spread h1')).toHaveText('José Fabián Zumbado Ruiz')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.entry').first().click()
  await leaf(page, 'author')
  await expect(page.locator('.turn')).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await leaf(page, 'projects')
  await page.goBack()
  await leaf(page, 'author')
  await page.locator('button[lang=es]').click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await page.keyboard.press('Escape')
  await leaf(page, 'index')
  await expect(page.locator('.entry')).toHaveCount(6)
  await page.locator('a[href="#contact"]').click()
  await expect(page.locator('a[href^="mailto:"]')).toHaveText('josezumbru@gmail.com')
  await page.locator('.next').click()
  await leaf(page, 'index')
  await page.goto('/sources.html')
  await expect(page.locator('main')).toContainText('Wellcome Library, London')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('Author shields activate the three contact links with mouse or touch', async ({ page }, info) => {
  await page.goto('/#author')
  const urls = [
    'https://github.com/JoseZum/',
    'https://www.linkedin.com/in/jos%C3%A9-fabi%C3%A1n-zumbado-ruiz-4ba737368/',
    'mailto:josezumbru@gmail.com',
  ]
  // Intercept only after reader handlers run. Never open a mail client in tests.
  await page.evaluate(() => {
    window.activations = []
    window.addEventListener('click', event => {
      const a = event.target.closest('.shields a')
      if (!a || event.defaultPrevented) return
      window.activations.push(a.href)
      event.preventDefault()
    })
  })
  const links = page.locator('.author.layout-left .shields').getByRole('link')
  await expect(links).toHaveCount(3)
  for (const [i,label] of ['GitHub','LinkedIn','Email José Fabián'].entries()) {
    const link = links.nth(i)
    await expect(link).toHaveAccessibleName(label)
    await expect(link).toHaveAttribute('href',urls[i])
    if (info.project.name==='phone') await link.tap()
    else await link.click()
  }
  expect(await page.evaluate(()=>window.activations)).toEqual(urls)
  await page.locator('button[lang=es]').click()
  await expect(links.last()).toHaveAccessibleName('Escribile a José Fabián')
  await links.last().focus()
  await page.keyboard.press('Enter')
  expect(await page.evaluate(()=>window.activations)).toEqual([...urls,urls[2]])
})

test('Project deep links, order diagram and real transit calculations', async ({ page }) => {
  await page.goto('/#projects/album')
  await expect(page.locator('#detail h2')).toHaveText('Album Bot')
  for (const work of ['tee', 'ufc', 'bank', 'morpho', 'album']) {
    const entry = page.locator(`a[href="#projects/${work}"]`)
    await entry.click()
    await expect(page.locator('#detail a').first()).toHaveAttribute('href', /^https:\/\/github.com\//)
    if (work === 'tee' || work === 'ufc') {
      const title = work === 'tee' ? 'TEE Voting System' : 'UFC Picks'
      await expect(page.locator('.verso .project-plate h2')).toHaveText(title)
      await expect(page.locator('#detail h2')).toHaveText(title)
      await expect(page.locator(work === 'tee' ? '.election-market' : '.tourney-scene')).toBeInViewport()
      await page.locator('.election-return').click()
      await expect(page).toHaveURL(/#projects$/)
      await expect(page.locator('.works a[aria-current=true]')).toHaveAttribute('href','#projects/tee')
    } else {
      await expect(entry).toHaveAttribute('aria-current', 'true')
    }
  }
  // The two larger systems follow the list as charts, each reached from its own project too.
  const opening = slug => expect(page.locator('#book')).toHaveAttribute('data-opening', slug)
  await page.locator('a[href="#projects/ufc"]').click()
  await page.locator('#detail .map-link').click()
  await opening('projects-folio-5')
  await expect(page.locator('.mappa-ufc[aria-label]')).toHaveAttribute('aria-label', /FastAPI service on Render/)
  await expect(page.locator('.verso .project-plate h2')).toHaveText('UFC Picks')
  await expect(page.locator('.recto .mappa-ufc .mappa-place')).toHaveText(['Next.js', 'CloudFront', 'FastAPI', 'Scrapy', 'MongoDB'])
  await page.goBack()
  await page.locator('.next').click()
  await opening('projects-folio-3')
  await expect(page.locator('.verso .project-plate h2')).toHaveText('TEE Voting System')
  await expect(page.locator('.mappa-tee .mappa-place')).toContainText(['Next.js', 'Express', 'PostgreSQL'])
  await expect(page.locator('.mappa-tee img.mappa-crest')).toHaveCount(5)
  await page.locator('.next').click()
  await opening('projects-folio-5')
  await page.locator('.next').click()
  await leaf(page, 'systems')
  for (let i = 0; i < 5; i++) {
    await page.locator('[data-stage]').nth(i).click()
    await expect(page.locator('[data-stage]').nth(i)).toHaveAttribute('aria-pressed', 'true')
  }
  await expect(page.locator('#explanation')).toContainText('Superset')
  await page.keyboard.press('ArrowRight')
  await leaf(page, 'research')
  await page.locator('#radius').fill('25')
  await expect(page.locator('#reading')).toHaveText('6.25%')
  await page.locator('button[lang=es]').click()
  await expect(page.locator('#reading')).toHaveText('6,25%')
  await page.locator('button[lang=en]').click()
  await page.locator('#radius').press('ArrowRight')
  await expect(page.locator('#reading')).toHaveText('6.76%')
  await page.locator('#position').fill('160')
  await expect(page.locator('#reading')).toHaveText('0.00%')
  await page.locator('#play').click()
  await expect(page.locator('#play')).toHaveText('Pause')
  await expect(page.locator('#reading')).not.toHaveText('0.00%')
  await page.locator('#play').click()
  await expect(page.locator('#play')).toHaveText('Resume')
  await page.locator('.bookmark').click()
  await leaf(page, 'index')
})

test('Architecture fits a single leaf and each shield explains its route in both readings', async ({ page }) => {
  for (const [n, key] of [[3, 'tee'], [5, 'ufc']]) {
    await page.goto('/#projects-folio-' + n)
    const chart = page.locator('.recto .mappa-' + key)
    await expect(page.locator('.verso .mappa')).toHaveCount(0)
    await expect(chart.locator('.mappa-ground')).toHaveJSProperty('complete', true)
    await expect(chart.locator('.mappa-ground')).toBeVisible()
    await expect(chart.locator('.mappa-ground')).toHaveAttribute('src', 'art/coast-' + key + '.webp')
    await expect(chart.locator('.mappa-town')).toHaveCount(5)
    await expect(chart.locator('.mappa-cut[src="art/chart-rose.webp"]')).toHaveCount(1)
    await chart.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())))
    const lit = chart.locator('.mappa-roads [data-link][opacity="1"]')
    await expect(lit).toHaveCount(5)
    const routes = key === 'tee' ?
      [['next-express'], ['next-entra', 'express-entra'], ['express-postgres'], ['express-grafana'], ['express-postgres']] :
      [['next-api'], ['next-media'], ['api-atlas'], ['scraper-media','scraper-atlas'], ['api-atlas','scraper-atlas']]
    await expect(page.locator('.verso .election-return')).toHaveAttribute('href', '#projects/' + key)
    const places = chart.locator('button')
    await expect(places).toHaveCount(5)
    const hint = await chart.locator('.mappa-legend').innerText()
    for (let i = 0; i < 5; ++i) {
      await places.nth(i).click()
      await expect(chart.locator('[aria-pressed=true]')).toHaveCount(1)
      await expect(chart.locator('.mappa-legend')).not.toHaveText(hint)
      expect(await lit.evaluateAll(roads => roads.map(r => r.dataset.link))).toEqual(routes[i])
      expect(await places.nth(i).evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    }
    await page.locator('button[lang=es]').click()
    await expect(places.last()).toHaveAttribute('aria-pressed', 'true')
    await expect(chart.locator('.mappa-legend')).toContainText(key === 'tee' ? 'padrón' : 'carteleras')
    await page.locator('#transcribe').click()
    await expect(places.last()).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.next').click()
    await expect(chart).toHaveCount(0)
    await page.goBack()
    await expect(places.last()).toHaveAttribute('aria-pressed', 'true')
    await places.last().click()
    await expect(lit).toHaveCount(5)
    await expect(chart.locator('.mappa-legend')).toContainText('Elegí un escudo')
    await page.locator('button[lang=en]').click()
    await page.locator('.election-return').click()
    await expect(page).toHaveURL(new RegExp('#projects/' + key + '$'))
  }
})

test('The TEE plate preserves the facing page, the complete text and a way back', async ({ page }) => {
  await page.goto('/#projects')
  await page.locator('button[lang=es]').click()
  const detail = page.locator('.recto #detail')
  const facing = await detail.innerText()
  await page.locator('.works a[href="#projects/tee"]').click()
  await expect(page.locator('.verso .election-copy')).toHaveText(/^Sistema de votación electrónica/)
  await expect(detail).toHaveText(facing, { useInnerText: true })
  await page.locator('#transcribe').click()
  await expect(page.locator('.election-copy')).toHaveCSS('font-family', /Garamond/)
  await page.locator('button[lang=en]').click()
  await expect(page.locator('.election-copy')).toHaveText(/^Student voting system/)
  await page.locator('.election-return').click()
  await expect(page.locator('.works a')).toHaveCount(5)
  await page.goBack()
  await expect(page.locator('.election-market')).toBeVisible()
})

test('UFC opens with a bilingual, legible tally and keeps its three project links', async ({page}) => {
  await page.goto('/#projects/ufc')
  const plate = page.locator('.verso .tournament-plate')
  await expect(plate.locator('.score-label')).toHaveText(['Winner', 'Method', 'Round', 'Perfect pick'])
  await expect(plate.locator('.score-points')).toHaveText(['I', '+ I', '+ I', 'III'])
  await expect(page.locator('.recto #detail a:not(.map-link)')).toHaveCount(3)
  await expect(page.locator('.recto #detail .map-link')).toHaveCount(1)
  await page.locator('button[lang=es]').click()
  await expect(plate.locator('.score-label')).toHaveText(['Ganador', 'Método', 'Asalto', 'Acierto total'])
  await expect(plate.locator('.tourney-copy')).toHaveText(/^Aplicación/)
  await page.locator('#transcribe').click()
  await expect(plate.locator('.score-title')).toHaveCSS('font-family', /Garamond/)
  const fits = await plate.evaluate(async el => {
    await document.fonts.ready
    await Promise.all([...el.querySelectorAll('img')].map(i=>i.decode()))
    const node = s=>el.querySelector(s)
    return node('.tourney-copy').offsetTop+node('.tourney-copy').offsetHeight <= node('.score-scroll').offsetTop &&
      node('.score-table').offsetTop+node('.score-table').offsetHeight < node('.score-scroll').offsetTop+node('.score-scroll').offsetHeight
  })
  expect(fits).toBe(true)
})

test('ExoMamba links the three miniatures, the astrolabe and the light reading', async ({ page }, info) => {
  await page.goto('/#research')
  await leaf(page, 'research')
  await expect(page.locator('.exo-study h2')).toHaveText('ExoMamba')
  const story = page.getByRole('link', { name: 'Read story GitHub' })
  await expect(story).toHaveAttribute('href', 'https://github.com/JoseZum/ExoMamba')
  await expect(story).toHaveCSS('font-style', 'italic')
  const shield = story.getByRole('img', { name: 'GitHub' })
  await story.evaluate(link => {
    window.addEventListener('click', event => {
      if (link.contains(event.target) && !event.defaultPrevented) {
        event.preventDefault()
        link.dataset.activated = 'true'
      }
    }, { once: true })
  })
  if (info.project.name === 'phone') await shield.tap()
  else await shield.click()
  await expect(story).toHaveAttribute('data-activated', 'true')
  await expect(page.locator('.exo-panel')).toHaveCount(3)
  const dial = page.locator('#alidade')
  const needle = await dial.getAttribute('d')
  await page.locator('#radius').fill('40')
  await page.locator('#position').fill('0')
  await expect(page.locator('#reading')).toHaveText('16.00%')
  expect(Number(await page.locator('#sample').getAttribute('cy'))).toBeCloseTo(228)
  await expect(page.locator('#planet')).toHaveAttribute('cx', '195')
  await expect(dial).not.toHaveAttribute('d', needle)
  await page.locator('#position').fill('160')
  await expect(page.locator('#sample')).toHaveAttribute('cy', '74')
  await expect(page.locator('#reading')).toHaveText('0.00%')
  await page.locator('button[lang=es]').click()
  await expect(page.locator('#reading')).toHaveText('0,00%')
  await expect(page.locator('.exo-study a')).toHaveAccessibleName('Leer la historia GitHub')
  await page.locator('#transcribe').click()
  await expect(page.locator('.exo-study h2')).toHaveCSS('font-family', /Garamond/)
  expect(await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map(i => i.decode()))
    const before = (a, b) => {
      const upper = document.querySelector(a)
      return upper.offsetTop + upper.offsetHeight <= document.querySelector(b).offsetTop + 1
    }
    return before('.exo-subtitle', '.exo-watch') && before('.exo-account', '.exo-results') &&
      before('.exo-results', '.exo-study a') && before('.exo-panels', '.exo-roll')
  })).toBe(true)
})

test('ExoMamba turns to the illustrated comparison and back inside Research', async ({page}) => {
  await page.goto('/#research')
  await page.locator('.controls .next').click()
  await expect(page.locator('#book')).toHaveAttribute('data-opening','research-folio-3')
  await leaf(page,'research')
  await expect(page.locator('.exo-models h3')).toHaveText(['CNN · Local patterns','Mamba · Selective memory'])
  await expect(page.locator('.exo-atlas h2')).toHaveText('Anatomy of a transit')
  await expect(page.locator('.controls .next')).toHaveAttribute('href','#research-folio-5')
  for (const change of ['button[lang=es]', '#transcribe', 'button[lang=en]']) {
    await page.locator(change).click()
    expect(await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(img=>img.decode()))
      const node = selector => document.querySelector(selector)
      const bottom = el => el.offsetTop + el.offsetHeight
      return bottom(node('.model-cnn')) <= node('.models-divider').offsetTop + 1 &&
        bottom(node('.models-divider')) <= node('.model-mamba').offsetTop + 1 &&
        bottom(node('.plate-passage')) <= node('.atlas-caption').offsetTop + 1 &&
        bottom(node('.exo-atlas h2')) <= bottom(node('.atlas-scroll')) &&
        node('.exo-atlas h2').offsetHeight < node('.atlas-scroll').offsetHeight * .8
    })).toBe(true)
  }
  await page.locator('.previous').click()
  await expect(page.locator('.exo-watch')).toBeAttached()
})

test('ExoMamba follows four TESS curves through training, test and errors', async ({page}, info) => {
  await page.goto('/#research-folio-5')
  const dialog = page.locator('#field-notes')
  const close = () => dialog.locator('form button').click()
  await expect(page.locator('.trial tbody td:last-child')).toHaveText(['1,103','236','237'])
  await page.locator('.observations .gloss-link').click()
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('option')).toHaveCount(4)
  await expect(dialog.locator('.record-info')).toContainText('Sector 40')
  await expect(dialog.locator('a')).toHaveAttribute('href', /310002617.*lc\.fits$/)
  await dialog.locator('select').selectOption('1')
  await expect(dialog.locator('.record-info')).toContainText('Sector 24 · False positive')
  await dialog.locator('[data-window=focus]').click()
  const curve = dialog.locator('.light-plot path').last()
  const before = await curve.getAttribute('d')
  await dialog.locator('input').fill('1')
  await expect(curve).not.toHaveAttribute('d', before)
  await expect(dialog.locator('.units')).toContainText('1.00')
  await dialog.locator('input').press('ArrowRight')
  await expect(dialog.locator('.units')).toContainText('1.01')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(page.locator('#book')).toHaveAttribute('data-opening','research-folio-5')
  await page.locator('.trial .ink-aside').click()
  await expect(dialog.locator('table')).toContainText('131,393')
  await close()
  await page.locator('.controls .next').click()
  await expect(page.locator('.controls .next')).toHaveAttribute('href','#armorial')
  if (info.project.name === 'desktop') {
    // The three pieces of the handwritten formula must rotate together on the 3D sheet.
    await expect.poll(() => page.evaluate(() => {
      const ink = window.__codex?.open?.pages.verso.ops ?? []
      return ink.filter(op => op.k === 'text' && op.g?.m?.b < -.99).map(op => op.text).join(' ')
    })).toContain('Δ ≈ +0.201')
  }
  await page.locator('.results .gloss-link').click()
  await expect(dialog).toContainText('55/146')
  await close()
  await page.locator('.case').last().locator('button').click()
  await expect(dialog.locator('select')).toHaveValue('1')
  await expect(dialog.locator('[data-window=focus]')).toHaveAttribute('aria-pressed','true')
  await close()
  await page.locator('button[lang=es]').click()
  await page.locator('.mistakes .gloss-link').click()
  await expect(dialog).toContainText('210 estrellas')
  await close()
  await page.locator('.previous').click()
  await expect(page.locator('.observations h2')).toHaveText('Las observaciones')
})

test('Responsive page boundaries, legible text and local artwork', async ({ page }, testInfo) => {
  for (const width of testInfo.project.name === 'phone' ? [320, 390, 768] : [931, 1024, 1366, 1920]) {
    await page.setViewportSize({
      width,
      height: width >= 931 ? Math.max(680, Math.round((width * 9) / 16)) : 844,
    })
    await page.goto('/')
    for (const lang of ['en', 'es']) {
      await page.locator(`button[lang="${lang}"]`).click()
      for (const id of ['index', 'author', 'projects', 'systems', 'research', 'armorial', 'contact']) {
        await page.evaluate((id) => (location.hash = id), id)
        await leaf(page, id)
        const issues = await page.evaluate(async () => {
          await document.fonts.ready
          await Promise.all([...document.images].map((img) => img.decode()))
          const problems = []
          if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('overflow')
          const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect()
          if (rect('.panorama') && rect('.frontispiece p').bottom > rect('.panorama').top + 2)
            problems.push('tower')
          if (rect('.verso .text')) {
            const border = rect('.vine')
            const gap = border.top + border.height * 0.855 - rect('.verso .text > :last-child').bottom
            if (gap < -2) problems.push('vine ' + Math.round(gap))
            if (rect('#detail > :last-child').bottom > rect('.controls').top + 1) problems.push('foot')
          }
          return problems
        })
        expect.soft(issues, `${width} ${lang} ${id}`).toEqual([])
      }
    }
  }
})

test('Desktop turns can be interrupted and a mobile swipe goes forward', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'phone') {
    await page.goto('/#author')
    await page.evaluate(() => {
      const area = document.querySelector('#spread')
      for (const [name, x] of [
        ['touchstart', 315],
        ['touchend', 55],
      ]) {
        const event = new Event(name)
        const points = [{ clientX: x, clientY: 250 }]
        Object.assign(event, { touches: points, changedTouches: points })
        area.dispatchEvent(event)
      }
    })
    await leaf(page, 'projects')
    return
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  // Wait for an actual first leaf before checking interruptions mid-turn.
  await page.waitForFunction(() => !window.__codex || document.documentElement.classList.contains('gl'))
  await page.keyboard.press('ArrowRight')
  // The flat codex slices the leaf into strips; the lit book marks the turn on <html>.
  await expect(page.locator('.turn, html[data-turn]')).toHaveCount(1)
  await page.keyboard.press('ArrowRight')
  await leaf(page, 'projects')
  await page.keyboard.press('ArrowLeft')
  await leaf(page, 'author')
  await expect(page.locator('.turn')).toHaveCount(0)
  await expect(page.locator('.leaf')).toHaveCount(2)
  await page.waitForFunction(() => !window.__codex ||
    (window.__codex.open?.chapter === 1 && !window.__codex.turn))
  await expect(page.locator('html[data-turn]')).toHaveCount(0)
})

test('Accessible controls and reading order', async ({ page }) => {
  for (const id of ['index', 'author', 'projects', 'systems', 'research', 'armorial', 'contact']) {
    await page.goto('/#' + id)
    await leaf(page, id)
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect
      .soft(
        result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        id,
      )
      .toEqual([])
  }
})

test('An unavailable reader still exposes the original portfolio', async ({ page }) => {
  await page.route('**/reader.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }))
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Software' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Email' })).toHaveAttribute('href', /^mailto:/)
})

test('Early navigation and transcription preserve the requested project', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('ArrowRight')
  await leaf(page, 'author')
  await page.goto('/#projects/album')
  await page.locator('#transcribe').click()
  await expect(page.locator('#book')).toHaveAttribute('data-reading', 'plain')
  await expect(page.locator('#detail h2')).toHaveCSS('font-family', /Garamond/)
  await page.reload()
  await expect(page.locator('#detail h2')).toHaveText('Album Bot')
  await expect(page.locator('#transcribe')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#transcribe').click()
  await expect(page.locator('#detail h2')).toHaveCSS('font-family', /Textura/)
  // WebKit can resolve the prior font set's ready promise before the next layout.
  await expect.poll(() => page.evaluate(() =>
    [...document.fonts]
      .filter(f => ['Textura', 'Cursiva'].includes(f.family) && f.status === 'loaded')
      .map(f => f.family).sort()
  )).toEqual(['Cursiva', 'Textura'])
})

test('Next turns the leaf at once, even when the system asks for reduced motion', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'The mobile reader uses flowing pages')
  // The project runs with reducedMotion: 'reduce', as Windows does when its animations are off.
  await page.goto('/')
  await page.waitForFunction(() => window.__codex?.open && document.documentElement.classList.contains('gl'))
  await page.locator('#tools .next').click()
  await expect(page.locator('html[data-turn="forward"]')).toHaveCount(1, { timeout: 1000 })
  await leaf(page, 'author')
  await page.waitForFunction(() => window.__codex.open?.chapter === 1 && !window.__codex.turn)
})

test('The mesh follows a drag, springs back, then turns and survives a narrow viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'The mobile reader uses flowing pages')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.waitForFunction(() => document.documentElement.classList.contains('gl'))
  const drag = async (x) => {
    await page.mouse.move(1330, 720)
    await page.mouse.down()
    await page.mouse.move(x, 535)
    await page.waitForFunction(x => window.__codex.turn?.mode === 'drag' &&
      Math.abs(window.__codex.sheets.right.M[0] - (x - innerWidth/2)) < 80, x)
    // The ribbon must clear the fold while held, even before the mouse is released.
    if (x < 720) await page.waitForFunction(() => window.__codex.ribbonPull === 1)
    else await page.waitForFunction(() => window.__codex.ribbonPull > .1)
    await page.waitForTimeout(145)
    await page.mouse.up()
    await page.waitForFunction(() => !window.__codex.turn && window.__codex.ribbonPull === 0)
  }
  await drag(1050)
  await leaf(page, 'index')
  await drag(480)
  await leaf(page, 'author')
  await page.waitForFunction(() => window.__codex.open?.chapter === 1)
  expect(await page.evaluate(() => window.__codex.gl.getError())).toBe(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.desk-gl')).toBeHidden()
  await page.locator('#transcribe').click()
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(page.locator('.desk-gl')).toBeVisible()
  await expect(page.locator('#book')).toHaveAttribute('data-reading', 'plain')
  await leaf(page, 'author')
})
