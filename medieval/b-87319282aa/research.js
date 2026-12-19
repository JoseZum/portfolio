// Half a megabyte of TESS readings, drawn only by ExoMamba's records. reader.js asks for them when
// an opening needs them, or once the first opening has loaded.
let observations = [], rankCurve = [], asked
export const loadObservations = () => asked ||= import('./observations.js').then((data) => ({ observations, rankCurve } = data))

// Use one copy of each sector, in observation time order. Blank cadences stay blank.
const decoded = new Map()
function readings(row) {
  if (!decoded.has(row)) {
    const bytes = Uint8Array.from(atob(row.data), c => c.charCodeAt(0))
    const source = new DataView(bytes.buffer)
    const points = []
    for (let i = 0; i < bytes.length; i += 6) {
      points.push([source.getUint32(i,true) / 86400, 100 + source.getInt16(i+4,true) / 5000])
    }
    decoded.set(row, points)
  }
  return decoded.get(row)
}

const pen = '#452719', ruby = '#982913', azure = '#143e68'
const stroke = (d, color, width, extra='') =>
  `<path fill="none" d="${d}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`
const label = (x,y,text,size,at='middle') =>
  `<text x="${x}" y="${y}" text-anchor="${at}" font-family="Georgia,serif" font-size="${size}" fill="${pen}">${text}</text>`
