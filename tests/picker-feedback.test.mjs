import assert from 'node:assert/strict';
import {createPickerFeedback,createWheelTracker} from '../docs/picker-feedback.mjs';
let t=0, vibrations=[], stored={}, sounds=0,resumes=0;
const storage={getItem:k=>stored[k],setItem:(k,v)=>stored[k]=v};
const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
class Audio{constructor(){this.state='suspended';this.currentTime=0;this.destination={};}resume(){resumes++;this.state='running';return Promise.resolve();}createOscillator(){return {frequency:param,connect(){},disconnect(){},start(){sounds++;},stop(){}};}createGain(){return {gain:param,connect(){},disconnect(){}};}}
const f=createPickerFeedback({storage,nav:{vibrate:n=>vibrations.push(n)},AudioContext:Audio,now:()=>t});
assert.equal(f.mode,'both');assert.equal(sounds,0);f.unlock();assert.equal(resumes,1);
assert(f.tick());assert.deepEqual(vibrations,[7]);assert.equal(sounds,3);
t=20;assert(!f.tick());assert.equal(sounds,3);t=50;assert(f.tick());assert.equal(sounds,6);
f.setMode('off');t=100;assert(!f.tick());assert.equal(vibrations.length,2);
assert.equal(createPickerFeedback({storage}).mode,'off');
f.setMode('haptic');assert(f.tick());assert.equal(vibrations.length,3);assert.equal(sounds,6);
t=150;f.setMode('sound');assert(f.tick());assert.equal(vibrations.length,3);assert.equal(sounds,9);
f.setMode('bad');assert.equal(f.mode,'sound');
const fallback=createPickerFeedback({storage:{getItem(){throw Error('denied');}},now:()=>0});assert(fallback.tick());fallback.unlock();
let hits=0;const tr=createWheelTracker({tick:()=>hits++,now:()=>t,initial:4});
tr.scroll(5);assert.equal(hits,0);tr.reset(7);tr.scroll(7);assert.equal(hits,0);
tr.arm();tr.scroll(7);assert.equal(hits,0);tr.scroll(8);assert.equal(hits,1);tr.scroll(8);assert.equal(hits,1);
t+=300;tr.scroll(9);assert.equal(hits,2);t+=501;tr.scroll(10);assert.equal(hits,2);
tr.choose(11);assert.equal(hits,3);tr.scroll(11);tr.choose(11);assert.equal(hits,3);
tr.arm();tr.reset(15);tr.scroll(15);assert.equal(hits,3);tr.scroll(16);assert.equal(hits,3);

 // Check the fixed metal partials, combined gain budget and short decay.
 const freqs=[],peaks=[],stops=[],glides=[];
 class MetalAudio extends Audio{
  createOscillator(){return {frequency:{setValueAtTime:f=>freqs.push(f),exponentialRampToValueAtTime:f=>glides.push(f)},connect(){},disconnect(){},start(){},stop:t=>stops.push(t)};}
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime:v=>peaks.push(v),exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}
 }
 const metal=createPickerFeedback({AudioContext:MetalAudio,now:()=>0});metal.unlock();assert(metal.tick());
 assert.deepEqual(freqs,[1450,2510,4070]);assert.equal(glides.length,0);
 assert(Math.abs(peaks.reduce((a,b)=>a+b,0)-.096)<1e-10);
 assert(Math.abs(Math.max(...stops)-.027)<1e-10);assert.equal(stops.length,3);

// Per-device volume: .92 is the floor, five times its gain is the ceiling.
const volumeStore={};const volStorage={getItem:k=>volumeStore[k],setItem:(k,v)=>volumeStore[k]=v};let vt=0;
const adjustable=createPickerFeedback({storage:volStorage,AudioContext:MetalAudio,now:()=>vt});
assert.equal(adjustable.volume,100);assert.equal(adjustable.setVolume(20),100);
assert.equal(adjustable.setVolume(247),250);assert.equal(createPickerFeedback({storage:volStorage}).volume,250);
assert.equal(adjustable.setVolume(999),500);assert.equal(adjustable.volume,500);adjustable.unlock();
peaks.length=0;assert(adjustable.tick());assert(Math.abs(peaks.reduce((a,b)=>a+b,0)-.480)<1e-10);
vt+=50;adjustable.setVolume(200);peaks.length=0;assert(adjustable.tick());assert(Math.abs(peaks.reduce((a,b)=>a+b,0)-.192)<1e-10);
assert.equal(adjustable.setVolume('invalid'),100);adjustable.setMode('off');vt+=50;peaks.length=0;assert(!adjustable.tick());assert.equal(peaks.length,0);adjustable.setMode('sound');assert.equal(adjustable.volume,100);
assert.equal(fallback.setVolume(300),300);
