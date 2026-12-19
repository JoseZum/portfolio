// node tools/cut-portolan.cjs <fra-mauro.jpg> <rose.jpg>  (sharp, like cut-opening.cjs)
// Original public-domain plates and credits in sources.html. These are pen paths around
// individual illustrations on the scans. Never sample another edition or a thumbnail.
const sharp = require('sharp')
const path = require('node:path')
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const [fra, rose] = process.argv.slice(2)
async function read(file, expected) {
  const bytes = fs.readFileSync(file)
  if (createHash('sha256').update(bytes).digest('hex') !== expected) throw Error('Unexpected scan: ' + file)
  return sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
}

// [left,top,width,height] on a quarter-size proof. Each detail is traced in a 248 x 244 frame.
const cuts = [
  ['arcade', [1168,320,157,205], 'M48 159L80 134L83 89L88 89L92 45L100 29L108 27Q120 11 138 19L145 24L153 21L150 34L159 42L163 93L164 130L176 147L202 167L205 224L193 225L168 199L161 202Q155 221 143 222Q120 249 105 218L95 212L83 195L59 211L52 191Z'],
  ['great', [440,856,142,199], 'M54 167L54 130L59 126L56 115L61 107L66 114L65 130L71 129L72 78L67 65L70 59L73 60L73 39L78 38L79 54L84 59L80 86L90 89L90 98L96 95L94 57L90 43L96 46L98 28L104 23L110 38L113 42L109 62L110 95L115 82L117 72L121 77L124 76L121 61L119 56L120 35L124 33L125 54L129 60L126 70L131 94L143 93L143 51L135 42L139 41L139 30L144 32L146 14L151 17L151 32L155 31L157 40L154 55L164 64L167 83L174 92L176 81L170 55L175 52L174 29L180 27L181 52L188 41L192 59L198 67L199 77L195 87L198 161L199 173L185 177L182 186L193 200L168 223L145 228L115 231L85 224L62 206Z'],
  ['rampart', [1013,748,166,130], 'M0 172L0 91L13 89L17 78L24 78L25 47L30 41L36 46L40 75L45 79L46 97L60 96L65 70L72 69L75 83L87 88L92 98L99 96L102 51L108 39L115 41L117 60L124 64L122 84L129 93L133 66L139 62L143 89L153 95L160 70L170 86L179 81L187 54L195 66L197 85L205 85L208 65L213 63L215 45L219 43L222 63L227 67L226 98L237 104L236 156L200 198L199 169L154 204L107 208L66 195Z'],
  ['keep', [1042,990,138,155], 'M40 178L42 125L31 119L28 95L34 81L38 85L40 66L41 45L46 40L51 18L56 19L56 42L64 45L62 65L76 45L83 28L90 28L91 40L103 61L110 67L111 104L118 93L122 74L128 95L135 91L134 64L141 67L144 88L154 82L160 86L165 109L171 112L177 91L184 64L190 76L199 83L199 104L208 92L210 72L219 73L217 92L227 96L220 148L221 184L198 209L176 205Q152 225 126 238L94 234L62 216L40 201Z'],
  ['dome', [40,994,184,157], 'M10 157L17 51L22 20L31 39L32 93L55 78L60 114L70 82L82 92L91 67L103 63L117 25L126 59L144 66L143 89L154 67L157 72L166 53L175 61L188 31L196 49L204 49L210 162L228 181L162 198L140 211L113 204L76 220L35 199Z'],
  ['citadel', [695,980,120,140], 'M39 207L39 55L44 39L53 42L60 61L56 77L61 102L68 104L77 63L83 65L90 106L97 106L101 72L99 55L106 40L114 47L120 70L115 80L117 107L125 100L132 77L138 104L143 105L144 61L141 54L146 46L151 27L158 26L159 39L169 40L164 62L168 84L180 75L182 57L186 31L193 34L201 52L200 91L206 85L215 94L218 187L194 202L169 220L127 229L119 240L96 242L69 227Z'],
  ['port', [1120,540,122,104], 'M38 215L43 158L55 118L61 89L68 67L75 73L79 103L87 103L87 79L95 60L99 73L105 75L105 97L111 98L127 65L137 71L145 86L151 76L157 61L166 58L176 40L185 45L194 82L198 67L203 44L210 44L217 63L218 97L224 84L228 91L225 166L193 197L193 180L167 192L123 209L99 218L54 221Z'],
  ['ship', [122,202,165,185], 'M29 139L111 139L111 155Q115 184 148 178Q181 174 159 147L158 119L200 120L210 100L213 102L214 144L221 165L218 210L201 222L166 232L70 232L45 214L36 183Z M78 118Q74 69 92 43Q100 27 117 25Q184 10 190 44Q150 35 152 74Q153 90 193 110Q149 92 136 90Q120 87 117 116L101 107L89 109Z M108 32L109 193L114 192L112 32Z M93 26L173 23L173 26L93 29Z M210 118L153 98L151 100L210 121Z'],
  ['pass', [89,925,175,76], 'M22 150Q61 119 68 107L76 112Q86 108 100 87L111 91L119 84L129 82L142 92Q150 95 162 82L173 91Q179 78 193 91L198 101L214 105Q220 123 226 129L223 151Q188 158 145 167L108 168L62 162Z'],
  ['mount', [1023,495,147,130], 'M20 113Q43 79 65 93L84 67L101 58L115 39L135 49L141 67L125 78L105 109L134 91L162 76L170 93L193 52L204 53L201 76L216 53L236 75L220 108L204 118L184 147L156 172L122 214L98 227L69 229L51 218L26 194L18 169L28 139Z'],
  ['wood', [890,230,82,126], 'M124 201L106 198L96 142L111 156L112 166L119 159L124 130L94 124L81 115L96 106L77 77L104 84L102 57L117 76L126 43L142 79L161 59L153 87L177 81L163 103L175 106L160 122L135 128L141 179L155 152L168 156L157 191L178 195L172 204L142 205Z'],
]