const plot = (width,height,ink) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width*2}" height="${height*2}" viewBox="0 0 ${width} ${height}">${ink}</svg>`
const number = (n,t,digits=3) => n.toFixed(digits).replace('.',t('.',','))
const guide = 'stroke-dasharray="3 7" opacity=".6"'
const dot = (x,y,r,color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`

function photometry(row, start=null, compact=false) {
  const series = readings(row), days = series.at(-1)[0]
  const zoom = start !== null
  const from = zoom ? start : 0, to = zoom ? start + 2 : days
  const points = series.filter(([x]) => x >= from && x <= to)
  const width = 900, left = 82, right = 879, top = 18
  const bottom = compact ? (zoom?310:185) : 328, height = bottom + 49
  let lo = 100, hi = 100
  for (const [,y] of points) { lo = Math.min(lo,y); hi = Math.max(hi,y) }
  lo = Math.min(99,Math.floor(lo))
  hi = Math.max(101,Math.ceil(hi))
  if (compact && zoom) { lo=96; hi=102 }
  const x = v => Math.round(left + (right-left)*(v-from)/(to-from))
  const y = v => Math.round(top + (bottom-top)*(hi-v)/(hi-lo))
  let rules = '', traces = '', ink = ''
  for (const n of [hi,100,lo]) {
    rules += stroke('M'+left+' '+y(n)+'H'+right,pen,1.6,guide) + label(left-14,y(n)+10,n,compact&&zoom ? 43 : 32,'end')
  }
  const stamps = zoom ? [0,12,24,36,48] : [0,7,14,21,28].filter(v=>v<=days)
  for (const n of stamps) {
    const px = x(zoom?from+n/24:n)
    rules += stroke('M'+px+' '+top+'V'+bottom,pen,1.2,guide) + label(px,bottom+37,n,compact&&zoom ? 43 : 32)
  }
  // Preserve the range of every pixel column, even for a very short eclipse.
  const buckets = new Map()
  for (const [day,flux] of points) {
    const col=x(day)
    if (!buckets.has(col)) buckets.set(col,[])
    buckets.get(col).push(flux)
  }
  let last = -10
  for (const [col,samples] of buckets) {
    samples.sort((a,b)=>a-b)
    const n=samples.length
    const median=(samples[n>>1]+samples[(n-1)>>1])/2
    const low=y(samples[0]), high=y(samples[n-1])
    traces += 'M'+col+' '+high+'V'+low
    ink += (col-last>2?'M':'L')+col+' '+y(median)
    last=col
  }
  const paint = zoom ? ruby : azure
  const axes = stroke('M'+left+' '+top+'V'+bottom+'H'+right,pen,2.7)
  const trace = stroke(traces,paint,1.4,'opacity=".32"') + stroke(ink,paint,compact?3:2.4)
  return plot(width,height,rules+axes+trace)
}

function roc(t) {
  const x = a => 52+394*a/146, y=b=>270-250*b/91
  let ink=''
  for (const step of [.25,.5,.75]) {
    ink += stroke('M52 '+y(step*91)+'H446M'+x(step*146)+' 20V270',pen,1.5,guide)
  }
  ink += stroke('M52 20V270H446',pen,3) + stroke('M52 270L446 20',pen,2,guide)
  const line = rankCurve.map(([fp,tp])=>x(fp).toFixed(1)+' '+y(tp).toFixed(1)).join('L')
  ink += stroke('M'+line,ruby,4.4)
  ink += dot(x(55),y(75),10,pen)+dot(x(55),y(75),6,'#ecb551')
  for (const v of [0,.5,1]) {
    const s = number(v,t,v===.5?1:0)
    ink += label(x(146*v),301,s,24)+label(41,y(91*v)+7,s,24,'end')
  }
  return plot(482,310,ink)
}

// An actual image in the book editor, with the same measurements as the enlarged chart.
const charts = new Map()
function chart(key,alt,draw) {
  if (!charts.has(key)) charts.set(key,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(draw()))
  return `<img draggable="false" src="${charts.get(key)}" alt="${alt}">`
}

const rowLabel = (row,t) => row.label==='CP' ? t('Confirmed planet','Planeta confirmado') : t('False positive','Falso positivo')
function curveButton(i,t,detail=false) {
  const item = observations[i]
  const name = t('Explore observations of ','Ver observaciones de ')+'TIC '+item.tic
  return `<button class="drawn-curve" type="button" data-gloss="curve" data-star="${i}" aria-haspopup="dialog">
    ${chart('flux-'+i+'-'+detail,name,()=>photometry(item,detail?item.center-1:null,true))}
  </button>`
}

function ledger(title, columns, rows) {
  return `<table aria-label="${title}"><thead><tr>${columns.map(s=>'<th scope="col">'+s+'</th>').join('')}</tr></thead>
    <tbody>${rows.map(([name,...values])=>'<tr><th scope="row">'+name+'</th>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table>`
}

export function recordLeaf(kind,t,art) {
  const note = (key,caption) => `<button class="gloss-link" type="button" data-gloss="${key}" aria-haspopup="dialog">
    ${art('exo-hand','pointing-hand')}<span>${caption}</span></button>`
  const obs = observations[0]
  const heading = text=>`<h2>${text}</h2>`
  const title = t('The observations','Las observaciones')
  if (kind==='observations') return `<article class="fieldbook observations">
    ${art('exo-cartouche','cartouche')}
    ${heading(title)}
    <div class="survey">
      ${art('exo-apian','volvelle')}
      <p>${t('We matched NASA’s TESS light curves from MAST to the TOI catalogue. Of 1,576 stars, 603 had confirmed planets and 973 had false positives.',
        'Cruzamos las curvas de luz de TESS del archivo MAST con el catálogo TOI de la NASA. De 1.576 estrellas, 603 tenían planetas confirmados y 973, falsos positivos.')}</p>
    </div>
    <figure class="photograph">
      <h3>TIC ${obs.tic} · Sector ${obs.sector}</h3>
      ${curveButton(0,t)}
      <figcaption>${t('Relative flux (%) · Days from first reading','Flujo relativo (%) · Días desde la primera lectura')}</figcaption>
    </figure>
    <p class="procedure">${t('We chose the sector with the most usable data per star, masked flagged readings and divided each curve by its median.',
      'Elegimos el sector con mayor proporción de datos válidos de cada estrella. Filtramos las muestras marcadas y dividimos cada curva por su mediana.')}</p>
    ${note('curve',t('Explore four light curves','Explorar cuatro curvas de luz'))}
  </article>`
  if (kind==='trial') return `<article class="fieldbook trial">
    ${heading(t('The experiment','El experimento'))}
    <button class="ink-aside" type="button" data-gloss="training" aria-haspopup="dialog" aria-label="${t('Mamba learning rate','Tasa de aprendizaje de Mamba')}">η = ${number(.0015,t,4)}</button>
    <p class="protocol">${t('We split the data by TIC identifier. No star in the test set appeared in training or validation.',
      'Dividimos los datos por TIC. Ninguna estrella de prueba apareció en el entrenamiento ni en la validación.')}</p>
    ${ledger(t('Star-level split','Partición por estrella'),[t('Split','Grupo'),'CP','FP','Total'],[
      [t('Training','Entrenamiento'),'422','681',t('1,103','1.103')],
      [t('Validation','Validación'),'90','146','236'],
      [t('Test','Prueba'),'91','146','237'],
    ])}
    <p class="classes">${t('CP · confirmed planet     FP · false positive','CP · planeta confirmado     FP · falso positivo')}</p>
    <section class="training">
      ${art('exo-sphere','sphere')}
      <h3>${t('Training Mamba','Entrenamiento de Mamba')}</h3>
      <p>${t('Both models read the same 18,000 time steps. After four Mamba blocks, we averaged the output over time to classify each star.',
        'Ambos modelos leyeron los mismos 18.000 pasos. Tras cuatro bloques Mamba, promediamos la secuencia para clasificar cada estrella.')}</p>
    </section>
    <p class="early-stop">${t('We stopped training if validation AUC failed to improve for ten epochs.',
      'Si el AUC de validación no mejoraba en diez épocas, deteníamos el entrenamiento.')}</p>
    ${note('training',t('Model settings','Ver los hiperparámetros'))}
  </article>`
  if (kind==='results') return `<article class="fieldbook results">
    ${art('sprig','tally-sprig')}
    ${heading(t('The results','Los resultados'))}
    <button class="ink-aside" type="button" data-gloss="auc" aria-haspopup="dialog" aria-label="${t('Change in ROC AUC','Diferencia de AUC ROC')}">Δ ≈ +${number(.201,t)}</button>
    <p class="rank-intro">${t('We ranked 237 unseen stars. Averaging five Mamba runs raised the ROC AUC by 0.201 over a single CNN.',
      'Ordenamos 237 estrellas nuevas por puntuación. Al promediar cinco ejecuciones de Mamba, el AUC ROC superó al de una CNN en 0,201.')}</p>
    ${ledger(t('Test ROC AUC','AUC ROC en prueba'),[t('Model','Modelo'),'AUC',t('95% interval','Intervalo del 95 %')],[
      ['CNN',number(.604,t),t('0.530 – 0.678','0,530 – 0,678')],
      ['Mamba',number(.763,t),t('0.697 – 0.826','0,697 – 0,826')],
      ['Mamba × 5',number(.806,t),t('0.747 – 0.857','0,747 – 0,857')],
    ])}
    <div class="roc">
      <button type="button" data-gloss="auc" aria-haspopup="dialog">${chart('roc-'+t('en','es'),t('Enlarge the test ROC curve','Ampliar la curva ROC de prueba'),()=>roc(t))}</button>
      <section><h3>${t('The ROC curve','La curva ROC')}</h3>
      <p>${t('Gold marks a threshold of 0.5. Lowering it finds more planets at the cost of more false alarms.',
        'El punto dorado marca el umbral de 0,5. Bajarlo suma aciertos y falsas alarmas.')}</p></section>
    </div>
    <p class="roc-key">${t('Horizontal · false positive rate     Vertical · recall','Horizontal · tasa de falsos positivos     Vertical · sensibilidad')}</p>
    ${note('auc',t('How do we measure the gap?','¿Cómo medimos la diferencia?'))}
  </article>`
  const example=(i)=>{
    const item=observations[i]
    return `<figure class="case">
      <h3>TIC ${item.tic} · ${number(item.score,t)}</h3>
      ${curveButton(i,t,true)}
      <figcaption>${rowLabel(item,t)}</figcaption>
    </figure>`
  }
  return `<article class="fieldbook mistakes">
    ${heading(t('Where we went wrong','Dónde fallamos'))}
    <p class="case-intro">${t('Two dips, almost the same score. Only the first belongs to a confirmed planet.',
      'Dos caídas con puntuaciones casi idénticas. Solo la primera corresponde a un planeta confirmado.')}</p>
    <div class="cases">${example(0)}${example(1)}</div>
    <p class="case-units">${t('Relative flux (%) · Two 48-hour windows','Flujo relativo (%) · Dos ventanas de 48 horas')}</p>
    <p class="errors">${t('At 0.5 we found 75 of 91 planets, missed 16 and raised 55 false alarms.',
      'Con el umbral en 0,5 detectamos 75 de 91 planetas. Se nos escaparon 16 y hubo 55 falsas alarmas.')}</p>
    ${art('tee-foot','case-divider')}
    <p class="caveat">${t('These stars already had labels. How well would the model rank unconfirmed candidates from a new catalogue?',
      'Probamos con estrellas ya clasificadas. ¿Cómo ordenaría el modelo los candidatos sin confirmar de otro catálogo?')}</p>
    ${note('limits',t('An experiment that failed','Un experimento que falló'))}
  </article>`
}

function commentary(key,t) {
  if (key==='training') return [
    t('Inside the model','Dentro del modelo'),
    `<p>${t('We interpolated internal gaps of up to five samples, filled longer gaps with the normalized median and kept a validity mask. We cropped or padded each curve to 18,000 time steps. Both models then standardized each curve separately, using z = (x − μ) / σ.',
      'Interpolamos huecos internos de hasta cinco muestras. En los largos pusimos la mediana normalizada y conservamos una máscara de validez. Recortamos o rellenamos cada curva hasta 18.000 pasos. Ambos modelos estandarizaron cada curva por separado con z = (x − μ) / σ.')}</p>
    ${ledger(t('Architecture','Arquitectura'),[t('Setting','Ajuste'),'CNN','Mamba'],[
      [t('Parameters','Parámetros'),t('62,881','62.881'),t('131,393','131.393')],
      [t('Blocks','Bloques'),'4 × Conv1D','4 × Mamba'],
      [t('Optimizer','Optimizador'),'Adam','AdamW'],
      [t('Batch size','Lote'),'16','16'],
      [t('Learning rate','Tasa de aprendizaje'),t('0.0005','0,0005'),t('0.0015','0,0015')],
      [t('Max. epochs','Épocas máx.'),'50','50'],
    ])}
    <p>${t('Mamba projects each reading into 64 channels and uses a state size of 16. We used weighted binary cross-entropy and clipped the gradient norm at 1. The symbol η denotes the learning rate.',
      'Mamba proyecta cada lectura en 64 canales y usa un estado de dimensión 16. Usamos entropía cruzada binaria ponderada y limitamos la norma del gradiente a 1. La letra η indica la tasa de aprendizaje.')}</p>
    <p>${t('We averaged probabilities from five runs with seeds','Promediamos las probabilidades de cinco entrenamientos con las semillas')} 42, 123, 456, 789 ${t('and','y')} 2024.</p>`,
    'configs/mamba_small.yaml']
  if (key==='auc') return [
    t('Reading the ROC curve','Cómo leer la curva ROC'),
    `<div class="roc-large">${roc(t)}</div>
    <p>${t('Left to right, the fraction of negative cases flagged. Bottom to top, the fraction of known planets recovered. At 0.5 the gold point sits at 55/146 and 75/91.',
      'A la derecha aumenta la fracción de negativos marcados y hacia arriba la de planetas recuperados. Con el umbral en 0,5, el punto dorado está en 55/146 y 75/91.')}</p>
    <p>${t('An AUC of 0.806 means that a randomly paired planet and false positive were ordered correctly about 81% of the time, counting ties as half. Accuracy at 0.5 was 70.0%.',
      'Un AUC de 0,806 indica que el modelo ordenó correctamente cerca del 81 % de los pares planeta–falso positivo, contando medio acierto por empate. Con el umbral en 0,5 la exactitud fue del 70,0 %.')}</p>
    <p>${t('We resampled the same test stars in pairs of model scores 2,000 times. Using unrounded AUC values, the gain over the CNN was +0.2014, with a 95% bootstrap interval of +0.129 to +0.276. The paired DeLong test gave',
      'Remuestreamos 2.000 veces las estrellas de prueba manteniendo juntas ambas puntuaciones. Con los valores sin redondear, la mejora frente a la CNN fue de +0,2014, con un intervalo bootstrap del 95 % de +0,129 a +0,276. La prueba pareada de DeLong dio')} <i>p</i> ≈ ${t('3.74','3,74')} × 10<sup>−8</sup>.</p>`,
    'paper/results/statistics.json']
  return [
    t('Adding another view','Añadir una segunda vista'),
    `<p>${t('In ExoMamba V1, we added a close-up of the predicted transit to the full light curve. We folded the signal by the catalogued orbital period, aligning repeated dips in a 201-point window.',
      'En ExoMamba V1 añadimos a la curva completa una vista del tránsito previsto. Plegamos la señal según el período orbital del catálogo para alinear las caídas en una ventana de 201 puntos.')}</p>
    <p>${t('Only 210 test stars had a usable local view. On that subset the dual-branch ExoMamba V1 ensemble scored 0.460 ROC AUC and AstroNet scored 0.716. Comparing either score directly to the 237-star table would mix test sets.',
      'Solo 210 estrellas de prueba tenían una vista local utilizable. En ese subconjunto, el conjunto de modelos ExoMamba V1 de dos ramas obtuvo un AUC ROC de 0,460 y AstroNet, 0,716. Compararlos directamente con la tabla de 237 estrellas mezclaría dos pruebas distintas.')}</p>
    <p>${t('This variant failed. The experiment cannot isolate whether the cause was the architecture, the optimization or the local features.',
      'Esta variante falló. El experimento no permite aislar si la causa fue la arquitectura, la optimización o la información de la vista local.')}</p>`,
    'paper/paper_ssm_tess_vetting.pdf']
}

function viewer(dialog,index,t) {
  dialog.innerHTML = `<form method="dialog"><button>${t('Close','Cerrar')} ×</button></form>
    <h2 id="notes-title">${t('The TESS observations','Observaciones de TESS')}</h2>
    <label class="star-choice">${t('Star','Estrella')}
      <span><select>${observations.map((item,i)=>`<option value="${i}">TIC ${item.tic} · ${item.label}</option>`).join('')}</select></span>
    </label>
    <p class="record-info" aria-live="polite"></p>
    <div class="time-choices"><button data-window="sector">${t('Full sector','Sector completo')}</button><button data-window="focus">48 h</button></div>
    <div class="light-plot"></div>
    <p class="units"></p>
    <label class="focus-span">${t('Move window','Mover ventana')} <input type="range" step=".01" min="0"></label>
    <p class="provenance"></p>
    <a class="source-file" target="_blank" rel="noopener noreferrer">${t('Open original FITS file','Abrir el archivo FITS original')} ↗</a>`
  const one = s=>dialog.querySelector(s)
  const chooser=one('select'), slider=one('input')
  chooser.value=String(index)
  let item, zoom=dialog.hasAttribute('data-detail')
  function draw() {
    const start=zoom?slider.valueAsNumber:null
    one('.light-plot').innerHTML=photometry(item,start)
    one('.units').textContent=t('Relative flux (%) · ','Flujo relativo (%) · ')+(zoom
      ? t('Hours since day ','Horas desde el día ')+number(start,t,2)
      : t('Days since first reading','Días desde la primera lectura'))
    for (const button of dialog.querySelectorAll('[data-window]'))
      button.setAttribute('aria-pressed',String(zoom===(button.dataset.window==='focus')))
    one('.focus-span').hidden=!zoom
    slider.setAttribute('aria-valuetext', t('Day ','Día ')+number(slider.valueAsNumber,t,2))
  }
  function select() {
    item=observations[Number(chooser.value)]
    const points=readings(item)
    slider.max=String(Math.floor((points.at(-1)[0]-2)*100)/100)
    slider.value=String(item.center-1)
    one('.record-info').textContent='Sector '+item.sector+' · '+rowLabel(item,t)+' · '+t('Mean Mamba score ','Puntuación media de Mamba ')+number(item.score,t)
    one('.provenance').textContent=points.length.toLocaleString(t('en-US','es-ES'))+t(
      ' valid readings at 2-minute cadence. PDCSAP flux as a percentage of the median. The line follows column medians, the lighter strokes show the measured range. Gaps are left blank.',
      ' lecturas válidas a intervalos de 2 minutos. Flujo PDCSAP como porcentaje de la mediana. La línea une las medianas por columna y los trazos claros muestran el rango observado. Se conservan los huecos.')
    one('.source-file').href='https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:TESS/product/'+item.file
    draw()
  }
  chooser.onchange=select
  slider.oninput=draw
  for (const button of dialog.querySelectorAll('[data-window]')) button.onclick=()=>{
    zoom=button.dataset.window==='focus'
    draw()
  }
  select()
}

export function installNotes(spread,t) {
  const dialog=document.createElement('dialog')
  dialog.id='field-notes'
  dialog.setAttribute('aria-labelledby','notes-title')
  document.body.append(dialog)
  dialog.addEventListener('pointerdown',e=>e.stopPropagation())
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  dialog.addEventListener('click',e=>{
    if (e.target!==dialog) return
    const r=dialog.getBoundingClientRect()
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close()
  })
  window.addEventListener('hashchange',()=>dialog.close())
  spread.addEventListener('click',e=>{
    const trigger=e.target.closest('[data-gloss]')
    if (!trigger || document.documentElement.hasAttribute('data-design') || e.defaultPrevented) return
    const key=trigger.dataset.gloss
    if (key==='curve') {
      dialog.toggleAttribute('data-detail',!!trigger.closest('.case'))
      viewer(dialog,Number(trigger.dataset.star||0),t)
    } else {
      const [title,content,source]=commentary(key,t)
      dialog.innerHTML=`<form method="dialog"><button>${t('Close','Cerrar')} ×</button></form>
        <h2 id="notes-title">${title}</h2>${content}
        <a target="_blank" rel="noopener noreferrer" href="https://github.com/JoseZum/ExoMamba/blob/main/${source}">${t('View source','Consultar fuente')} ↗</a>`
    }
    dialog.showModal()
    dialog.scrollTop=0
  })
}
