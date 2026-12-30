import assert from 'node:assert/strict';
import fs from 'node:fs';
import {weekWindow,weekURL,parseWeek} from './week.js';
import {MODELS as ALL_MODELS} from './compare.js';
const MODELS=ALL_MODELS.filter(m=>['DINI','IFS'].includes(m.id));
const H=3600000, now=Date.parse('2026-12-30T12:15:00Z'), win=weekWindow(now);
assert.equal(win.days.length,7);
assert.equal(win.days[0].start,Date.parse('2026-12-31T05:00Z'));
assert.equal(win.days[6].end,Date.parse('2027-01-07T05:00Z'));
assert.equal(weekWindow(Date.parse('2027-03-26T14:00Z')).days[0].end-weekWindow(Date.parse('2027-03-26T14:00Z')).days[0].evening,11*H);
assert.equal(weekWindow(Date.parse('2027-10-29T14:00Z')).days[0].end-weekWindow(Date.parse('2027-10-29T14:00Z')).days[0].evening,13*H);
const url=new URL(weekURL(win));assert.equal(url.searchParams.get('models'),MODELS.map(m=>m.api).join(','));assert.equal(url.searchParams.get('latitude').split(',').length,5);
const points=[[55.458,12.182],[55.638,12.182],[55.278,12.182],[55.458,12.498],[55.458,11.866]];
const fields={temperature_2m:['°C',4],cloud_cover:['%',20],precipitation:['mm',0],showers:['mm',0],snowfall:['cm',0],wind_speed_10m:['m/s',5],wind_direction_10m:['°',270],wind_gusts_10m:['m/s',10],weather_code:['wmo code',1]};
function fixture(){return points.map(([latitude,longitude],j)=>{const hourly={time:Array.from({length:win.hours},(_,i)=>new Date(win.run+i*H).toISOString().slice(0,16))},hourly_units={};for(const m of MODELS)for(const[k,[unit,value]]of Object.entries(fields)){const key=k+'_'+m.api;hourly_units[key]=unit;hourly[key]=hourly.time.map((_,i)=>((m.id==='DINI'&&i>=60)||(m.id==='ICON-D2'&&i>=49)||(m.id==='AIFS'&&k==='wind_gusts_10m'))?null:(j===1&&k==='showers'&&i===32?.3:value))}return {latitude,longitude,utc_offset_seconds:0,hourly,hourly_units}})}
let sample=fixture(),w=parseWeek(sample,win);
assert.deepEqual(w.days[0].day.models,['DINI']);assert.deepEqual(w.days[0].night.models,['DINI']);assert.deepEqual(w.days[6].day.models,['IFS']);assert.equal(w.days[0].day.gust,10);assert.equal(w.days[0].day.low,4);assert.match(w.days[0].day.summary,/byger/);assert.match(w.days[6].night.summary,/Klart/);assert.ok(!w.days[6].night.summary.includes('Sol'));
assert.deepEqual(w.days[6].day.gustModels,['IFS']);assert.equal(w.days[6].day.wind,5);
sample[0].hourly.temperature_2m_ecmwf_ifs[win.hours-2]=null;w=parseWeek(sample,win);assert.deepEqual(w.days[6].night.models,[]);assert.equal(w.days[6].night.gust,undefined);
sample[0].hourly.time[1]='2020-01-01T00:00';assert.throws(()=>parseWeek(sample,win),/tidsakse/);
if(process.argv[2]){const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));for(const p of data)for(const[k,v]of Object.entries(p.hourly))p.hourly[k]=v.slice(0,win.hours);const actual=parseWeek(data,win);assert.equal(actual.days.length,7);assert.ok(actual.days.every(d=>d.day.models.length&&d.night.models.length));console.log(actual.days.map(d=>[d.date,d.day.models,d.night.models,d.day.summary,d.night.summary]));fs.writeFileSync('week-test-response.json',JSON.stringify(data));}
console.log('PASS 7 day calendar/DST, DINI-first, IFS beyond horizon, area showers, no invented gust, input integrity');
