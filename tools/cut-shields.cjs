// node tools/cut-shields.cjs "Medieval Heraldic Manuscript Spread.png" [PNG folder]
// The dark painted contours separate the background from the pale emblems.
// Flood only from the outer edge so that the lettering and envelope stay intact.
const sharp = require('sharp')
const path = require('node:path')
const fs = require('node:fs')
const [source, folder] = process.argv.slice(2)
const cuts = [['github',243,141],['linkedin',398,129],['mail',541,128]]

async function cut() {
  const scan = sharp(source)
  const meta = await scan.metadata()
  if (meta.width !== 1503 || meta.height !== 1046) throw Error('Expected the original 1503 × 1046 spread')
  if (folder) fs.mkdirSync(folder,{recursive:true})
  for (const [name,left,width] of cuts) {
    const height = 164
    const raw = {width,height,channels:4}
    const data = await scan.clone().extract({left,top:269,width,height}).ensureAlpha().raw().toBuffer()
    const pending = [0]
    const seen = new Uint8Array(width*height)
    while (pending.length) {
      const p = pending.pop()
      if (seen[p]) continue
      seen[p] = 1
      const i = 4*p
      const value = (data[i]+2*data[i+1]+data[i+2])/4
      if (value < 92) continue
      if (value < 126) {
        data[i+3] = Math.round(255*(126-value)/34)
        continue
      }
      data.fill(0,i,i+4)
      if (p%width) pending.push(p-1)
      if (p%width < width-1) pending.push(p+1)
      if (p>=width) pending.push(p-width)
      if (p<width*(height-1)) pending.push(p+width)
    }
    const shield = sharp(data,{raw})
    if (folder) await shield.clone().png().toFile(path.join(folder,name+'.png'))
    // The book multiplies each ink by its own amber parchment. Balance the
    // scan's paper towards white first, keeping the original in the PNGs.
    await shield.linear([1.15,1.31,1.7,1],[0,0,0,0]).webp({lossless:true})
      .toFile(path.join(__dirname,'../art/shield-'+name+'.webp'))
  }
}
cut().catch(err=>{console.error(err);process.exitCode=1})
