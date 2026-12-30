/* MeteoCore seven-day forecast: deterministic, explicit Single Runs; no background requests. */
import {MODELS as ALL_MODELS} from './compare.js?v=6';
const MODELS=ALL_MODELS.filter(m=>['DINI','IFS'].includes(m.id));
const H=3600000, zone='Europe/Copenhagen';
import {DK_POINTS} from './dk-points.js?v=8';
import {nationalPeriod} from './national-week.js?v=9';
import {daylight} from './daylight.js?v=8';
const koegePoints=[[55.458,12.182],[55.638,12.182],[55.278,12.182],[55.458,12.498],[55.458,11.866]];
const pointsFor=scope=>scope==='dk'?DK_POINTS.map(p=>[p.lat,p.lon]):koegePoints;
const fields={temperature_2m:['°C',-65,60],cloud_cover:['%',0,100],precipitation:['mm',0,300],showers:['mm',0,300],snowfall:['cm',0,300],wind_speed_10m:['m/s',0,100],wind_direction_10m:['°',0,360],wind_gusts_10m:['m/s',0,150],weather_code:['wmo code',0,99]};
const local=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
const dayName=new Intl.DateTimeFormat('da-DK',{timeZone:'UTC',weekday:'long'});
const dateName=new Intl.DateTimeFormat('da-DK',{timeZone:'UTC',day:'numeric',month:'short'});
const runFormat=new Intl.DateTimeFormat('da-DK',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const parts=t=>Object.fromEntries(local.formatToParts(t).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
const dateKey=t=>{const p=parts(t);return p.year+'-'+p.month+'-'+p.day};
const addDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*24*H).toISOString().slice(0,10);
function localHour(d,h){const target=Date.parse(d+'T00:00:00Z')+h*H;for(let i=-4;i<=4;i++){let t=target+i*H,p=parts(t);if(dateKey(t)===d&&Number(p.hour)===h)return t}throw Error('Kunne ikke bestemme lokal tid')}
export function weekWindow(now=Date.now(),scope='koege'){
 if(!['dk','koege'].includes(scope))throw Error('Ukendt område');
 const run=Math.floor((now-8*H)/(6*H))*6*H;
 const first=addDay(dateKey(now),1);
 const days=Array.from({length:7},(_,i)=>{const date=addDay(first,i);return {date,start:localHour(date,6),evening:localHour(date,18),end:localHour(addDay(date,1),6)}});
 return {run,scope,days,hours:(days[6].end-run)/H+1};
}
export function weekURL(window,models=MODELS){
 const points=pointsFor(window.scope);
 const p=new URLSearchParams({latitude:points.map(p=>p[0]).join(','),longitude:points.map(p=>p[1]).join(','),elevation:points.map(()=> 'nan').join(','),cell_selection:window.scope==='dk'?'land':'nearest',timezone:'UTC',wind_speed_unit:'ms',hourly:Object.keys(fields).join(','),models:models.map(m=>m.api).join(','),run:new Date(window.run).toISOString().slice(0,16),forecast_hours:String(window.hours)});
 return 'https://single-runs-api.open-meteo.com/v1/forecast?'+p;
}
const finite=Number.isFinite;
const median=a=>{const v=a.filter(finite).sort((a,b)=>a-b);return v.length?(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2:null};
const sum=a=>a.reduce((s,n)=>s+n,0);
const indices=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const all=(a,ix)=>ix.every(i=>finite(a[i]));
function normalize(raw,win,models=MODELS){
 const points=pointsFor(win.scope);
 if(!Array.isArray(raw)||raw.length!==points.length)throw Error('Uventet antal modelpunkter.');
 return raw.map((r,j)=>{
  const t=r?.hourly?.time;
  if(r.utc_offset_seconds!==0||!finite(r.latitude)||!finite(r.longitude)||Math.hypot((r.latitude-points[j][0])*111,(r.longitude-points[j][1])*64)>25||!Array.isArray(t)||t.length!==win.hours||t.some((v,i)=>Date.parse(v+'Z')!==win.run+i*H))throw Error('Uventet punkt, modelstart eller tidsakse.');
  return Object.fromEntries(models.map(m=>[m.id,Object.fromEntries(Object.entries(fields).map(([f,[unit,min,max]])=>{
   const suffixed=f+'_'+m.api,k=models.length===1&&!Object.hasOwn(r.hourly,suffixed)?f:suffixed,a=r.hourly[k];
   if(!Array.isArray(a)||a.length!==t.length)throw Error('Manglende tidsserie: '+m.id+' '+f);
   if(r.hourly_units?.[k]!==unit&&!(r.hourly_units?.[k]==='undefined'&&a.every(v=>v===null)))throw Error('Uventet enhed: '+m.id+' '+f);
   if(a.some(v=>v!==null&&(!finite(v)||v<min||v>max)))throw Error('Ugyldig værdi: '+m.id+' '+f);
   return [f,a]
  }))]));
 });
}
const deg=Math.PI/180;
function period(data,win,start,end,isNight=false){
 const ix=indices((start-win.run)/H,(end-win.run)/H),acc=ix.slice(1),point=data[0];
 const complete=MODELS.filter(m=>{const r=point[m.id];return r&&['temperature_2m','cloud_cover','wind_speed_10m','wind_direction_10m'].every(k=>all(r[k],ix))&&['precipitation','showers','snowfall','weather_code'].every(k=>all(r[k],acc))}).map(m=>m.id).slice(0,1);
 if(!complete.length)return {models:[],curve:[],summary:'Utilstrækkelige modeldata',icon:'missing'};
 const vals=(k,i)=>complete.map(m=>point[m][k][i]);
 const curve=ix.map(i=>{const v=vals('temperature_2m',i);return {t:win.run+i*H,min:Math.min(...v),max:Math.max(...v),mid:median(v)}});
 const rain=acc.map(i=>median(vals('precipitation',i))),shower=acc.map(i=>median(vals('showers',i))),snow=acc.map(i=>median(vals('snowfall',i)));
 const skyIx=isNight?ix:ix.filter(i=>daylight(win.run+i*H,koegePoints[0][0],koegePoints[0][1]));
 const cloud=(skyIx.length?skyIx:ix).map(i=>median(vals('cloud_cover',i))),wet=rain.filter(v=>v>=.1).length;
 const snowModel=complete.some(m=>sum(acc.map(i=>point[m].snowfall[i]))>=.3);
 const fogModel=complete.some(m=>acc.some(i=>[45,48].includes(point[m].weather_code[i])));
 const areaModels=complete.filter(m=>data.every(p=>all(p[m].showers,acc)));
 const showerModels=areaModels.filter(m=>data.some(p=>acc.some(i=>p[m].showers[i]>=.1)));
 const rainModels=complete.filter(m=>acc.some(i=>point[m].precipitation[i]>=.1));
 const clear=cloud.filter(v=>v<=35).length/cloud.length;
 let sky=clear>=.65?(isNight?'Klart':'Solrigt'):clear>=.2?(isNight?'Til dels klart':'Sol indimellem'):median(cloud)>=80?'Skyet':'En del skyer';
 let icon=clear>=.65?'sun':clear>=.2?'partly':'cloud',precip='overvejende tørt';
 if(sum(snow)>=.3){precip='sne eller slud';icon='snow'}
 else if(wet>=Math.ceil(acc.length*.5)&&sum(shower)<sum(rain)*.6){precip='perioder med regn';icon='rain'}
 else if(showerModels.length){precip='mulighed for byger';icon=clear>=.2?'showers-sun':'showers-cloud'}
 else if(wet){precip='lidt regn';icon='rain'}
 else if(snowModel){precip='mulighed for sne eller slud';icon='snow'}
 else if(rainModels.length){precip='mulighed for regn';icon='rain'}
 else if(areaModels.length<complete.length){precip='tørt ved punktet; bygedækning ufuldstændig'}
 if(fogModel&&!wet){sky='Risiko for tåge';icon='fog'}
 let u=0,v=0;for(const m of complete)for(const i of ix){const s=point[m].wind_speed_10m[i],d=point[m].wind_direction_10m[i]*deg;u+=s*Math.sin(d);v+=s*Math.cos(d)}
 const direction=Math.hypot(u,v)<1?null:(Math.atan2(u,v)/deg+360)%360;
 const gustModels=complete.filter(m=>all(point[m].wind_gusts_10m,acc));
 const gust=median(gustModels.map(m=>Math.max(...acc.map(i=>point[m].wind_gusts_10m[i]))));
 return {models:complete,areaModels,gustModels,curve,low:Math.min(...curve.map(x=>x.mid)),high:Math.max(...curve.map(x=>x.mid)),wind:median(ix.map(i=>median(vals('wind_speed_10m',i)))),direction,gust,icon,summary:sky+' og '+precip+'.',showerModels};
}
export function parseWeek(raw,win,models=MODELS,{allowEmpty=false}={}){
 const data=normalize(raw,win,models);
 const summarize=win.scope==='dk'?nationalPeriod:period;
 const per=(start,end,night=false)=>{const p=summarize(data,win,start,end,night);return {...p,run:p.models.length?win.run:null}};
 const days=win.days.map(d=>({...d,day:per(d.start,d.evening),night:per(d.evening,d.end,true)}));
 if(!allowEmpty&&days.every(d=>!d.day.models.length&&!d.night.models.length))throw Error('Ingen komplette prognoseperioder i den valgte kørsel.');
 return {run:win.run,scope:win.scope,days};
}
// The 06/18 IFS runs are limited; retain complete newer periods, only replace missing ones with the preceding 00/12 IFS.
const needsFallback=d=>d.days.some(x=>!x.day.models.length||!x.night.models.length);
export function fallbackWindow(win){
 const hour=new Date(win.run).getUTCHours();
 if(hour!==6&&hour!==18)return null;
 const run=win.run-6*H;
 return {...win,run,hours:(win.days[6].end-run)/H+1};
}
export function mergeFallback(primary,older){
 if(primary.scope!==older.scope||primary.days.length!==older.days.length||older.run!==primary.run-6*H||older.days.some((d,i)=>d.date!==primary.days[i].date||d.start!==primary.days[i].start||d.end!==primary.days[i].end))throw Error('Uoverensstemmende reserveudsigt.');
 const pick=(a,b)=>a.models.length?a:b.models.length?b:a;
 return {...primary,days:primary.days.map((d,i)=>({...d,day:pick(d.day,older.days[i].day),night:pick(d.night,older.days[i].night)})),
  fallbackRun:older.run};
}
async function requestWeek(win,signal,models=MODELS){
 const r=await fetch(weekURL(win,models),{signal,credentials:'omit',cache:'no-store'});
 if(!r.ok)throw Error(r.status===429?'API-kvote (429). Prøv senere.':'Modeldata kunne ikke hentes (HTTP '+r.status+').');
 return parseWeek(await r.json(),win,models,{allowEmpty:true});
}
export async function fetchWeek(signal,now=Date.now(),scope='koege'){
 const win=weekWindow(now,scope),primary=await requestWeek(win,signal),older=fallbackWindow(win);
 let data=primary;
 if(older&&needsFallback(primary)){
  try{const fallback=await requestWeek(older,signal,MODELS.filter(m=>m.id==='IFS'));data=mergeFallback(primary,fallback)}
  catch(e){if(signal?.aborted)throw e;data={...primary,fallbackWarning:'Reserve-IFS kunne ikke hentes: '+e.message}}
 }
 if(data.days.every(d=>!d.day.models.length&&!d.night.models.length))throw Error(data.fallbackWarning||'Ingen komplette prognoseperioder i den valgte kørsel.');
 return data;
}
const fmt=v=>String(Math.round(v)).replace('-','−');
function span(p){if(!finite(p.low))return '—';const v=n=>'<span class="'+(n<0?'cold':'warm')+'">'+fmt(n)+'</span>';return v(p.low)+' til '+v(p.high)+' °C'}
function icon(type){
 const sun='<g stroke="#eda600" stroke-width="2.8" stroke-linecap="round"><circle cx="23" cy="21" r="10" fill="#ffdd6b"/><path d="M23 3v5M23 34v5M5 21h5M36 21h5M10 8l4 4M32 30l4 4M10 34l4-4M32 12l4-4"/></g>';
 const cloud='<path d="M18 42a10 10 0 0 1-1-20 15 15 0 0 1 28-2 12 12 0 0 1 0 22Z" fill="#eef2f4" stroke="#92a1aa" stroke-width="2.8" stroke-linejoin="round"/>';
 const drops='<path d="M23 47l-3 7M34 47l-3 7M45 47l-3 7" stroke="#1297de" stroke-width="3" stroke-linecap="round"/>';
 const snow='<g stroke="#72b9d6" stroke-width="2.5"><path d="M24 45v12m-5-9 10 6m0-6-10 6M43 45v12m-5-9 10 6m0-6-10 6"/></g>';
 const showerDrops='<path d="M24 49l-2 5M41 47l-2 5" stroke="#1297de" stroke-width="3.4" stroke-linecap="round"/>';
 const body=type==='sun'?sun:type==='partly'?sun+cloud:type==='showers-sun'?sun+cloud+showerDrops:type==='showers-cloud'?cloud+showerDrops:type==='rain'?cloud+drops:type==='snow'?cloud+snow:type==='fog'?'<path d="M18 19h30M10 27h39M18 35h34M11 43h32" stroke="#9ca7ac" stroke-width="3.3" stroke-linecap="round"/>':type==='cloud'?cloud:'<text x="32" y="35" text-anchor="middle" fill="#8798a0" font-size="24">?</text>';
 return '<svg class="week-icon" viewBox="0 0 64 64" aria-hidden="true">'+body+'</svg>';
}
function chart(d,range,id){
 const W=190,HEIGHT=62,y=t=>4+(range[1]-t)/(range[1]-range[0])*(HEIGHT-8),x=t=>4+(t-d.start)/(d.end-d.start)*(W-8),zero=y(0);
 let body='<defs><clipPath id="warm'+id+'"><rect width="'+W+'" height="'+zero+'"/></clipPath><clipPath id="cold'+id+'"><rect y="'+zero+'" width="'+W+'" height="'+(HEIGHT-zero)+'"/></clipPath></defs><path d="M0 '+zero+'H'+W+'" stroke="#b8bec5" stroke-dasharray="4 4"/>';
 for(const p of [d.day,d.night]){
  if(!p.curve.length)continue;
  const c=p.curve,up=c.map(v=>x(v.t)+','+y(v.max)).join(' '),down=[...c].reverse().map(v=>x(v.t)+','+y(v.min)).join(' '),line=c.map(v=>x(v.t)+','+y(v.mid)).join(' ');
  for(const [clip,fill,stroke] of [['warm','#f8c5c1','#e1584c'],['cold','#c6e2f5','#3586ce']])body+='<g clip-path="url(#'+clip+id+')"><polygon points="'+up+' '+down+'" fill="'+fill+'"/><polyline points="'+line+'" fill="none" stroke="'+stroke+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>';
 }
 return '<svg class="week-chart" viewBox="0 0 '+W+' '+HEIGHT+'" role="img" aria-label="Temperaturkurve og stiplet nulgradslinje">'+body+'</svg>';
}
const dirNames=['N','NØ','Ø','SØ','S','SV','V','NV'];
function wind(p){if(!finite(p.wind))return 'Vind —';const dir=finite(p.direction)?dirNames[Math.round(p.direction/45)%8]:'Skiftende';const speed=finite(p.windLow)&&finite(p.windHigh)&&Math.round(p.windLow)!==Math.round(p.windHigh)?fmt(p.windLow)+'–'+fmt(p.windHigh):fmt(p.wind);return (finite(p.direction)?'<span class="week-arrow" style="transform:rotate('+Math.round(p.direction+180)+'deg)" aria-hidden="true">▲</span> ':'')+dir+' '+speed+' m/s'+(finite(p.gust)?' · stød '+fmt(p.gust):'')}
const caps=s=>s[0].toUpperCase()+s.slice(1);
function source(p){return p.models.length?p.models.join(' · ')+' · '+runFormat.format(p.run)+'Z':'Ingen'}
function temp(p){return finite(p.high)&&p.high<0?'cold':finite(p.low)&&p.low>=0?'warm':'mixed'}
let renderId=0;
export function renderWeek(container,data){
 const allTemps=data.days.flatMap(d=>[d.day,d.night].flatMap(p=>p.curve.flatMap(v=>[v.min,v.max])));
 const range=[Math.min(-1,...allTemps)-1,Math.max(1,...allTemps)+1],uid='wk'+(++renderId);
 container.replaceChildren();
 for(const [i,d] of data.days.entries()){
  const when=Date.parse(d.date+'T00:00:00Z'),a=document.createElement('article');a.className='week-card';
  a.innerHTML='<h3>'+caps(dayName.format(when))+'</h3><span class="week-date">'+dateName.format(when)+'</span>'+icon(d.day.icon)+'<div class="week-temperatures"><div class="week-temp day"><small>DAG</small> <b class="'+temp(d.day)+'">'+span(d.day)+'</b></div>'+chart(d,range,uid+i)+'<div class="week-temp night"><small>NAT</small> <b class="'+temp(d.night)+'">'+span(d.night)+'</b></div></div><div class="week-wind">'+wind(d.day)+'</div><p>'+d.day.summary+'</p><p class="week-night"><strong>Nat:</strong> '+d.night.summary.charAt(0).toLowerCase()+d.night.summary.slice(1)+'</p><div class="week-coverage">Dag: '+source(d.day)+'<br>Nat: '+source(d.night)+'</div>';
  container.append(a);
 }
 return (data.scope==='dk'?'Danmark · 29 danske landpunkter · ':'Køge · ' )+'Primær modelstart '+runFormat.format(data.run)+' UTC'+(Number.isFinite(data.fallbackRun)?' · Reserve IFS '+runFormat.format(data.fallbackRun)+' UTC':'')+' · '+data.days.filter(d=>d.day.models.length&&d.night.models.length).length+'/7 komplette døgn';
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 if($('weekGenerate')){
  let controller=null,last=null;
  const scope=()=> $('weekScope').value;
  function updateScope(){const dk=scope()==='dk';$('weekHeading').textContent=dk?'7 døgn · Danmark':'7 døgn · Køge';$('weekScopeInfo').textContent=dk?'Danmark: 29 landpunkter, inklusive Bornholm. Spændet er fra punkterne, ikke hele modelgitteret.':'Køge: modelpunkt ved byen og fire ekstra punkter til bygevurdering.';$('weekResult').hidden=true;$('weekEmpty').hidden=false;last=null;status('Klar. Hent udsigten for det valgte område.');}
  $('weekScope').addEventListener('change',updateScope);
  const status=(s,error=false)=>{$('weekStatus').textContent=s;$('weekStatus').classList.toggle('error',error)};
  $('weekGenerate').addEventListener('click',async()=>{
   if(controller)return;
   if(!$('weekPersonal').checked){status('Bekræft privat/ikke-kommerciel brug først.',true);return}
   controller=new AbortController();const timeout=setTimeout(()=>controller?.abort('timeout'),90000);
   $('weekGenerate').disabled=true;$('weekScope').disabled=true;$('weekCancel').hidden=false;
   try{status('Henter DINI og ECMWF IFS…');const data=await fetchWeek(controller.signal,Date.now(),scope());if(controller.signal.aborted)throw Error('Afbrudt.');const label=renderWeek($('weekCards'),data);last=data;$('weekResult').hidden=false;$('weekCards').scrollLeft=0;$('weekEmpty').hidden=true;$('weekRun').textContent=label;status(data.fallbackWarning||('Udsigten er klar.'+(data.days.some(d=>!d.day.models.length||!d.night.models.length)?' Enkelte perioder mangler stadig modeldata.':'')),!!data.fallbackWarning)}
   catch(e){status((controller.signal.aborted?'Hentning afbrudt.':e.message)+(last?' Forrige udsigt bevares.':''),true)}
   finally{clearTimeout(timeout);controller=null;$('weekGenerate').disabled=false;$('weekScope').disabled=false;$('weekCancel').hidden=true}
  });
  $('weekCancel').addEventListener('click',()=>controller?.abort('user'));
 }
}
