import {parseClassic} from './netcdf.js?v=4';
import {parseInstanceId,HOUR} from './dini.js?v=4';
import {createRenderer,localText,utcText} from './render.js?v=4';
const BASE='https://opendataapi.dmi.dk/v1/forecastedr/collections/harmonie_dini_eps_percentiles';
const BBOX='4.8,53,17.2,59.2',P=[10,50,90],MAX=32*1024*1024;
const invalid=msg=>{throw Error('DINI EPS: '+msg)};
export function epsRequest(instance,times,product,contract){
 const spec=contract.products[product];if(!spec||!Number.isFinite(parseInstanceId(instance))||![7,13].includes(times.length)||times.some((x,i)=>!Number.isFinite(x)||x%HOUR!==0||i>0&&x-times[i-1]!==HOUR)||times[0]<parseInstanceId(instance)+spec.interval_hours*HOUR)invalid('ugyldig kørsel eller periode');
 const names=P.map(p=>spec.parameter+'-'+p+'percentile'),iso=t=>new Date(t).toISOString().replace('.000','');
 return `${BASE}/instances/${encodeURIComponent(instance)}/bbox?bbox=${BBOX}&crs=crs84&datetime=${iso(times[0])}/${iso(times.at(-1))}&parameter-name=${names.join(',')}&f=NetCDF`;
}
export function normalizedTriplet(a,product,spec){
 if(a.some(x=>x===Infinity||x===-Infinity))invalid('uendelige værdier');
 let negatives=0,crossings=0;
 for(let i=0;i<3;i++){let x=a[i];if(!Number.isFinite(x))continue;
  if(product==='temperature'){if(x<150||x>350)invalid('ugyldig temperatur');a[i]=x-273.15}
  else if(product==='precipitation6h'&&x<0){if(x < -spec.negative_roundoff_mm)invalid('negativ nedbør uden for tolerance');a[i]=0;negatives++}
  else if(x<0)invalid('negativ sigt');
 }
 if(a.some(x=>!Number.isFinite(x)))return {values:[NaN,NaN,NaN],negatives,crossings};
 if(a[0]>a[1]||a[1]>a[2]){
  if(product==='precipitation6h'&&a.every(x=>x>=0&&x<=spec.negative_roundoff_mm)){a=[0,0,0];crossings=1}
  else invalid('krydsende percentiler');
 }
 return {values:a,negatives,crossings};
}
export function readEPS(buffer,times,product,contract,evidence){
 const spec=contract.products[product];if(!spec||contract.collection!=='harmonie_dini_eps_percentiles'||contract.percentiles.join(',')!=='10,50,90')invalid('ukendt produktkontrakt');
 const nc=parseClassic(buffer),get=k=>nc.vars[k]??invalid('mangler '+k),read=v=>Array.from({length:v.count},(_,i)=>v.get(i));
 const proj=nc.vars.Lambert_Conformal?.attributes;
 if(proj){const standard=Array.isArray(proj.standard_parallel)?proj.standard_parallel:[proj.standard_parallel];if(proj.grid_mapping_name!=='lambert_conformal_conic'||!standard.length||standard.some(x=>!Number.isFinite(x)||Math.abs(x-55.5)>1e-5)||((proj.longitude_of_central_meridian%360)+360)%360!==352||proj.latitude_of_projection_origin!==55.5)invalid('ukendt projektion')}
 else {const w=evidence.native_wkt;if(evidence.collection!==contract.collection||evidence.bbox!==BBOX||typeof w!=='string'||!['METHOD["Lambert Conic Conformal (2SP)"','ELLIPSOID["Sphere",6371229,0','PARAMETER["Latitude of false origin",55.5,','PARAMETER["Longitude of false origin",-8,','PARAMETER["Latitude of 1st standard parallel",55.5,','PARAMETER["Latitude of 2nd standard parallel",55.5,','PARAMETER["Easting at false origin",0,','PARAMETER["Northing at false origin",0,'].every(t=>w.includes(t)))invalid('mangler verificeret projektion')}
 const tv=get('time'),unit=tv.attributes.units;if(typeof unit!=='string'||!unit.startsWith('hours since '))invalid('tidsenhed');
 const origin=Date.parse(unit.slice(12)),actual=read(tv).map(x=>origin+x*HOUR);
 if(!actual.length||actual.length!==times.length||actual.some((t,i)=>t!==times[i]))invalid('manglende eller uventede gyldighedstider');
 const axis=k=>{const a=read(get('projection_'+k+'_coordinate'));if(a.length<2||a.some((x,i)=>!Number.isFinite(x)||i>0&&Math.abs(x-a[i-1]-2000)>.2))invalid('forventede 2 km akser');if(!proj){const ref=evidence.axes['projection_'+k+'_coordinate'];if(a.length!==ref.length||a.some((x,i)=>Math.abs(x-ref.first-i*2000)>.1))invalid('EPS-gitter afviger fra verificeret DK-reference')}return a.map(x=>x/1000)};
 const x=axis('x'),y=axis('y'),count=x.length*y.length;if(count>1000000)invalid('for stort gitter');
 const fields=P.map(p=>{const f=get(spec.parameter+'-'+p+'percentile'),a=f.attributes;if(!spec.source_units.includes(a.units)||a.grid_mapping!=='Lambert_Conformal'||f.dimensions.join(',')!=='time,projection_y_coordinate,projection_x_coordinate'||f.shape.join(',')!==[times.length,y.length,x.length].join(',')||a.scale_factor!==undefined||a.add_offset!==undefined)invalid('felt/enhed: '+f.name);return f});
 const frames={10:[],50:[],90:[]};let negatives=0,crossings=0,missing=0;
 for(let t=0;t<times.length;t++){const a=P.map(()=>new Float32Array(count));let valid=0;for(let i=0;i<count;i++){
  const raw=fields.map(f=>{const v=f.get(t*count+i);return v===f.attributes._FillValue||v===f.attributes.missing_value?NaN:v});
  const q=normalizedTriplet(raw,product,spec);negatives+=q.negatives;crossings+=q.crossings;if(Number.isFinite(q.values[0]))valid++;else missing++;
  P.forEach((p,k)=>{a[k][i]=q.values[k]});
 }if(!valid)invalid('ingen komplette tripletter ved en gyldighed');P.forEach((p,k)=>frames[p].push(a[k]));}
 return {x,y,times,frames,product,negatives,crossings,missing,projectionSource:proj?'NetCDF Lambert_Conformal':evidence.source};
}
async function request(url,signal){const r=await fetch(url,{signal,credentials:'omit',cache:'no-store'});if(!r.ok)invalid(r.status===429?'DMI har travlt (429). Prøv senere.':'HTTP '+r.status);return r}
async function bounded(r,progress){const len=Number(r.headers.get('Content-Length'));if(len>MAX)invalid('fil over 32 MB; vælg 6 timer');if(!r.body){const b=await r.arrayBuffer();if(b.byteLength>MAX)invalid('fil over 32 MB');return b}const reader=r.body.getReader(),chunks=[];let total=0;while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX){await reader.cancel();invalid('fil over 32 MB; vælg 6 timer')}chunks.push(value);progress('Henter DINI EPS · '+(total/1048576).toFixed(1)+' MB')}const b=new Uint8Array(total);let at=0;for(const c of chunks){b.set(c,at);at+=c.length}return b.buffer}
export async function fetchEPS(product,hours,signal,status,contract,evidence,now=Date.now()){
 const spec=contract.products[product];if(!spec||![6,12].includes(hours))invalid('ugyldigt valg');
 const first=(Math.floor(now/HOUR)+1)*HOUR,times=Array.from({length:hours+1},(_,i)=>first+i*HOUR);status('Finder DINI EPS-kørsel…');
 const metadata=await (await request(BASE+'/instances?f=JSON',signal)).json();
 const runs=(metadata.instances??[]).map(x=>({id:x.id,time:parseInstanceId(x.id)})).filter(x=>Number.isFinite(x.time)&&x.time+spec.interval_hours*HOUR<=first).sort((a,b)=>b.time-a.time);
 if(!runs.length)invalid('ingen modelkørsel med komplet periode');
 const run=runs[0],url=epsRequest(run.id,times,product,contract);
 status('Henter P10, P50 og P90…');const b=await bounded(await request(url,signal),status);status('Kontrollerer rækkefølge og native gitter…');
 return {...readEPS(b,times,product,contract,evidence),run:run.time,request:url,bytes:b.byteLength};
}
export function createEPSRenderer(canvas,profile,coast){
 const parts=P.map(p=>{const c=document.createElement('canvas');c.width=1000;c.height=1112;return {p,c,render:createRenderer(c,profile,coast)}});
 let last=null,inputs={};
 return (data,index,choice)=>{
  if(last!==data){last=data;inputs=Object.fromEntries(P.map(p=>[p,{...data,frames:data.frames[p],ensembleLabel:'DINI EPS P'+p}]))}
  const targets=choice==='all'?parts:parts.filter(a=>a.p===Number(choice));
  targets.forEach(a=>a.render(inputs[a.p],index,false));
  if(choice!=='all'){canvas.width=1000;canvas.height=1112;canvas.getContext('2d').drawImage(targets[0].c,0,0);return}
  canvas.width=1800;canvas.height=742;const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,1800,710);ctx.fillStyle='#00776f';ctx.font='bold 22px Arial';ctx.fillText('METEOCORE / DINI EPS · 2 KM',36,40);
  ctx.fillStyle='#102f40';ctx.textAlign='right';ctx.fillText(localText(data.times[index]),1764,40);ctx.textAlign='left';
  ctx.font='bold 32px Arial';const titles={temperature:'Temperatur i 2 m',visibility:'Sigtbarhed',precipitation6h:'Nedbør de seneste 6 timer'};ctx.fillText(titles[data.product],36,88);
  ctx.textAlign='right';ctx.font='20px Arial';ctx.fillText('Modelstart '+utcText(data.run),1764,88);
  targets.forEach((a,i)=>{const x=36+i*588;ctx.textAlign='center';ctx.font='bold 23px Arial';ctx.fillText('P'+a.p+(a.p===50?' · median':''),x+276,131);ctx.drawImage(a.c,50,162.5,900,742.5,x,145,552,455.4)});
  // One legend copied from the median card; same palette for all panels.
  ctx.drawImage(parts[1].c,40,954,920,138,290,607,1220,100);ctx.textAlign='left';ctx.fillStyle='#526c7c';ctx.font='17px Arial';ctx.fillText('Grå skravering: manglende data · Direkte fraktiler, ikke tærskelsandsynligheder',36,730);
 };
}
