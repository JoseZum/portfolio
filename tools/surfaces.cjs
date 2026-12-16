// Build compact WebGL textures from the Poly Haven photographs referenced in sources.html.
// Run with Sharp available: node tools/surfaces.cjs <folder of original JPEGs> [output folder]
const sharp = require('sharp')
const path = require('node:path')
const fs = require('node:fs')
const [source, out = path.resolve(__dirname,'../art')] = process.argv.slice(2)
const byte = v => Math.max(0,Math.min(255,Math.round(v)))

async function build(name, asset, box, width, mapWidth, mapRes) {
  const photo = (kind,res,w) => {
    const ratio = res==='2k'?2:1
    const [left,top,width,height] = box.map(n=>n/ratio)
    return sharp(path.join(source,asset+'_'+kind+'_'+res+'.jpg'))
      .extract({left,top,width,height}).resize(w)
  }
  const save = async (image,suffix,q) => {
    const file = path.join(out,name+suffix+'.webp')
    await image.webp({quality:q,effort:5,smartSubsample:true}).toFile(file)
    console.log(file,fs.statSync(file).size)
  }
  await save(photo('diff','4k',width).sharpen({sigma:1, m1:.7, m2:1.35}),'',90)
  // Store tangent X, tangent Y and roughness in RGB. Expand the subtle normal
  // variation around neutral before compression to retain fine channels and pores.
  const {data,info} = await photo('nor_gl',mapRes,mapWidth).raw().toBuffer({resolveWithObject:true})
  const rough = await photo('rough',mapRes,mapWidth).greyscale().raw().toBuffer()
  for (let i=0,j=0; i<data.length; i+=3,j++) {
    data[i] = byte((data[i]-127.5)*2.8+127.5)
    data[i+1] = byte((data[i+1]-127.5)*2.8+127.5)
    data[i+2] = rough[j]
  }
  await save(sharp(data,{raw:info}),'-finish',87)
}
// Keep the small, directional marks of one plank, with its broad lighting removed.
// The renderer uses this at a closer scale than the photograph of the entire table.
async function fibres() {
  const plank = sharp(path.join(source,'wood_table_large_diff_4k.jpg'))
    .extract({left:480,top:1475,width:1488,height:153}).greyscale()
  const {data,info} = await plank.clone().raw().toBuffer({resolveWithObject:true})
  const base = await plank.blur(3.5).raw().toBuffer()
  for (let i=0; i<data.length; i++) data[i] = byte(128 + (data[i]-base[i])*6)
  await sharp(data,{raw:info}).webp({quality:92}).toFile(path.join(out,'table-grain.webp'))
}
async function main(){
  await fibres()
  await build('table','wood_table_large',[320,32,3456,1920],3456,1728,'4k')
  await build('binding','fabric_leather_02',[1832,672,2176,2176],2048,1024,'2k')
}
main().catch(error=>{console.error(error);process.exitCode=1})
