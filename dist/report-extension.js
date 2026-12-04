import {reportSections,reportTables,reportURL} from "./report-extension-data.js";
import {currentRole,onRoleChange} from "./role-state.js";
import {loadScenarios,fieldFor,MODELS,METRICS} from "./coverage-data.js";
import {initSpecialMap} from "./network-extension.js";
const $=id=>document.getElementById(id);
function el(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
function link(text,href){const a=el("a",text);a.href=href;return a}
const roles={a:"LTE B8",b:"LTE B7",c:"NR n41"};
const tables={4:{a:[14,15,18],b:[16],c:[17]},5:{a:[19],b:[20,22,23],c:[21]},6:{a:[24,25],b:[24,26],c:[24,27]},7:{a:[],b:[],c:[]},8:{shared:[28,29,30,31]},9:{shared:[32,33,34]}};
const explain={
4:["Радиус показывает, как далеко можно расположить терминал от базовой станции при заданной скорости.","Вычитаем запасы из аппаратного бюджета пункта 2, затем находим расстояние, на котором модель потерь достигает МДП. Берём меньший радиус DL/UL.","Чем меньше радиус, тем плотнее нужно размещать площадки. Это определяет количество оборудования и межсайтовое расстояние.",[5,6,7,8]],
5:["Сравниваем качество сигнала и спектральную эффективность при 50% и 100% нагрузки.","В MATLAB смоделированы 4000 абонентов. При двух нагрузках используются одинаковые положения и случайные потери. Здесь графики строятся по статистикам таблиц, не по отсутствующим массивам наблюдений.","Рост нагрузки увеличивает помехи и снижает скорость. Средняя SE позволяет оценить реальную пропускную способность соты.",[6,8,9]],
6:["Сопоставляем количество площадок по покрытию и по потребности в трафике.","Население из пункта 3 умножается на долю абонентов Ncell и нагрузку в час пик. Спрос делим на допустимую ёмкость сайта из пункта 5 и округляем вверх.","Планируем сеть по более строгому из двух условий: не оставить зону без сигнала и не допустить перегрузки.",[7,8,9]],
7:["Карта показывает, как распределяется сигнал от семи трёхсекторных площадок.","Используются сохранённые в репозитории поля потерь, мощности и SINR для той же расстановки, что в отчёте. Цвет соответствует значению в расчётной точке.","По карте видны провалы сигнала и участки сильных помех. Это помогает решить, где нужны дополнительные площадки и проверка рельефа.",[8,9]],
8:["Сравниваем сводную трёхслойную сеть в двух сценариях роста.","Сведения взяты из сводных таблиц отчёта. Площадки с несколькими слоями учитываются только один раз.","Проверяем, насколько базовый слой обеспечивает покрытие, а высокочастотные слои обслуживают спрос.",[9]],
9:["Сопоставляем решения для сложного горно-озёрного участка.","Координаты контрольных точек, аналитические радиусы и данные нагрузки взяты из пункта 9.1 отчёта.","Выбираем макрослой для непрерывности связи и малые соты для туристических зон с повышенной нагрузкой.",[92]]
};
function explanation(n,title,custom){const a=el("aside",undefined,"ext-explain");a.append(el("h3",title));const e=explain[n];["Что показывает","Как получено","Зачем нужно"].forEach((h,i)=>a.append(el("h4",h),el("p",custom?.[i]||e[i])));a.append(el("h4","Использование"));const links=el("div",undefined,"ext-links");for(const i of e[3])links.append(link("Пункт "+(i===92?"9.2":i),"#calc-"+i));a.append(links,link("Исходный отчёт",reportURL));return a}
function tableTitle(id){return reportTables[id].caption.replace(/^Таблица\s+\d+(?:\.\d+)+\.\s*/,"")}
function table(id){const {rows}=reportTables[id];const box=el("div",undefined,"report-table"),t=el("table");t.createCaption().textContent=tableTitle(id);const hr=t.createTHead().insertRow();rows[0].forEach(v=>hr.append(el("th",v)));const body=t.createTBody();for(const row of rows.slice(1)){const tr=body.insertRow();row.forEach((v,i)=>{const cell=el(i?"td":"th",v);cell.dataset.label=rows[0][i]||"";tr.append(cell)})}box.append(t);return box}
const num=s=>Number(String(s).replace(/\s/g,"").replace(",",".").replace(/−/g,"-"));
function svg(tag,attrs={},text){const n=document.createElementNS("http://www.w3.org/2000/svg",tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text!==undefined)n.textContent=text;return n}
function chart(title,categories,series,unit){const w=650,h=350,l=64,r=24,t=40,b=78;const root=svg("svg",{viewBox:"0 0 "+w+" "+h,role:"img","aria-label":title,class:"ext-chart"});const vals=series.flatMap(s=>s.values).filter(Number.isFinite),min=Math.min(0,...vals),max=Math.max(1,...vals),span=max-min;const y=v=>t+(max-v)*(h-t-b)/span;const palette=["#3583be","#54a99b","#b593da","#e3a15e","#607085"];for(let i=0;i<=4;i++){const v=min+span*i/4,yy=y(v);root.append(svg("line",{x1:l,x2:w-r,y1:yy,y2:yy,stroke:"#e3e9ee"}),svg("text",{x:l-9,y:yy+4,"text-anchor":"end"},Number(v.toFixed(2)).toLocaleString("ru-RU")))}root.append(svg("text",{x:l,y:18},unit));const group=(w-l-r)/categories.length,bw=Math.min(48,(group-16)/series.length);categories.forEach((c,i)=>{const cx=l+group*(i+.5);root.append(svg("text",{x:cx,y:h-b+21,"text-anchor":"middle"},c));series.forEach((s,j)=>{const v=s.values[i];if(!Number.isFinite(v))return;const x=cx+(j-series.length/2)*bw;const bar=svg("rect",{x,y:Math.min(y(v),y(0)),width:Math.max(3,bw-3),height:Math.max(1,Math.abs(y(v)-y(0))),rx:4,fill:palette[j%palette.length]});bar.append(svg("title",{},s.name+": "+v+" "+unit));root.append(bar)})});let lx=l;for(const [i,s] of series.entries()){root.append(svg("rect",{x:lx,y:h-25,width:12,height:12,rx:3,fill:palette[i%palette.length]}),svg("text",{x:lx+17,y:h-15},s.name));lx+=Math.min(190,25+s.name.length*7)}return root}
const C=["Плотная","Городская","Пригород","Открытая"];
function chartViews(n,k){const ret=[],push=(title,c,s,u,custom)=>ret.push({title,render:()=>chart(title,c,s,u),custom});if(n===4){let rs=reportTables[k==="a"?14:k==="b"?16:17].rows;let dl,ul,rad;if(k==="a"){dl=rs.slice(1).map(r=>num(r[4]));ul=rs.slice(1).map(r=>num(r[5]));}else if(k==="b"){dl=rs.slice(1,5).map(r=>num(r[4].split("/")[0]));ul=rs.slice(1,5).map(r=>num(r[4].split("/")[1]));}else rad=rs[6].slice(1).map(num);push("Предельные дальности по классам",C,rad?[{name:"Ограничивающий радиус",values:rad}]:[{name:"DL",values:dl},{name:"UL",values:ul}],"м");const counts=k==="a"?reportTables[15].rows.slice(1,5).map(r=>num(r[5])):k==="b"?rs.slice(1,5).map(r=>num(r[7])):rs[8].slice(1).map(num);push("Площадки по покрытию",C,[{name:"Сайты",values:counts}],"шт.");if(k==="a"){const rows=reportTables[18].rows.slice(1);push("TR 38.901 и Хата",C,[{name:"TR 38.901",values:rows.map(r=>num(r[1]))},{name:"Хата",values:rows.map(r=>num(r[2]))}],"м",["Сравнение дальностей по двум моделям. Экстраполяция Хата не является основой планирования.","Значения из расчётов радиусов.","В открытой местности Хата завышает радиус; план рассчитан по TR 38.901."]);}}
if(n===5){const r=reportTables[{a:19,b:20,c:21}[k]].rows;for(const [i,u] of [[1,"дБ"],[2,"бит/(с·Гц)"],[3,"бит/(с·Гц)"],[4,"%"]])push(r[i][0],["50%","100%"],[{name:"Нагрузка",values:r[i].slice(1).map(num)}],u);if(k==="b"){const r=reportTables[22].rows;for(const row of r.slice(1)){if(/число сайтов|площадок/i.test(row[0])&&row.slice(1).every(v=>Number.isFinite(num(v)))){push(row[0],["FDD","TDD 1","TDD 2"],[{name:"Количество",values:row.slice(1).map(num)}],"шт.");break}}}}
if(n===6){const r=reportTables[{a:25,b:26,c:27}[k]].rows.slice(1,5);push("Покрытие или ёмкость — 2026",C,[{name:"Покрытие",values:r.map(v=>num(v[1]))},{name:"Ёмкость",values:r.map(v=>num(v[2]))}],"сайтов");push("Потребность в площадках: 2026 → 2031",C,[{name:"2026",values:r.map(v=>num(v[4]))},{name:"2031",values:r.map(v=>num(v[5]))}],"сайтов");}
if(n===8){const rows=reportTables[29].rows;push("Доля населения с покрытием",["B8","B7","n41"],[{name:"2026",values:rows.slice(1,4).map(r=>num(r[4]))},{name:"2031",values:rows.slice(4,7).map(r=>num(r[4]))}],"%");push("Спрос и допустимая ёмкость",["2026","2031"],[{name:"Спрос",values:reportTables[30].rows.slice(1).map(r=>num(r[3]))},{name:"При 70%",values:reportTables[30].rows.slice(1).map(r=>num(r[2]))}],"Гбит/с");}
if(n===9){push("Потери в точке причала",["Макросайт B8","Малая сота B7"],[{name:"Потери",values:[91.4,59.1]}],"дБ",["В точке Boat Ghat потери снижаются на 32,3 дБ.","Числа из профиля Longley–Rice в пункте 9.1.3 отчёта.","Подтверждает смысл установки малой соты у причала."]);push("Допустимая ёмкость и спрос",["DL","UL"],[{name:"Ёмкость",values:[103.20,35.73]},{name:"Спрос",values:[48.28,10.61]}],"Мбит/с");}
return ret}
function heatView(k,model,metric){const out=el("div");out.append(el("p","Загрузка расчётного поля…"));loadScenarios().then(scenarios=>{const s=scenarios.find(x=>x.key===k),f=fieldFor(s,model,new Set(s.sites.map(x=>x.id)),"all");const range=METRICS[metric].range,c=el("canvas",undefined,"ext-heat");c.width=c.height=s.size;c.setAttribute("aria-label",MODELS[model]+" "+METRICS[metric].name);c.setAttribute("role","img");const ctx=c.getContext("2d"),im=ctx.createImageData(s.size,s.size);const stops=[[40,73,165],[66,183,204],[243,213,76],[199,62,56]];for(let i=0;i<f[metric].length;i++){const v=Math.max(0,Math.min(.99999,(f[metric][i]-range[0])/(range[1]-range[0])))*3,j=Math.floor(v),t=v-j;for(let b=0;b<3;b++)im.data[4*i+b]=Math.round(stops[j][b]*(1-t)+stops[j+1][b]*t);im.data[4*i+3]=255}ctx.putImageData(im,0,0);out.replaceChildren(c,el("div",undefined,"ext-scale"));const rr=el("div",undefined,"ext-range");rr.append(el("span",range[0]+" "+METRICS[metric].unit),el("span",range[1]+" "+METRICS[metric].unit));out.append(rr,el("p",s.name+" · "+s.size+" × "+s.size+" · шаг "+s.step+" м"),el("p", "Доля точек выше порога SINR: "+(100*f.covered/(s.size*s.size)).toFixed(2)+"%"));}).catch(err=>out.replaceChildren(el("p","Поле недоступно: "+err.message,"ext-warning")));return out}
function narrative(n,k){const box=el("div",undefined,"ext-narrative");const arr=reportSections[n].items.filter(p=>(p.role==="shared"||p.role===k)&&!p.sub.startsWith("9.2")&&!/^График |^Рисунок /.test(p.text));for(const p of arr){if(p.heading)box.append(el("h4",p.text));else box.append(el("p",p.text.replaceAll("по таблице 3.2","по данным оценки застройки").replaceAll("в таблице 3.2","в разделе «Площадь и застройка»")))}return box}
/* Keep each result table on its own carousel page, with the original caption
   as the visible heading. All numbers remain in report-extension-data.js. */
const tableGuidance={
  14:["Запасы, допустимые потери и дальности LTE B8 по классам местности.","Здесь объединены расчёты DL и UL для каждого класса.","Показывает, какое направление связи ограничивает дальность."],
  15:["Потребное число площадок LTE B8 по классам местности.","Количество сайтов рассчитано из площади класса, радиуса и межсайтового расстояния.","Позволяет оценить число площадок для покрытия региона."],
  16:["Запасы, допустимые потери, дальности и сайты LTE B7.","Расчёты выполнены отдельно для каждого класса местности.","Сопоставление дальностей и плотности площадок показывает требования к покрытию."],
  17:["Радиусы и число сайтов NR n41 на общей сетке классов.","В таблице сопоставлены показатели для четырёх классов местности.","Результаты определяют потребность в площадках NR n41 по покрытию."],
  18:["Сопоставление радиусов LTE B8 для двух моделей распространения.","Значения TR 38.901 и Хата приведены для одних и тех же классов.","Позволяет увидеть расхождение оценок дальности между моделями."],
  19:["Статистики SINR и спектральной эффективности LTE B8.","Сравниваются нагрузка варианта и полная нагрузка.","Показывает изменение качества канала при росте нагрузки."],
  20:["Статистики системного моделирования LTE B7.","Приведены результаты при 50 % и 100 % нагрузки.","Можно сравнить SINR, спектральную эффективность и долю абонентов ниже порога."],
  21:["Статистики системного моделирования NR n41.","В таблице приведены две нагрузки, показатели SINR, SE и пропускной способности.","Позволяет оценить влияние загрузки на результаты NR n41."],
  22:["Сопоставление покрытия и потребности в площадках LTE FDD и TDD.","Сравниваются FDD и две конфигурации TDD для заданных параметров.","Показывает влияние распределения ресурсов на радиус и число площадок."],
  23:["Пропускная способность и число абонентов для вариантов FDD и TDD.","Параметры рассчитаны для трёх сопоставляемых конфигураций.","Позволяет сопоставить обслуживаемый трафик и число абонентов."],
  24:["Расчётная нагрузка в час пик по классам местности.","Трафик рассчитан для населения и структуры DL по условиям пункта 6.","На этой нагрузке основана потребность в ёмкости сети."],
  25:["Число площадок LTE B8 по покрытию и пропускной способности.","Для каждого класса сопоставлены ограничения по покрытию и ёмкости.","Большее из двух требований определяет план сети."],
  26:["Число площадок LTE B7 по покрытию и пропускной способности.","Для классов территории учтены сценарии 2026 и 2031 гг.","Сравнение показывает, когда нагрузка становится определяющей."],
  27:["Число площадок NR n41 по покрытию и ёмкости.","Результаты для роли В сведены по классам и двум годам.","Для каждого класса выбирается большее число площадок."],
  28:["Размещение физических площадок, установок и секторов.","В таблице сопоставлены классы местности и периоды планирования.","Одна физическая площадка может объединять несколько радиослоёв."],
  29:["Покрытие LTE B8, LTE B7 и NR n41.","Площадь покрытия и доля населения приведены отдельно по годам.","Позволяет сопоставить охват слоёв без повторного подсчёта площадок."],
  30:["Суммарная ёмкость сети и обслуженный спрос.","Для 2026 и 2031 гг. показаны расчётная и допустимая ёмкости.","Сопоставление со спросом показывает запас сети."],
  31:["Влияние исходных параметров на число площадок.","Сравниваются варианты проникновения, покрытия, помех и оборудования.","Можно увидеть, какие допущения заметно влияют на план."],
  32:["Расчётная нагрузка на объекте «Холм Анаду — склон Ранибан».","Число абонентов и удельный трафик даны по зонам объекта.","Помогает оценить потребность в ёмкости на отдельных участках."],
  33:["Сравнение вариантов покрытия и ёмкости на холме Анаду.","По критериям таблицы сопоставлены три варианта организации связи.","Позволяет увидеть различия между вариантами и выбранное решение."],
  34:["Бюджет канала и радиус малой соты LTE B7.","Сопоставлены порог объекта и базовый порог варианта 9.","Показывает влияние требований к скорости на бюджет и радиус малой соты."]
};
function tableView(id){
  return {
    title:tableTitle(id),
    tableOnly:true,
    render:()=>table(id),
    custom:tableGuidance[id]
  };
}
const sectionSelections=new Map();
function build(n,k){const holder=$("ext-content-"+n);if(!holder)return;
const previousSelection=sectionSelections.get(n);
const previousDetails=holder.querySelector(".report-details");
const wasOpen=!!previousDetails?.open;
const previousNarrativeScroll=previousDetails?.querySelector(".ext-narrative")?.scrollTop||0;
const previousVisualScroll=holder.querySelector(".ext-slide:not(.ext-slide-outgoing) .ext-visual")?.scrollTop||0;
const previousExplainScroll=holder.querySelector(".ext-slide:not(.ext-slide-outgoing) .ext-explain")?.scrollTop||0;
const ids=tables[n][k]||tables[n].shared||[];
// Keep the coverage map first in section 7. Every table in other sections
// occupies its own slide, followed by the existing graphs.
const views=n===7?[]:ids.map(tableView);
views.push(...chartViews(n,k));
if(n===7){
  const graphNumbers={a:[[1,2],[7,8],[9,10]],b:[[3,4],[11,12],[13,14]],c:[[5,6],[15,16],[17,18]]};
  for(let model=0;model<3;model++)for(const [metricIndex,metric] of ["signal","sinr"].entries()){
    const num=graphNumbers[k][model][metricIndex];
    const title=MODELS[model]+" · "+METRICS[metric].name;
    views.push({title,render:()=>{
      const img=el("img");
      img.className="ext-report-chart";
      img.alt="График 7."+num+". "+title;
      img.src="./images/report7/graph-7-"+num+"."+(num>=15?"jpg":"png");
      img.loading="lazy";
      return img;
    },custom:[metric==="signal"?"Карта мощности сигнала из исходного отчёта.":"Карта отношения сигнала к помехам и шуму из исходного отчёта.",model===2?"Результат MATLAB Site Viewer с моделью Longley–Rice.":model===1?"Результат MATLAB Site Viewer с моделью close-in.":"Результат собственной модели MATLAB.",metric==="sinr"?"Помогает обнаружить участки с сильными помехами.":"Помогает определить зоны уверенного приёма и радиотени."]});
  }
}
holder.replaceChildren();
const card=el("div",undefined,"ext-carousel"),
  viewport=el("div",undefined,"ext-viewport"),
  dots=el("div",undefined,"ext-dots");
dots.setAttribute("role","group");
dots.setAttribute("aria-label","Выбор таблицы или графика");
let active=-1,current=null,sliding=false,queued=null;
const controls=views.map((v,i)=>{
  const b=el("button");b.type="button";b.title=v.title;
  b.setAttribute("aria-label",v.title);
  b.addEventListener("click",()=>select(i));
  dots.append(b);return b;
});
function makeSlide(i){
  const v=views[i],slide=el("div",undefined,"ext-track ext-slide"),
    visual=el("div",undefined,"ext-visual");
  if(!v.tableOnly)visual.append(el("h3",v.title));
  visual.append(v.render());
  if(v.tableOnly&&[4,6,8,9].includes(n)){
    slide.classList.add("ext-slide-table");
    const scrollRegion=visual.querySelector(".report-table");
    scrollRegion.tabIndex=0;
    scrollRegion.setAttribute("role","region");
    scrollRegion.setAttribute("aria-label",v.title);
  }
  slide.append(visual,explanation(n,v.title,v.custom));
  return slide;
}
function indicate(i){
  controls.forEach((b,j)=>b.setAttribute("aria-current",String(j===i)));
  dots.setAttribute("aria-label","Выбор таблицы или графика: "+(i+1)+" из "+views.length+" · "+views[i].title);
}
function select(i,direction){
  const next=(i%views.length+views.length)%views.length;
  if(sliding){queued=next===active?null:{index:next,direction};return}
  if(next===active)return;
  const previous=current,dir=direction??(next>active?1:-1);
  const slide=makeSlide(next);
  active=next;current=slide;indicate(next);
  sectionSelections.set(n,{index:next,title:views[next].title});
  if(!previous){
    viewport.replaceChildren(slide);return;
  }
  sliding=true;
  previous.inert=true;
  previous.setAttribute("aria-hidden","true");
  previous.classList.add("ext-slide-outgoing");
  slide.inert=true;
  // Put the incoming page outside the fixed viewport before starting the transition.
  slide.style.transform="translate3d("+(dir*100)+"%,0,0)";
  previous.style.transform="translate3d(0,0,0)";
  viewport.append(slide);
  viewport.classList.add("ext-sliding");
  // Commit the starting transform to layout, even in browsers that batch DOM writes.
  void slide.offsetWidth;
  let completed=false,timer=0;
  function finish(){
    if(completed)return;
    completed=true;
    clearTimeout(timer);
    slide.removeEventListener("transitionend",onEnd);
    viewport.classList.remove("ext-slide-moving");
    previous.remove();
    slide.style.transform="";
    slide.inert=false;
    viewport.classList.remove("ext-sliding");
    sliding=false;
    const pending=queued;queued=null;
    if(pending&&viewport.isConnected)select(pending.index,pending.direction);
  }
  function onEnd(e){
    if(e.target===slide&&e.propertyName==="transform")finish();
  }
  slide.addEventListener("transitionend",onEnd);
  requestAnimationFrame(()=>{
    if(!viewport.isConnected){finish();return}
    viewport.classList.add("ext-slide-moving");
    // A second frame keeps the initial and final transforms in separate paints.
    requestAnimationFrame(()=>{
      if(!viewport.isConnected){finish();return}
      previous.style.transform="translate3d("+(-dir*100)+"%,0,0)";
      slide.style.transform="translate3d(0,0,0)";
      timer=setTimeout(finish,850);
    });
  });
}
function step(dir){
  const base=queued?.index??active;
  select(base+dir,dir);
}
dots.addEventListener("keydown",e=>{
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    e.preventDefault();const dir=e.key==="ArrowRight"?1:-1;
    const next=((queued?.index??active)+dir+views.length)%views.length;
    step(dir);controls[next].focus();
  }
});
let touch;
viewport.addEventListener("touchstart",e=>touch=[e.changedTouches[0].clientX,e.changedTouches[0].clientY],{passive:true});
viewport.addEventListener("touchend",e=>{
  if(!touch)return;
  const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];
  if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1);
  touch=null;
},{passive:true});
viewport.addEventListener("touchcancel",()=>touch=null,{passive:true});
card.append(viewport,dots);holder.append(card);
const matching=previousSelection?views.findIndex(v=>v.title===previousSelection.title):-1;
const initial=matching>=0?matching:(previousSelection?.index<views.length?previousSelection.index:0);
select(initial);
const detail=el("details",undefined,"report-details"),notes=narrative(n,k);
detail.open=wasOpen;detail.append(el("summary","Подробный расчёт и пояснения из отчёта"),notes);holder.append(detail);
if(previousSelection){
  card.classList.add("role-content-enter");
  if(wasOpen){notes.scrollTop=previousNarrativeScroll;notes.classList.add("role-content-enter")}
  if(initial===previousSelection.index){
    current.querySelector(".ext-visual").scrollTop=previousVisualScroll;
    current.querySelector(".ext-explain").scrollTop=previousExplainScroll;
  }
}
}
const F={
4:[["Запас с учётом проникновения",["Σ",["pⱼ","Доля сценария проникновения j"]," · Φ( (",["M","Суммарный запас, дБ"]," − ",["μⱼ","Среднее значение потерь проникновения, дБ"],") / √(",["σSF²","Дисперсия затенения"]," + ",["σO2I,j²","Дисперсия потерь проникновения"],")) = ",["pкр","Вероятность покрытия на краю: 0,90"]]],["Максимально допустимые потери",[["МДП","Допустимые потери распространения, дБ"]," = ",["B","Аппаратный бюджет из пункта 2, дБ"]," − ",["M","Суммарный запас, дБ"]]],["Радиус и межсайтовое расстояние",[["R","Радиус соты, м"]," = min(",["dDL","Дальность DL при PL = МДП DL"],", ",["dUL","Дальность UL при PL = МДП UL"],"); ",["ISD","Расстояние между площадками"]," = 1,5 · ",["R","Радиус соты"]]],["Число сайтов",[["Nₖ","Число площадок класса k"]," = ⌈",["Sₖ","Площадь класса, км²"]," / (3√3/2 · ",["Rₖ²","Квадрат радиуса в км"],")⌉"]],["Трёхмерная дальность",[["d₃D","Пространственное расстояние, м"]," = √(",["d₂D²","Квадрат горизонтального расстояния"]," + (",["hBS","Высота антенны БС"]," − ",["hUE","Высота терминала"],")²)"]]],
5:[["SINR в точке",[["SINRᵢ","Отношение мощности сигнала к шуму и помехам"]," = ",["Sᵢ","Полезный сигнал в линейной шкале"]," / (",["N","Тепловой шум"]," + ",["η","Нагрузка соседних сот"]," · Σ",["Iᵢⱼ","Мощность мешающего сектора"],")"]],["Эмпирическое распределение",[["Fₓ(x)","Доля наблюдений не выше x"]," = (1/",["n","Количество наблюдений"],") Σ 1(",["Xᵢ","Значение SINR или SE у i-го абонента"]," ≤ x)"]],["Пропускная способность",[["Cсоты","Скорость одного сектора, Мбит/с"]," = ",["SEср","Средняя спектральная эффективность"]," · ",["W","Занятая полоса RB, МГц"]," · ",["ν","Доля кадра"]," · (1 − ",["OH","Служебные ресурсы"],") · ",["KMU","Коэффициент MU-MIMO"],"; ",["Cсайта","Скорость трёхсекторной площадки"]," = 3 · Cсоты"]],["Поправка TDD по UL",[["ΔUL","Оценка снижения МДП UL, дБ"]," ≈ 10 lg(1 / ",["νUL","Доля кадра восходящего канала"],")"]]],
6:[["Скорость одного абонента в ЧНН",[["rаб","Средняя скорость абонента, Мбит/с"]," = ",["Vмес","ГБ в месяц"]," · 8000 · ",["kЧНН","Доля суточного трафика в ЧНН"]," · ",["kDL","Доля нисходящего трафика"]," / (",["D","Дней в месяце"]," · 3600)"]],["Нагрузка и плотность",[["Tₖ","Суммарный спрос класса, Мбит/с"]," = ",["q","Доля абонентов Ncell"]," · ",["Pₖ","Население класса"]," · ",["rаб","Скорость абонента в ЧНН"],"; ",["wₖ","Плотность нагрузки"]," = Tₖ / ",["Sₖ","Площадь класса"]]],["Требуемые площадки",[["Nёмк","Площадки по ёмкости"]," = ⌈",["Tₖ","Спрос класса"]," / (",["u","Допустимая загрузка 70%"]," · ",["Cсайта","Ёмкость площадки"],")⌉; ",["N","Итоговое число площадок"]," = max(",["Nпокр","Площадки по покрытию"],", Nёмк)"]],["Порог смены ограничения",[["V*","Месячный объём при равенстве спроса и ёмкости"]," = ",["V₀","Базовый объём"]," · Nпокр · u · Cсайта / Tₖ; ",["t*","Число лет до порога"]," = lg(V*/V₀) / lg(1 + ",["g","Годовой темп роста трафика"],")"]]],
7:[["Мощность лучшего сектора",[["Pmax","Максимальная мощность на RB"]," = maxⱼ(",["Pⱼ","Мощность на приёмнике от сектора j, дБм"],")"]],["Close-in",[["PL","Потери распространения, дБ"]," = 32,4 + 20 lg(",["fc","Частота, ГГц"],") + 20 lg(",["d₀","Опорная дальность 9,79 м"],") + 10 · ",["α","Показатель потерь 3,908"]," · lg(",["d","Наклонное расстояние, м"],"/d₀)"]],["Доля площади выше порога",[["p","Доля точек выше порога"]," = ",["N≥","Количество точек с SINR не ниже порога"]," / ",["N","Общее число расчётных точек"]]],["Межсотовые помехи",[["SINR","Отношение сигнала к шуму и помехам"]," = ",["S","Мощность лучшего сектора, линейная"]," / (",["N","Шум, линейная мощность"]," + ",["η","Нагрузка соседей"]," Σ",["I","Мощности остальных секторов"],")"]]],
8:[["Доступность слоя",[["d","Расстояние до ближайшей площадки"]," ≤ ",["Rₖ","Радиус для класса местности в точке приёма"]]],["Допустимая ёмкость",[["Cдоп","Допустимая суммарная ёмкость"]," = ",["u","Загрузка 70%"]," · Σ",["Cⱼ","Пропускная способность установки j"]]]],
9:[["Условие связи",[["Lтр","Потери по трассе с учётом рельефа"]," ≤ ",["МДП","Максимально допустимые потери"]]],["Спрос и необходимая ёмкость",[["T","Суммарная нагрузка в час пик"]," = ",["Nаб","Расчётное число абонентов"]," · ",["rаб","Нагрузка одного абонента"],"; ",["Cтр","Требуемая ёмкость"]," = T / ",["u","Допустимая загрузка"]]]]
};
for(const [n,formulas] of Object.entries(F)){const node=$("ext-formula-"+n);for(const [title,parts] of formulas){const card=el("article",undefined,"formula-card"),row=el("div",undefined,"formula-line");card.append(el("h4",title));for(const p of parts){if(Array.isArray(p)){const b=el("button",p[0],"formula-term");b.type="button";b.dataset.definition=p[1];b.setAttribute("aria-label",p[0]+". "+p[1]);row.append(b)}else row.append(p)}card.append(row);node.append(card)}}
for(const n of [4,5,6,7])build(n,currentRole());onRoleChange(k=>{for(const n of [4,5,6,7])build(n,k)});build(8,"shared");build(9,"shared");

