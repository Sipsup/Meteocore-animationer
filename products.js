// Explicit native DINI product definitions; never estimate a field from an unrelated parameter.
export const PRODUCTS={
 temperature:{name:'Temperatur',title:'Temperatur i 2 m',fields:{'temperature-2m':'K'},unit:'°C',step:5},
 wind:{name:'Vind',title:'Middelvind i 10 m',fields:{'wind-10m-u':'m s**-1','wind-10m-v':'m s**-1'},unit:'m/s'},
 visibility:{name:'Sigt',title:'Sigtbarhed',fields:{visibility:'m'},unit:'m'},
 precipitation6h:{name:'6-timers nedbør',title:'Nedbør de seneste 6 timer',fields:{},unit:'mm'},
 pressure:{name:'Tryk',title:'Lufttryk ved havniveau',fields:{'pressure-sealevel':'Pa'},unit:'hPa',step:10}
};
export function productSpec(name){if(!Object.hasOwn(PRODUCTS,name))throw Error('Ukendt parameter.');return PRODUCTS[name]}
