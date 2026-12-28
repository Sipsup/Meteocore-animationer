import {HOUR} from './dini.js?v=5';
import {localText,utcText} from './render.js?v=5';
export const MODELS=[
 {id:'DINI',label:'DMI HARMONIE DINI',api:'dmi_harmonie_arome_europe',color:'#1256ae',marker:'diamond'},
 {id:'IFS',label:'ECMWF IFS',api:'ecmwf_ifs',color:'#c04b00',marker:'circle'},
 {id:'ICON-D2',label:'DWD ICON-D2',api:'icon_d2',color:'#007963',marker:'square'},
 {id:'AIFS',label:'ECMWF AIFS Single',api:'ecmwf_aifs025_single',color:'#8439a3',marker:'triangle'}
];
import {COMPARISON_PRODUCTS} from './comparison-products.js?v=5';
export {COMPARISON_PRODUCTS};
const BASE='https://single-runs-api.open-meteo.com/v1/forecast';
const fail=m=>{throw Error('Modelsammenligning: '+m)};
const fmt=new Intl.NumberFormat('da-DK',{maximumFractionDigits:1,minimumFractionDigits:1});
function instant(v){const t=typeof v==='number'?v:typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)?Date.parse(v):NaN;if(!Number.isFinite(t)||t%HOUR!==0)fail('tider skal være hele UTC-timer med tidszone');return t}
export function normalizeCase(c){
 if(!Object.hasOwn(COMPARISON_PRODUCTS,c.product)||typeof c.title!=='string'||!c.title.trim()||typeof c.subtitle!=='string'||!c.subtitle.trim()||typeof c.source!=='string'||!c.source.trim())fail('produkt, titel, sted og kilde er påkrævet');
 const times=c.times.map(instant),n=times.length;if(n<2||n>49||times.some((x,i)=>i>0&&x-times[i-1]!==HOUR))fail('2–49 sammenhængende timer kræves');
 if(Object.keys(c.forecasts).length!==4||Object.keys(c.model_runs).length!==4||MODELS.some(m=>!Object.hasOwn(c.forecasts,m.id)||!Object.hasOwn(c.model_runs,m.id)))fail('kræver netop DINI, IFS, ICON-D2 og AIFS');
 const spec=COMPARISON_PRODUCTS[c.product],runs={},values={},availability={},valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=spec.minimum&&(spec.maximum===null||v<=spec.maximum);const lag=spec.interval_hours*HOUR;
 const declared=c.availability;
 if(declared!==undefined&&(!declared||typeof declared!=='object'||Array.isArray(declared)||Object.keys(declared).length!==4||MODELS.some(m=>!Object.hasOwn(declared,m.id))))fail('dækning skal angives for alle fire modeller');
 for(const m of MODELS){
  const key=m.id,a=c.forecasts[key];if(!Array.isArray(a)||a.length!==n||a.some(v=>v!==null&&!valid(v)))fail('ugyldige værdier: '+key);
  const missing=times.filter((t,i)=>a[i]===null),state=missing.length===n?'missing':missing.length?'partial':'complete';
  const d=declared?.[key],canonical=missing.map(t=>new Date(t).toISOString().replace('.000Z','Z'));
  if(declared!==undefined){
   if(!d||d.state!==state||d.n!==n-missing.length||d.expected_n!==n||!Array.isArray(d.missing_times)||d.missing_times.length!==missing.length||d.missing_times.some((t,i)=>instant(t)!==missing[i])||(missing.length&&(typeof d.reason!=='string'||!d.reason.trim())))fail('dækningen svarer ikke til de faktiske værdier: '+key);
  }else if(state==='missing')fail('manglende model kræver dokumenteret dækning: '+key);
  if(c.model_runs[key]===null){if(state!=='missing'||declared===undefined)fail('ukendt modelstart uden dokumenteret mangel: '+key);runs[key]=null}
  else {runs[key]=instant(c.model_runs[key]);if(runs[key]+lag>times[0])fail('gyldighed før modelstart: '+key)}
  values[key]=a;availability[key]={state,n:n-missing.length,expected_n:n,missing_times:canonical,reason:d?.reason??(state==='partial'?'Manglende gyldigheder':'')};
 }
 if(!MODELS.some(m=>availability[m.id].n>0))fail('ingen modeller har data');
 if(c.metadata?.reference_available!==undefined&&c.metadata.reference_available!==(availability.DINI.n>0))fail('DINI-referencens dækning stemmer ikke');
 let eps=null;
 if(c.eps){if(!['temperature','visibility','precipitation6h'].includes(c.product))fail('intet direkte DINI EPS-produkt for parameteren');const e=c.eps;if(typeof e.source!=='string'||!e.source.trim())fail('mangler EPS-kilde');const run=instant(e.run);
 if(run+lag>times[0]||!Array.isArray(e.values)||e.values.length!==n||e.values.some(q=>!Array.isArray(q)||q.length!==3||q.some(v=>v!==null&&!valid(v))))fail('ugyldige EPS-tripletter');
 const q=e.values.map(a=>a.every(valid)?a:null);if(!q.some(x=>x)||q.some(a=>a&&(a[0]>a[1]||a[1]>a[2])))fail('EPS-fraktiler krydser eller mangler');eps={run,values:q,source:e.source};}
 return {...c,times,runs,values,eps,availability,unit:spec.unit,spec};
}
export function comparisonWindow(now=Date.now(),hours=24){
 if(![12,24,36].includes(hours))fail('ugyldig prognoselængde');
 const first=(Math.floor(now/HOUR)+1)*HOUR,run=Math.floor((now-8*HOUR)/(6*HOUR))*6*HOUR,times=Array.from({length:hours+1},(_,i)=>first+i*HOUR);
 return {run,times};
}
export function comparisonURL(lat,lon,run,product='temperature'){
 const spec=COMPARISON_PRODUCTS[product];if(!spec?.api_field)fail('parameteren mangler hos mindst én model');
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<53||lat>59.2||lon<4.8||lon>17.2)fail('vælg punkt i Danmark/nærområdet');
 if(!Number.isFinite(run)||run%(6*HOUR)!==0)fail('kræver eksplicit fælles 6-timers modelstart');
 const query=new URLSearchParams({latitude:String(lat),longitude:String(lon),hourly:spec.api_field,models:MODELS.map(m=>m.api).join(','),run:new Date(run).toISOString().slice(0,16),timezone:'UTC',elevation:'nan',cell_selection:'nearest',wind_speed_unit:'ms'});
 return BASE+'?'+query.toString();
}
export function parseComparison(raw,lat,lon,run,times,product='temperature'){
 const spec=COMPARISON_PRODUCTS[product];if(!spec?.api_field)fail('ukendt live-parameter');
 if(!raw?.hourly||raw.utc_offset_seconds!==0||!Number.isFinite(raw.latitude)||!Number.isFinite(raw.longitude)||Math.hypot((raw.latitude-lat)*111,(raw.longitude-lon)*64)>25)fail('uventet punkt eller tidszone');
 const h=raw.hourly,t=h.time;if(!Array.isArray(t)||!t.length||Date.parse(t[0]+'Z')!==run||t.some((v,i)=>Date.parse(v+'Z')!==run+i*HOUR))fail('uventet modelstart eller tidsakse');
 const rows=Object.fromEntries(t.map((v,i)=>[Date.parse(v+'Z'),i])),forecasts={},model_runs={};
 for(const m of MODELS){
  const key=spec.api_field+'_'+m.api,a=h[key];
  if(raw.hourly_units?.[key]!==spec.api_unit||!Array.isArray(a)||a.length!==t.length)fail('mangler felt/enhed: '+m.id);
  if(a.some(v=>v!==null&&(typeof v!=='number'||!Number.isFinite(v)||v<spec.minimum||(spec.maximum!==null&&v>spec.maximum))))fail('ugyldig feltværdi: '+m.id);
  forecasts[m.id]=times.map(v=>{
   const i=rows[v];if(i===undefined)fail('tidsvindue mangler i '+m.id);
   if(product==='precipitation6h'){
    if(v-run<6*HOUR||i<6)fail('mangler komplet 6-timers periode');
    const six=a.slice(i-5,i+1);return six.length===6&&six.every(Number.isFinite)?six.reduce((sum,z)=>sum+z,0):null
   }
   return a[i];
  });model_runs[m.id]=run
 }
 const extra=product==='precipitation6h'?' · Seks foregående timeintervaller summeret pr. model, timeværdier kan være fordelt/interpoleret (især AIFS).':' · Timeværdier kan være interpolerede.';
 return normalizeCase({times,forecasts,model_runs,product,title:spec.label+' · fire modelprognoser',subtitle:`Punkt ${lat.toFixed(4)}° N, ${lon.toFixed(4)}° Ø · nærmeste gitterpunkt, uden højdetilpasning`,source:'Open-Meteo Single Runs · CC BY 4.0 · fire eksplicit valgte modeller'+extra+' Privat/ikke-kommerciel API-brug.'});
}
export async function fetchComparison(lat,lon,hours,signal,now=Date.now(),product='temperature'){
 const {run,times}=comparisonWindow(now,hours),url=comparisonURL(lat,lon,run,product);
 const r=await fetch(url,{signal,credentials:'omit',cache:'no-store'});if(!r.ok)fail(r.status===429?'API-kvote/kapacitet (429); prøv senere.':'HTTP '+r.status+'; den valgte fælles kørsel kunne ikke hentes.');
 return parseComparison(await r.json(),lat,lon,run,times,product);
}
function modelCaption(d,m,{short=false}={}){
 const run=d.runs[m.id],status=d.availability[m.id];
 if(status.state==='missing')return short?m.id+' · MANGLER':m.id+' · '+(run===null?'start ukendt':utcText(run))+' · MANGLER';
 return m.id+' · '+utcText(run)+(status.state==='partial'?' · delvis':'');
}
export function coverageNote(d){
 const absent=MODELS.filter(m=>d.availability[m.id].state!=='complete');
 return absent.map(m=>m.id+': '+d.availability[m.id].n+'/'+d.times.length+' gyldigheder'+(d.availability[m.id].reason?' ('+d.availability[m.id].reason+')':'')).join(' · ');
}
function marker(ctx,x,y,m,size=4){ctx.beginPath();if(m==='circle')ctx.arc(x,y,size,0,Math.PI*2);else if(m==='square')ctx.rect(x-size,y-size,size*2,size*2);else if(m==='diamond'){ctx.moveTo(x,y-size-1);ctx.lineTo(x+size+1,y);ctx.lineTo(x,y+size+1);ctx.lineTo(x-size-1,y);ctx.closePath()}else{ctx.moveTo(x,y-size-1);ctx.lineTo(x+size+1,y+size);ctx.lineTo(x-size-1,y+size);ctx.closePath()}ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1;ctx.stroke()}
export function renderComparison(canvas,d){
 const ctx=canvas.getContext('2d');canvas.width=1000;canvas.height=710;const W=1000,H=710,L=82,R=945,T=158,B=536,ink='#153049',muted='#526c7c';
 ctx.fillStyle='white';ctx.fillRect(0,0,W,H);ctx.fillStyle=ink;ctx.font='bold 27px system-ui';ctx.fillText(d.title,32,39);ctx.font='15px system-ui';ctx.fillStyle=muted;ctx.fillText(localText(d.times[0])+' – '+localText(d.times.at(-1)),32,65);
 ctx.font='14px system-ui';ctx.fillText(d.subtitle.slice(0,125),32,86);
 MODELS.forEach((m,i)=>{const xx=42+i*240;ctx.fillStyle=m.color;marker(ctx,xx,112,m.marker,5);ctx.fillStyle=m.color;ctx.font='bold 13px system-ui';ctx.fillText(modelCaption(d,m,{short:true}),xx+12,117)});
 if(d.eps){ctx.fillStyle='#316b9e';ctx.font='14px system-ui';ctx.fillText('DINI EPS P10–P90 / P50 · '+utcText(d.eps.run),32,139)}
 const values=MODELS.flatMap(m=>d.values[m.id].filter(Number.isFinite));if(d.eps)values.push(...d.eps.values.filter(Boolean).flat());let lo=d.spec.axis==='data_range'?Math.min(...values):Math.min(0,...values),hi=d.spec.axis==='percent'?100:d.spec.axis==='data_range'?Math.max(...values):Math.max(0,...values);
 const span=Math.max(hi-lo,d.product==='visibility'?100:1),raw=span/6,mag=10**Math.floor(Math.log10(raw)),step=d.spec.axis==='percent'?20:([1,2,2.5,5,10].map(v=>v*mag).find(v=>v>=raw)??mag*10);
 lo=d.spec.axis==='percent'?0:Math.floor(lo/step)*step;hi=d.spec.axis==='percent'?100:Math.ceil(hi/step)*step;if(hi<=lo)hi=lo+step;const x=i=>L+(R-L)*i/(d.times.length-1),y=v=>B-(B-T)*(v-lo)/(hi-lo);
 ctx.strokeStyle='#dce6ee';ctx.lineWidth=1;ctx.font='17px system-ui';ctx.textAlign='right';for(let v=lo;v<=hi+step/100;v+=step){const q=y(v);ctx.beginPath();ctx.moveTo(L,q);ctx.lineTo(R,q);ctx.stroke();ctx.fillStyle=muted;ctx.fillText(String(Math.round(v*100)/100).replace('.',','),L-12,q+6)}
 ctx.textAlign='left';ctx.fillStyle=muted;ctx.fillText(d.unit,15,T-15);
 if(d.spec.axis==='zero_reference'){ctx.strokeStyle='#4688ad';ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(L,y(0));ctx.lineTo(R,y(0));ctx.stroke();ctx.setLineDash([])}
 const drawLine=(arr,color,width,dash=[])=>{ctx.beginPath();let open=false;arr.forEach((v,i)=>{if(!Number.isFinite(v)){open=false;return}if(!open){ctx.moveTo(x(i),y(v));open=true}else ctx.lineTo(x(i),y(v))});ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])};
 if(d.eps){let a=0,q=d.eps.values;const isolated=[];while(a<q.length){if(!q[a]){a++;continue}let b=a;while(b+1<q.length&&q[b+1])b++;if(a===b){isolated.push(a)}else{ctx.beginPath();for(let i=a;i<=b;i++)i===a?ctx.moveTo(x(i),y(q[i][0])):ctx.lineTo(x(i),y(q[i][0]));for(let i=b;i>=a;i--)ctx.lineTo(x(i),y(q[i][2]));ctx.closePath();ctx.fillStyle='#93b9df55';ctx.fill()}a=b+1}drawLine(q.map(r=>r?.[1]??null),'#316b9e',2,[5,4]);
  for(const i of isolated){const xx=x(i),[p10,p50,p90]=q[i];ctx.strokeStyle='#316b9e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(xx,y(p10));ctx.lineTo(xx,y(p90));for(const p of [p10,p50,p90]){ctx.moveTo(xx-5,y(p));ctx.lineTo(xx+5,y(p))}ctx.stroke()}
 }
 for(const m of MODELS){const a=d.values[m.id];drawLine(a,m.color,3);ctx.fillStyle=m.color;a.forEach((v,i)=>{if(Number.isFinite(v))marker(ctx,x(i),y(v),m.marker,4.2)})}
 ctx.fillStyle=muted;ctx.textAlign='center';ctx.font='14px system-ui';const n=d.times.length,inc=Math.max(1,Math.ceil((n-1)/7)),ticks=[];for(let i=0;i<n;i+=inc)ticks.push(i);if(ticks.at(-1)!==n-1){if(n-1-ticks.at(-1)<inc/2)ticks[ticks.length-1]=n-1;else ticks.push(n-1)}
 const day=new Intl.DateTimeFormat('da-DK',{timeZone:'Europe/Copenhagen',day:'2-digit',month:'2-digit'}),hour=new Intl.DateTimeFormat('da-DK',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'});
 for(const i of ticks){ctx.fillText(day.format(d.times[i]),x(i),B+25);ctx.fillText(hour.format(d.times[i]),x(i),B+43)}
 ctx.textAlign='left';ctx.fillStyle=ink;ctx.font='15px system-ui';ctx.fillText('Samme gyldigheder · Dansk tid · Manglende værdier giver huller'+(d.availability.DINI.state==='missing'?' · DINI-reference mangler':''),32,607);
 const text=d.source+(d.eps?' · '+d.eps.source:'');ctx.font='13px system-ui';ctx.fillStyle=muted;let line='',yy=630;for(const word of text.split(/\s+/)){const next=line?line+' '+word:word;if(ctx.measureText(next).width>935&&line){ctx.fillText(line,32,yy);yy+=17;line=word}else line=next;if(yy>692)break}if(line&&yy<=692)ctx.fillText(line,32,yy);
}
export function fillComparisonTable(table,legend,d){
 table.replaceChildren();legend.replaceChildren();
 for(const m of MODELS){const span=document.createElement('span');span.className='model-key';span.style.color=m.color;span.textContent=({diamond:'◆',circle:'●',square:'■',triangle:'▲'})[m.marker]+' '+modelCaption(d,m);span.title=d.availability[m.id].reason;legend.append(span)}
 if(d.eps){const span=document.createElement('span');span.textContent='DINI EPS P10–P90 / P50 · '+utcText(d.eps.run);span.className='model-key';legend.append(span)}
 const head=table.createTHead().insertRow();for(const t of ['Gyldighed',...MODELS.map(m=>m.id),...(d.eps?['P10','P50','P90']:[])]){const h=document.createElement('th');h.textContent=t;head.append(h)}
 const body=table.createTBody();d.times.forEach((t,i)=>{const row=body.insertRow();row.insertCell().textContent=localText(t);const v=MODELS.map(m=>d.values[m.id][i]);if(d.eps)v.push(...(d.eps.values[i]??[null,null,null]));v.forEach(x=>row.insertCell().textContent=Number.isFinite(x)?(['humidity','cloudcover','visibility'].includes(d.product)?String(Math.round(x)):fmt.format(x)):'—')});
}
