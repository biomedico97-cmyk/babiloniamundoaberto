// Single, versioned local save. No external storage or tracking.
export const SAVE_KEY='babilonia.progress.v1', SETTINGS_KEY='babilonia.settings.v1';
export const ZONES=['city','market','gardens','palace'];
export const DEFAULT_SETTINGS={quality:'balanced',sound:true,thirdPerson:true};
const clamp=(v,low,high,fallback=0)=>typeof v==='number'&&Number.isFinite(v)?Math.max(low,Math.min(high,v)):fallback;
const pairList=(value,max=100)=>Array.isArray(value)?value.filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&p[0].length>0&&p[0].length<=120&&Number.isInteger(p[1])&&p[1]>0&&p[1]<=100000).slice(0,max).map(p=>[p[0],p[1]]):[];
export function normalizeSettings(data){return {quality:['low','balanced','high'].includes(data?.quality)?data.quality:'balanced',sound:typeof data?.sound==='boolean'?data.sound:true,thirdPerson:typeof data?.thirdPerson==='boolean'?data.thirdPerson:true};}
export function validateSave(d){
 if(!d||d.version!==1||!ZONES.includes(d.zone)||!Array.isArray(d.position)||d.position.length!==3||!d.position.every(Number.isFinite)||d.position.some(n=>Math.abs(n)>10000))return null;
 const visited={};for(const z of ZONES)visited[z]=Array.isArray(d.visited?.[z])?d.visited[z].filter(x=>typeof x==='string'&&x.length<=120).slice(0,100):[];
 return {version:1,updated:clamp(d.updated,0,Date.now()+86400000),zone:d.zone,position:[...d.position],yaw:clamp(d.yaw,-10000,10000),pitch:clamp(d.pitch,-1.25,1.25),phase:clamp(d.phase,0,1),phaseTarget:d.phaseTarget===1?1:0,silver:Math.round(clamp(d.silver,0,100000,20)),inventory:pairList(d.inventory),purchases:pairList(d.purchases),visited,invitation:d.invitation===true,objective:typeof d.objective==='string'?d.objective.slice(0,160):''};
}
function get(key,storage){try{return JSON.parse((storage??globalThis.localStorage).getItem(key));}catch{return null;}}
function put(key,data,storage){try{(storage??globalThis.localStorage).setItem(key,JSON.stringify(data));return true;}catch{return false;}}
export const readSave=storage=>validateSave(get(SAVE_KEY,storage));
export function writeSave(data,storage){const normalized=validateSave({...data,version:1,updated:Date.now()});return normalized?put(SAVE_KEY,normalized,storage):false;}
export const loadSettings=storage=>normalizeSettings(get(SETTINGS_KEY,storage));
export const saveSettings=(settings,storage)=>put(SETTINGS_KEY,normalizeSettings(settings),storage);
