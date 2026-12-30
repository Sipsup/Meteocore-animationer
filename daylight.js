// Approximate solar elevation from UTC time, latitude and longitude.
// Only used to exclude nighttime model cloud values from sunshine icons.
export function daylight(t,lat,lon){
 const d=new Date(t),rad=Math.PI/180,year=d.getUTCFullYear(),day=(Date.UTC(year,d.getUTCMonth(),d.getUTCDate())-Date.UTC(year,0,1))/86400000+1;
 const hour=d.getUTCHours()+d.getUTCMinutes()/60;
 const gamma=2*Math.PI/365*(day-1+(hour-12)/24);
 const eq=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)-.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma));
 const dec=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)-.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
 const angle=(hour*60+eq+4*lon)/4-180;
 return Math.sin(lat*rad)*Math.sin(dec)+Math.cos(lat*rad)*Math.cos(dec)*Math.cos(angle*rad)>0;
}
