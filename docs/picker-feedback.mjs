// Device-local, optional feedback. No family data or network requests.
export const feedbackModes=['both','haptic','sound','off'];
export function createPickerFeedback({storage,nav,AudioContext,now=()=>performance.now()}={}){
 const key='lili-picker-feedback-v1';
 let mode='both',audio=null,last=-Infinity;
 try{const saved=storage?.getItem(key);if(feedbackModes.includes(saved))mode=saved;}catch{}
 const setMode=value=>{if(!feedbackModes.includes(value))return;mode=value;try{storage?.setItem(key,value);}catch{}};
 const wantsSound=()=>mode==='both'||mode==='sound';
 function unlock(){
  if(!wantsSound()||!AudioContext)return;
  try{if(!audio)audio=new AudioContext();if(audio.state==='suspended')Promise.resolve(audio.resume()).catch(()=>{});}catch{}
 }
 function tick(){
  if(mode==='off')return false;
  const t=now();if(t-last<50)return false;last=t;
  if(mode==='both'||mode==='haptic'){try{nav?.vibrate?.(7);}catch{}}
  if(wantsSound()&&audio?.state==='running'){
   try{
    // Fixed inharmonic partials and a sharp, damped attack simulate a metal detent.
    // Combined peak gain budget: 0.096 (100% above the previous 0.048).
    const start=audio.currentTime;
    for(const [frequency,peak,decay] of [[1450,.0528,.025],[2510,.0288,.017],[4070,.0144,.011]]){
     const o=audio.createOscillator(),g=audio.createGain();
     o.type='sine';o.frequency.setValueAtTime(frequency,start);
     g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(peak,start+.0008);g.gain.exponentialRampToValueAtTime(.0001,start+decay);
     o.connect(g);g.connect(audio.destination);o.onended=()=>{o.disconnect();g.disconnect();};o.start(start);o.stop(start+decay+.002);
    }
   }catch{}
  }
  return true;
 }
 return {get mode(){return mode;},setMode,unlock,tick};
}
// Scroll position is independent from the existing debounced value commit.
export function createWheelTracker({tick,now=()=>performance.now(),initial=0}){
 let last=initial,until=-Infinity;
 return {
  arm(){until=now()+500;},
  reset(index){last=index;until=-Infinity;},
  choose(index){if(index!==last)tick();last=index;until=-Infinity;},
  scroll(index){const t=now();const active=t<=until;if(index!==last&&active)tick();last=index;if(active)until=t+500;}
 };
}
export function bindWheelFeedback(sc,feedback,initial=0){
 const tracker=createWheelTracker({tick:feedback.tick,initial});
 const arm=e=>{if(e.isTrusted){feedback.unlock();tracker.arm();}};
 for(const name of ['pointerdown','touchstart','wheel'])sc.addEventListener(name,arm,{passive:true});
 sc.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','Enter'].includes(e.key))arm(e);});
 sc.addEventListener('pointerup',e=>{if(e.isTrusted)feedback.unlock();},{passive:true});
 sc.addEventListener('scroll',()=>{const max=Math.max(0,sc.children.length-1);tracker.scroll(Math.max(0,Math.min(max,Math.round(sc.scrollTop/32))));},{passive:true});
 return tracker;
}