async function cut(scan, name, [left,top,width,height], shape) {
  const image = sharp(scan.data,{raw:scan.info}).extract({left,top,width,height})
  const pixels = await image.raw().toBuffer()
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${shape}</svg>`))
    .ensureAlpha().extractChannel('alpha').raw().toBuffer()
  const rgba = Buffer.alloc(width*height*4)
  // Lift the yellow of the old support. The page supplies its own vellum under these inks.
  const paper = name === 'rose' ? [243,227,211] : [242,212,165]
  const black = name === 'rose' ? [42,35,24] : [47,31,23]
  for (let j=0;j<mask.length;j++) {
    if (!mask[j]) continue
    let density = 0
    for (let c=0;c<3;c++) {
      const channel = (pixels[j*3+c]-black[c]) / (paper[c]-black[c])
      const ink = Math.round(Math.min(255,Math.max(0,255*(1-channel))))
      rgba[j*4+c] = Math.round(255*Math.pow(1-ink/255,.80))
      density = Math.max(density, ink)
    }
    const coverage = name === 'rose' ? .56 + .44*Math.min(1,density/140) : name === 'ship' ? 1 : Math.min(1,density/145)
    rgba[j*4+3] = Math.round(mask[j] * coverage)
  }
  await sharp(rgba,{raw:{width,height,channels:4}}).trim({threshold:3})
    .resize(386,386,{fit:'inside',withoutEnlargement:true})
    .webp({quality:89,alphaQuality:90,effort:6})
    .toFile(path.join(__dirname,'../art/chart-'+name+'.webp'))
}

// Coastlines on a 1000-unit chart. These fictitious estuaries leave landing sites for
// the actual service routes in mappae.js. The sea is a swatch of the manuscript's hatching.
const shores = {
  tee: {
    sea: `M-20 -20H226 Q232 22 202 39L208 49Q234 37 231 56L220 66L227 80
      Q208 91 226 110L218 130Q200 145 190 131Q171 147 207 159L206 186
      L194 184Q197 216 173 215L160 203L150 217Q190 234 164 244L142 239
      L134 250L153 252Q126 275 99 256Q92 240 81 253Q91 275 55 267L30 283
      Q37 309 12 301L-20 313Z
      M669 -20 Q664 28 691 46L684 61L710 85L700 106L718 113Q722 140 693 151
      Q674 134 665 154L645 173L636 158L617 167Q596 146 565 155Q612 163 622 182
      L646 177L670 191L683 179Q705 200 729 178Q770 184 764 214L740 233L742 251
      L707 266L724 280Q700 309 739 330L756 321Q755 342 785 344L780 360
      Q812 386 834 367L843 382L872 375Q899 361 909 386L931 375L948 388
      Q965 364 984 356L1020 365V468L986 456Q980 426 947 444L950 429
      Q928 414 903 432L916 440L901 447L878 436L861 453L863 431
      Q833 421 827 439L809 427L799 436Q780 420 780 396L750 386Q748 359 725 359
      Q667 352 669 302L655 289Q637 282 638 254Q660 263 656 278L678 282
      Q696 252 728 243L750 213Q750 195 715 197Q691 203 663 212
      Q652 198 614 195L594 179L569 170L536 156L503 161Q528 147 556 148
      Q584 137 617 152L638 146L666 133Q691 139 692 91L669 76Q680 61 650 36L648 -20Z
      M-20 631Q3 644 29 634L53 659L73 646L98 652Q112 625 145 630L151 643L177 616
      Q218 610 219 634L246 651L264 643Q254 618 279 625L282 601L310 594
      Q345 558 330 539Q312 500 368 474L381 450Q395 431 375 400L379 377
      Q359 361 384 330Q374 318 397 300L398 309Q382 335 391 353L412 338
      Q434 328 433 302L449 276Q458 301 445 313Q450 342 403 364L394 387
      Q423 434 384 482Q348 508 353 541L385 558Q390 575 380 578L365 559
      Q330 589 353 606L341 639Q374 656 365 704L381 717L395 695L420 698
      L411 677Q464 676 462 697L482 702Q472 732 510 729L528 710L557 731
      Q564 752 586 759L593 783L579 787Q588 804 614 793Q651 828 619 835
      L636 867Q612 854 607 878L628 897Q644 881 663 881L658 904L680 911L681 932
      Q706 964 734 941L745 963L769 957Q778 993 809 981L824 1020H-20Z`,
    isles: `M242 710L268 680L291 699L305 689L315 704L292 733L270 718L260 738Z
      M297 755L311 731L332 729L328 750L318 761Z M342 747L349 730L359 740L352 754Z
      M66 720L76 703L81 724L73 731Z M95 733L108 724L117 741L106 746Z
      M803 391L831 383L838 401L818 414Z M854 403L870 400L882 413L867 423Z
      M93 219L101 199L122 224L112 233Z M36 225L50 211L58 236L36 249Z
      M476 817L508 787L541 791L558 828L548 854L534 836L528 810L495 834Z
      M484 861L505 846L518 859L494 873Z M558 873L574 864L565 887Z`,
    streams: `M389 402Q359 382 344 350Q301 338 296 281Q305 336 356 343L370 376L389 391Z
      M703 86Q766 92 780 68Q839 88 856 31Q865 89 783 81Q744 111 707 95Z
      M600 791Q615 729 687 724Q707 707 706 666Q730 636 717 584Q746 629 718 674Q724 718 693 739Q639 740 614 794Z
      M973 427Q926 471 963 496Q975 530 954 578Q988 540 977 493Q946 470 1001 433Z`,
    rose: [110,119],
  },
  ufc: {
    sea: `M-20 364L30 354Q58 373 84 352L102 366Q134 344 154 358L179 344
      Q199 335 211 353L231 345L250 365L275 350Q281 378 323 362L346 338
      Q368 341 367 316L394 308L409 265Q472 237 463 200Q498 169 482 127
      Q524 111 520 54Q541 104 499 136Q517 167 480 209Q487 249 420 279L416 297
      Q463 266 499 295L538 285L558 306L577 297L572 330L592 340L568 352
      Q571 393 614 386L632 403Q617 446 691 473L681 500Q761 540 711 575
      Q675 590 703 623L687 658L704 704Q730 688 752 710L783 700Q773 733 812 716
      L828 738L865 709Q888 722 903 704L907 690Q937 683 933 708L970 725L987 709L1020 725
      V1020H791L789 985L767 974Q778 952 803 965L820 949L839 948Q846 922 813 913
      L822 887L796 864Q816 847 800 832L776 840L746 818Q756 782 723 790L714 770
      L690 765Q678 741 654 753L655 722Q607 720 615 680L637 661L622 644
      Q641 610 611 599L629 565Q599 531 577 557Q585 532 547 507L566 486
      L544 443Q502 444 489 408Q468 404 455 426L443 410Q403 412 388 389
      L368 411L343 398L331 428L300 427L291 452Q260 439 229 458L231 484
      Q197 486 216 505L202 524Q232 553 195 561L170 545L151 558
      Q170 575 193 582L175 599Q200 625 171 627Q148 662 195 657L215 686
      L238 678Q227 700 250 712L237 736Q262 771 226 804L260 830Q237 835 248 858
      Q293 886 268 910L309 923L298 944L317 955Q296 988 336 1020H-20Z
      M1020 468Q996 474 973 483L969 517L934 541Q902 540 900 517
      L883 526Q868 504 845 523L810 515Q790 500 771 519L757 510
      Q721 533 747 560L756 571Q771 600 812 593Q857 604 877 584L902 600
      L919 585Q938 604 952 586L961 609L985 598L1020 641Z
      M807 -20Q792 34 837 46L819 61L839 84Q860 64 874 94L891 78
      L898 104L919 92Q952 116 920 131Q935 156 981 138L991 158L1020 152V-20Z`,
    isles: `M114 446L136 415L152 420L179 398L214 411L190 436L159 431L146 456Z
      M55 467L68 451L89 458L91 474L68 482Z M95 494L109 472L116 491L102 505Z
      M455 327L479 315L506 334L520 326L529 361L501 365L492 347L458 350Z
      M548 411L576 397L580 430Z M656 530L684 552L653 579L646 553Z
      M914 818L887 792L906 771L946 789L951 816L938 846L920 855Z
      M848 769L869 761L886 788L857 783Z M874 844L891 834L905 871L884 875Z
      M191 881L205 859L217 865L228 902L204 911Z M190 919L205 931L183 942Z`,
    streams: `M644 675Q588 677 556 657Q538 636 528 606Q501 574 516 548L503 499L481 478L515 496
      Q535 524 529 560L541 596Q563 662 622 654Z
      M580 352Q678 325 743 358Q825 331 804 261Q847 338 743 372Q654 348 588 367Z
      M942 717Q941 674 964 639Q969 608 954 581Q982 603 975 645Q950 677 952 717Z
      M483 195Q439 195 406 160Q412 185 457 198L421 216Z`,
    rose: [117,794],
  },
}

// Trace the banks with two pen weights. Reuse the sea strokes at the bottom of the
// facsimile's upper-left gulf. Reflection at the tile boundaries keeps the wash continuous.
async function coast(scan,key,{sea,isles,streams,rose:[cx,cy]}) {
  const size=1500
  const ink='#433622'
  const pen='#325b61'
  const lines = Array.from({length:16},(_,i)=>{
    const a=Math.PI*i/16, x=Math.cos(a)*1600, y=Math.sin(a)*1600
    return `<path d="M${cx-x} ${cy-y}l${2*x} ${2*y}" stroke="${i%4===0?'#993d2d':i%2?'#776343':'#154f4a'}"/>`
  })
  const chart=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="${size}" height="${size}">
    <defs><clipPath id="sea"><path d="${sea} ${isles}" clip-rule="evenodd"/></clipPath></defs>
    <g stroke-linejoin="round" stroke-linecap="round" fill="none">
      <path d="${streams}" fill="#7cc7dc" stroke="${pen}" stroke-width="2.5"/>
      <path d="${sea} ${isles}" fill-rule="evenodd" fill="#8ed1de" stroke="#bd8b4a" stroke-opacity=".45" stroke-width="10"/>
      <g clip-path="url(#sea)">
        <path d="${sea} ${isles}" stroke="#447478" stroke-width="37" opacity=".28"/>
        <path d="${sea} ${isles}" stroke="#367686" stroke-width="26" opacity=".42"/>
        <path d="${sea} ${isles}" stroke="#255562" stroke-width="14" opacity=".55"/>
        <path d="${sea} ${isles}" stroke="#d3ebe1" stroke-width="9" opacity=".75"/>
      </g>
      <path d="${sea} ${isles}" stroke="${ink}" stroke-width="3.3"/>
      <path d="${sea} ${isles}" stroke="${ink}" transform="translate(1.8 1.75)" stroke-width="1.3" opacity=".68"/>
    </g>
    <g opacity=".48" stroke-width="1.6">${lines.join('')}</g>
    <g opacity=".2" stroke="#6a4023" stroke-width="1">
      <path d="M0 228L1000 660M0 513L1000 929M0 40L1000 490M0 912L1000 83M0 726L1000 301M428 0L952 1000M730 0L361 1000M870 0L283 1000"/>
    </g>
    <g fill="none" stroke="#643520">
      <path stroke-width="2.5" d="M3 1L998 3L996 998L1 995Z"/>
      <path stroke-width="1.4" d="M11 10L989 9L986 988L10 986Z"/>
      <path stroke-width="5.3" d="M6 5L994 6L991 993L6 991Z" stroke="#a03821" stroke-dasharray="20 20" opacity=".73"/>
    </g>
  </svg>`
  const outline=await sharp(Buffer.from(chart)).ensureAlpha().raw().toBuffer()
  const pixels=Buffer.alloc(outline.length)
  const fold = (n,k)=>Math.abs((n%(k*2)+k*2)%(k*2)-k)
  for(let i=0;i<pixels.length;i+=4){
    const u=(i/4)%size,v=Math.floor(i/(size*4))
    // The hand's small deviations in the original waves also break up the shore's contour.
    const sample = (x,y) => (scan.data[((1548+fold(y,390))*scan.info.width+1376+fold(x,420))*3+1]-95)/80
    const edge = Math.min(1,Math.max(0,(Math.min(u,v,size-u,size-v)-21)/14))
    const du = Math.round(edge*(sample(v,u)*6+sample(2*u,3*v)*2))
    const dv = Math.round(edge*(sample(220+u,350+v)*6+sample(3*v,2*u)*2))
    const from = i + 4*(du+dv*size)
    if (!outline[from+3]) continue
    for (let c=0;c<4;c++) pixels[i+c] = outline[from+c]
    const x=1376+fold(Math.floor(v*.91+u*.29),420),y=1548+fold(Math.floor(u*.89-v*.31),390)
    const a=(scan.data[(y*scan.info.width+x)*3+1]-95)/80
    if(pixels[i+2]>pixels[i]+12){
      pixels[i]=Math.min(255,Math.max(0,pixels[i]+a*73-17))
      pixels[i+1]=Math.min(255,Math.max(0,pixels[i+1]+a*42-2))
      pixels[i+2]=Math.min(255,Math.max(0,pixels[i+2]+a*18))
      pixels[i+3]=Math.round(pixels[i+3]*.78)
    }else pixels[i+3]=Math.min(255,Math.round(pixels[i+3]*(.88-a*.21)))
  }
  await sharp(pixels,{raw:{width:size,height:size,channels:4}}).webp({quality:87,alphaQuality:80,effort:5})
    .toFile(path.join(__dirname,'../art/coast-'+key+'.webp'))
}

async function run() {
  const source = await read(fra,'03f546f2c21e3767858bd8313d6406a6cbb26e5f6410d88c9ee3566104275f86')
  for (const [key,shore] of Object.entries(shores)) await coast(source,key,shore)
  for (const [name,box,d] of cuts) {
    const region=box.map(n=>n*4)
    const [,,w,h] = region
    const k = Math.max(w/248,h/244)
    await cut(source,name,region,`<path transform="translate(${w/2} ${h/2}) scale(${k}) translate(-124 -122)" d="${d}"/>`)
  }
  const compass = await read(rose,'70e2fda664c73171c12e8085b152edef8f760d3ecd938f89020baf68c30d558a')
  await cut(compass,'rose',[0,0,570,618],'<ellipse cx="281" cy="341" rx="153" ry="154"/>')
}
run().catch(error=>{console.error(error);process.exitCode=1})
