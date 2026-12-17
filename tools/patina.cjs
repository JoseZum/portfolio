// node tools/patina.cjs ../Medieval-Assets/Pergaminos [--fetch]
// Offline preparation only. The book needs just one small transparent WebP.
const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require('sharp')
const folder = path.resolve(process.argv[2] || '../Medieval-Assets/Pergaminos')
const side = 448
const clamp = n => Math.min(1,Math.max(0,n))
const smooth = n => clamp(n)**2*(3-2*clamp(n))

// Cleveland Museum of Art open access. Coordinates in the museum's web
// previews, sampled from the corresponding print-size reproductions.
const recto = ['1964.40.329.a',648,900]
const verso = ['1964.40.329.b',615,900]
const summa = ['1954.1',566,900]
const psalter = ['1951.447.a',713,893]
const missal = ['1949.204.b',611,900]
const plates = [
  // Broad variations in skin colour, then individual ochre deposits.
  [recto,303,52,605,411],
  [recto,318,409,600,834],
  [summa,33,43,127,324],
  [psalter,273,766,687,872],
  [verso,49,462,184,636],
  [verso,446,605,574,810],
  [recto,481,314,615,536],
  [summa,345,714,545,811],
  // Handling and tide lines. Keep the shape of the rubbed corners.
  [summa,154,716,548,873],
  [psalter,12,769,332,872],
  [missal,519,569,592,815],
  [recto,407,143,614,378],
  [summa,356,798,547,872],
  [summa,223,748,421,866],
  [missal,524,700,594,862],
  [psalter,565,655,695,871],
]

async function isolate([art,x0,y0,x1,y1],i) {
  const [id,w,h] = art
  const original = sharp(path.join(folder,id+'.jpg'))
  const {width,height} = await original.metadata()
  const data = await original.extract({
    left:Math.round(x0*width/w), top:Math.round(y0*height/h),
    width:Math.round((x1-x0)*width/w),height:Math.round((y1-y0)*height/h),
  }).resize(side,side,{fit:'fill'}).removeAlpha().toColourspace('srgb').blur(1.15).raw().toBuffer()
  const amber = i<8
  const density = new Float32Array(side*side)
  for (let j=0;j<density.length;j++) {
    const [r,g,b] = data.subarray(3*j,3*j+3)
    density[j] = 255-(.25*r+.55*g+.2*b) + (amber ? .48*(r-b) : 0)
  }
  const sorted = density.slice().sort()
  const percentile = f => sorted[Math.floor(f*sorted.length)]
  const low = percentile(i<4 ? .025 : .32)
  const range = Math.max(15,percentile(.993)-low)
  const pixels = Buffer.alloc(side*side*4)
  for (let j=0;j<density.length;j++) {
    const x = (j%side+.5)/side, y = (Math.floor(j/side)+.5)/side
    const d = clamp((density[j]-low)/range)
    // Remove the support, tapering through the local grain to avoid a cut edge.
    const edge = Math.min(x,y,1-x,1-y)
    const fade = smooth((edge-.012)/(.31-.18*d)) * smooth((.625-Math.hypot(x-.5,y-.5))/.25)
    const weight = i<4 ? .12+.85*d : Math.pow(d,1.18)
    const color = amber ? [253-70*d,202-85*d,62-40*d] : [91-67*d,70-53*d,51-40*d]
    for (let k=0;k<3;k++) pixels[4*j+k] = Math.round(color[k])
    pixels[4*j+3] = Math.round(63*weight*fade)*4
  }
  return {input:pixels,raw:{width:side,height:side,channels:4},left:i%4*side,top:Math.floor(i/4)*side}
}

async function build() {
  if (process.argv.includes('--fetch')) {
    await fs.mkdir(folder,{recursive:true})
    for (const [id] of new Set(plates.map(([art])=>art))) {
      const r = await fetch('https://openaccess-cdn.clevelandart.org/'+id+'/'+id+'_print.jpg')
      if (!r.ok) throw Error(id+' '+r.status)
      await fs.writeFile(path.join(folder,id+'.jpg'),Buffer.from(await r.arrayBuffer()))
    }
  }
  const info = await sharp({create:{width:4*side,height:4*side,channels:4,background:'#0000'}})
    .composite(await Promise.all(plates.map(isolate)))
    .webp({quality:83,alphaQuality:62,effort:6})
    .toFile(path.resolve(__dirname,'../art/patina.webp'))
  console.log(info.size+' bytes')
}
build().catch(e=>{ console.error(e); process.exitCode=1 })
