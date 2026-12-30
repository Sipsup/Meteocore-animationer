import assert from 'node:assert/strict';
import fs from 'node:fs';
import {weekWindow,weekURL,parseWeek} from './week.js';
import {daylight} from './daylight.js';
import {DK_POINTS} from './dk-points.js';
import {MODELS as ALL_MODELS} from './compare.js';
const MODELS=ALL_MODELS.filter(m=>['DINI','IFS'].includes(m.id));
const H=3600000, now=Date.parse('2026-12-30T12:15:00Z'), win=weekWindow(now,'dk');
assert.equal(DK_POINTS.length,29);
assert.equal(daylight(Date.parse('2026-12-30T12:00Z'),55.5,12.2),true);assert.equal(daylight(Date.parse('2026-12-30T06:00Z'),55.5,12.2),false);
assert.equal(new Set(DK_POINTS.map(p=>p.id)).size,29);
assert.equal(new Set(DK_POINTS.map(p=>p.region)).size,8);
const url=new URL(weekURL(win));assert.equal(url.searchParams.get('cell_selection'),'land');assert.equal(url.searchParams.get('latitude').split(',').length,29);
assert.equal(new URL(weekURL(weekWindow(now,'koege'))).searchParams.get('latitude').split(',').length,5);
const fields={temperature_2m:['°C',4],cloud_cover:['%',95],precipitation:['mm',0],showers:['mm',0],snowfall:['cm',0],wind_speed_10m:['m/s',5],wind_direction_10m:['°',270],wind_gusts_10m:['m/s',10],weather_code:['wmo code',3]};
function fixture(){return DK_POINTS.map(({lat:latitude,lon:longitude},j)=>{const hourly={time:Array.from({length:win.hours},(_,i)=>new Date(win.run+i*H).toISOString().slice(0,16))},hourly_units={};for(const m of MODELS)for(const[k,[unit,value]]of Object.entries(fields)){const key=k+'_'+m.api;hourly_units[key]=unit;hourly[key]=hourly.time.map((_,i)=>((m.id==='DINI'&&i>=60)?null:
 k==='temperature_2m'&&j===28?-2:k==='temperature_2m'&&j===1?10:
 j===28&&k==='precipitation'&&i===32?.3:j===28&&k==='showers'&&i===32?.3:
 j===27&&k==='weather_code'&&[33,34].includes(i)?45:value))}return {latitude,longitude,utc_offset_seconds:0,hourly,hourly_units}})}
let sample=fixture(),w=parseWeek(sample,win);
assert.equal(w.days[0].day.low,-2);assert.equal(w.days[0].day.high,10);assert.equal(w.days[0].day.curve[0].mid,4);
assert.deepEqual(w.days[0].day.models,['DINI']);assert.deepEqual(w.days[6].day.models,['IFS']);assert.equal(w.days[0].day.icon,'showers-cloud');assert.match(w.days[0].day.summary,/Bornholm/);assert.match(w.days[0].day.summary,/tåge/);assert.equal(w.days[0].day.sampleCount,29);
sample[0].hourly.temperature_2m_dmi_harmonie_arome_europe[30]=null;
w=parseWeek(sample,win);assert.deepEqual(w.days[0].day.models,['IFS']);assert.deepEqual(w.days[0].night.models,['DINI']);
sample[1].hourly.temperature_2m_ecmwf_ifs[30]=null;
w=parseWeek(sample,win);assert.deepEqual(w.days[0].day.models,[]);assert.ok(w.days[0].day.summary.includes('Utilstrækkelige'));
assert.throws(()=>parseWeek(sample.slice(0,28),win),/antal/);
if(process.argv[2]){const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));for(const p of data)for(const[k,v]of Object.entries(p.hourly))p.hourly[k]=v.slice(0,win.hours);const actual=parseWeek(data,win);assert.equal(actual.days.length,7);assert.ok(actual.days.every(d=>d.day.models.length&&d.night.models.length));console.log('Real DK data pass');}
console.log('PASS 29 national sample locations, regional text, actual geographic range, no sun on overcast showers, complete model coverage guards.');
