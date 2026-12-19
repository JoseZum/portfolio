// node tools/portable.cjs ../Entrega/Medieval.html
// No bundler or server required. Keep module scopes, stylesheet and pictures identical to HTTP.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const mime = { woff2: 'font/woff2', webp: 'image/webp', mp3: 'audio/mpeg', txt: 'text/plain;charset=utf-8' }
const packed = {}
const stylesheet = read('codex.css')
const studio = process.argv.includes('--studio')
const option = process.argv.find(arg => arg.startsWith('--front='))
const front = option ? option.slice(8) : studio ? 'classic' : 'manuscript'
if (!['classic','copy','manuscript'].includes(front)) throw Error('Unknown frontispiece')
for (const folder of ['art', 'fonts', 'art/opening']) {
  for (const f of fs.readdirSync(path.join(root, folder)).sort()) {
    if (!studio && folder==='art/opening' && f!=='rete.webp' &&
        (front==='classic' || f.startsWith('copy-') !== (front==='copy'))) continue
    const type = mime[path.extname(f).slice(1)]
    if (!type) continue
    const file = folder + '/' + f
    if (folder==='fonts' && type==='font/woff2' && !stylesheet.includes(file)) continue
    packed[file] = [type, fs.readFileSync(path.join(root, file)).toString('base64')]
  }
}
const modules = {}
function include(name) {
  if (modules[name]) return
  const source = read(name)
  // Static imports and the import('./…') of data that the reader loads after it starts.
  for (const [, dep] of source.matchAll(/(?:from |import\()['"]\.\/([\w.-]+\.js)['"]/g)) include(dep)
  modules[name] = source
}
include('reader.js')
const credits = read('sources.html')
  .replace(/href="\.\/#(?:index|contact)"/g, 'href="#" onclick="window.close();return false"')
  .replace('Return to the first leaf', 'Close credits').replace('← Codex', '← Close credits')

// Executed by the browser. A fragment retains the picture name for the material classifier.
function unpack(files, sources, css, credits) {
  const urls = (globalThis.codexResources = {})
  const blob = (body, type) => URL.createObjectURL(new Blob([body], { type }))
  // Decode pictures on first use. In particular a phone doesn't need the 3D desk.
  function decode(base64) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(base64)
    const data = atob(base64)
    const buf = new Uint8Array(data.length)
    for (let i = 0; i < buf.length; i++) buf[i] = data.charCodeAt(i)
    return buf
  }
  const lazy = (name, make) => Object.defineProperty(urls,name,{
    enumerable:true, configurable:true,
    get() {
      const value = make()
      Object.defineProperty(urls,name,{value,enumerable:true})
      return value
    }
  })
  for (const name of Object.keys(files)) lazy(name,() => {
    const [type, base64] = files[name]
    const url = blob(decode(base64),type)+'#'+name
    delete files[name]
    return url
  })
  const resolve = (text) => text.replace(/(?:art|fonts)\/[\w.-]+|codex\.css/g, (key) => urls[key] || key)
  const sheet = resolve(css)
  urls['codex.css'] = blob(sheet, 'text/css')
  lazy('sources.html',() => blob(resolve(credits), 'text/html;charset=utf-8'))
  const style = document.createElement('style')
  style.textContent = sheet
  document.head.append(style)
  const icon = document.createElement('link')
  icon.rel = 'icon'
  icon.href = urls['art/eclipse.webp']
  document.head.append(icon)
  const js = {}
  for (const [name, code] of Object.entries(sources)) {
    const local = code.replace(/(from |import\()['"]\.\/([\w.-]+\.js)['"]/g, (_, how, dep) => how + "'" + js[dep] + "'")
    js[name] = blob(local, 'text/javascript')
  }
  return import(js['reader.js'])
}
const values = JSON.stringify([packed, modules, stylesheet, credits]).replaceAll('<', '\\u003c')
const result = read('index.html')
  .replace('<html lang="en">','<html lang="en" data-packed data-front="'+front+'"'+(process.argv.includes('--atlas')?' data-atlas':'')+'>')
  .replace(/<link [^>]+>/g, '')
  .replace(/<script type="module".+<\/script>/, () => '<script type="module">(' + unpack + ')(...' + values + ')</script>')
  .replace(/<p>Open the codex[\s\S]+?<a href="https:\/\/github.com\/JoseZum"/,
    '<p>Enable JavaScript to read the codex.</p><a href="https://github.com/JoseZum"')
const outfile = process.argv.slice(2).find(arg => !arg.startsWith('--'))
const out = path.resolve(outfile || (studio ? '../Entrega/Medieval-Editor.html' : '../Entrega/Medieval.html'))
const encode = data => JSON.stringify(data).replaceAll('<','\\u003c')
// A score is opt-in and local. Keep its payload separate so an Export site
// download can omit it without reading, copying or rewriting individual tracks.
const music = process.argv.find(arg=>arg.startsWith('--music='))
function addMusic(html) {
  if (!music) return html
  const manifest = path.resolve(music.slice(8))
  const tracks = JSON.parse(fs.readFileSync(manifest,'utf8')).map(({file,title,game})=>{
    const bytes = fs.readFileSync(path.join(path.dirname(manifest),file))
    if (!bytes.length || !file.endsWith('.mp3')) throw Error('Invalid audio file: '+file)
    const relative = path.relative(path.dirname(out),path.join(path.dirname(manifest),file))
    const fallback = path.isAbsolute(relative) ? null : relative.split(path.sep).map(encodeURIComponent).join('/')
    return {title,game,fallback,mp3:bytes.toString('base64')}
  })
  if (!tracks.length) throw Error('Empty playlist')
  return html.replace('</body>',()=>'<script type="application/json" id="codex-score">'+encode(tracks)+'</script></body>')
}
// Base faces are already in the book. Extra files dropped in fonts/ are an editor library.
function extraFonts() {
  const base = /^(aboensis|cinzel|eb-garamond|fell-italic|im-fell-english|missaali|unifrakturmaguntia)\.woff2$/
  const fonts = {}
  const folder = process.argv.find(arg=>arg.startsWith('--fonts='))
  const dir = folder ? path.resolve(folder.slice(8)) : path.join(root,'fonts')
  for (const file of fs.readdirSync(dir).sort()) {
    const ext = file.match(/\.(ttf|otf|woff2?)$/i)?.[1]
    if (!ext || base.test(file)) continue
    const bytes = fs.readFileSync(path.join(dir,file))
    const key = 'type-'+require('node:crypto').createHash('sha256').update(bytes).digest('hex')
    const name = path.parse(file).name
    const notice = path.join(dir,name+'-LICENSE.txt')
    fonts[key] = {name,src:'data:font/'+ext.toLowerCase()+';base64,'+bytes.toString('base64')}
    if (fs.existsSync(notice)) fonts[key].license = fs.readFileSync(notice,'utf8')
  }
  return fonts
}
const editor = () => read('tools/studio.html')
  .replace('/*STYLE*/', () => read('tools/studio.css'))
  .replace('/*CODE*/', () => ['studio','organize','retouch','library','shields','fonts'].map(name=>read('tools/'+name+'.js')).join('\n'))
  .replace('/*PROJECT*/', () => encode({id:'codex-v3',front,changes:{},extras:[],images:{},fonts:extraFonts()}))
  .replace('/*BOOK*/', () => encode(addMusic(result)))
fs.mkdirSync(path.dirname(out), { recursive: true })
if (music && (out === root || out.startsWith(root+path.sep))) throw Error('Save the private music copy outside the repository.')
fs.writeFileSync(out, studio ? editor() : addMusic(result))
console.log(out, fs.statSync(out).size, 'bytes')