const special=el("div",undefined,"map-card ext-map-workspace");special.innerHTML='<div id="special-map" class="ext-map" aria-label="Карта холма Анаду"></div><aside class="ext-map-control"><h3>Холм Анаду</h3><p>Выберите точку или станцию. Круги показывают аналитический радиус, не поле Longley–Rice.</p><label><input id="special-macro" type="checkbox" checked> Макросайт LTE B8</label><label><input id="special-small" type="checkbox" checked> Малые соты LTE B7</label><p><a href="#calc-4">Как получены радиусы · п. 4</a></p></aside><aside id="special-drawer" class="ext-drawer" hidden></aside>'; $("ext-content-9").prepend(special);
const questions=[["А · Как удвоение трафика за пять лет влияет на план?","9.2.1"],["Б · Какой шаблон TDD оптимален для Покхары?","9.2.2"],["В · Как различаются модели UMa NLOS, Longley–Rice и трассировка лучей?","9.2.3"]];
for(const [q,sub] of questions){const d=el("details",undefined,"ext-faq");d.append(el("summary",q));for(const p of reportSections[9].items.filter(x=>x.sub===sub&&!x.heading&&!/^График /.test(x.text)))d.append(el("p",p.text));if(sub==="9.2.2")d.append(table(35));const ls=el("div",undefined,"ext-links");ls.append(link("Пункт 6","#calc-6"),link("Пункт 7","#calc-7"),link("Пункт 8","#calc-8"));d.append(ls);$("ext-faq").append(d)}
const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){initSpecialMap();observer.disconnect()}},{rootMargin:"400px"});observer.observe(special);
