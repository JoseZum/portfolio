// node tools/wear.cjs [path to Medieval-Assets] with Sharp available.
// Rectangles refer to 415px-wide proofs of the scans (native pixels for D).
// Keep only the marks in the empty margins, never the edges of the cutouts.
const path = require('node:path')
const fs = require('node:fs')
const sharp = require('sharp')
const art = path.resolve(__dirname,'../art')
const collection = path.resolve(process.argv[2] || path.join(__dirname,'../../Medieval-Assets'))
const credits = JSON.parse(fs.readFileSync(path.join(collection,'credits.json'),'utf8'))
const cells = [
  // source, x, y, width, height, contrast
  ['D', 193, 562, 81, 36, 2.8],
  ['D', 231, 480, 42, 74, 3.3],
  ['D', 26, 135, 69, 63, 2.4],
  [114198, 16, 14, 119, 55, 2.9],
  [114198, 326, 10, 74, 66, 1.8],
  [152845, 337, 132, 62, 133, 3.6],
  [152845, 23, 490, 177, 52, 3.6],
  [160822, 326, 14, 71, 90, 3.7],
  [160813, 295, 494, 104, 107, 2.6],
  [114198, 290, 470, 112, 112, 2.2],
  [152845, 339, 361, 60, 140, 3.3],
  [114198, 169, 12, 152, 53, 3.9],
  [469048, 276, 466, 123, 98, 3.0],
  [423575, 19, 476, 148, 65, 2.0],
  [423575, 12, 39, 59, 212, 2.0],
  [160813, 120, 562, 162, 38, 3.5],
]
const tile = 320
const clamp = f => Math.min(1,Math.max(0,f))
async function build() {
  const out = Buffer.alloc(4*(4*tile)**2)
  for (const [i,[id,x,y,w,h,gain]] of cells.entries()) {
    const record = credits.find(r=>Number(r.id)===id)
    const input = id==='D' ? path.join(art,'initial-d.webp') : path.join(collection,record.file)
    const s = id==='D' ? 1 : record.w/415
    const {data,info} = await sharp(input)
      .extract({left:Math.round(x*s),top:Math.round(y*s),width:Math.round(w*s),height:Math.round(h*s)})
      .resize(tile,tile,{fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    const {width,height} = info
    const density = new Uint8Array(width*height)
    for (let p=0; p<density.length; p++) {
      const a = data[4*p+3]/255
      density[p] = Math.round(255-a*(255-(.24*data[4*p]+.65*data[4*p+1]+.11*data[4*p+2])))
    }
    const paper = density.slice().sort()[Math.floor(density.length*.86)]
    for (let v=0;v<height;v++) for (let u=0;u<width;u++) {
      const r = Math.hypot(2*(u+.5)/width-1,2*(v+.5)/height-1)
      const fade = clamp((.985-r)/.59)
      const dark = clamp((paper-density[v*width+u])/paper*gain)
      const x = i%4*tile+Math.floor((tile-width)/2)+u
      const y = Math.floor(i/4)*tile+Math.floor((tile-height)/2)+v
      const p = (y*4*tile+x)*4
      out[p] = 97
      out[p+1] = 59
      out[p+2] = 29
      out[p+3] = Math.round(63*dark*fade*fade*(3-2*fade))*4
    }
  }
  await sharp(out,{raw:{width:4*tile,height:4*tile,channels:4}}).webp({lossless:true,effort:6}).toFile(path.join(art,'wear.webp'))
}
build().catch(err=>{console.error(err);process.exitCode=1})
