/* Landsoversigt summarised from verified Danish land locations, not gridded national extremes. */
import {DK_POINTS} from './dk-points.js?v=8';
import {daylight} from './daylight.js?v=8';
const finite=Number.isFinite,deg=Math.PI/180;
const median=a=>{const v=[...a].sort((a,b)=>a-b);return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2};
const sum=a=>a.reduce((s,n)=>s+n,0);
const regionText={
 'Nordjylland':'i Nordjylland','Vest- og Midtjylland':'i Vest- og Midtjylland','Østjylland':'i Østjylland','Sydjylland':'i Sydjylland',
 'Fyn og Samsø':'på Fyn eller Samsø','Sjælland':'på Sjælland','Lolland-Falster og Møn':'på Lolland-Falster eller Møn','Bornholm':'på Bornholm'
};
function where(indexes){
 if(indexes.length===DK_POINTS.length)return 'i hele landet';
 const regions=[...new Set(indexes.map(i=>DK_POINTS[i].region))];
 if(regions.length>=5)return 'flere steder i landet';
 if(regions.length>=3)return 'i dele af landet';
 return regions.map(r=>regionText[r]).join(' og ');
}
export function nationalPeriod(data,win,start,end,isNight=false){
 const H=3600000,ix=Array.from({length:(end-start)/H+1},(_,i)=>(start-win.run)/H+i),acc=ix.slice(1);
 const models=['DINI','IFS'],full=(r,k,indices)=>indices.every(i=>finite(r[k][i]));
 // All sample locations must be complete for the same selected model, avoiding mixed spatial patches.
 const model=models.find(m=>data.every(p=>p[m]&&['temperature_2m','cloud_cover','wind_speed_10m','wind_direction_10m'].every(k=>full(p[m],k,ix))&&['precipitation','showers','snowfall','weather_code'].every(k=>full(p[m],k,acc))));
 if(!model)return {models:[],curve:[],summary:'Utilstrækkelige modeldata for hele landet',icon:'missing'};
 const points=data.map(p=>p[model]);
 const curve=ix.map(i=>{const v=points.map(p=>p.temperature_2m[i]);return {t:win.run+i*H,min:Math.min(...v),max:Math.max(...v),mid:median(v)}});
 const daylightCloud=points.flatMap((p,j)=>ix.filter(i=>isNight||daylight(win.run+i*H,DK_POINTS[j].lat,DK_POINTS[j].lon)).map(i=>p.cloud_cover[i]));
 const cloud=daylightCloud.length?daylightCloud:points.flatMap(p=>ix.map(i=>p.cloud_cover[i])),clear=cloud.filter(v=>v<=35).length/cloud.length;
 const classify=condition=>points.map((p,j)=>condition(p)?j:null).filter(j=>j!==null);
 const snow=classify(p=>sum(acc.map(i=>p.snowfall[i]))>=.3);
 const fog=classify(p=>acc.some((i,j)=>j>0&&[45,48].includes(p.weather_code[i])&&[45,48].includes(p.weather_code[i-1])));
 const showers=classify(p=>acc.some(i=>p.showers[i]>=.1));
 const rain=classify(p=>acc.some(i=>p.precipitation[i]>=.1 && p.showers[i]<.1 && p.snowfall[i]<.1));
 const persistent=classify(p=>acc.filter(i=>p.precipitation[i]>=.1&&p.showers[i]<.1&&p.snowfall[i]<.1).length>=Math.ceil(acc.length*.5));
 const wet=classify(p=>acc.some(i=>p.precipitation[i]>=.1));
 const n=points.length;
 const sky=clear>=.65?(isNight?'Mest klart':'En del sol'):clear>=.20?(isNight?'Til dels klart':'Perioder med sol'):median(cloud)>=80?'Mest skyet':'En del skyer';
 let icon=clear>=.65?'sun':clear>=.20?'partly':'cloud',phrases=[sky];
 if(snow.length>=n*.4){phrases.push('sne eller slud '+where(snow));icon='snow'}
 else if(persistent.length>=n*.25){phrases.push('perioder med regn '+where(persistent));icon='rain'}
 else if(showers.length){phrases.push('byger mulige '+where(showers));icon=clear>=.2?'showers-sun':'showers-cloud'}
 else if(rain.length){phrases.push('regn '+where(rain));icon='rain'}
 else if(snow.length){phrases.push('lokalt sne/slud '+where(snow));icon='snow'}
 else if(wet.length){phrases.push('nedbør '+where(wet));icon='rain'}
 else phrases.push('overvejende tørt');
 if(snow.length&&icon!=='snow')phrases.push('lokalt sne/slud '+where(snow));
 if(fog.length>=n*.5 && !wet.length){icon='fog';phrases=['Risiko for tåge '+where(fog),'overvejende tørt']}
 else if(fog.length&&phrases.length<3)phrases.push('lokalt risiko for tåge '+where(fog));
 const speeds=points.map(p=>median(ix.map(i=>p.wind_speed_10m[i])));
 let u=0,v=0,w=0;for(const p of points)for(const i of ix){const s=p.wind_speed_10m[i],d=p.wind_direction_10m[i]*deg;u+=s*Math.sin(d);v+=s*Math.cos(d);w+=s}
 const direction=w>0&&Math.hypot(u,v)/w>=.45?(Math.atan2(u,v)/deg+360)%360:null;
 const gust=points.every(p=>full(p,'wind_gusts_10m',acc))?Math.max(...points.flatMap(p=>acc.map(i=>p.wind_gusts_10m[i]))):null;
 return {models:[model],curve,low:Math.min(...curve.map(x=>x.min)),high:Math.max(...curve.map(x=>x.max)),wind:median(speeds),windLow:Math.min(...speeds),windHigh:Math.max(...speeds),direction,gust,icon,summary:phrases.join(', ')+'.',sampleCount:n};
}
