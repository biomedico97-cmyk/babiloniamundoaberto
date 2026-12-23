// Pool dimensions correspond to the actual water and raised masonry rim.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const POOL={x:0,z:1,halfX:3.3,halfZ:9.5,surface:.18,bottom:-2.32,swimBase:-.53,maxDive:2.05};
export function poolState(x,z){
 const edge=Math.max(Math.abs(x)-POOL.halfX,Math.abs(z-POOL.z)-POOL.halfZ);
 // Blend the raised lip and descending inner edge so there is no teleport.
 const rim=.43*(1-smooth(.43,.77,edge));
 const wet=1-smooth(-.32,.03,edge);
 return {inside:edge<-.08,deep:edge<-.62,wet,ground:rim*(1-wet)+POOL.swimBase*wet};
}
export function jumpHeight(curve,t){
 const a=curve.heights,f=clamp(t/curve.duration,0,1)*(a.length-1),i=Math.floor(f);
 return a[i]+(a[Math.min(a.length-1,i+1)]-a[i])*(f-i);
}

export function diveStep(depth,requested,deep,dt){const target=requested&&deep?POOL.maxDive:0;return depth+Math.sign(target-depth)*Math.min(Math.abs(target-depth),dt*1.15);}
