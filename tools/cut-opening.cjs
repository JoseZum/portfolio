// Usage: node tools/cut-opening.cjs <unaltered 1536 x 1024 spread> [PNG folder]
// Keep the painted figures intact. Only the surrounding paper and the very thin
// marks between the flowers need colour separation. All paths are in source px.
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
const [file,folder] = process.argv.slice(2)
const out = path.join(__dirname,'../art/opening')
const clamp = x => Math.max(0,Math.min(1,x))
const rabbitL = 'M247 814 L262 819 265 808 Q278 810 296 836 L311 842 322 854 319 861 303 866 301 873 Q330 868 328 892 L309 897 283 890 257 890 265 907 253 916 232 920 207 916 190 919 181 912 197 894 Q213 853 276 859 L279 850 Q258 843 247 814 Z'
const rabbitR = 'M644 815 L627 819 629 804 Q610 809 595 836 L576 843 563 861 580 866 579 874 Q552 870 554 891 L570 896 591 890 616 891 609 907 619 919 683 924 696 911 681 895 Q668 853 609 859 L608 850 Q635 836 644 815 Z'
const arms = 'M391 808 L497 808 496 873 Q493 911 442 936 Q393 909 391 880 Z'
const ape = 'M835 492 Q836 422 854 418 L850 404 867 396 Q889 394 897 424 L925 426 933 424 959 431 982 420 Q992 439 982 458 L937 439 916 457 894 478 912 480 918 495 938 490 940 510 916 533 900 529 897 519 865 517 Z'
const reader = 'M888 663 L905 667 905 647 Q929 658 939 680 L961 700 939 712 984 710 987 773 948 773 945 758 934 765 Q954 801 956 824 L916 815 898 806 862 811 883 794 880 765 910 709 903 693 Z'
const scene = 'M180 795 L185 604 Q186 543 219 505 A60 60 0 0 1 312 430 Q477 327 652 460 L654 427 663 454 674 459 684 409 694 456 702 496 713 448 727 498 745 543 749 796 609 789 490 798 408 791 381 798 362 793 335 802 297 800 287 791 Z'
const windowD = 'M887 90 L1129 89 1128 193 1151 259 1130 273 1127 339 892 337 887 190 871 183 886 161Z'
const list = [
  ['scroll',69,47,245,800,'M72 48H315V129L229 198 230 354 203 461 202 503 178 598 180 794 208 820 179 845 69 839Z'],
  ['signature',232,146,487,240,'M240 272 L280 270 287 183 379 177 406 146 522 148 717 183 715 381 523 357 377 365 234 387Z'],
  ['rubric',371,87,177,49], ['stars',234,142,490,265,'M235 142H406L365 176 271 180 279 270 233 276Z M677 191L724 188V256H677Z M233 397L233 359 243 390 385 358 432 361 534 361 625 365 664 405 588 402 438 379 302 406Z'],
  ['scribe',179,375,574,430,scene,true],
  ['foot',71,798,656,151,'M72 800 L296 800 345 805 462 797 543 801 722 799 725 948 70 948Z '+rabbitL+' '+rabbitR+' '+arms],
  ['hare-a',179,807,152,116,rabbitL], ['hare-b',552,803,149,124,rabbitR], ['shield',389,805,111,133,arms,true],
  ['capital',867,88,286,255,windowD,true],
  ['briar',794,46,417,799,'M794 46H1211V114L1161 137 1143 329 973 407 977 414 989 417 990 458 952 635 990 699 990 789 951 801 866 843 794 844Z '+windowD+' '+ape+' '+reader],
  ['trumpeter',831,394,165,143,ape], ['lector',858,642,131,186,reader],
  ['berries',812,783,530,141,'M812 844L866 823 919 815 981 783 1155 799 1161 837 1340 858 1340 924 817 923Z'],
  ['orbits',1153,65,296,302,'M1211 65H1449V367H1153V135Z'],['compass',1221,687,204,209,'M1221 689H1420L1415 896 1333 893 1328 840 1221 831Z'],
  ['polar',1362,359,58,62],
]
async function main() {
  const input=sharp(file)
  const meta=await input.metadata()
  if(meta.width!==1536 || meta.height!==1024) throw Error('Use the original 1536 × 1024 PNG')
  fs.mkdirSync(out,{recursive:true})
  if(folder) {
    fs.mkdirSync(folder,{recursive:true})
    for(const [i,side] of ['izquierda','derecha'].entries()) {
      await input.clone().extract({left:i*768,top:0,width:768,height:1024}).png().toFile(path.join(folder,side+'.png'))
    }
  }
  for(const [name,left,top,width,height,d,opaque] of list){
    const raw=await input.clone().extract({left,top,width,height}).ensureAlpha().raw().toBuffer()
    const mask=d && await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}"><path fill-rule="evenodd" d="${d}"/></svg>`)).extractChannel('alpha').raw().toBuffer()
    const pale = ['polar','compass','orbits','stars'].includes(name)
    const lettering = ['signature','rubric'].includes(name)
    const animal = ['hare-a','hare-b','trumpeter','lector'].includes(name)
    // Estimate the surrounding vellum at two scales. A fixed beige key leaves a
    // telltale box in the corners and at the gutter, where the leaf is darker.
    const local=await sharp(raw,{raw:{width,height,channels:4}}).removeAlpha().greyscale().blur(pale?3:9).raw().toBuffer()
    const edge = mask && !opaque && !animal && !lettering ?
      await sharp(mask,{raw:{width,height,channels:1}}).blur(5).greyscale().raw().toBuffer():null
    for(let i=0;i<width*height;i++){
      const j=i*4, r=raw[j],g=raw[j+1],b=raw[j+2]
      const x=left+i%width, y=top+Math.floor(i/width)
      const shade = 32*clamp(1-(x-68)/56)+28*clamp((y-844)/116)+24*clamp((x-1330)/111)+
        38*clamp((x-619)/98)*clamp((800-x)/78)+29*clamp((870-x)/80)*clamp((x-770)/50)
      const light = .299*r+.587*g+.114*b
      const ink=local[i]-light
      const coloured=Math.max((r-g-65)*2,(b-g+14)*2,(g-r+9)*2)
      let alpha
      if(name==='capital' && (x<901 || x>1116 || y<93 || y>329)) alpha=clamp(Math.max(135-light-shade,ink-13,coloured-7)/45)
      else if(name==='scribe' && ((x<328 && y<472) || (x>635 && y<542))) alpha=clamp(Math.max(167-light-shade*.68,ink-8)/29)
      else if (opaque) alpha=1
      else if (pale) alpha=clamp((ink-14)/44)
      else if (lettering) alpha=clamp(Math.max(128-light-shade,ink-26,coloured-12)/45)
      else if (animal) alpha=clamp(Math.max(165-light-shade*.35,ink-10)/35)
      else alpha=clamp(Math.max(128-light-shade,ink-22,coloured-9)/49)
      const feather = edge ? clamp((edge[i]-134)/91) : 1
      const fade = pale ? clamp(Math.min(x-left,y-top,left+width-1-x,top+height-1-y)/10) : 1
      raw[j+3]=Math.round((mask?mask[i]:255)*alpha*feather*fade)
      if(pale){
        raw[j]=74
        raw[j+1]=38
        raw[j+2]=15
      }
    }
    const pic=sharp(raw,{raw:{width,height,channels:4}})
    // The 3D and DOM renderers multiply pigment by amber parchment. Compensate
    // for that second tint only in the reader, leaving the loose PNGs untouched.
    const print=pic.clone().linear([1.12,1.28,1.53,1],[0,0,0,0])
    await print.webp({lossless:true,effort:5}).toFile(path.join(out,'copy-'+name+'.webp'))
    if(folder)await pic.clone().png().toFile(path.join(folder,name+'.png'))
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
