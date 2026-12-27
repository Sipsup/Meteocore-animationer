import {readGrid} from './netcdf.js?v=5';
import {productSpec} from './products.js?v=5';
export const BASE='https://opendataapi.dmi.dk/v1/forecastedr/collections/harmonie_dini_sf';
export const HOUR=3600000;
export function parseInstanceId(id){const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(id??'');if(!m)return NaN;return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`)}
export function selectInstance(json){const candidates=(json?.instances??[]).map(x=>({id:x.id,time:parseInstanceId(x.id)})).filter(x=>Number.isFinite(x.time));if(!candidates.length)throw Error('DMI returnerede ingen genkendelige modelkørsler.');candidates.sort((a,b)=>b.time-a.time);return candidates[0]}
export function query(instance,times,product='temperature'){const spec=productSpec(product);if(!Number.isFinite(parseInstanceId(instance))||![7,13].includes(times.length)||times.some((v,i)=>!Number.isFinite(v)||v%HOUR!==0||i>0&&v-times[i-1]!==HOUR))throw Error('Ugyldig tidsperiode eller modelkørsel.');const iso=t=>new Date(t).toISOString().replace('.000','');return `${BASE}/instances/${encodeURIComponent(instance)}/bbox?bbox=4.8,53,17.2,59.2&crs=crs84&datetime=${iso(times[0])}/${iso(times.at(-1))}&parameter-name=${Object.keys(spec.fields).join(',')}&f=NetCDF`}
async function request(url,signal){const r=await fetch(url,{signal,credentials:'omit',cache:'no-store'});if(!r.ok){const msg={429:'DMI har begrænset antallet af opslag. Prøv senere.',413:'DMI afviser datamængden. Vælg 6 timer.',404:'Den valgte modelkørsel findes ikke længere.'}[r.status];throw Error(msg??`DMI svarede HTTP ${r.status}. Ingen automatisk gentagelse.`)}return r}
export async function fetchGrid(product,hours,signal,status,now=Date.now()){
  const spec=productSpec(product);if(![6,12].includes(hours))throw Error('Ugyldig prognoseperiode.');
  const first=(Math.floor(now/HOUR)+1)*HOUR,times=Array.from({length:hours+1},(_,i)=>first+i*HOUR);status('Finder senest tilgængelige DINI-modelkørsel…');
  const info=await request(`${BASE}/instances?f=JSON`,signal);const run=selectInstance(await info.json());if(run.time>first)throw Error('Den fundne modelstart er efter første gyldighedstid.');status(`Henter ${spec.name.toLowerCase()} fra DMI…`);
  const url=query(run.id,times,product);const response=await request(url,signal);const limit=32*1024*1024;const length=Number(response.headers.get('Content-Length'));if(length>limit)throw Error('DMI-filen er for stor til prototypen. Vælg 6 timer.');let buffer;
  if(response.body){const reader=response.body.getReader(),chunks=[];let total=0;while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('DMI-filen overskrider 32 MB. Vælg 6 timer.')}chunks.push(value);status(`Henter ${spec.name.toLowerCase()} fra DMI · ${(total/1048576).toFixed(1)} MB`)}const a=new Uint8Array(total);let pos=0;for(const c of chunks){a.set(c,pos);pos+=c.byteLength}buffer=a.buffer}else{buffer=await response.arrayBuffer();if(buffer.byteLength>limit)throw Error('DMI-filen er for stor.')}
  status('Kontrollerer data og bygger animationen…');return {...readGrid(buffer,times,product),run:run.time,request:url,bytes:buffer.byteLength};
}

export async function fetchTemperature(hours,signal,status,now=Date.now()){return fetchGrid('temperature',hours,signal,status,now)}
