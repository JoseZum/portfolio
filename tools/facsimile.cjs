// A separate, pixel-preserving proof. The entire uploaded PNG (including the
// binding, blank writing area and original lettering) stays in its own file.
const fs = require('node:fs')
const [source,out] = process.argv.slice(2)
const png = fs.readFileSync(source)
if(png.toString('ascii',1,4)!=='PNG')throw Error('Provide the original PNG spread')
fs.writeFileSync(out,`<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ex Libris · José Fabián Zumbado Ruiz · Facsímil</title>
<style>
  body { margin:0; background:#140b07 }
  button { width:100%; height:100svh; display:grid; place-items:center; padding:0; border:0; background:none; cursor:zoom-in }
  img { display:block; width:min(100vw,150svh); height:auto }
  button:focus-visible { outline:2px solid #caa45c; outline-offset:-4px }
  button[aria-pressed=true] { width:max-content; height:max-content; cursor:zoom-out }
  button[aria-pressed=true] img { width:max(200vw,150svh) }
</style>
<button type="button" aria-label="Ampliar la imagen" aria-pressed="false">
<img alt="Ex Libris de José Fabián Zumbado Ruiz. A la izquierda, un escriba bajo las estrellas y dos conejos junto al escudo. A la derecha, una inicial habitada y diagramas astronómicos." width="1536" height="1024" src="data:image/png;base64,${png.toString('base64')}">
</button>
<script>
const control=document.querySelector('button'), plate=document.querySelector('img')
function view(zoom,x=.25,y=.5){
  control.setAttribute('aria-pressed',String(zoom))
  control.setAttribute('aria-label',zoom?'Ver el libro completo':'Ampliar la imagen')
  scrollTo(zoom?x*plate.width-innerWidth/2:0,zoom?y*plate.height-innerHeight/2:0)
}
control.onclick=e=>{
  const b=plate.getBoundingClientRect()
  if(control.getAttribute('aria-pressed')==='true') view(false)
  else if(e.detail) view(true,(e.clientX-b.x)/b.width,(e.clientY-b.y)/b.height)
  else view(true)
}
onkeydown=e=>{
  if(e.key==='Escape') view(false)
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault()
    view(true,e.key==='ArrowLeft' ? .25 : .75)
  }
}
</script>
</html>`)
