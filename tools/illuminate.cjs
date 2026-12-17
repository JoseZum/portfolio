// Assemble the second opening from digitised works. Coordinates used to trace
// the figures below refer to the native museum JPEGs, never the reference PNG.
// Run with Sharp, the Medieval-Assets library and the 1626 x 2066 Méjanes scan.
const path = require('node:path')
const fs = require('node:fs')
const sharp = require('sharp')
const library = path.resolve(process.argv[3] || path.join(__dirname,'../../Medieval-Assets'))
const records = require(path.join(library,'credits.json'))
const art = path.join(__dirname,'../art')
const dir = path.join(art,'opening')
fs.mkdirSync(dir,{recursive:true})
const lookup = id => records.find(r=>r.id==id)
const scan = id => sharp(path.join(library,lookup(id).file))
const pigment = name => sharp(path.join(art,name+'.webp'))
const bytes = image => image.png().toBuffer()
const box = (left,top,width,height,ratio=1) => ({left:Math.round(left*ratio),top:Math.round(top*ratio),width:Math.round(width*ratio),height:Math.round(height*ratio)})
const part = (id,...coords) => scan(id).extract(box(...coords,lookup(id).w/600))
const shape = (width,height,content) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`)
async function cut(pic,d) {
  const {data,info:{width,height}}=await pic.ensureAlpha().png().toBuffer({resolveWithObject:true})
  const mask=shape(width,height,`<path d="${d}" fill="white"/>`)
  return bytes(sharp(data).composite([{input:mask,blend:'dest-in'}]))
}
const paint = async (picture,fn) => {
  const {data,info:{width,height}}=await picture.ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const raw = {width,height,channels:4}
  for(let p=0;p<data.length;p+=4){
    const [r,g,b,a]=fn(data[p],data[p+1],data[p+2],data[p+3],(p>>2)%width,Math.floor((p>>2)/width))
    let i=p
    for(const c of [r,g,b,a])data[i++]=Math.max(0,Math.min(255,Math.round(c)))
  }
  return sharp(data,{raw})
}
const file = (key,pic) => pic.webp({quality:94,alphaQuality:98,effort:5}).toFile(path.join(dir,key+'.webp'))
async function detail(key,pic,d){
  const piece=sharp(await cut(pic,d)).trim({threshold:1})
  await file(key,piece)
}
async function miniature(mirror){
  // The gold-flecked blue within the left downstroke of the Chicago M.
  const blue = await bytes(part(105764,115,106,129,227))
  const night = await bytes(sharp(blue).rotate(90).resize(1100,531,{fit:'fill'}).modulate({brightness:1.48,saturation:.87}))
  const town = await paint(pigment('nuremberg').resize(1500,680,{fit:'fill'}),(r,g,b,a,x,y)=>{
    // Only the roofs and towers stand against the night. Remove the remnant
    // paper between the spires, while keeping the whitewash of the town below.
    const skyline = y < 142 || (y<232 && x<600) || (y<270 && x<371) || (y<203 && x>1110)
    let alpha=skyline && r>188 && g>164 && b>134 ? Math.min(a,Math.max(0,245-b)*1.9) : a
    if(x<420 && y<304 && (r>g-27 || g>b)) {
      const slope=249+Math.sin((x-185)/54)*12 + Math.cos(x/26)*2
      if (y<slope && !(x>208 && x<290 && r>g+14)) alpha=0
    }
    return [r+6,g+16,b+16,alpha]
  })
  const roofs=await bytes(sharp(await bytes(town)).extract(box(165,0,1100,612)))
  // An unoccupied piece of the riverbank continues under the skyline. The
  // whole miniature is intact even when the seated figure is lifted off it.
  const meadow=await bytes(part(169748,326,355,73,44).resize(1100,375,{fit:'fill'}))
  const bank=await cut(sharp(meadow).flip(),'M0 64 Q113 19 222 36 T429 74 L1100 80 1100 375 0 375Z')
  // The two sides of the manuscript's frame retain the gold and the ruling
  // of the original St Barbara arch. The lower rule is from the same leaf.
  const frame=await bytes(part(169748,130,40,285,375))
  const arch='M6 231 L21 228 C104 -55 590 -62 724 232 L741 231 755 993 14 1004Z'
  const aperture='M23 242 L31 988 737 982 727 245 714 246 C588 -41 114 -35 34 239Z'
  const rim=await cut(sharp(frame),arch+' '+aperture)
  async function curve(pic) {
    const top=await bytes(sharp(pic).extract(box(0,0,771,249)).resize(1100,361,{fit:'fill'}))
    const bottom=await bytes(sharp(pic).extract(box(0,249,771,757)).resize(1100,429,{fit:'fill'}))
    return bytes(sharp({create:{width:1100,height:790,channels:4,background:'#0000'}}).composite([{input:top,left:0,top:0},{input:bottom,left:0,top:361}]))
  }
  const border=await curve(rim)
  const mask=await curve(await cut(sharp(frame),arch))
  const panel=await bytes(sharp({create:{width:1100,height:790,channels:4,background:'#133264'}}).composite([
    {input:night,left:0,top:0},
    {input:bank,left:0,top:415},
    {input:roofs,left:0,top:178},
    {input:border,left:0,top:0},
    {input:mask,left:0,top:0,blend:'dest-in'}
  ]))
  await file('patmos',sharp(panel))
  const saint = await cut(sharp(mirror).extract(box(641,420,560,696)),
    'M176 321 L177 268 Q166 206 207 197 L226 183 231 174 194 159 207 133 C160 -12 376 -35 353 111 L333 153 324 181 279 191 296 220 322 288 360 338 376 353 403 358 388 306 395 314 420 370 429 401 Q458 425 453 447 L454 480 478 485 530 506 541 545 449 541 492 568 485 590 458 616 440 633 379 626 295 668 246 658 215 670 129 632 93 641 46 591 51 557 99 491 138 426 133 413 151 368Z')
  const figure=await paint(sharp(saint),(r,g,b,a,x,y)=>{
    if(y<210 && b>r+17 && g>r+21)return [145,105,45,a*.28]
    if(r>g+11 && r>b+5 && y>307 && !(x>340&&y<459))return [r*1.04,g*.81,b*.76,a]
    if(b>r+22&&b>g)return [r+24,g*1.26,b*1.27,a]
    return [r*1.06,g*1.06,b*1.08,a]
  })
  await file('evangelist',figure)
}
async function devices(){
  // Retain only the turn of the acanthus at the foot to leave space for the hares.
  const tendril=await paint(pigment('troyes').extract(box(0,0,550,1729)),(r,g,b,a,x,y)=>{
    const fade=y<1450 ? 1 : Math.min(1,Math.max(0,(371-x)/72))
    return [r,g,b,a*fade]
  })
  await file('tendril',tendril)
  // A new decorative device, not a claim of family arms. The gate is a real
  // woodcut, laid on small fields of red and blue pigment from the scans.
  const field=await bytes(part(160822,154,369,29,45).resize(300,364,{fit:'fill'}))
  const azure=await bytes(part(105764,116,206,132,109).resize(300,126,{fit:'fill'}))
  const gate=await bytes(pigment('gate').resize(198,227,{fit:'fill'}))
  const tower=await bytes(pigment('keep').extract(box(144,0,149,233)).resize(95,143,{fit:'fill'}))
  const outline='M8 9 L290 7 L292 160 Q295 288 149 356 Q12 284 9 176 Z'
  const glint=shape(300,364,`<path d="${outline}" fill="none" stroke="#391d13" stroke-width="13"/>
    <path d="M28 237 Q145 241 275 236" fill="none" stroke="#4b2a1b" stroke-width="6"/>
    <path fill="#f6cf6e" stroke="#9e5e1e" stroke-width="2" d="M148 245L156 275 196 256 170 283 205 290 164 294 179 318 151 300 123 317 137 294 94 289 133 283 107 255 144 275Z"/>`)
  const crest=await cut(sharp(field).modulate({saturation:1.07,brightness:.84}).composite([{input:tower,left:103,top:10},{input:gate,left:52,top:38},
    {input:azure,left:0,top:239},{input:glint,left:0,top:0}]),outline)
  await file('castle',sharp(crest))
  // Three small flowers of shell gold, from the margin of the Beffi leaf.
  const florets = []
  for (const [left,top,size] of [[40,32,42],[50,199,41],[198,195,44]]){
    const floret=await paint(scan(130492).extract(box(12+left,42+top,size,size)),(r,g,b,a,x,y)=>{
      const fade=Math.min(1,Math.max(0,(size/2-Math.hypot(x-size/2,y-size/2))*.5))
      return [r,g,b,fade*Math.max(0,Math.min(255,(164-b)*3.6))]
    })
    florets.push(await bytes(floret))
  }
  const scatter=[]
  const points=[[6,117,30],[105,31,28],[137,5,16],[602,47,21],[754,139,24],[28,311,12],[191,382,21],[557,348,18],[661,380,24],[691,365,13]]
  for (const [i,[left,top,size]] of points.entries()) {
    scatter.push({left,top,input:await bytes(sharp(florets[i%3]).resize(size))})
  }
  await file('florets',sharp({create:{width:790,height:414,channels:4,background:'#0000'}}).composite(scatter))
  const eclipse=await bytes(pigment('eclipse').resize(460))
  // In the print the sun abuts the moon. Keep the face and the two full
  // fans of rays. Use the lower fan, rotated, to complete the missing sides.
  const pixels=await sharp(eclipse).ensureAlpha().raw().toBuffer()
  const read = (u,v) => {
    if(u>208 && Math.hypot(u-164,v-229)>158)u=328-u
    const j=(v*460+u)*4
    if(u<0||u>=460||v<0||j+3>=pixels.length)return [0,0,0,0]
    const [r,g,b,a]=pixels.subarray(j,j+4)
    return [r,g,b,a*(b>187 ? .09 : 1)]
  }
  const sun=await paint(sharp({create:{width:460,height:460,channels:4,background:'#0000'}}),
    (_r,_g,_b,_a,x,y)=>{
      const dx=x-230,dy=y-230
      const original=read(164+dx,229+dy)
      const side=read(164-(dx>0?dy:-dy),229+Math.abs(dx))
      const over=Math.min(1,Math.max(0,(Math.abs(dx)-Math.abs(dy)*.76+6)/20))
      const blend=over*Math.min(1,Math.max(0,(Math.abs(dx)-95)/22))
      return original.map((c,i)=>c*(1-blend)+side[i]*blend)
    })
  await file('sol',sun.trim({threshold:1}))
  await detail('luna',sharp(eclipse),'M233 50 C527 41 551 440 210 431 Q326 407 357 356 L350 321 342 300 350 259 332 267 320 258 343 221 332 160 344 121 Q320 81 233 50Z')
  const dancing = await bytes(part(518771,277,535,153,119))
  await detail('dancer-a',sharp(dancing),'M68 98 Q76 44 158 34 Q201 13 255 20 L216 51 276 56 267 69 200 79 206 114 181 128 171 118 209 143 228 189 211 201 193 169 154 162 166 213 198 215 181 230 161 231 189 247 183 295 147 323 132 310 155 279 125 269 107 244 92 283 31 306 20 292 63 261 43 244 37 227 61 195 Q53 145 68 98Z')
  await detail('dancer-b',sharp(dancing),'M250 85 Q254 51 301 46 Q334 11 390 8 L371 35 410 44 334 84 317 87 333 91 Q401 116 392 206 L420 206 399 224 392 226 393 300 361 321 343 318 363 281 335 265 315 244 310 261 289 278 250 293 236 278 280 258 270 232 284 191 230 199 232 176 281 157 311 116 281 115 248 96Z')
  await detail('flutist',part(518771,105,538,86,114),'M36 271 Q7 143 88 93 L62 29 Q94 44 111 77 L139 17 145 80 169 127 151 141 161 161 158 183 193 214 173 218 144 195 120 203 117 222 Q166 201 177 252 L202 294 172 292 164 311 117 274 Q69 305 36 271Z')
  const arms = await paint(part(160822,121,611,302,143),(r,g,b,a,x,y)=>{
    if(y<44 || y>314 || x<6 || x>750)return [r,g,b,0]
    const ground=x<328||x>460||y<87||y>274
    return [r*1.05,g*1.07,b*1.14,ground?Math.min(255,Math.max(0,(184-g)*5,(163-b)*4)):a]
  })
  await file('device',arms)
  await detail('letter-d',part(171411,107,450,181,136),'M41 23 L432 18 438 335 35 338 35 269 0 263 0 249 34 238 42 138 0 129 1 116 39 99Z')
  const instrument=await paint(part(923639,133,214,322,321),(r,g,b,a,x,y)=>{
    const detail=Math.max(0,211-g)
    return [83,45,18,Math.hypot(x-516,y-513)>510?0:detail*1.76]
  })
  await file('rete',instrument.resize(704))
  await detail('orb',part(130492,36,32,58,59),'M0 64 L19 47 Q18 16 47 12 L70 2 91 19 Q131 11 128 56 L141 70 127 87 Q134 126 97 128 L70 142 50 125 Q8 126 18 89Z')
}
async function main(){
  const original=sharp(process.argv[2])
  const {width,height}=await original.metadata()
  if(width!==1626||height!==2066)throw Error('Expected the original MS 22, p. 025')
  await miniature(await bytes(original.flop()))
  await devices()
}
main().catch(e=>{console.error(e);process.exitCode=1})
