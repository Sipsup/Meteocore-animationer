import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizedTriplet, readEPS,epsRequest} from './eps.js';
import {normalizeCase,comparisonURL,comparisonWindow,parseComparison} from './compare.js';
const json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const contract=json('./eps-products.json'),evidence=json('./eps-projection.json');
const rain=contract.products.precipitation6h;
assert.deepEqual(normalizedTriplet([0,1.9073486328125e-6,0],'precipitation6h',rain),{values:[0,0,0],negatives:0,crossings:1});
assert.deepEqual(normalizedTriplet([-.001,0,1],'precipitation6h',rain),{values:[0,0,1],negatives:1,crossings:0});
assert.throws(()=>normalizedTriplet([0,.003,0],'precipitation6h',rain));
assert.throws(()=>normalizedTriplet([0,.001,0],'visibility',contract.products.visibility));
assert.equal(normalizedTriplet([0,.0001,.001],'precipitation6h',rain).values[1],.0001);
const case0=json('./comparison-example.json');const d=normalizeCase(case0);
assert.equal(d.times.length,24);assert.equal(d.values.DINI[0],3.8);
const gap=structuredClone(case0);gap.forecasts.IFS[4]=null;assert.equal(normalizeCase(gap).values.IFS[4],null);
const bad=structuredClone(case0);bad.forecasts.AIFS=[];assert.throws(()=>normalizeCase(bad));
const now=Date.UTC(2026,11,27,16,40),w=comparisonWindow(now,24);
assert.equal(w.run,Date.UTC(2026,11,27,6));assert.equal(w.times[0],Date.UTC(2026,11,27,17));assert.ok(comparisonURL(55.3955,12.149,w.run).includes('ecmwf_aifs025_single'));
const t=w.times.slice(0,7);assert.throws(()=>epsRequest('2026-12-27T120000Z',t,'precipitation6h',contract));
assert.ok(epsRequest('2026-12-27T110000Z',t,'precipitation6h',contract).includes('total-precipitation-6h-90percentile'));
// Optional actual archived files, provided locally; no test fetches weather data.
if(process.argv[2]){const root=process.argv[2],times=[17,18,19].map(h=>Date.UTC(2026,11,27,h));for(const p of ['visibility','temperature','precipitation6h']){
 const b=fs.readFileSync(root+'/'+p+'.nc');const d=readEPS(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),times,p,contract,evidence);
 assert.equal(d.missing,205023);assert.equal(d.crossings,p==='precipitation6h'?2572:0);assert.equal(d.negatives,p==='precipitation6h'?44028:0);
}}
if(process.argv[3]){const raw=JSON.parse(fs.readFileSync(process.argv[3]));const d=parseComparison(raw,55.3955,12.149,w.run,w.times);assert.equal(d.times.length,25);assert.equal(Object.keys(d.values).length,4)}
console.log('PASS model comparison, EPS quality gates and optional real fixtures');
const {COMPARISON_PRODUCTS}=await import('./comparison-products.js');
for(const kind of ['wind','pressure','dewpoint','humidity','cloudcover','precipitation6h']){
 const spec=COMPARISON_PRODUCTS[kind],value=kind==='pressure'?1004:kind==='dewpoint'?-2:kind==='humidity'||kind==='cloudcover'?50:2;
 const c=structuredClone(case0);c.product=kind;c.forecasts=Object.fromEntries(Object.keys(c.forecasts).map(m=>[m,Array(24).fill(value)]));
 if(kind==='precipitation6h')c.model_runs=Object.fromEntries(Object.keys(c.model_runs).map(m=>[m,'2026-12-18T18:00:00Z']));
 assert.equal(normalizeCase(c).unit,spec.unit);
 assert.ok(comparisonURL(55.3955,12.149,w.run,kind).includes(spec.api_field));
}
assert.throws(()=>comparisonURL(55.3955,12.149,w.run,'visibility'));
if(process.argv[4]){
 const raw=JSON.parse(fs.readFileSync(process.argv[4])),times=Array.from({length:25},(_,i)=>Date.UTC(2026,11,27,18)+i*3600000);
 for(const p of ['wind','pressure','precipitation6h','dewpoint','humidity','cloudcover']){
  const d=parseComparison(raw,55.3955,12.149,w.run,times,p);
  for(const a of Object.values(d.values))assert.equal(a.filter(Number.isFinite).length,25);
  if(p==='precipitation6h'){const a=raw.hourly.precipitation_dmi_harmonie_arome_europe;assert.equal(d.values.DINI[0],a.slice(7,13).reduce((s,z)=>s+z,0));const broken=structuredClone(raw);broken.hourly.precipitation_dmi_harmonie_arome_europe[8]=null;assert.equal(parseComparison(broken,55.3955,12.149,w.run,times,p).values.DINI[0],null)}
 }
}
console.log('PASS new product contract, all six products and optional real multi-parameter response');
const partial=structuredClone(case0);
partial.forecasts.AIFS=Array(24).fill(null);partial.model_runs.AIFS=null;
const cover=c=>Object.fromEntries(Object.entries(c.forecasts).map(([m,a])=>{const missing_times=c.times.filter((t,i)=>a[i]===null);return [m,{state:missing_times.length===a.length?'missing':missing_times.length?'partial':'complete',n:a.length-missing_times.length,expected_n:a.length,missing_times,reason:missing_times.length?'Test fixture: not available':''}]}));
assert.throws(()=>normalizeCase(partial));
partial.availability=cover(partial);
const p=normalizeCase(partial);
assert.equal(p.runs.AIFS,null);assert.equal(p.availability.AIFS.state,'missing');assert.equal(p.values.AIFS.every(v=>v===null),true);
assert.equal(p.values.DINI[0],3.8);
for(const corrupt of [
 c=>c.availability.AIFS.n=1,
 c=>c.availability.AIFS.missing_times.pop(),
 c=>c.availability.AIFS.reason='',
 c=>c.model_runs.IFS=null,
 c=>c.metadata={reference_available:false}
]){const c=structuredClone(partial);corrupt(c);assert.throws(()=>normalizeCase(c))}
const noReference=structuredClone(partial);noReference.forecasts.DINI=Array(24).fill(null);noReference.model_runs.DINI=null;noReference.availability=cover(noReference);noReference.metadata={reference_available:false};
assert.equal(normalizeCase(noReference).availability.DINI.n,0);
const allMissing=structuredClone(noReference);for(const m of Object.keys(allMissing.forecasts)){allMissing.forecasts[m]=Array(24).fill(null);allMissing.model_runs[m]=null}allMissing.availability=cover(allMissing);assert.throws(()=>normalizeCase(allMissing));
const sparse=structuredClone(case0);sparse.times=Array.from({length:49},(_,i)=>new Date(Date.UTC(2026,11,19,1+i)).toISOString());sparse.forecasts=Object.fromEntries(Object.keys(sparse.forecasts).map(m=>[m,Array.from({length:49},(_,i)=>m==='AIFS'&&(i+1)%6!==0?null:3)]));sparse.availability=cover(sparse);sparse.eps={run:'2026-12-19T00:00:00Z',source:'Constructed test fixture',values:sparse.times.map((t,i)=>i===5||i===11?[1,2,4]:[null,null,null])};
const sparseResult=normalizeCase(sparse);assert.equal(sparseResult.availability.AIFS.n,8);assert.equal(sparseResult.eps.values.filter(Boolean).length,2);
const {renderComparison}=await import('./compare.js');
const strokes=[],texts=[];let path=[];const ctx=new Proxy({beginPath(){path=[]},moveTo(x,y){path.push(['M',x,y])},lineTo(x,y){path.push(['L',x,y])},stroke(){strokes.push({color:this.strokeStyle,path:path.slice()})},fillText(t){texts.push(t)},measureText(t){return {width:t.length*7}}},{get(o,k){return o[k]??(()=>{})}});
renderComparison({getContext(){return ctx}},sparseResult);
assert.equal(strokes.filter(s=>s.color==='#316b9e'&&s.path.length===8).length,2); // isolated EPS range + 3 ticks each
assert.ok(texts.some(t=>t.includes('AIFS')&&t.includes('delvis')));
renderComparison({getContext(){return ctx}},normalizeCase(noReference));assert.ok(texts.some(t=>t.includes('DINI-reference mangler')));
if(process.argv[5]){const real=normalizeCase(JSON.parse(fs.readFileSync(process.argv[5])));assert.deepEqual(real.values.DINI,[160,120,160,1420,1660,2420]);assert.deepEqual(real.values.IFS,[160,100,100,200,160,100]);assert.equal(real.runs.AIFS,null)}
console.log('PASS v0.6 explicit coverage, legacy rejection, missing reference, sparse marks, isolated EPS and optional PR8 real archive');
