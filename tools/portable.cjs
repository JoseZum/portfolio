// node tools/portable.cjs ../Entrega/Medieval.html
// No bundler or server required. Keep module scopes, stylesheet and pictures identical to HTTP.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const mime = { woff2: 'font/woff2', webp: 'image/webp', mp3: 'audio/mpeg', txt: 'text/plain;charset=utf-8' }
const packed = {}
for (const folder of ['art', 'fonts']) {
  for (const f of fs.readdirSync(path.join(root, folder)).sort()) {
    const type = mime[path.extname(f).slice(1)]
    if (!type) continue
    const file = folder + '/' + f
    packed[file] = [type, fs.readFileSync(path.join(root, file)).toString('base64')]
  }
}
const modules = {}
function include(name) {
  if (modules[name]) return
  const source = read(name)
  for (const [, dep] of source.matchAll(/from ['"]\.\/([\w.-]+\.js)['"]/g)) include(dep)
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
  for (const [name, [type, base64]] of Object.entries(files)) {
    const data = atob(base64)
    const buf = new Uint8Array(data.length)
    for (let i = 0; i < buf.length; i++) buf[i] = data.charCodeAt(i)
    urls[name] = blob(buf, type) + '#' + name
  }
  const resolve = (text) => text.replace(/(?:art|fonts)\/[\w.-]+|codex\.css/g, (key) => urls[key] || key)
  urls['codex.css'] = blob(resolve(css), 'text/css')
  urls['sources.html'] = blob(resolve(credits), 'text/html;charset=utf-8')
  const style = document.createElement('style')
  style.textContent = resolve(css)
  document.head.append(style)
  const icon = document.createElement('link')
  icon.rel = 'icon'
  icon.href = urls['art/eclipse.webp']
  document.head.append(icon)
  const js = {}
  for (const [name, code] of Object.entries(sources)) {
    const local = code.replace(/from ['"]\.\/([\w.-]+\.js)['"]/g, (_, dep) => "from '" + js[dep] + "'")
    js[name] = blob(local, 'text/javascript')
  }
  return import(js['reader.js'])
}
const values = JSON.stringify([packed, modules, read('codex.css'), credits]).replaceAll('<', '\\u003c')
const result = read('index.html')
  .replace(/<link [^>]+>/g, '')
  .replace(/<script type="module".+<\/script>/, () => '<script type="module">(' + unpack + ')(...' + values + ')</script>')
  .replace(/<p>Open the codex[\s\S]+?<a href="https:\/\/github.com\/JoseZum"/,
    '<p>Enable JavaScript to read the codex.</p><a href="https://github.com/JoseZum"')
const studio = process.argv.includes('--studio')
const outfile = process.argv.slice(2).find(arg => arg !== '--studio')
const out = path.resolve(outfile || (studio ? '../Entrega/Medieval-Editor.html' : '../Entrega/Medieval.html'))
const encode = data => JSON.stringify(data).replaceAll('<','\\u003c')
const editor = () => read('tools/studio.html')
  .replace('/*STYLE*/', () => read('tools/studio.css'))
  .replace('/*CODE*/', () => read('tools/studio.js') + '\n' + read('tools/organize.js'))
  .replace('/*PROJECT*/', () => encode({id:'codex-v3',changes:{},extras:[],images:{}}))
  .replace('/*BOOK*/', () => encode(result))
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, studio ? editor() : result)
console.log(out, fs.statSync(out).size, 'bytes')
