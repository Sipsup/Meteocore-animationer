import {productSpec} from './products.js?v=5';
// Minimal, bounds-checked NetCDF classic reader for the fixed-grid DMI DINI EDR response.
// Supports CDF-1/2, fixed dimensions, primitive numeric and character attributes.
const sizes={1:1,2:1,3:2,4:4,5:4,6:8};
const decoder=new TextDecoder('utf-8',{fatal:true});
function fail(msg){throw new Error('DINI NetCDF: '+msg)}
export function parseClassic(buffer){
  const view=new DataView(buffer); let p=0;
  const need=(n)=>{if(!Number.isSafeInteger(n)||n<0||p+n>view.byteLength)fail('ufuldstændig fil')};
  const u32=()=>{need(4);const x=view.getUint32(p);p+=4;return x};
  const bytes=n=>{need(n);const b=new Uint8Array(buffer,p,n);p+=n;return b};
  const align=()=>{p=(p+3)&~3;need(0)};
  const str=()=>{const n=u32();if(n>100000)fail('ugyldigt navn');const s=decoder.decode(bytes(n));align();return s};
  const num=(type,at)=>{switch(type){case 1:return view.getInt8(at);case 3:return view.getInt16(at);case 4:return view.getInt32(at);case 5:return view.getFloat32(at);case 6:return view.getFloat64(at);default:fail('ukendt datatype')}};
  const list=(expected,fn)=>{const tag=u32(),n=u32();if(tag===0&&n===0)return [];if(tag!==expected||n>10000)fail('ugyldig metadata');return Array.from({length:n},fn)};
  const attrs=()=>Object.fromEntries(list(12,()=>{const name=str(),type=u32(),n=u32(),size=sizes[type];if(!size||n>1000000)fail('ugyldig attribut');need(size*n);let val;if(type===2)val=decoder.decode(bytes(n)).replace(/\0+$/,'');else{const a=Array.from({length:n},(_,i)=>num(type,p+i*size));p+=size*n;val=n===1?a[0]:a};align();return [name,val]}));
  const magic=bytes(4);if(magic[0]!==67||magic[1]!==68||magic[2]!==70||![1,2].includes(magic[3]))fail('forventede CDF-1/2-format, ikke HDF5/JSON');const version=magic[3];
  if(u32()!==0)fail('record-variabler understøttes ikke');
  const dims=list(10,()=>{const name=str(),size=u32();if(size===0)fail('uendelig dimension understøttes ikke');return {name,size}});const globalAttrs=attrs();
  const vars=Object.fromEntries(list(11,()=>{const name=str(),n=u32();if(n>10)fail('ukendt dimension');const ds=Array.from({length:n},()=>{const d=dims[u32()];if(!d)fail('ukendt dimension');return d});const attributes=attrs(),type=u32(),vsize=u32(),size=sizes[type];let begin=version===1?u32():u32()*4294967296+u32();if(!size||type===2||!Number.isSafeInteger(begin))fail('ugyldig variabel');const count=ds.reduce((a,d)=>a*d.size,1);if(!Number.isSafeInteger(count)||count*size>vsize||begin+count*size>view.byteLength)fail('variabel uden for filen');return [name,{name,dimensions:ds.map(d=>d.name),shape:ds.map(d=>d.size),attributes,type,count,get(i){if(!Number.isSafeInteger(i)||i<0||i>=count)fail('indeks uden for felt');return num(type,begin+i*size)}}]}));return {dims,globalAttrs,vars};
}
function variable(nc,k){if(!nc.vars[k])fail('mangler '+k);return nc.vars[k]}
const timeOrigin=s=>{if(typeof s!=='string'||!s.startsWith('hours since '))fail('ukendt tidsenhed');const t=Date.parse(s.slice(12));if(!Number.isFinite(t))fail('ugyldigt tidsnulpunkt');return t};
const read=v=>Array.from({length:v.count},(_,i)=>v.get(i));
export function readGrid(buffer,requestedTimes,product){
  const spec=productSpec(product),nc=parseClassic(buffer),proj=variable(nc,'Lambert_Conformal').attributes;
  const standard=Array.isArray(proj.standard_parallel)?proj.standard_parallel:[proj.standard_parallel];
  if(proj.grid_mapping_name!=='lambert_conformal_conic'||!standard.length||standard.some(x=>Math.abs(x-55.5)>1e-5)||((proj.longitude_of_central_meridian%360)+360)%360!==352||proj.latitude_of_projection_origin!==55.5)fail('ukendt projektion');
  const tv=variable(nc,'time'),origin=timeOrigin(tv.attributes.units),times=read(tv).map(x=>origin+x*3600000);
  if(!times.length||times.length>25||times.length!==requestedTimes.length||times.some((x,i)=>x!==requestedTimes[i]))fail('manglende eller uventede gyldighedstider');
  const axis=k=>{const v=variable(nc,'projection_'+k+'_coordinate'),a=read(v).map(x=>x/1000);if(a.length<2||a.some((x,i)=>!Number.isFinite(x)||(i>0&&Math.abs(x-a[i-1]-2)>.0002)))fail('forventede DINI-gitter på 2 km');return a};
  const x=axis('x'),y=axis('y'),count=x.length*y.length;if(count>1000000)fail('gitteret er for stort');const fields=Object.entries(spec.fields).map(([name,unit])=>{const field=variable(nc,name),attr=field.attributes;if(attr.units!==unit||attr.grid_mapping!=='Lambert_Conformal'||field.dimensions.join(',')!=='time,projection_y_coordinate,projection_x_coordinate'||field.shape.join(',')!==[times.length,y.length,x.length].join(',')||attr.scale_factor!==undefined||attr.add_offset!==undefined)fail('uventet felt/enhed: '+name);return field});
  const val=(field,i)=>{const a=field.attributes,v=field.get(i);if(v===a._FillValue||v===a.missing_value||!Number.isFinite(v))return NaN;return v};
  const frames=[],vectors=product==='wind'?[]:null;for(let t=0;t<times.length;t++){const a=new Float32Array(count),u=vectors?new Float32Array(count):null,v=vectors?new Float32Array(count):null;let valid=0;for(let i=0;i<count;i++){const first=val(fields[0],t*count+i);let value=NaN;if(product==='temperature'){if(first>=150&&first<=350)value=first-273.15}else if(product==='visibility'){if(first>=0&&first<=1000000)value=first}else if(product==='pressure'){if(first>=60000&&first<=120000)value=first/100}else if(product==='wind'){const second=val(fields[1],t*count+i);if(Math.abs(first)<=150&&Math.abs(second)<=150){u[i]=first;v[i]=second;value=Math.hypot(first,second)}else{u[i]=v[i]=NaN}}a[i]=value;if(Number.isFinite(value))valid++}if(!valid)fail('tomt felt: '+spec.name);frames.push(a);if(vectors)vectors.push({u,v})}
  return {x,y,times,frames,product,vectors};
}
export function readTemperature(buffer,requestedTimes){return readGrid(buffer,requestedTimes,'temperature')}
