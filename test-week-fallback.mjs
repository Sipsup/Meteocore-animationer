import assert from 'node:assert/strict';
import {weekWindow,weekURL,fetchWeek,fallbackWindow,renderWeek} from './week.js';
import {DK_POINTS} from './dk-points.js';
import {MODELS} from './compare.js';
const H=3600000,fields={temperature_2m:['°C',4],cloud_cover:['%',95],precipitation:['mm',0],showers:['mm',0],snowfall:['cm',0],wind_speed_10m:['m/s',5],wind_direction_10m:['°',270],wind_gusts_10m:['m/s',10],weather_code:['wmo code',3]};
const allModels=MODELS.filter(m=>['DINI','IFS'].includes(m.id));
const now=Date.parse('2026-12-30T15:19:28Z');
const w=weekWindow(now,'dk'),old=fallbackWindow(w);
assert.equal(new Date(w.run).toISOString(),'2026-12-30T06:00:00.000Z');
assert.equal(new Date(old.run).toISOString(),'2026-12-30T00:00:00.000Z');
assert.equal(new Date(fallbackWindow(weekWindow(Date.parse('2026-12-30T03:00:00Z'),'dk')).run).toISOString(),'2026-12-29T12:00:00.000Z');
assert.equal(fallbackWindow(weekWindow(Date.parse('2026-12-30T12:15:00Z'),'dk')),null);
function fixture(win,models,limit,offset=0){
 const points=win.scope==='dk'?DK_POINTS.map(p=>[p.lat,p.lon]):[[55.458,12.182],[55.638,12.182],[55.278,12.182],[55.458,12.498],[55.458,11.866]];
 return points.map(([latitude,longitude])=>{
  const hourly={time:Array.from({length:win.hours},(_,i)=>new Date(win.run+i*H).toISOString().slice(0,16))},hourly_units={};
  for(const m of models)for(const[k,[unit,value]]of Object.entries(fields)){
   const key=models.length===1?k:k+'_'+m.api;hourly_units[key]=unit;
   hourly[key]=hourly.time.map((_,i)=>i>(m.id==='DINI'?59:limit)?null:k==='temperature_2m'?value+offset:value);
  }
  return {latitude,longitude,utc_offset_seconds:0,hourly,hourly_units};
 });
}
async function test(scope){
 const win=weekWindow(now,scope),older=fallbackWindow(win),calls=[];
 globalThis.fetch=async (u,opts)=>{calls.push(u);assert.equal(opts.credentials,'omit');
  const second=calls.length===2;return {ok:true,json:async()=>second?fixture(older,allModels.filter(m=>m.id==='IFS'),300,5):fixture(win,allModels,144)};
 };
 const result=await fetchWeek(undefined,now,scope);
 assert.equal(calls.length,2);
 assert.equal(new URL(calls[1]).searchParams.get('models'),'ecmwf_ifs');
 assert.equal(new URL(calls[1]).searchParams.get('run'),'2026-12-30T00:00');
 assert.ok(result.days.every(d=>d.day.models.length&&d.night.models.length));
 assert.equal(result.days[0].day.models[0],'DINI');
 assert.equal(result.days[4].night.run,win.run);
 assert.equal(result.days[4].night.low,4);
 assert.equal(result.days[5].day.run,older.run);
 assert.equal(result.days[5].day.low,9);
 assert.equal(result.days[6].night.run,older.run);
 if(scope==='dk'){
  globalThis.document={createElement:()=>({})};const c={rows:[],replaceChildren(){this.rows=[]},append(a){this.rows.push(a)}};
  const label=renderWeek(c,result);assert.match(label,/7\/7/);assert.match(label,/Reserve IFS/);
  assert.equal(c.rows.length,7);assert.match(c.rows[5].innerHTML,/IFS · 30\. dec\./);assert.match(c.rows[5].innerHTML,/00[.:]00Z/);
 }
 // Verify 429 stops without repeat and preserves primary.
 let n=0;globalThis.fetch=async()=>++n===1?{ok:true,json:async()=>fixture(win,allModels,144)}:{ok:false,status:429};
 const partial=await fetchWeek(undefined,now,scope);assert.equal(n,2);assert.match(partial.fallbackWarning,/429/);assert.equal(partial.days[4].night.low,4);assert.equal(partial.days[5].day.models.length,0);
}
await test('dk');await test('koege');
let calls=0;const fullNow=Date.parse('2026-12-30T12:15:00Z'),fw=weekWindow(fullNow,'dk');
globalThis.fetch=async()=>{calls++;return {ok:true,json:async()=>fixture(fw,allModels,300)}};
const full=await fetchWeek(undefined,fullNow,'dk');assert.equal(calls,1);assert.ok(full.days.every(d=>d.day.models.length&&d.night.models.length));
console.log('PASS 06Z and 18Z selection; primary retained; fallback 00/12 only for missing complete periods; national and local; 429; one request for full run; render provenance');
