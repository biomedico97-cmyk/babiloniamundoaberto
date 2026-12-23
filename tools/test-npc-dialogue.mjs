import assert from 'node:assert/strict';
import {createSocialDirector,dialogueFor,marketProfile,nobleProfile,purchaseOffer} from '../dist/npc-dialogue.js';
const pos=(x,z=0,y=0)=>({x,y,z});
const npc=(profile,x,visible=true,y=0)=>({profile,root:{position:pos(x,0,y),visible}});
const noble=npc(nobleProfile,0),hidden=npc(marketProfile(0,true),.1,false),above=npc(marketProfile(1,true),0,true,3);
const director=createSocialDirector();
assert.equal(director.nearest([hidden,above],pos(0)),null);
for(const x of [4,1.2,0,8,4,1])assert.equal(director.scan([noble],pos(x),30),null);
assert.equal(director.active,null);
assert.equal(director.nearest([noble],pos(1),2.5,{x:1,z:0}),null);
assert.equal(director.nearest([noble],pos(1),2.5,{x:-1,z:0}),noble);
assert.equal(director.nearest([noble],pos(3),2.5,{x:-1,z:0}),null);
director.begin(noble,32);assert.equal(director.active,noble);director.end(33);
assert.equal(director.scan([noble],pos(1),34),null);assert.equal(director.visits(noble),1);
assert.equal(dialogueFor(nobleProfile,'accept').objective,'Visite o trono de Nabucodonosor');
const profiles=Array.from({length:12},(_,i)=>marketProfile(i,i<4||i>=10));
assert.equal(new Set(profiles.map(p=>p.name)).size,12);
for(const p of profiles){
 assert.ok(p.name&&p.call&&p.role&&dialogueFor(p).options.length>=3);
 if(p.kind==='merchant'){
  const offer=dialogueFor(p,'offer').offer,bag=new Map();
  assert.equal(purchaseOffer(offer,0,bag).ok,false);
  assert.equal(bag.size,0);
  const result=purchaseOffer(offer,20,bag);assert.equal(result.silver,20-p.price);assert.equal(bag.get(p.item),1);
  purchaseOffer(offer,result.silver,bag);assert.equal(bag.get(p.item),2);
 }else assert.equal(dialogueFor(p,'directions').text,p.topic);
}
console.log('13 unique NPCs, manual interaction, facing, range, invitation, choices and wallet verified');
