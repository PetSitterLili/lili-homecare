import {CalendarAuditReader,CALENDAR_ACCOUNT,addCalendarDays,reviewCalendar,rememberCalendarFamily,loadCalendarMatches,saveCalendarMatches,calendarBatchRows,calendarRowKey,calendarDraft,planCalendarBatch,verifyCalendarCloud,calendarMatchKey,calendarBatchBlockReason} from './calendar-audit.mjs?v=2.0.1126.157';
import {inspectCoordinatePatch,coordinateUpdate} from './route-planner.mjs?v=2.0.1126.157';
import {mountRoutePlanner} from './route-ui.mjs?v=2.0.1126.157';
import {createPickerFeedback,bindWheelFeedback,feedbackVolume} from './picker-feedback.mjs?v=2.0.1126.157';
import {inspectCarePatch,applyCarePatch,prepareFoodRefinement} from './care-patch.mjs?v=2.0.1126.157';
import {rememberGrant,recallGrant,forgetGrant} from './tab-grant.mjs?v=2.0.1126.157';
import {rabbitCareModes,rabbitBundles,rabbitDeepFeeForMinutes,rabbitSummaryLines,rabbitIntroMessage,quoteLoadBands,displayQuoteLabel,legacyQuoteReference,oldBookingText,hasCurrentBooking,inquiryQuote,quickPeriodQuote,collectionMessage,collectionBankValid,collectionCycles,cycleFamily,cycleQuotes,confirmedCycleQuote,historicalBookingReview,historicalCycleStatus,revenueReview,serviceRevenueReview,incomeMonthBounds,previousYearDate,pastIncomeRecords,pastIncomeDecision,pastIncomeEntry,savePastIncome,planPastIncomeImport,confirmedCollectionMessage,addonTimeDefaults,mixedPlan,mixedCare,mixedService,defaultRates,readRates,days,travel,rate,rateBasis,holidayRows,quoteKey,savedQuote,quoteLines,quoteTravelTerms,travelWaiverText,quotePriorCredit,quoteServiceTotal,quoteAdjustmentText,money,overtimeText} from './quote.mjs?v=2.0.1126.157';
import {brandDefaults,readBrand} from './brand.mjs?v=2.0.1126.157';

import {dedupeLegacySupplies,withoutLegacyLabel,tidyLegacySupplies,clearCareFlags,relocateLegacyHospital,validReservation,reservationPeriods,readLineReservations,removeRecordedReservation,manualReservation,isManualReservation,reservationDateConflict,reservationLines,reservationSegments,planRecordedReservation,saveRecordedReservation,inspectLineReservations,applyLineReservations,sortFamilyDirectory,validServiceDate,taipeiDate,nextBookingDate,weeklyBookingGroup,familyWeekGroup,orderUpcomingFamilies,recentFamilyIds,serviceLabels,hasHistoricalService,effectiveServiceState,safeProfileUrl,readProfile,planBatchKm,defaultFamilyFilters,readFamilyMemos,activeFamilyMemos,changeFamilyMemo,familyNameFromPets,routeTarget,routeLinks,parseNewClientForm,familyArea,profileAge,matchesProfile,prepareProfilePatch,applyProfilePatch,bookingDateGroups,replaceBookingDates,changeBookingPeriods,bookingDateLabel,lineHistory,prepareLineHistory,applyLineHistory,syncOverview,matchesFamily,prepareLegacyBatch,noteSpecs,noteRows,washPresence,washLegacyRemark,moveCareSpecs,moveCareTargets,retainedCareFieldState,retainedScalarFieldState,planWashLegacyStatusRemoval,pendingIntakeEntries,planPendingIntakeEdit,whiteboardSpec,mediaAvoidanceOptions,addMediaAvoidance,careMoveRef,planCareMove,applyCareMove,longHealthOptions,currentHealthOptions,longHealthLabel,currentHealthLabel,currentHealthStatus,setCurrentHealthStatus,petHealthFields,petHealthVisibleFields,petHealthText,currentHealthHasText,refreshHealthAfterEdit,setHealthShortcut,careRowLayouts,careRowText,planFoodLegacyMove,applyFoodLegacyMove,writeNoteRows,noteCycle,noteActive,bindPendingNotes,activeFamily,bookingSegments,bookingLines,serviceName,fresh,blanks,fields,titles,day,filename,mediaLabel,warningItems,warnings,publicBlocks,tasks,sourceKey,normalize,migrate} from './workspace-model.mjs?v=2.0.1126.157';
import {makeText as legacyText} from './model.mjs?v=2.0.1126.157';
import {DriveStore,digest,syncDifferences} from './drive.mjs?v=2.0.1126.157';
import {openDB,storeDB} from './drafts.mjs?v=2.0.1126.157';
import {buildPDF,auditLegacyCoverage} from './plan-pdf.mjs?v=2.0.1126.157';
const pickerFeedback=createPickerFeedback({storage:(()=>{try{return localStorage;}catch{return null;}})(),nav:navigator,AudioContext:window.AudioContext||window.webkitAudioContext});
// Unlock audio only following a real user gesture; silent until an actual picker change.
document.addEventListener('click',e=>{if(e.isTrusted)pickerFeedback.unlock();},true);
const $=id=>document.getElementById(id),drive=new DriveStore(),calendarReader=new CalendarAuditReader(),db=storeDB(await openDB().catch(error=>{$('main').innerHTML='<div class="panel"><h1>目前無法啟用草稿保存</h1><p>此瀏覽器未能開啟本機資料庫，請換外部瀏覽器或檢查儲存空間；尚未開放填寫，避免資料遺失。</p></div>';throw error;}));
let records=await db.all(),entry=null,view='service',kind='cat',petIndex=0,undo=[],syncTimer,localChain=Promise.resolve(),syncBusy=false,photoBusy=false,pdf=null,photoUrl=null,localFailure=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let brandState=await db.get('settings','brandSync')||{};
let archiveView=false; const failures=new Map(); const pending=new Map();
let brand=readBrand(await db.get('settings','brand'));
let draining=false,connecting=false; const blocked=new Set();let activeSyncId=null,brandSyncActive=false,connectionError='',importError='',importingLegacy=false,syncDetail=null;
function ready(){return navigator.onLine&&drive.token&&Date.now()<drive.expires&&!connecting;}
function schedule(){clearTimeout(syncTimer);if(ready())syncTimer=setTimeout(drain,1500);status();}
async function drain(){if(importingLegacy||draining||syncBusy||!ready())return;draining=true;status();try{for(const r of records){if(!ready())break;if(r.rev!==r.syncedRev&&(r.f.name.trim()||r.f.archived)&&!blocked.has(r.id)&&!r.reviewResolutionPending)await sync(r);}if(ready()&&brandState.dirty)await syncBrand();}finally{draining=false;status();if(ready()&&records.some(r=>r.rev!==r.syncedRev&&(r.f.name.trim()||r.f.archived)&&!blocked.has(r.id)&&!r.reviewResolutionPending)) {clearTimeout(syncTimer);syncTimer=setTimeout(drain,15000);}}}
// Native modal dialogs occupy the top layer; z-index alone cannot raise a body toast above them.
const toastElement=$('toast');let toastTimer;
function clearToast(){
 const el=toastElement;clearTimeout(toastTimer);
 if(typeof el.hidePopover==='function'&&el.matches(':popover-open'))el.hidePopover();
 el.hidden=true;el.removeAttribute('data-modal-fallback');
 if(el.parentElement!==document.body)document.body.append(el);
}
function toast(t){
 const el=toastElement,active=document.activeElement?.closest('dialog[open]')||[...document.querySelectorAll('dialog[open]')].at(-1);
 clearToast();el.textContent=String(t??'');el.hidden=false;
 // Reopen the manual popover for every message so it is above the latest modal, without closing it or moving focus.
 if(typeof el.showPopover==='function'){
  el.setAttribute('popover','manual');
  if(active?.isConnected&&active.open)active.append(el);
  try{el.showPopover();toastTimer=setTimeout(clearToast,6500);return;}catch{el.removeAttribute('popover');}
 }
 // Older browsers: place the message in the active dialog itself, not behind its backdrop.
 if(active?.isConnected&&active.open){el.removeAttribute('popover');el.dataset.modalFallback='';active.prepend(el);active.scrollTop=0;}
 toastTimer=setTimeout(clearToast,6500);
}
function confirmAction(title,text,yes='確認'){return new Promise(resolve=>{$('confirmTitle').textContent=title;$('confirmText').textContent=text;$('yesConfirm').textContent=yes;const d=$('confirm');const finish=result=>{d.close();d.oncancel=null;$('yesConfirm').onclick=null;$('cancelConfirm').onclick=null;resolve(result);};$('yesConfirm').onclick=()=>finish(true);$('cancelConfirm').onclick=()=>finish(false);d.oncancel=e=>{e.preventDefault();finish(false);};d.showModal();});}
function snapshot(){undo.push(JSON.stringify(entry.f));if(undo.length>40)undo.shift();}
function dirty(){showConsent();entry.rev=(entry.rev||0)+1;entry.f.updatedAt=new Date().toISOString();pdf=null;persist(entry);const state=$('saveState');if(state)state.textContent='正在保存原瀏覽器草稿…';schedule();list();}
function persist(record){
 const copy=structuredClone(record);pending.set(record.id,(pending.get(record.id)||0)+1);
 localChain=localChain.then(async()=>{
  try{await db.put('families',copy);failures.delete(copy.id);}
  catch(e){failures.set(copy.id,e.message);}
  finally{pending.set(copy.id,pending.get(copy.id)-1);localFailure=failures.size>0;status();}
 });return localChain;
}
function status(){
 const connected=!!drive.token && Date.now()<drive.expires;
 const expired=!!drive.expires&&!connected;
 $('cloud').textContent=connected?'Drive 已連線':expired?'重新連接 Drive':'連接 Google Drive';
 $('cloud').disabled=connected||connecting;$('driveSetup').disabled=connected||connecting;
 $('connection').textContent=!navigator.onLine?'離線':connected?'已連接保姆 Google Drive':expired?'Google 授權已到期':'Google Drive 尚未連線';
 paintSyncOverview(connected,expired);
 const el=$('saveState');if(!el||!entry)return;
 el.textContent=failures.has(entry.id)?'本機儲存失敗，請先下載備份':pending.get(entry.id)?'正在儲存本機草稿':(blocked.has(entry.id)||entry.reviewResolutionPending)?'已存本機 · '+(entry.syncError||'雲端待處理'):!navigator.onLine?'離線 · 已存本機':syncBusy&&entry.syncedRev!==entry.rev?'已存本機 · 正在同步':entry.syncedRev===entry.rev&&entry.remote?'已同步至 Google Drive · '+(entry.syncedAt?new Date(entry.syncedAt).toLocaleString():'完成'):connected?'已存本機 · 等待雲端同步':'已存本機 · 請連接 Drive 同步';
}

function overview(connected=!!drive.token&&Date.now()<drive.expires,expired=!!drive.expires&&!connected){
 return syncOverview(records,{failures,pending,activeId:activeSyncId,online:navigator.onLine,connected,expired,draining,connecting,brandActive:brandSyncActive,brandDirty:brandState.dirty,brandError:brandState.error,connectionError,importError,importing:importingLegacy,photoBusy});
}
function paintSyncOverview(connected,expired){
 const v=overview(connected,expired),el=$('syncIndicator');if(!el)return;
 el.dataset.tone=v.tone;el.querySelector('.sync-label').textContent=v.tone==='green'?'已同步':v.label;el.title=v.label+'，查看本裝置同步狀態與明細';el.setAttribute('aria-label',v.label+'，查看同步明細');
 // A successful connected state needs one indicator only; the detail remains accessible.
 const compact=connected&&v.tone==='green';$('cloud').hidden=compact;el.parentElement.classList.toggle('sync-compact',compact);
 paintFamilySync(v.rows);if(syncDetail?.dlg.open)renderSyncDetail(v);
}
function renderSyncDetail(v){
 const {body}=syncDetail,scroll=body.querySelector('.sync-list'),pos=scroll?.scrollTop||0;
 const summary=crmEl('div','','sync-summary');
 for(const [label,num]of [['已同步',v.done],['同步中',v.active],['待同步',v.queued],['家庭異常',v.errors]]){const card=crmEl('div');card.append(crmEl('strong',String(num)),crmEl('small',label));summary.append(card);}
 const msg=crmEl('p','本裝置共 '+v.rows.length+' 戶（含已刪除家庭）；已同步代表該版本已成功寫入並讀回 Drive。其他裝置未同步的修改不在此統計。','muted');
 const items=crmEl('div','','sync-list');
 const statuses={active:'正在同步',error:'同步異常',local:'本機儲存中',queued:'等待同步',unnamed:'未命名・待補資料',done:'已同步'};
 const order={active:0,error:1,local:2,queued:3,unnamed:4,done:5};
 for(const r of [...v.rows].sort((a,b)=>order[a.kind]-order[b.kind])){
  const card=crmEl('div','','sync-item'),top=crmEl('div','','sync-item-top');top.append(crmEl('strong',r.name),crmEl('span',statuses[r.kind],'sync-item-'+r.kind));card.append(top);
  if(r.error){card.append(crmEl('p',r.error,'sync-error'));if(r.error.includes('衝突')){const record=records.find(x=>x.id===r.id);if(record?.remote?.id)card.append(button('查看本機與雲端差異',()=>openSyncComparison(record)));}}
  if(r.kind==='done'&&r.syncedAt)card.append(crmEl('small',new Date(r.syncedAt).toLocaleString()));
  items.append(card);
 }
 if(!v.rows.length)items.append(crmEl('p','尚無家庭資料。','muted'));
 const settings=crmEl('div','','sync-item');settings.append(crmEl('strong','共用品牌與費率設定'),crmEl('p',v.brandError?'同步異常：'+v.brandError:brandSyncActive?'同步中':brandState.dirty?'等待同步':brandState.remote?'已同步':'無待同步變更',v.brandError?'sync-error':'muted'));
 const diagnostics=crmEl('div');if(v.connectionError)diagnostics.append(crmEl('p','Drive 連線：'+v.connectionError,'sync-error'));if(v.importError)diagnostics.append(crmEl('p','批次匯入：'+v.importError,'sync-error'));
 const hint=crmEl('p','可切換家庭、查看資料或試算報價。同步期間請維持 App 開啟，避免重新整理或關閉。','muted');
 body.replaceChildren(summary,msg,diagnostics,settings,items,hint);items.scrollTop=pos;
}
function openSyncDetail(){
 if(syncDetail?.dlg.open)return;
 const body=crmEl('div','','sync-detail'),dlg=crmDialog('全域同步明細',body);syncDetail={body,dlg};dlg.addEventListener('close',()=>{if(syncDetail?.dlg===dlg)syncDetail=null;});renderSyncDetail(overview());dlg.showModal();
}

const riskLabel={normal:'一般家庭',watch:'重點注意',blacklist:'黑名單・不接案'};
let familyPage=0;
let renderedViewKey='directory:false';const viewPositions=new Map();
const currentViewKey=()=>entry?'family:'+entry.id+':'+view:'directory:'+archiveView;
function capturePosition(){const areas={};for(const id of ['recentFamilyItems','main','content']){const el=$(id);if(el)areas[id]=[el.scrollLeft,el.scrollTop];}return {x:window.scrollX,y:window.scrollY,areas};}
function restorePosition(pos){if(!pos)return;for(const [id,[left,top]] of Object.entries(pos.areas||{})){const el=$(id);if(el){el.scrollLeft=left;el.scrollTop=top;}}if(window.scrollX!==pos.x||window.scrollY!==pos.y)window.scrollTo({left:pos.x,top:pos.y,behavior:'instant'});}
function detailKeys(root){const counts=new Map(),keys=new Map();for(const el of root.querySelectorAll('details')){const parent=el.parentElement?.closest('details'),title=el.querySelector(':scope > summary')?.textContent||'',base=JSON.stringify([keys.get(parent)||'',title]),count=counts.get(base)||0;counts.set(base,count+1);keys.set(el,base+':'+count);}return keys;}
function captureView(){const details=new Map();for(const [el,key] of detailKeys($('main')))details.set(key,el.open);const directoryScroll=renderedViewKey.startsWith('directory:')?Array.from($('families').children,el=>el.scrollTop):null;return {...capturePosition(),details,directoryScroll};}
function restoreView(pos){if(!pos)return;for(const [el,key] of detailKeys($('main')))if(pos.details?.has(key))el.open=pos.details.get(key);$('main').querySelectorAll('.care-note-body textarea').forEach(t=>{if(t.getClientRects().length)resizeCareNote(t);});if(!entry&&pos.directoryScroll){Array.from($('families').children).forEach((el,i)=>{el.scrollTop=pos.directoryScroll[i]||0;});alignFamilyPage();}restorePosition(pos);}
function keepDialogPosition(d){const show=d.showModal.bind(d),close=d.close.bind(d);let before=null,key=null;d.showModal=()=>{if(!d.open){before=capturePosition();key=currentViewKey();}return show();};d.close=(...args)=>{const wasOpen=d.open;const result=close(...args);if(wasOpen&&key===currentViewKey())restorePosition(before);return result;};return d;}
// Browser back is a guard; the in-memory CRM stack determines the actual previous layer.
// Keep customer data and draft contents out of history.state and the URL.
const navTag='lili-crm-nav-v1';
let navFamilyId=null,navViews=[],navLastView='service',navApplying=false,navRetiring=false,navBusy=false,navSyncTimer;
const navDialogs=[],navTouched=new WeakSet(),navWired=new WeakSet();
// Dialog subviews and suspended page origins are session memory only (no customer data in history).
const navLocal=new WeakMap(),navReadOnly=new WeakSet(),navSuspended=new WeakSet(),navPageOrigins=[];
function navLayer(d,back){navLocal.set(d,back);}
function navUI(b){b.dataset.navUi='true';return b;}
function navDetails(d){return new Map([...detailKeys(d)].map(([el,key])=>[key,el.open]));}
function navRestoreDetails(d,states){for(const [el,key] of detailKeys(d))if(states.has(key))el.open=states.get(key);}
function navRefresh(d,fn){const top=d.scrollTop,left=d.scrollLeft,details=navDetails(d);fn();navRestoreDetails(d,details);d.scrollTop=top;d.scrollLeft=left;}
function navHoldDialogs(){
 return navOpenDialogs().map(d=>({d,top:d.scrollTop,left:d.scrollLeft,touched:navTouched.has(d)}));
}
function navSuspend(items){
 for(const {d} of [...items].reverse()){navSuspended.add(d);d.close();if(!d.id)d.remove();const i=navDialogs.indexOf(d);if(i>=0)navDialogs.splice(i,1);}
}
function navResume(items){
 for(const {d,top,left,touched} of items){navSuspended.delete(d);d.showModal();if(touched)navTouched.add(d);d.scrollTop=top;d.scrollLeft=left;d.dispatchEvent(new Event('crm-nav-resume'));}
}
function navForgetOrigins(){
 for(const x of navPageOrigins.splice(0))for(const {d} of x.dialogs){navSuspended.delete(d);if(!d.id&&!d.open)d.remove();}
}
async function navEnterPage(destination,action){
 if(navBusy||photoBusy||importingLegacy||connecting)return toast('請先完成目前作業');
 const origin={kind:destination,id:entry?.id||null,view,archive:archiveView,views:[...navViews],petIndex,animalKind:kind,position:captureView(),dialogs:navHoldDialogs()};
 navPageOrigins.push(origin);navBusy=true;
 try{navSuspend(origin.dialogs);await action();if(destination==='family')navViews=[];}
 catch(e){navPageOrigins.pop();navResume(origin.dialogs);toast('無法開啟畫面：'+e.message);}
 finally{navBusy=false;navSchedule();}
}
function navOriginReady(){const x=navPageOrigins.at(-1);return x&&(x.kind==='family'?!!entry:!entry&&archiveView);}
async function navRestoreOrigin(){
 const x=navPageOrigins.at(-1);if(!x)return false;
 if(photoBusy||importingLegacy||connecting){toast('資料正在處理，請完成後再返回。');return true;}
 document.activeElement?.blur?.();await localChain;
 if(entry&&failures.has(entry.id)){toast('目前家庭本機儲存失敗，請先下載備份。');return true;}
 navPageOrigins.pop();navApplying=true;
 try{
  if(x.id&&records.some(r=>r.id===x.id)){
   archiveView=x.archive;$('archive').textContent=archiveView?'返回家庭檔案':'已刪除家庭';
   await openRecord(x.id);view=x.view;kind=x.animalKind;petIndex=x.petIndex;render();navViews=x.views;
  }else await returnDirectory({archive:x.archive,preserveOrigins:true});
  restoreView(x.position);navResume(x.dialogs);return true;
 }finally{navApplying=false;navSchedule();}
}
async function navReturnFamily(){
 if(navOriginReady())return navRestoreOrigin();
 return returnDirectory({preserveOrigins:true});
}
const navState=()=>history.state?.[navTag];
function navOpenDialogs(){return navDialogs.filter(d=>d.isConnected&&d.open);}
function navHasContext(){return !!entry||archiveView||navOpenDialogs().length>0||navPageOrigins.length>0;}
function navArm(){
 if(navState()!=='inside')history.pushState({[navTag]:'inside'},'');
}
function navSync(){
 if(navRetiring||navBusy)return;
 try{
  if(navHasContext())navArm();
  else if(navState()==='inside'){navRetiring=true;history.back();}
  else if(navState()!=='root')history.replaceState({[navTag]:'root'},'');
 }catch(e){navRetiring=false;console.warn('CRM navigation:',e.message);}
}
function navSchedule(){clearTimeout(navSyncTimer);navSyncTimer=setTimeout(navSync,0);}
function navTrackView(){
 const id=entry?.id||null;
 if(id!==navFamilyId){navFamilyId=id;navViews=[];}
 else if(id&&view!==navLastView&&!navApplying){navViews.push(navLastView);if(navViews.length>30)navViews.shift();}
 navLastView=view;navSync();
}
function navProtectedDialog(d){return !navReadOnly.has(d)&&d.id!=='confirm'&&d.id!=='appMenu'&&d.id!=='lightbox'&&!d.classList.contains('route-dialog')&&!d.querySelector('.sync-detail');}
function navAskDiscard(d){
 if(d.id==='confirm')return true;
 if(photoBusy||importingLegacy||connecting||[...pending.values()].some(Boolean)){toast('資料正在處理或保存，請完成後再返回。');return false;}
 return !navProtectedDialog(d)||!navTouched.has(d)||window.confirm('這個視窗有尚未確認的操作或填寫內容。要放棄本次輸入並返回嗎？');
}
function navWireDialogs(){
 const proto=HTMLDialogElement.prototype,show=proto.showModal,close=proto.close;
 proto.showModal=function(...args){
  const was=this.open,result=show.apply(this,args);
  if(!was&&this.open){
   const i=navDialogs.indexOf(this);if(i!==-1)navDialogs.splice(i,1);
   navDialogs.push(this);navTouched.delete(this);
   if(!navWired.has(this)){
    navWired.add(this);
    this.addEventListener('close',()=>{if(!this.open){const i=navDialogs.indexOf(this);if(i!==-1)navDialogs.splice(i,1);navSchedule();}});
   }
   navSync();
  }
  return result;
 };
 proto.close=function(...args){const result=close.apply(this,args);navSchedule();return result;};
 const touch=e=>{const d=e.target?.closest?.('dialog[open]');if(d&&navProtectedDialog(d))navTouched.add(d);};
 document.addEventListener('input',touch,true);
 document.addEventListener('change',touch,true);
 document.addEventListener('click',e=>{
  const b=e.target?.closest?.('button');
  if(b&&!b.matches('[data-nav-ui],.dialog-close-x,.filter-close,#menuClose,#closePhoto,#cancelConfirm,.number-wheel-trigger')&&!/^(關閉|取消|×)/.test(b.textContent.trim()))touch(e);
 },true);
 // Android may dispatch a native cancel event rather than popstate for a modal.
 document.addEventListener('cancel',e=>{const d=e.target;if(!(d instanceof HTMLDialogElement))return;
  // Both system modal cancellation and browser history back use the same local layer.
  if((d.id!=='confirm'&&navLocal.get(d)?.())||!navAskDiscard(d)){e.preventDefault();e.stopImmediatePropagation();}
 },true);
}
async function navBack(e){
 if(e.state?.[navTag]!=='root'){
  if(e.state?.[navTag]==='inside'&&!navHasContext())navSchedule();
  return;
 }
 if(navRetiring){navRetiring=false;navSync();return;}
 if(!navHasContext())return;
 // Keep the guard while the back action is resolved; a second Back cannot bypass a draft.
 try{navArm();}catch(err){console.warn('CRM navigation:',err.message);return;}
 if(navBusy)return;
 navBusy=true;
 try{
  const d=navOpenDialogs().at(-1);
  if(d){
   // Dispatch the existing cancel handlers too (confirmation promises and busy guards).
   const allowed=d.dispatchEvent(new Event('cancel',{cancelable:true}));
   if(allowed&&d.open)d.close();
   return;
  }
  if(closeFloatingWhiteboard())return;
  if(photoBusy||importingLegacy||connecting){toast('資料正在處理，請完成後再返回。');return;}
  document.activeElement?.blur?.();
  await localChain;
  if(entry&&failures.has(entry.id)){toast('目前家庭本機儲存失敗，請先下載備份。');return;}
  if(entry&&navViews.length){
   navApplying=true;try{view=navViews.pop();editingCareBlock='';render();}finally{navApplying=false;}
  }else if(navOriginReady()){await navRestoreOrigin();}
  else if(entry){await returnDirectory({preserveOrigins:true});}
  else if(archiveView){await returnDirectory({archive:false,preserveOrigins:true});}
 }finally{navBusy=false;navSchedule();}
}
function initNavigation(){
 try{if(!['root','inside'].includes(navState()))history.replaceState({[navTag]:'root'},'');}catch(e){console.warn('CRM navigation:',e.message);}
 navWireDialogs();window.addEventListener('popstate',navBack);
}

function rememberView(key,pos){if(!key)return;viewPositions.delete(key);viewPositions.set(key,pos);if(viewPositions.size>60)viewPositions.delete(viewPositions.keys().next().value);}

const familyPageSize=14;
let familyPageCount=1,familyResultCount=0,familyScrollTimer=0,familyTrackWidth=0;
function paintFamilyPager(){const n=familyPageCount;$('familyPager').hidden=n<=1;$('familyPrev').disabled=familyPage===0;$('familyNext').disabled=familyPage===n-1;$('familyPageInfo').textContent=(familyPage+1)+'／'+n+' 頁・共 '+familyResultCount+' 戶';}
function familyPageOffset(index){return $('families').children[index]?.offsetLeft||0;}
function alignFamilyPage(){const track=$('families');if(!track.clientWidth)return;familyTrackWidth=track.clientWidth;track.scrollLeft=familyPageOffset(familyPage);}
function settleFamilyPage(){const track=$('families');if(!track.clientWidth||!track.children.length)return;let closest=0,distance=Infinity;for(let i=0;i<track.children.length;i++){const d=Math.abs(track.scrollLeft-familyPageOffset(i));if(d<distance){distance=d;closest=i;}}familyPage=closest;paintFamilyPager();}
function turnFamilyPage(delta){familyPage=Math.max(0,Math.min(familyPage+delta,familyPageCount-1));alignFamilyPage();paintFamilyPager();}
function wireFamilyPages(){const track=$('families');track.addEventListener('scroll',()=>{clearTimeout(familyScrollTimer);familyScrollTimer=setTimeout(settleFamilyPage,120);},{passive:true});track.addEventListener('scrollend',()=>{clearTimeout(familyScrollTimer);settleFamilyPage();});if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(track.clientWidth&&track.clientWidth!==familyTrackWidth)alignFamilyPage();}).observe(track);}
let familySort='upcoming',familyFilters=defaultFamilyFilters(),recentSearchIds=recentFamilyIds(await db.get('settings','recentFamilySearch').catch(()=>[])),recentSave=Promise.resolve();
function saveRecentSearch(id){recentSearchIds=id?recentFamilyIds(recentSearchIds,id):[];const copy=[...recentSearchIds];recentSave=recentSave.catch(()=>{}).then(()=>db.put('settings',copy,'recentFamilySearch')).catch(()=>{toast('本機搜尋紀錄未能保存');});}
let searchSuggestionsOpen=false;
function hideSearchSuggestions(){if(!searchSuggestionsOpen)return;searchSuggestionsOpen=false;renderRecentSearch();}
function renderRecentSearch(matched){
 const input=$('search'),el=$('recentFamilySearch'),items=$('recentFamilyItems'),term=input.value.trim();
 $('clearSearch').hidden=!input.value;
 el.hidden=!searchSuggestionsOpen||!term;
 input.setAttribute('aria-expanded',String(!el.hidden));
 if(el.hidden){items.replaceChildren();return;}
 const candidates=matched||sortFamilyDirectory(records.filter(r=>!!r.f.archived===archiveView&&matchesFamily(r.f,term)&&matchesProfile(r.f,familyFilters,taipeiDate())),familySort,taipeiDate());
 const rank=r=>{const i=recentSearchIds.indexOf(r.id);return i<0?999:i;};
 const available=[...candidates].sort((a,b)=>rank(a)-rank(b)).slice(0,8);
 items.replaceChildren();
 for(const r of available){const btn=button(r.f.name||'未命名家庭',()=>{if(photoBusy)return toast('請等待照片保存完成');if(!archiveView)saveRecentSearch(r.id);hideSearchSuggestions();input.blur();openRecord(r.id);},'search-suggestion');btn.prepend(crmEl('span',recentSearchIds.includes(r.id)?'↶':'⌕','suggestion-icon'));items.append(btn);}
 if(!available.length)items.append(crmEl('p','沒有相符家庭','muted'));
}
function cardSyncState(row){return row?.kind==='done'?{tone:'green',label:'已同步'}:row?.kind==='error'?{tone:'red',label:'異常'}:row?.kind==='active'?{tone:'amber',label:'同步中'}:row?.kind==='local'?{tone:'amber',label:'儲存中'}:{tone:'amber',label:'待同步'};}
function paintFamilySync(rows){const map=new Map(rows.map(r=>[r.id,r]));for(const el of document.querySelectorAll('[data-family-sync]')){const row=map.get(el.dataset.familySync),s=cardSyncState(row);el.dataset.tone=s.tone;el.title=row?.error||s.label;el.setAttribute('aria-label',s.label);}}
function wireFamilySearch(){
 const input=$('search'),wrap=$('familySearchWrap');
 input.onfocus=()=>{searchSuggestionsOpen=true;renderRecentSearch();};
 input.oninput=()=>{searchSuggestionsOpen=true;list();};
 input.onkeydown=e=>{if(e.key==='Escape'){hideSearchSuggestions();input.blur();}else if(e.key==='Enter'&&!$('recentFamilySearch').hidden){const first=$('recentFamilyItems').querySelector('button');if(first){e.preventDefault();first.click();}}};
 $('clearSearch').onclick=()=>{input.value='';hideSearchSuggestions();list();input.focus();};
 document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))hideSearchSuggestions();});
 wrap.addEventListener('focusout',e=>{if(e.relatedTarget&&!wrap.contains(e.relatedTarget))hideSearchSuggestions();});
}
function list(){const position=capturePosition();try{listContent();}finally{restorePosition(position);}}
function listContent(){const term=$('search').value,today=taipeiDate(),eligible=records.filter(r=>!!r.f.archived===archiveView).filter(r=>matchesFamily(r.f,term)&&matchesProfile(r.f,familyFilters,today)),matched=sortFamilyDirectory(eligible,archiveView&&familySort==='upcoming'?'oldest':familySort,today),pageCount=Math.max(1,Math.ceil(matched.length/familyPageSize));familyPage=Math.max(0,Math.min(familyPage,pageCount-1));familyPageCount=pageCount;familyResultCount=matched.length;clearTimeout(familyScrollTimer);const nFilters=Object.values(familyFilters).filter(v=>Array.isArray(v)?v.length:!!v).length;$('filterCount').hidden=!nFilters;$('filterCount').textContent=nFilters||'';$('filterFamilies').classList.toggle('filter-active',!!nFilters);$('filterFamilies').setAttribute('aria-label',nFilters?'家庭篩選，已套用 '+nFilters+' 類條件':'家庭篩選');$('clearFamilyFilters').hidden=Object.keys(familyFilters).length===1&&Array.isArray(familyFilters.excludeRisk)&&familyFilters.excludeRisk.length===2&&defaultFamilyFilters().excludeRisk.every(x=>familyFilters.excludeRisk.includes(x));const excludedRisk=Array.isArray(familyFilters.excludeRisk)?familyFilters.excludeRisk:familyFilters.excludeRisk?[familyFilters.excludeRisk]:[];$('familyCount').textContent='共 '+matched.length+' 戶'+(excludedRisk.length?'｜已排除 '+excludedRisk.map(x=>x==='blacklist'?'黑名單':x==='watch'?'重點注意':x).join('、'):'');$('familySort').value=familySort;const bookingOnly=Array.isArray(familyFilters.booking)?familyFilters.booking.length===1&&familyFilters.booking[0]==='upcoming':familyFilters.booking==='upcoming';$('upcomingFamilies').hidden=archiveView;$('upcomingFamilies').classList.toggle('filter-active',bookingOnly);$('upcomingFamilies').setAttribute('aria-pressed',String(bookingOnly));renderRecentSearch(matched);paintFamilyPager();const syncRows=new Map(overview().rows.map(r=>[r.id,r]));const track=$('families'),oldScroll=Array.from(track.children,el=>el.scrollTop);const cards=matched.map(r=>{const state=cardSyncState(syncRows.get(r.id));const next=archiveView?'':nextBookingDate(r.f,today),memos=activeFamilyMemos(r.f).length;return '<div class="family-card"><button data-id="'+esc(r.id)+'" class="family-card-open '+(r.id===entry?.id?'active':'')+'" data-risk="'+esc(r.f.clientRisk?.status||'normal')+'" data-pending-action="'+(r.f.pendingAction===true?'true':'false')+'"><span class="family-name-line"><span class="family-sync" data-family-sync="'+esc(r.id)+'" data-tone="'+state.tone+'" role="img" aria-label="'+state.label+'" title="'+state.label+'"><span class="sync-dot" aria-hidden="true"></span></span><span class="family-name-text">'+esc(r.f.name||'未命名家庭')+(effectiveServiceState(r.f.profile,today)==='unserved'?'<span class="new-client-tag" aria-label="新客" title="新客">NEW</span>':'')+'</span>'+(memos?memoCardIcon(memos):'')+'</span>'+(r.f.pendingAction===true?'<span class="pending-bookmark" role="img" aria-label="待處理" title="待處理"></span>':'')+(next?'<small class="upcoming-family-tag">'+esc(next===today?'今日有預約':(['本週預約','下週預約','之後預約'][weeklyBookingGroup(next,today)]+' '+next.slice(5).replace('-','/')))+'</small>':'')+((familySort==='oldest'||familySort==='newest')?'<small>'+esc(readProfile(r.f.profile).firstServiceDate||readProfile(r.f.profile).firstServiceMonth||'服務日期未知')+'</small>':'')+(r.f.clientRisk?.status&&r.f.clientRisk.status!=='normal'?'<small class="risk-tag">'+esc(riskLabel[r.f.clientRisk.status])+'</small>':'')+'</button><button type="button" class="family-card-more" data-risk-menu="'+esc(r.id)+'" aria-label="'+esc((r.f.name||'未命名家庭')+'的家庭設定'+(r.f.pendingAction===true?'，待處理':''))+'" title="'+(r.f.pendingAction===true?'待處理・家庭設定':'家庭設定')+'" aria-haspopup="dialog">⋯</button></div>';});const grouped=!archiveView&&familySort==='upcoming',labels=['本週預約','下週預約','之後的預約','目前無預約','黑名單'];track.innerHTML=Array.from({length:pageCount},(_,i)=>{const start=i*familyPageSize,end=Math.min(cards.length,start+familyPageSize);let html='';for(let j=start;j<end;j++){if(grouped){const group=familyWeekGroup(matched[j].f,today),previous=j>0?familyWeekGroup(matched[j-1].f,today):-1;if(j===start||group!==previous)html+='<div class="family-week-divider" role="heading" aria-level="3"><span>'+esc(labels[group]+(j===start&&group===previous?'（續）':''))+'</span></div>';}html+=cards[j];}return '<section class="family-page" aria-label="第 '+(i+1)+' 頁">'+html+'</section>';}).join('');Array.from(track.children).forEach((el,i)=>{el.scrollTop=oldScroll[i]||0;});alignFamilyPage();}
async function openRecord(id){hideSearchSuggestions();await localChain;const next=records.find(r=>r.id===id);if(!next)return;entry=next;editingCareBlock='';undo=[];kind=Object.keys(entry.f.groups)[0];petIndex=0;view='service';pdf=null;await db.put('settings',id,'lastFamily');render();}
async function newRecord(demo=false){if(archiveView)familyPage=0;archiveView=false;$('archive').textContent='已刪除家庭';if(photoBusy){toast('請等待照片保存完成');return;}const f=fresh();if(demo){f.name='姆姆家四貓（操作範例）';f.groups.cat.pets=[{name:'姆姆',identity:'白底虎斑',personality:'慢熟，依他的步調靠近'}];f.groups.cat.food.dry={item:'範例飼料',amount:'三分之一',unit:'杯',location:'廚房右側下櫃',leftover:'移出洗碗後放回'};}const r={id:f.id,f,remote:null,rev:1,syncedRev:0};records.push(r);await persist(r);await openRecord(r.id);view='edit';render();}
function button(text,fn,cl=''){const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cl;b.onclick=fn;return b;}
function heading(text){return labelText(document.createElement('h3'),text);}
function field(obj,key,label,{long=false,options=null,compact=false,placeholder=''}={}){const spec=!options&&entry&&noteSpecs(entry.f).find(s=>s.obj===obj&&s.key===key);if(spec)return careNoteField(spec,label,placeholder);const wrap=document.createElement('div');wrap.className='field'+(compact?' compact':'');wrap.dataset.warningField=obj===entry?.f&&key==='name'?'familyName':key;const head=document.createElement('div');head.className='fieldhead';const l=document.createElement('span');labelText(l,label);head.append(l,button('清除',async()=>{if(!obj[key])return;if(await confirmAction('清除此欄？','只清除「'+label+'」，其他資料不變。','確認清除')){snapshot();obj[key]='';dirty();input.value='';}},'clear'));let input=document.createElement(options?'select':long?'textarea':'input');input.setAttribute('aria-label',label);input.placeholder=placeholder;
if(options){const values=['',...new Set([...options,...(obj[key]&&!options.includes(obj[key])?[obj[key]]:[])])];for(const v of values){const o=document.createElement('option');o.value=v;o.textContent=v||'尚未確認';input.append(o);}input.onchange=()=>{snapshot();obj[key]=input.value;dirty();};}else input.oninput=()=>{snapshot();obj[key]=input.value;dirty();};input.value=obj[key]||'';wrap.append(head,input);return wrap;}

function resizeCareNote(t){if(!t.getClientRects().length)return;t.style.height='0px';t.style.height=Math.max(t.scrollHeight+2,44)+'px';}
function splitCareNote(rows,row,value,position,id){
 const at=rows.indexOf(row);if(at<0)return null;
 const text=String(value),cut=Math.max(0,Math.min(text.length,position));
 const left=text.slice(0,cut),right=text.slice(cut);
 // Keep all text, including selections; both pieces retain the original lifetime.
 const next={...row,id,text:right,flag:!!right.trim()&&row.flag};
 row.text=left;rows.splice(at+1,0,next);return next;
}
document.addEventListener('click',e=>{if(!e.target.closest?.('.care-note-flag-group'))document.querySelectorAll('.care-note-menu').forEach(m=>{m.hidden=true;m.parentElement.querySelector('.care-note-arrow')?.setAttribute('aria-expanded','false');});});
document.addEventListener('toggle',e=>{if(e.target instanceof HTMLDetailsElement&&e.target.open)requestAnimationFrame(()=>e.target.querySelectorAll('.care-note-body textarea').forEach(resizeCareNote));},true);
window.addEventListener('resize',()=>document.querySelectorAll('.care-note-body textarea').forEach(resizeCareNote));
function careNoteField(spec,label,placeholder,{layout='',fixed=false,hideHead=false,allowAdd=true,ensureActive=false,onSave=null,cleanupOnly=false}={}){
 const f=entry.f,wrap=document.createElement('div');wrap.className='field care-note-field';wrap.dataset.warningField=spec.key;if(!spec.scratch){if(!cleanupOnly)wrap.dataset.careMoveTarget=careMoveRef(spec);}else wrap.classList.add('visit-whiteboard-notes');
 const head=document.createElement('div');head.className='fieldhead';const title=document.createElement('span');labelText(title,label);head.append(title);if(!hideHead)wrap.append(head);
 const list=document.createElement('div');list.className='care-note-list';wrap.append(list);
 let rows=noteRows(spec);
 // An empty initial row is only persisted if the user interacts with it.
 const blank=()=>({id:crypto.randomUUID(),text:'',flag:false,temp:!!spec.periodOnly,cycle:spec.periodOnly?noteCycle(f):'',closed:false,...(layout?{layout,parts:Object.fromEntries(careRowLayouts[layout].map(([key])=>[key,'']))}:{})});
 if(!cleanupOnly&&(!rows.length||ensureActive&&!rows.some(r=>noteActive(f,r))))rows.push(blank());
 const save=()=>{if((spec.scratch||cleanupOnly)&&(entry?.f!==f||!wrap.isConnected))return;writeNoteRows(spec,rows);if(onSave)onSave();dirty();};
 const resize=resizeCareNote;
 const draw=(focus,caret=null)=>{
  let focusInput=null;list.replaceChildren();
  for(const n of rows){
   if(cleanupOnly&&!n.text.trim())continue;
   const line=document.createElement('div');line.className='care-note-row';line.dataset.warningRow=n.id;
   const body=document.createElement('div');body.className='care-note-body';
   const grouped=!!(layout&&n.layout===layout&&n.parts),inputs=[];const input=document.createElement('textarea');input.rows=1;input.value=grouped?n.parts.item:n.text;input.placeholder=grouped?careRowLayouts[layout][0][1]:placeholder||'輸入一項交代';input.setAttribute('aria-label',grouped?careRowLayouts[layout][0][1]:label);if(spec.scratch){input.maxLength=4000;input.enterKeyHint='next';}inputs.push(input);if(grouped){const cells=crmEl('div','','care-paired-fields');for(const [key,caption] of careRowLayouts[layout]){const cell=crmEl('div','','care-paired-cell'),control=key==='item'?input:document.createElement('textarea');control.rows=1;control.value=n.parts[key];control.placeholder=caption;control.setAttribute('aria-label',caption);control.maxLength=4000;if(key!=='item')inputs.push(control);control.oninput=()=>{snapshot();n.parts[key]=control.value;n.text=careRowText(layout,n.parts);save();resize(control);};cell.append(crmEl('small',caption),control);cells.append(cell);}body.append(cells);}else{if(layout)body.append(crmEl('small','既有文字（保留原文，不自動配對）','muted'));body.append(input);}
   const state=document.createElement('small');state.className='care-note-state';body.append(state);
   const actions=document.createElement('div');actions.className='care-note-actions';
   const flagGroup=document.createElement('div');flagGroup.className='care-note-flag-group';
   const flag=button('',()=>{snapshot();n.flag=!n.flag;n.ownerFlag=true;save();paint();},'care-note-flag');
   const flagIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');flagIcon.setAttribute('viewBox','0 0 28 28');flagIcon.setAttribute('aria-hidden','true');
   flagIcon.innerHTML='<path d="M6 25V4 M6 5C12 0 17 10 23 4V17C17 23 12 12 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><g class="care-note-clock"><circle cx="21" cy="21" r="6.5" fill="#F8F5EE" stroke="currentColor" stroke-width="1.3"/><path d="M21 17V21L24 22" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></g>';
   flag.append(flagIcon);
   const arrow=button('⌄',()=>toggleMenu(),'care-note-arrow');arrow.setAttribute('aria-label','旗標與有效期限');arrow.setAttribute('aria-expanded','false');
   const menu=document.createElement('div');menu.className='care-note-menu';menu.hidden=true;
   const toggleMenu=()=>{const open=menu.hidden;document.querySelectorAll('.care-note-menu').forEach(e=>{e.hidden=true;e.parentElement.querySelector('.care-note-arrow')?.setAttribute('aria-expanded','false');});menu.hidden=!open;arrow.setAttribute('aria-expanded',String(open));};
   const options=spec.periodOnly?[['僅限本期複核',true,true],['僅限本期備註',false,true]]:[['不加入小卡',false,false],['長期複核',true,false],['僅限本期複核',true,true],['僅限本期備註',false,true]];
   for(const [caption,flagged,temp] of options){menu.append(button(caption,()=>{snapshot();Object.assign(n,{flag:flagged,temp,cycle:temp?noteCycle(f):'',closed:false,ownerFlag:true});save();menu.hidden=true;arrow.setAttribute('aria-expanded','false');paint();}));}
   const end=button('結束本期事項（保留歷史）',()=>{snapshot();n.closed=true;save();menu.hidden=true;arrow.setAttribute('aria-expanded','false');paint();});menu.append(end);
   let timer=null,longPress=false;
   flag.addEventListener('pointerdown',()=>{longPress=false;timer=setTimeout(()=>{longPress=true;toggleMenu();},480);});
   const stop=()=>clearTimeout(timer);for(const event of ['pointerup','pointercancel','pointerleave'])flag.addEventListener(event,stop);
   flag.addEventListener('contextmenu',e=>e.preventDefault());flag.addEventListener('click',e=>{if(longPress){longPress=false;e.preventDefault();e.stopImmediatePropagation();}},true);
   flagGroup.append(flag,arrow,menu);
   if(moveCareSpecs(f).some(x=>x.obj===spec.obj&&x.key===spec.key))actions.append(careMoveGrip(f,spec,n));
   if(!spec.scratch&&!cleanupOnly)actions.append(flagGroup);
   const remove=button('×',async()=>{if(cleanupOnly&&(n.closed||!noteActive(f,n)))return;if(n.text.trim()&&!await confirmAction(cleanupOnly?'清除已整理的留存備註？':'刪除此項備註？',cleanupOnly?'只移除此項非現行備註，不更動用品有無，也不移除其他照護交代。':'只移除這一項，不影響其他交代。','確認刪除'))return;if(cleanupOnly&&(entry?.f!==f||!wrap.isConnected||!rows.includes(n)))return;snapshot();rows=rows.filter(r=>r.id!==n.id);if(!rows.length&&!cleanupOnly)rows=[blank()];save();draw();},'care-note-remove');remove.setAttribute('aria-label',cleanupOnly?'清除已整理的留存備註':'刪除此項備註');if(!cleanupOnly||(!n.closed&&noteActive(f,n)))actions.append(remove);
   function paint(){
    const active=noteActive(f,n);
    flagGroup.dataset.flag=n.flag?'yes':'no';flagGroup.dataset.temp=n.temp?'yes':'no';
    flag.setAttribute('aria-pressed',String(n.flag));flag.setAttribute('aria-label',n.flag?'取消加入照護小卡':'加入照護小卡');flag.title=(n.flag?'取消旗標':'加入小卡')+(n.temp?'・僅限本期':'');
    state.textContent=n.closed?'已結束・保留歷史':!active?'上期事項・待重新確認':'';
    state.hidden=!state.textContent;line.classList.toggle('care-note-expired',!active);end.hidden=!n.temp||n.closed;
    for(let i=0;i<options.length;i++){const [,v,t]=options[i];menu.children[i].classList.toggle('active',!n.closed&&active&&v===n.flag&&t===n.temp);}
   }
   let composing=false,keepLineBreak=false;
   input.addEventListener('compositionstart',()=>{composing=true;});
   input.addEventListener('compositionend',()=>{composing=false;resize(input);});
   const split=()=>{
    if(entry?.f!==f||!input.isConnected||!rows.includes(n))return;if(spec.scratch&&rows.length>=500)return toast('小白板已達500項，請先整理');
    snapshot();
    const next=splitCareNote(rows,n,input.value,input.selectionStart??input.value.length,crypto.randomUUID());
    if(!next)return;save();draw(next.id,0);
   };
   input.addEventListener('keydown',e=>{
    if(grouped||fixed||e.key!=='Enter'||e.isComposing||composing||e.keyCode===229)return;
    if(e.shiftKey){keepLineBreak=true;return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();split();
   });
   input.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key==='Shift')keepLineBreak=false;});
   input.addEventListener('beforeinput',e=>{
    if(grouped||fixed||!['insertLineBreak','insertParagraph'].includes(e.inputType)||e.isComposing||composing)return;
    if(keepLineBreak){keepLineBreak=false;return;}
    if(!e.cancelable)return;
    e.preventDefault();split();
   });
   if(cleanupOnly)for(const control of inputs){control.readOnly=true;control.oninput=null;}else if(!grouped)input.oninput=()=>{snapshot();n.text=input.value;save();resize(input);};
   if(grouped){line.classList.add('care-paired-row');if(layout==='food'){line.classList.add('care-food-row');body.append(actions);}else{const tail=inputs[inputs.length-1],shell=crmEl('div','','care-note-input-shell');tail.replaceWith(shell);shell.append(tail,actions);}}else{const tail=inputs[inputs.length-1],shell=crmEl('div','','care-note-input-shell');tail.replaceWith(shell);shell.append(tail,actions);}line.append(body);list.append(line);paint();if(focus===n.id)focusInput=input;requestAnimationFrame(()=>inputs.forEach(resize));
  }
  if(focusInput){resize(focusInput);focusInput.focus({preventScroll:true});if(caret!==null){focusInput.setSelectionRange(caret,caret);requestAnimationFrame(()=>{if(focusInput.isConnected&&document.activeElement===focusInput)focusInput.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});});}}
 };
 if(!cleanupOnly&&!fixed&&allowAdd){const add=button(layout?'＋ 新增一組':'＋ 新增一項',()=>{if(spec.scratch&&rows.length>=500)return toast('小白板已達500項，請先整理');const n=blank();rows.push(n);draw(n.id);},'care-note-add');add.title=layout?'新增一組相互對應的資料':'Enter 拆成下一項・Shift + Enter 在同項換行';wrap.append(add);}draw();return wrap;
}

function check(label,checked,fn){const l=document.createElement('label');l.className='check';const i=document.createElement('input');i.type='checkbox';i.checked=checked;i.onchange=()=>fn(i.checked);l.append(i);labelText(l,label);return l;}
function grid(){const e=document.createElement('div');e.className='grid';return e;}
function section(title,open=true){const e=document.createElement('details');e.open=open;const s=document.createElement('summary');s.textContent=title;const body=document.createElement('div');body.className='body';e.append(s,body);return {e,body};}
function quantity(o){const w=document.createElement('div');w.className='field';const h=document.createElement('div');h.className='fieldhead';h.textContent='每次份量';const row=document.createElement('div');row.className='amount';for(const [key,ph]of[['amount','三分之一'],['unit','杯']]){const input=document.createElement('input');input.value=o[key]||'';input.placeholder=ph;input.setAttribute('aria-label',key==='amount'?'份量':'份量單位');input.oninput=()=>{snapshot();o[key]=input.value;dirty();};const container=document.createElement('div');container.append(input,button('清除',async()=>{if(o[key]&&await confirmAction('清除這一格？','只清除'+(key==='amount'?'份量':'單位')+'，不影響其他資料。','確認清除')){snapshot();o[key]='';input.value='';dirty();}},'clear'));row.append(container);}w.append(h,row);return w;}
function showConsent(){
 const el=$('mediaBadge');if(!el||!entry)return;
 const media=entry.f.media;const spec={obj:media,key:'note',flag:false,prefix:''};const noteText=noteRows(spec).filter(r=>noteActive(entry.f,r)&&r.text.trim()).map(r=>r.text).join('\n');
 el.dataset.consent=media.status;
 const label=document.createElement('span');label.textContent='服務影像對外分享';
 const state=document.createElement('strong');state.textContent=({yes:'我願意分享',no:'我不願意分享'})[media.status]||'尚未確認';
 el.replaceChildren(label,state);
 if(noteText.trim()){const note=document.createElement('small');note.textContent='拍攝與分享備註　'+noteText;el.append(note);}
}
function memoCardIcon(count){return '<span class="family-memo-icon" role="img" aria-label="有 '+count+' 張未完成便利貼" title="有 '+count+' 張未完成便利貼"><svg viewBox="0 0 20 20" aria-hidden="true" width="16" height="16"><path d="M3 2.8h14v10l-4.2 4.4H3z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/><path d="M12.8 17.2v-4.4H17M6 7h8M6 10h6" stroke="#fffaf0" fill="none" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';}
function mutateFamilyMemo(f,action,args){if(entry?.f!==f)return toast('家庭已切換，請重新開啟便利貼');try{const next=changeFamilyMemo(f,action,args);snapshot();f.familyMemos=next;dirty();render();}catch(e){toast(e.message);}}
function memoEditor(f,memo=null){if(f.archived)return;const body=crmEl('div','','family-memo-editor'),dlg=crmDialog(memo?'編輯便利貼':'新增便利貼',body),input=crmEl('textarea');input.value=memo?.text||'';input.placeholder='例如：等家長確認鑰匙交接時間';input.maxLength=4000;input.rows=4;input.setAttribute('aria-label','便利貼內容');body.append(input,crmEl('p','僅供內部追蹤，不會出現在照護小卡或家長版計畫書。','muted'));body.append(button('儲存便利貼',()=>{if(entry?.f!==f)return toast('家庭已切換');if(!input.value.trim())return toast('請輸入便利貼內容');try{const args={id:memo?.id||crypto.randomUUID(),text:input.value};const next=changeFamilyMemo(f,memo?'edit':'add',args);snapshot();f.familyMemos=next;dirty();dlg.close();render();}catch(e){toast(e.message);}},'primary'));dlg.showModal();input.focus();}
function familyMemoPanel(f){const rows=readFamilyMemos(f),active=rows.filter(x=>!x.done),done=rows.filter(x=>x.done),panel=crmEl('section','','family-memos'),top=crmEl('div','','family-memo-head');top.append(crmEl('strong',active.length?'便利貼・'+active.length+' 項待確認':'便利貼'));if(!f.archived)top.append(button('＋ 新增',()=>memoEditor(f),'memo-add'));panel.append(top);
 const makeRow=r=>{const row=crmEl('div','','family-memo-row'+(r.done?' memo-done':'')),label=crmEl('label','','memo-check'),check=crmEl('input');check.type='checkbox';check.checked=r.done;check.disabled=!!f.archived;check.setAttribute('aria-label',r.done?'重新開啟便利貼':'完成便利貼');check.onchange=()=>mutateFamilyMemo(f,'toggle',{id:r.id});label.append(check,crmEl('span',r.text,'memo-text'));row.append(label);if(!f.archived){const controls=crmEl('div','','memo-actions'),edit=button('編輯',()=>memoEditor(f,r)),del=button('刪除',async()=>{if(await confirmAction('刪除便利貼？','只會刪除這張內部便利貼。','刪除'))mutateFamilyMemo(f,'delete',{id:r.id});});controls.append(edit,del);row.append(controls);}return row;};
 for(const r of [...active].reverse())panel.append(makeRow(r));if(done.length){const completed=section('已完成（'+done.length+'）',false);completed.e.classList.add('memo-completed');for(const r of [...done].reverse())completed.body.append(makeRow(r));panel.append(completed.e);}return panel;}
function frame(){const f=entry.f;$('main').innerHTML='<div id="familyReturn" class="family-return"></div><div class="filehead"><div><h1>'+esc(f.name||'未命名家庭')+'</h1><span class="muted">'+esc((bookingSegments(f.booking).length?bookingSegments(f.booking).map(r=>r.a+(r.a===r.b?'':'～'+r.b)).join('、'):f.booking.dates)||'本次預約尚未填寫')+'</span></div><div class="badge" id="mediaBadge"></div></div><span id="saveState" class="save" role="status"></span><div id="nav" class="nav"></div><div id="content"></div><div id="foot" class="foot"></div>';$('familyReturn').append(button(navOriginReady()?'‹ 返回上一頁':'‹ 返回家庭列表',()=>navReturnFamily(),'directory-back'));showConsent();const wb=button('家訪小白板',async()=>{if(photoBusy)return toast('照片正在保存，請稍候。');await localChain;if(entry?.f!==f)return;if(view!=='edit'){view='edit';editingCareBlock='';render();}closeFloatingWhiteboard();requestAnimationFrame(()=>document.getElementById('visitWhiteboard')?.scrollIntoView({block:'start',behavior:'instant'}));},'whiteboard-shortcut');$('familyReturn').append(wb);const more=button('⋯',()=>riskMenu(entry,true),'family-card-more');more.setAttribute('aria-label',f.pendingAction===true?'家庭設定，待處理':'家庭設定');more.title=f.pendingAction===true?'待處理・家庭設定':'家庭設定';more.setAttribute('aria-haspopup','dialog');$('main').querySelector('.filehead').append(more);$('main').querySelector('.filehead').after(familyMemoPanel(f));const risk=f.clientRisk||{status:'normal',note:''};$('main').dataset.risk=risk.status;if(risk.status!=='normal'){const notice=crmEl('div','','client-risk-banner');notice.dataset.risk=risk.status;notice.append(crmEl('strong',riskLabel[risk.status]),crmEl('p',risk.note||'尚未填寫內部原因。'));$('saveState').before(notice);}for(const [v,t]of[['service','預約與到府'],['edit','照護資料'],['photos','內部照片'],['plan','A4 計畫書']])$('nav').append(button(t,async()=>{if(photoBusy){toast('照片正在保存，請稍候。');return;}await localChain;if(view!==v)editingCareBlock='';view=v;render();},view===v?'active':''));status();}
// This view is intentionally read-only: neither version is adopted merely
// because the user opens or closes the comparison.
async function openSyncComparison(record){
 if(!ready()||!record?.remote?.id)return toast('請先連接 Drive，再查看差異。');
 if(syncBusy||connecting||importingLegacy||photoBusy)return toast('請先等待目前作業完成。');
 await localChain;
 const local=structuredClone(record.f),rev=record.rev,remoteId=record.remote.id,live=structuredClone(record);
 const body=crmEl('div','','sync-comparison'),dlg=crmDialog('同步差異｜'+local.name,body);navReadOnly.add(dlg);
 body.append(crmEl('p','正在唯讀核對雲端資料…','muted'));dlg.showModal();
 try{
  const persisted=await db.get('families',record.id);
  const latest=await drive.load(remoteId);
  if(!dlg.open)return;
  if(record.rev!==rev||record.remote?.id!==remoteId||!records.includes(record)||JSON.stringify(record)!==JSON.stringify(live))throw Error('家庭資料已變動，請重新查看差異。');
  if(latest.data.id!==local.id)throw Error('家庭識別不一致，不能安全比對。請保留兩邊資料。');
  const diffs=syncDifferences(local,latest.data);
  body.replaceChildren(crmEl('p','此比對不會自動變更資料。確認本機正確後，可保留這一戶並同步至雲端。','muted'),crmEl('strong',diffs.length?'不同欄位 '+diffs.length+' 項':'兩份資料內容完全一致'));
  const sameSaved=persisted&&persisted.rev===live.rev&&persisted.syncedRev===live.syncedRev&&JSON.stringify(persisted.f)===JSON.stringify(live.f)&&JSON.stringify(persisted.remote)===JSON.stringify(live.remote)&&persisted.attemptBase===live.attemptBase&&persisted.reviewResolutionPending===live.reviewResolutionPending;
  if(sameSaved&&!failures.has(record.id)&&latest.version&&latest.base){
   const actions=crmEl('div','','sync-resolution-actions');
   const apply=button('保留本機資料・同步至雲端',()=>applyReviewedLocal(record,{live,persisted,cloud:{id:remoteId,familyId:local.id,version:latest.version,base:latest.base,etag:latest.etag},diffs:diffs.length},dlg,apply),'primary');
   actions.append(apply,crmEl('small','不另建家庭。確認後保留原雲端還原副本，再核對並同步本機。','muted'));body.append(actions);
  }else body.append(crmEl('p','本機版本尚未穩定保存或雲端版本無法核對，請關閉視窗並重新比對。','issue'));
  const labels={groups:'照護資料',cat:'貓咪',dog:'狗狗',wash:'洗滌',note:'備註',careNoteRows_note:'備註明細',careNoteRows_environment:'環境與電器備註・照護事項',updatedAt:'最後修改時間',booking:'預約',photos:'內部照片',contact:'聯絡資訊',profile:'家庭資料',runs:'照護小卡',name:'名稱'};
  const labelPath=path=>path.map(k=>labels[k]||(/^\d+$/.test(k)?'第 '+(Number(k)+1)+' 項':k)).join(' ／ ');
  const value=(v,has,path)=>{
   if(!has)return '（無此欄位）';
   if(v===null)return '（空值）';
   if(typeof v==='string'){
    if(/^data:(?:image|application)\/[^;]+;base64,/.test(v))return '（內部二進位內容，長度 '+v.length+'；內容不同）';
    return v||'（空白）';
   }
   return JSON.stringify(v,(_k,item)=>typeof item==='string'&&/^data:(?:image|application)\/[^;]+;base64,/.test(item)?'（內部二進位內容，長度 '+item.length+'）':item,2)??String(v);
  };
  for(const d of diffs){
   const row=crmEl('section','','sync-diff-row');row.append(crmEl('strong',labelPath(d.path)||'家庭資料'));
   for(const [label,v,has] of [['本機',d.local,d.hasLocal],['雲端',d.cloud,d.hasCloud]]){
    const pane=crmEl('div','','sync-diff-value'),content=crmEl('pre',value(v,has,d.path));
    pane.append(crmEl('small',label,'muted'));
    // Legacy care-note rows are stored as JSON strings. Keep the full value
    // available while displaying the actual instructions and reminder state.
    let notes=null;if(has&&typeof v==='string'&&d.path.at(-1)?.startsWith('careNoteRows_'))try{const parsed=JSON.parse(v);if(Array.isArray(parsed)&&parsed.length&&parsed.every(n=>n&&typeof n.text==='string'))notes=parsed;}catch{}
    if(notes){
     const readable=crmEl('div','','sync-diff-notes');for(const [i,n] of notes.entries()){const item=crmEl('div','','sync-diff-note');item.append(crmEl('small','第 '+(i+1)+' 項'+(n.flag?' ・已標記提醒':'')+(n.temp?' ・本期事項':'')+(n.closed?' ・已結束':''),'muted'),crmEl('div',n.text));readable.append(item);}
     const details=document.createElement('details');details.append(crmEl('summary','查看原始欄位'),content);pane.append(readable,details);
    }else pane.append(content);
    row.append(pane);
   }
   body.append(row);
  }
  if(!diffs.length)body.append(crmEl('p','內容一致時僅核對同步狀態，不重複寫入相同內容。','muted'));
 }catch(e){if(dlg.open)body.replaceChildren(crmEl('p',String(e.message||e),'issue'));}
}
// Manual, reviewed local-wins resolution. No family replacement, new family,
 // or unconditional upload. A durable intent and conditional write use the same
 // Drive protection as ordinary sync; the explicit review never grants future
 // cloud changes automatic approval.
async function applyReviewedLocal(record,review,dlg,apply){
 const available=()=>ready()&&!syncBusy&&!draining&&!connecting&&!importingLegacy&&!photoBusy&&!brandSyncActive;
 const unchanged=()=>records.includes(record)&&JSON.stringify(record)===JSON.stringify(review.live);
 if(apply.disabled)return;
 if(!available())return toast('請等目前同步完成並確認 Drive 已連線，再試一次。');
 if(!unchanged())return toast('本機資料已變動，請重新查看差異。');
 apply.disabled=true;
 try{
  if(!await confirmAction('以本機資料為準？','只處理「'+review.live.f.name+'」這一戶。保留本機全部資料及家庭識別，雲端舊版本先建立並驗證還原副本，再更新原檔。不會新增家庭。雲端若再次變更，會停止並保留本機。','確認以本機為準'))return;
  if(!dlg.open||!available()||!unchanged())return toast('資料或同步狀態已變動，請重新查看差異。');
  syncBusy=true;activeSyncId=record.id;blocked.add(record.id);apply.textContent='正在核對並同步本機…';status();
  const snapshot=structuredClone(review.live.f);let expected=review.persisted,intent=null;
  try{
   await localChain;
   if(!unchanged()||failures.has(record.id)||JSON.stringify(await db.get('families',record.id))!==JSON.stringify(expected))throw Error('本機資料已變動，請重新查看差異');
   // Revalidate cloud before uploading any newly selected local photos.
   const first=await drive.load(review.cloud.id);
   if(first.data.id!==snapshot.id||first.version!==review.cloud.version||first.base!==review.cloud.base)throw Error('雲端資料在比對後已變動，請重新查看差異');
   for(const photo of snapshot.photos||[])if(!photo.driveId){const uploaded=await drive.upload(photo.name,await photoBlob(photo),'photo-v1',snapshot.id);if(!uploaded?.id)throw Error('照片尚未完整同步');photo.driveId=uploaded.id;}
   const saved=await drive.save(snapshot,review.live.remote,'family-v1',undefined,undefined,false,async(observed,targetBase)=>{
    if(!unchanged()||failures.has(record.id))throw Error('本機資料已變動，請重新查看差異');
    const next={...structuredClone(review.live),f:structuredClone(snapshot),remote:observed,attemptBase:targetBase,reviewResolutionPending:true,syncError:'資料衝突：本機優先同步等待讀回確認，請重新查看差異'};
    if(!await db.replaceReviewedUnchanged(expected,next))throw Error('本機資料已變動，請重新查看差異');
    if(!unchanged())throw Error('本機資料已變動，請重新查看差異');
    Object.assign(record,next);intent=structuredClone(next);expected=structuredClone(next);
   },review.cloud);
   if(saved.id!==review.cloud.id)throw Error('雲端家庭檔案識別不一致，未標記同步成功');
   const loaded=await drive.load(saved.id);
   if(loaded.data.id!==snapshot.id||loaded.base!==await digest(snapshot))throw Error('雲端讀回不一致，未標記同步成功');
   if(intent?JSON.stringify(record)!==JSON.stringify(intent):!unchanged())throw Error('本機資料已變動，雲端已讀回但請重新確認目前草稿');
   const next={...structuredClone(record),f:structuredClone(snapshot),remote:{id:saved.id,version:loaded.version,etag:loaded.etag,base:loaded.base},syncError:'',syncedRev:review.live.rev,syncedAt:Date.now()};delete next.attemptBase;delete next.reviewResolutionPending;
   if(!await db.replaceReviewedUnchanged(expected,next))throw Error('本機資料已變動，請重新確認目前草稿');
   if(intent?JSON.stringify(record)!==JSON.stringify(intent):!unchanged())throw Error('本機資料已變動，請重新確認目前草稿');
   Object.assign(record,next);delete record.attemptBase;delete record.reviewResolutionPending;blocked.delete(record.id);pdf=null;
   dlg.close();if(entry===record)render();toast('已保留本機資料，原家庭雲端版本已同步並核對。');
  }catch(e){
   if(e.status===401){forgetGrant();sessionMessage('remember',null);}
   // Do not persist a stale record over another tab's changes on failure.
   record.syncError='資料衝突：'+String(e.message||e);blocked.add(record.id);
   if(dlg.open){apply.textContent='請重新查看差異';apply.disabled=true;dlg.querySelector('.sync-resolution-actions')?.append(crmEl('p',record.syncError,'issue'));}
   toast(record.syncError+'；本機資料保留。');
  }finally{syncBusy=false;activeSyncId=null;status();list();schedule();}
 }finally{if(dlg.open&&apply.textContent!=='請重新查看差異'){apply.textContent='保留本機資料・同步至雲端';apply.disabled=false;}}
}
async function resolveConflict(){
 const r=entry;if(!ready()||!r.remote)return toast('請先連接 Drive');
 if(!await confirmAction('保留兩份家庭資料？','將目前填寫的內容留下獨立副本，原家庭重新載入雲端版本。','保留兩份'))return;
 const rev=r.rev;try{const latest=await drive.load(r.remote.id);
 if(rev!==r.rev)return toast('資料仍在編輯，請再試一次');
 const copy=structuredClone(r.f);copy.id=crypto.randomUUID();copy.name+='（本機修改副本）';
 const next={id:copy.id,f:copy,remote:null,rev:1,syncedRev:0};await db.put('families',next);records.push(next);
 const f=latest.data.schema===2?normalize(latest.data):migrate(latest.data,legacyText(latest.data));
 Object.assign(r,{f,syncError:'',remote:{id:r.remote.id,base:latest.base,version:latest.version},rev:rev+1,syncedRev:rev+1});delete r.attemptBase;delete r.reviewResolutionPending;blocked.delete(r.id);await persist(r);render();schedule();
 }catch(e){toast(e.message);}
}
function render(){const key=currentViewKey(),same=renderedViewKey===key,position=captureView();if(!same)rememberView(renderedViewKey,position);try{renderContent();refreshVisitWhiteboard();}finally{renderedViewKey=key;if(same)restoreView(position);else if(viewPositions.has(key))restoreView(viewPositions.get(key));else if(window.matchMedia('(max-width:620px), (min-width:621px) and (max-width:1366px) and (min-height:650px) and (orientation:portrait) and (pointer:coarse)').matches)window.scrollTo({left:0,top:0,behavior:'instant'});}scheduleWhiteboardLayout();navTrackView();}
function renderContent(){document.body.dataset.screen=entry?'family':'directory';document.body.classList.toggle('care-bookmarks-active',!!entry&&view==='edit');if(!entry||view!=='edit'){careBookmarkNav=null;careBookmarkItems=[];}if(!entry){list();$('main').dataset.risk='normal';const empty=crmEl('div','','empty');empty.append(crmEl('h1','先認識這個家，再安心接手。'),crmEl('p','從家庭列表選擇家庭，或新增家庭。'),button('試填範例家庭',()=>newRecord(true)));$('main').replaceChildren(empty);status();return;}list();frame();const content=$('content');if(view==='edit')renderEdit(content);if(view==='service')renderService(content);if(view==='photos')renderPhotos(content);if(view==='plan')renderPlan(content);}

function riskMenu(record,detail=false){
 if(!record||photoBusy||importingLegacy)return toast('請先完成目前作業。');
 const f=record.f,rev=record.rev,original=f.clientRisk||{status:'normal',note:''};
 const body=crmEl('div','','risk-menu'),dlg=crmDialog('家庭設定｜'+(f.name||'未命名家庭'),body),note=crmEl('textarea');
 note.value=original.note||'';note.placeholder='接案風險、溝通界線、需先確認的條件';note.setAttribute('aria-label','內部接案警示備註');
 const pendingBox=crmEl('div','','family-pending-box');
 const marked=f.pendingAction===true;
 const togglePending=button(marked?'取消待處理':'標記待處理',()=>{
  if(!dlg.open||!records.includes(record)||record.f!==f||record.rev!==rev||photoBusy||importingLegacy)return toast('家庭資料已變動，請重新開啟家庭設定。');
  if(entry===record)snapshot();
  if(marked)delete f.pendingAction;else f.pendingAction=true;
  if(entry===record)dirty();
  else{record.rev=(record.rev||0)+1;f.updatedAt=new Date().toISOString();persist(record);schedule();}
  dlg.close();render();toast(marked?'已取消待處理':'已標記待處理');
 },'family-pending-toggle');
 togglePending.dataset.pendingAction=String(marked);
 pendingBox.append(crmEl('p',marked?'目前：待處理':'目前：未標記待處理','muted'),togglePending);
 body.append(pendingBox);
 body.append(crmEl('p','目前：'+riskLabel[original.status]+'。僅供內部使用，不會取消預約或刪除家庭。','muted'),labelText(crmEl('label'),'內部備註'),note);
 const actions=crmEl('div','','risk-menu-actions');let busy=false;
 const change=async status=>{
  if(busy)return;busy=true;
  try{
   if(status==='blacklist'&&original.status!=='blacklist'){
    if(!await confirmAction('確認列入黑名單？','確定將「'+(f.name||'未命名家庭')+'」標記為黑名單・不接案？既有家庭資料、預約及歷史報價都會保留。','確認列入黑名單'))return;
   }else if(original.status==='blacklist'&&status!=='blacklist'){
    if(!await confirmAction('解除黑名單？','確定將「'+(f.name||'未命名家庭')+'」改為'+riskLabel[status]+'？','確認解除'))return;
   }
   if(!dlg.open||!records.includes(record)||record.f!==f||record.rev!==rev||photoBusy||importingLegacy)return toast('家庭資料已變動，請重新開啟接案設定。');
   if(status===original.status&&note.value===(original.note||'')){dlg.close();return;}
   if(entry===record){snapshot();f.clientRisk={status,note:note.value};dirty();}
   else{f.clientRisk={status,note:note.value};record.rev=(record.rev||0)+1;f.updatedAt=new Date().toISOString();persist(record);schedule();}
   dlg.close();render();
  }finally{busy=false;}
 };
 actions.append(button('設為一般家庭',()=>change('normal')),button('標記重點注意',()=>change('watch')),button(original.status==='blacklist'?'保存黑名單備註':'列入黑名單',()=>change('blacklist'),'risk-menu-danger'));
 body.append(actions);
 if(f.importOriginal){const review=section('舊家訪複核狀態（內部）',false);review.body.append(crmEl('p',f.importReview?'尚未完成本期複核。原始資料保留，不影響一般操作；未確認的單次指示仍不列入正式照護。':'已由主理人複核。','muted'));review.body.append(button(f.importReview?'確認本期資料已複核':'重新標為待複核',async()=>{const was=!!f.importReview;if(!await confirmAction(was?'確認已複核？':'重新標記待複核？',was?'請先確認本期醫療、餵食、門窗及預約。只記錄主理人的複核結果，不更改各項指示的有效期。':'保留全部原文與照護資料。','確認'))return;if(!dlg.open||!records.includes(record)||record.f!==f||record.rev!==rev||importingLegacy||photoBusy)return toast('家庭已變動，請重新開啟設定');if(entry===record)snapshot();if(was){f.importReview=false;f.importReviewedAt=new Date().toISOString();}else{f.importReview=true;delete f.importReviewedAt;}if(entry===record)dirty();else{record.rev++;f.updatedAt=new Date().toISOString();persist(record);schedule();}dlg.close();render();}));body.append(review.e);}
 if(detail&&entry===record){
  const maintenance=crmEl('div','','family-maintenance');maintenance.append(heading('家庭維護'));
  const valid=()=>entry===record&&record.f===f&&!photoBusy&&!importingLegacy;
  const perform=fn=>()=>{if(!valid())return toast('家庭資料已變動，請重新開啟選單。');dlg.close();fn();};
  maintenance.append(button('立即同步 Drive',perform(()=>{if(!ready())return toast('目前無法同步，請確認網路或重新連接 Google Drive。');if(record.reviewResolutionPending||record.syncError?.includes('衝突'))return toast('請先處理同步衝突。');blocked.delete(record.id);record.syncError='';schedule();})),button('下載完整備份（內部）',perform(backup)),button('復原上一步',perform(()=>{if(!undo.length)return toast('目前沒有可復原的修改');entry.f=JSON.parse(undo.pop());dirty();render();})));
  if(record.syncError?.includes('衝突'))maintenance.append(button('查看本機與雲端差異',perform(()=>openSyncComparison(record))),button('保留本機副本並載入雲端版本',perform(resolveConflict)));
  maintenance.append(button(f.archived?'復原家庭':'刪除家庭',async()=>{if(!valid())return;const verb=f.archived?'復原':'刪除';if(!await confirmAction(verb+'「'+(f.name||'未命名家庭')+'」？','家庭與照片保留於已刪除家庭，可復原。','確認'+verb))return;if(!valid()||record.rev!==rev)return toast('家庭資料已變動，請重新開啟選單。');dlg.close();f.archived=!f.archived;dirty();await localChain;entry=null;render();},'family-delete-action'));
  body.append(maintenance);
 }
 dlg.showModal();
}

let editingCareBlock='';
const originalHeadings={
 booking:['本次預約方案與日期時間','聯絡資訊','服務地址'],
 media:['影像授權意願'],
 pet:['毛孩詳細檔案','毛孩詳細資料'],
 health:['醫療健康照護','指定救援醫院'],
 dry:['飲食照顧細節'],wet:['飲食照顧細節'],snack:['飲食照顧細節'],
 water:['飲水照顧細節'],wash:['飲食照顧細節','飲水照顧細節','洗滌用品與位置','洗滌照顧細節'],
 play:['心理安撫互動'],toilet:['代謝監控清潔'],walk:['散步照顧細節','散步與返家整理'],
 entry:['鑰匙安全物流','環境電器備註','客製任務','住家網路WiFi']
};
function originalCareSections(original,type){
 const headings=originalHeadings[type]||[],sections=[];let current=null;
 for(const line of String(original||'').split(/\r?\n/)){
  const hit=line.match(/^\s*【([^】]+)】\s*(.*)$/);
  if(hit){current={title:hit[1].trim(),lines:hit[2]?[hit[2]]:[]};sections.push(current);}
  else if(current)current.lines.push(line);
 }
 return sections.filter(s=>headings.includes(s.title));
}
function showCareOriginal(f,type){
 const body=crmEl('div'),dlg=crmDialog('舊家訪原文・內部',body);navReadOnly.add(dlg);
 const sections=originalCareSections(f.importOriginal,type);
 const add=(root,value)=>{const pre=crmEl('pre',value,'legacy-original');root.append(pre);if(root===body){let selected='';const read=()=>{const sel=window.getSelection();if(sel?.toString().trim()&&pre.contains(sel.anchorNode)&&pre.contains(sel.focusNode))selected=sel.toString();};const copy=button('選取原文後複製到照護欄位',()=>{read();if(!selected.trim())return toast('請先反白這段原文中要複製的文字');careMoveDialog(f,{copyText:selected});});copy.addEventListener('pointerdown',read);copy.addEventListener('mousedown',e=>e.preventDefault());root.append(copy);}};
 if(sections.length){body.append(crmEl('p','依原問卷標題呈現完整相關段落；可能同時涵蓋其他照護欄位，未經 AI 刪減。','muted'));for(const s of sections){body.append(heading(s.title));add(body,s.lines.join('\n'));}const all=section('查看完整原始家訪',false);add(all.body,f.importOriginal);body.append(all.e);}
 else{body.append(crmEl('p','沒有可靠的對應標題，以下呈現完整原始家訪，不自行挑選。','muted'));add(body,f.importOriginal);}
 dlg.showModal();
}
function careReadFields(f,obj,defs,root,{inactive=false}={}){
 const specs=noteSpecs(f);
 for(const [key,label] of defs){
  const spec=specs.find(s=>s.obj===obj&&s.key===key);
  const rows=spec?noteRows(spec).filter(r=>r.text.trim()):[];
  if(spec&&!rows.length)continue;
  if(!spec&&(typeof obj[key]!=='string'||!obj[key].trim()))continue;
  const block=crmEl('div','','care-read-field');block.dataset.warningField=obj===f&&key==='name'?'familyName':key;block.append(crmEl('small',label,'care-read-label'));
  if(spec){block.dataset.careMoveTarget=careMoveRef(spec);const movable=moveCareSpecs(f).some(x=>x.obj===spec.obj&&x.key===spec.key);for(const r of rows){const active=noteActive(f,r),p=crmEl('p',withoutLegacyLabel(r.text),'care-read-value');p.dataset.warningRow=r.id;if(!active||inactive)p.classList.add('care-read-inactive');const flags=[];if(r.closed)flags.push('歷史紀錄');else if(!active)flags.push('上期事項・待確認');else if(inactive)flags.push('留存資訊・非本期指令');else{if(r.flag)flags.push('⚑ 小卡');if(r.temp)flags.push('僅限本期');}if(flags.length)block.append(crmEl('small',flags.join('・'),'care-read-state'));if(movable&&view==='edit'){const row=crmEl('div','','care-move-read-row');row.append(p,careMoveGrip(f,spec,r));block.append(row);}else block.append(p);}}
  else{const val=key==='status'&&obj===f.media?mediaLabel(f):withoutLegacyLabel(obj[key]);block.append(crmEl('p',val,'care-read-value'));}
  root.append(block);
 }
}
// Static field reminders for the family-visit overview, never stored as care data.
const careVisitHints=Object.freeze({
 booking:'家庭代表名・家長稱呼・電話・緊急聯絡人・服務地址・位置指引',
 entry:'鑰匙取得・門鎖操作・防逃脫・鑰匙歸還',
 media:'影像分享意願・避拍項目・附帶條件',
 pet:'名字・花色／品種・年齡・性別・結紮・個性／喜好／禁忌・活動／躲藏位置・平時健康・本次照護交代（用藥／保養品）・其他介紹',
 hospital:'習慣就診的動物醫院',
 carrier:'提籠位置・使用對象／開關方式等備註',
 health:'原有健康狀態・照護／用藥紀錄（待整理）',
 dry:'本次是否提供・餐碗／碗架・品項・份量／頻率・備品位置・剩食處理・個別餵食交代',
 wet:'本次是否提供・餐碗／碗架・品項・份量／頻率・備品位置・剩食處理・加水方式／水量・保養品・個別餵食交代',
 snack:'本次是否提供・零食品項・份量／頻率・備品位置・餵食方式／禁忌',
 water:'水碗／飲水機數量及位置・水源／備水位置・換水／補水方式・其他交代',
 wash:'寵物菜瓜布／洗碗精有無、特徵、位置及備註・洗滌方式',
 play:'喜歡的互動／玩具及位置・陪伴方式・個別差異與注意事項',
 toilet:'砂盆／尿墊數量及位置・備品位置・平時尿便狀況・清潔方式',
 walk:'散步時間／路線・牽繩／胸背／便袋位置・安全／雨天交代・返家清潔用品、方式及部位',
 waste:'垃圾集中位置・分類・是否帶走等處理方式',
 wifi:'WiFi 名稱・密碼',
 environment:'門窗・燈・冷氣・風扇・其他電器安排',
 extra:'其他客製任務・本次特殊交代'
});
function careVisitHint(key,type,f){
 const specific=key.replace(/^(cat|dog)-/,'');
 const hint=careVisitHints[specific]||careVisitHints[type]||'';
 return type==='dry'&&f.groups?.[key.split('-')[0]]?.food?.dry?.mix?hint+'・既有混糧品項／比例':hint;
}
function careBlock(content,f,key,title,type,read,edit){
 const panel=crmEl('article','','panel care-reading-block'),head=crmEl('div','','care-reading-head'),body=crmEl('div','','care-reading-body'),active=editingCareBlock===f.id+'|'+key;
 panel.dataset.careBlock=key;head.append(heading(title));
 const tools=crmEl('div','','care-reading-actions');
 if(f.importOriginal)tools.append(button('原文',()=>showCareOriginal(f,type),'care-block-action'));
 tools.append(button(active?'完成編輯':'編輯',()=>{const top=head.getBoundingClientRect().top;editingCareBlock=active?'':f.id+'|'+key;render();const next=Array.from(document.querySelectorAll('[data-care-block]')).find(x=>x.dataset.careBlock===key)?.querySelector('.care-reading-head');if(next){const delta=next.getBoundingClientRect().top-top;if(Math.abs(delta)>1)window.scrollBy({top:delta,left:0,behavior:'instant'});}},'care-block-action'));
 head.append(tools);panel.append(head);
 const hint=careVisitHint(key,type,f);if(!active&&hint)panel.append(crmEl('p',hint,'care-visit-hint'));
 panel.append(body);
 if(active){edit(body);}
 else{read(body);if(!body.children.length)body.append(crmEl('p','尚未填寫','muted'));}
 content.append(panel);
}


const careEditLabels={
 dry:{bowl:'餐碗／碗架',item:'飼料品項、位置與份量',amount:'每次給多少',unit:'單位',location:'備品放哪裡',leftover:'剩食怎麼處理',note:'日常餵食細節'},
 wet:{bowl:'餐碗／碗架',supplement:'保養品與添加方式',item:'濕食品項、位置與份量',amount:'每次給多少',unit:'單位',water:'怎麼加水',location:'備品放哪裡',leftover:'剩食怎麼處理',note:'日常餵食細節'},
 snack:{item:'零食品項、位置與份量',amount:'每次給多少',unit:'單位',location:'備品放哪裡',note:'給零食的方式與習慣'},
 water:{place:'水碗／飲水機在哪裡',source:'用哪裡的水',care:'怎麼換水、補水',note:'日常飲水照護細節'},
 wash:{sponge:'菜瓜布',spongePlace:'菜瓜布樣式與位置',soap:'洗碗精',soapPlace:'洗碗精樣式與位置',note:'平常怎麼洗碗'},
 toilet:{place:'砂盆／尿墊在哪裡',spare:'備品放哪裡',waste:'垃圾怎麼處理',usual:'平常尿尿、便便狀況',note:'日常清潔細節'},
 play:{likes:'互動／玩具與對應位置',toys:'既有玩具位置（未配對）',note:'陪伴方式與注意事項'},
 walk:{time:'散步時間與路線',tools:'散步用品放哪裡',note:'散步方式與安全',returnNote:'返家清潔用品與做法'},
 health:{status:'既有共用健康狀態（待分類）',note:'既有共用健康／用藥紀錄（待分類）'}
};
const careLabel=(type,key,label)=>careEditLabels[type]?.[key]||label;
const careDefs=type=>fields[type].map(([key,label])=>[key,careLabel(type,key,label)]);
function compactCareField(f,obj,key,label,options={}){
 const el=field(obj,key,label,options);
 const spec=noteSpecs(f).find(s=>s.obj===obj&&s.key===key),rows=spec?noteRows(spec):[];
 const text=String(obj[key]||'');
 if(options.short&&!/\n/.test(text)&&text.length<=32&&rows.length<=1){el.classList.add('care-edit-short','compact');}
 else el.classList.add('care-edit-wide');
 return el;
}
function structuredCareField(f,o,key,label,options={}){const spec=noteSpecs(f).find(s=>s.obj===o&&s.key===key);return spec?careNoteField(spec,label,options.placeholder||'',options):field(o,key,label,{long:true,placeholder:options.placeholder||''});}
function hasCareText(o,key){return retainedCareFieldState(o,key).hasContent;}
// Retained fields must never become an empty shell or hide malformed original data.
function retainedField(f,o,key,label,root,{editing=false,inactive=true,options={},scalar=false}={}){
 const state=(scalar?retainedScalarFieldState:retainedCareFieldState)(o,key);if(!state.hasContent)return false;
 if(state.needsReview){
  const review=crmEl('div','','care-read-field');review.append(crmEl('small',label,'care-read-label'),crmEl('p','原有文字與留存備註格式需核對，先保留原始資料，不自動移除。','issue'));
  const raw=section('查看原始留存資料（唯讀）',false);
  raw.body.append(crmEl('pre',JSON.stringify({value:o[key]??null,rows:o['careNoteRows_'+key]??null},null,2),'legacy-original'));review.append(raw.e);root.append(review);return true;
 }
 if(editing)root.append(structuredCareField(f,o,key,label,options));
 else careReadFields(f,o,[[key,label]],root,{inactive});
 return true;
}
const leftoverOptions=['清掉換新','留到下一趟整理','移出洗碗後放回','沿用並補新糧','集中處理，詳見補充'];
function leftoverEditor(o){
 const wrap=crmEl('div','','field'),head=crmEl('div','','fieldhead'),label=crmEl('span','剩食怎麼處理'),select=crmEl('select'),custom=crmEl('textarea');
 select.setAttribute('aria-label','剩食怎麼處理');custom.setAttribute('aria-label','自訂剩食處理方式');custom.placeholder='輸入個別剩食處理方式';custom.rows=2;
 for(const [value,text] of [['','尚未確認'],...leftoverOptions.map((v,i)=>[String(i),v]),['custom','自訂處理方式']]){const op=crmEl('option',text);op.value=value;select.append(op);}
 const read=()=>typeof o.leftover==='string'?o.leftover:'';
 const save=value=>{if(value===read())return;snapshot();o.leftover=value;dirty();};
 const refresh=()=>{const value=read(),i=leftoverOptions.indexOf(value);select.value=!value?'':i>=0?String(i):'custom';custom.hidden=select.value!=='custom';custom.value=value;};
 select.onchange=()=>{if(select.value==='custom'){custom.hidden=false;custom.value=read();custom.focus();return;}save(select.value===''?'':leftoverOptions[Number(select.value)]);refresh();};
 custom.oninput=()=>save(custom.value);
 head.append(label,button('清除',async()=>{if(!read())return;if(await confirmAction('清除此欄？','只清除「剩食怎麼處理」，其他資料不變。','確認清除')){save('');refresh();}},'clear'));
 wrap.append(head,select,custom);refresh();return wrap;
}
// A touch/mouse gesture has a visible payload and exact drop fields. Tapping remains a separate fallback.
function careMoveGrip(f,spec,row){
 const grip=button('⠿',()=>{},'care-move-grip');
 grip.setAttribute('aria-label','搬移這項備註');grip.title='按住拖曳到目標欄位；點一下可選欄位';
 const source={source:careMoveRef(spec),rowId:row.id};
 let gesture=null,ignoreClick=false;
 grip.onclick=()=>{if(ignoreClick){ignoreClick=false;return;}if(entry?.f!==f||!row.text.trim())return toast('先填寫內容，再搬移');careMoveDialog(f,source);};
 function hit(x,y){const el=document.elementFromPoint(x,y)?.closest('[data-care-move-target]');return el&&gesture?.allowed.has(el.dataset.careMoveTarget)?el:null;}
 function highlight(){const g=gesture;if(!g?.dragging)return;const zoom=Number(getComputedStyle(document.body).zoom)||1;g.ghost.style.left=(Math.min(innerWidth-12,Math.max(12,g.x))/zoom)+'px';g.ghost.style.top=(Math.max(12,g.y-26)/zoom)+'px';const target=hit(g.x,g.y);if(g.target!==target){g.target?.classList.remove('care-drop-target');g.target=target;target?.classList.add('care-drop-target');}g.ghost.dataset.over=target?'yes':'no';}
 function tick(){const g=gesture;if(!g?.dragging)return;if(!grip.isConnected||entry?.f!==f){finish(false);return;}const edge=84,dy=g.y<edge?-Math.ceil((edge-g.y)/4):g.y>innerHeight-edge?Math.ceil((g.y-innerHeight+edge)/4):0;if(dy)window.scrollBy({top:dy,behavior:'instant'});highlight();g.raf=requestAnimationFrame(tick);}
 function start(){
  const g=gesture;if(!g||g.dragging||!row.text.trim()||entry?.f!==f)return;
  g.allowed=new Map();
  for(const s of moveCareTargets(f)){
   const ref=careMoveRef(s);if(ref===source.source)continue;
   // Legacy buckets remain sources, not new drag destinations.
   if(s.key==='health'||s.prefix.endsWith('-health')||['spongePlace','soapPlace','currentObservation'].includes(s.key))continue;
   try{planCareMove(f,{...source,target:ref,bindCurrent:true});g.allowed.set(ref,s);}catch{}
  }
  if(!g.allowed.size)return;
  g.dragging=true;grip.classList.add('dragging');document.body.classList.add('care-dragging');
  // Add only missing fields, within their real panels. Do not open collapsed historical sections.
  const anchor=grip.getBoundingClientRect().top;
  const panels=[...document.querySelectorAll('[data-care-block]')].filter(p=>p.getClientRects().length);
  for(const panel of panels){
   const key=panel.dataset.careBlock;
   const targets=[...g.allowed].filter(([ref,s])=>{
    if(key.endsWith('-waste'))return s.prefix===key.replace(/-waste$/,'-toilet')&&s.key==='waste';
    if(key.endsWith('-toilet')&&s.key==='waste')return false;
    return s.prefix===key||s.obj===f&&(s.key===key||key==='carrier'&&['carrierLocation','carrierNote'].includes(s.key));
   });
   const missing=targets.filter(([ref])=>![...panel.querySelectorAll('[data-care-move-target]')].some(e=>e.dataset.careMoveTarget===ref&&e.getClientRects().length));
   if(missing.length){const box=crmEl('div','','care-drop-fields');for(const [ref,s] of missing){const chip=crmEl('div',s.title.split('｜').at(-1).replace(/^.*?・/,''),'care-drop-field');chip.dataset.careMoveTarget=ref;box.append(chip);}panel.querySelector('.care-reading-body')?.append(box);g.extra.push(box);}
  }
  const delta=grip.getBoundingClientRect().top-anchor;if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
  for(const el of document.querySelectorAll('[data-care-move-target]'))if(g.allowed.has(el.dataset.careMoveTarget))el.classList.add('care-drop-eligible');
  const ghost=crmEl('div',row.text.length>65?row.text.slice(0,65)+'…':row.text,'care-drag-ghost');ghost.setAttribute('aria-hidden','true');document.body.append(ghost);g.ghost=ghost;highlight();g.raf=requestAnimationFrame(tick);
 }
 function finish(drop){
  const g=gesture;if(!g)return;clearTimeout(g.timer);cancelAnimationFrame(g.raf);
  const ref=drop&&g.dragging?hit(g.x,g.y)?.dataset.careMoveTarget:null;
  const dragged=g.dragging;gesture=null;
  if(dragged){ignoreClick=true;grip.classList.remove('dragging');g.ghost?.remove();document.body.classList.remove('care-dragging');document.querySelectorAll('.care-drop-target,.care-drop-eligible').forEach(el=>el.classList.remove('care-drop-target','care-drop-eligible'));g.extra.forEach(el=>el.remove());}
  try{if(grip.hasPointerCapture(g.id))grip.releasePointerCapture(g.id);}catch{}
  if(drop&&dragged){if(ref&&entry?.f===f)careMoveDialog(f,source,ref);else toast('未放到目標欄位，原資料保留');}
 }
 grip.addEventListener('pointerdown',e=>{if(e.button!==0||gesture||entry?.f!==f||!row.text.trim())return;ignoreClick=false;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,dragging:false,extra:[]};try{grip.setPointerCapture(e.pointerId);}catch{}gesture.timer=setTimeout(start,260);});
 grip.addEventListener('pointermove',e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;g.x=e.clientX;g.y=e.clientY;if(!g.dragging&&Math.hypot(g.x-g.sx,g.y-g.sy)>7)start();if(g.dragging){e.preventDefault();highlight();}});
 grip.addEventListener('pointerup',e=>{if(gesture?.id===e.pointerId){gesture.x=e.clientX;gesture.y=e.clientY;finish(true);}});
 grip.addEventListener('pointercancel',()=>{ignoreClick=true;finish(false);});
 grip.addEventListener('lostpointercapture',()=>{if(gesture)finish(false);});
 grip.addEventListener('contextmenu',e=>e.preventDefault());
 return grip;
}
function careMoveDialog(f,source,targetRef=''){
 const owner=entry,revision=owner?.rev;if(owner?.f!==f)return;
 const body=crmEl('div','','care-structured-stack'),dlg=crmDialog(source.source?'搬移照護備註':'複製原有備註',body),select=crmEl('select'),preview=crmEl('div'),choices=moveCareTargets(f).filter(s=>careMoveRef(s)!==source.source&&s.key!=='currentObservation'),newId=crypto.randomUUID();
 select.setAttribute('aria-label','搬移到哪個照護欄位');const placeholder=crmEl('option','請選擇目標欄位');placeholder.value='';select.append(placeholder);
 for(const s of choices){const op=crmEl('option',s.title);op.value=careMoveRef(s);select.append(op);}
 const direct=choices.find(s=>careMoveRef(s)===targetRef);if(direct)select.value=targetRef;
 const bind=crmCheck(body,'確認這筆資料僅限本期（保留原旗標）',false);let busy=false;
 const args=()=>({...source,target:select.value,newId,bindCurrent:bind.checked});
 function show(){preview.replaceChildren();save.disabled=true;const dest=choices.find(s=>careMoveRef(s)===select.value);const from=source.source&&moveCareSpecs(f).find(s=>careMoveRef(s)===source.source);const row=from&&noteRows(from).find(r=>r.id===source.rowId);bind.parentElement.hidden=!dest?.periodOnly||!!row?.temp;if(bind.parentElement.hidden)bind.checked=false;if(!select.value)return;try{const p=planCareMove(f,args());preview.append(crmEl('small','原有內容不覆蓋；將新增一項','muted'));for(const r of p.destRows.filter(r=>r.text.trim()))preview.append(crmEl('p',r.text,'care-read-value'));preview.append(crmEl('small','將移入／複製','care-read-label'),crmEl('p',p.row.text,'care-read-value'),crmEl('small',(p.row.flag?'已插旗・':'')+(p.row.closed?'已結束・保留歷史':p.row.temp?'僅限本期':'原有效期限保留'),'muted'));save.disabled=busy;}catch(e){preview.append(crmEl('p',e.message,'issue'));}}
 const save=button('確認並保存',async()=>{if(busy)return;if(owner!==entry||owner.f!==f||owner.rev!==revision)return toast('家庭已變動，請重新選擇');if(importingLegacy||draining||syncBusy||connecting||brandSyncActive||photoBusy)return toast('請先完成目前同步，再搬移');busy=true;importingLegacy=true;clearTimeout(syncTimer);const buttons=[...dlg.querySelectorAll('button')];buttons.forEach(x=>x.disabled=true);select.disabled=true;bind.disabled=true;
 try{await localChain;if(owner!==entry||owner.f!==f||owner.rev!==revision||pending.get(owner.id)||failures.has(owner.id)||blocked.has(owner.id))throw Error('家庭資料已變動或有儲存問題，原文保留');const previous=structuredClone(owner),next=structuredClone(owner);applyCareMove(next.f,args());next.f.updatedAt=new Date().toISOString();next.rev=(next.rev||0)+1;if(!await db.replaceUnchanged(previous,next))throw Error('另一個視窗已修改家庭，沒有搬移任何資料');snapshot();Object.assign(owner,next);pdf=null;dlg.close();render();toast(source.source?'已搬移並保存，原有目標資料未覆蓋':'已複製並保存，原始家訪保留');}catch(e){toast(e.message);}finally{busy=false;importingLegacy=false;schedule();if(dlg.open){buttons.forEach(x=>x.disabled=false);select.disabled=false;bind.disabled=false;show();}}},'primary');
 body.prepend(crmEl('p',direct?'放入：'+direct.title+'。確認後直接保存，不覆蓋既有內容。':'選擇目標欄位，預覽後再確認。原有內容、旗標與歷史不會覆蓋。','muted'),select);if(direct)select.hidden=true;body.append(preview,save);select.onchange=()=>{bind.checked=false;show();};bind.onchange=show;dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});show();dlg.showModal();
}
function foodLegacyMoveDialog(f,o,type){
 const owner=entry,species=Object.keys(f.groups).find(k=>f.groups[k].food[type]===o),spec=noteSpecs(f).find(s=>s.obj===o&&s.key==='item');
 if(!species||!spec||owner?.f!==f)return;
 const revision=owner.rev,prefix=spec.prefix,id=crypto.randomUUID(),rows=noteRows(spec),body=crmEl('div','','care-structured-stack'),dlg=crmDialog('移入新版欄位',body),select=crmEl('select'),preview=crmEl('div','','care-structured-stack');
 const labels={item:'品項',location:'備品位置',amount:'份量／頻率',unit:'單位'};
 select.setAttribute('aria-label','移入哪一組');
 for(const [value,title] of [...rows.map((r,i)=>[String(i),'第 '+(i+1)+' 組｜'+(r.text||'空白')]),['new','新增一組']]){const op=crmEl('option',title);op.value=value;select.append(op);}
 select.value=rows.length===1?'0':'new';
 const target=()=>select.value==='new'?null:rows[Number(select.value)]?.id;
 let busy=false;
 const show=()=>{const p=planFoodLegacyMove(o,prefix,target(),id);preview.replaceChildren();if(p.row){for(const [key,label] of Object.entries(labels)){const item=crmEl('div','','care-read-field');item.append(crmEl('small',label,'care-read-label'),crmEl('p',p.row.parts[key]||'尚未填寫','care-read-value'));preview.append(item);}}for(const x of p.moves)preview.append(crmEl('p','移入：'+labels[x.key]+'｜'+x.value,'muted'));for(const x of p.blocked)preview.append(crmEl('p','保留：'+labels[x.key]+'｜'+x.reason,'issue'));save.disabled=busy||!p.moves.length;};
 const save=button('確認移入並保存',async()=>{
  if(busy)return;if(owner!==entry||owner.f!==f||owner.rev!==revision)return toast('家庭資料已變更，請重新開啟移轉');
  if(importingLegacy||draining||syncBusy||connecting||brandSyncActive||photoBusy)return toast('請先完成目前同步，再確認移轉');
  busy=true;importingLegacy=true;clearTimeout(syncTimer);for(const b of dlg.querySelectorAll('button'))b.disabled=true;select.disabled=true;
  try{
   await localChain;
   if(entry!==owner||owner.f!==f||owner.rev!==revision||pending.get(owner.id)||failures.has(owner.id)||blocked.has(owner.id))throw Error('家庭資料已變更或有保存／同步問題，舊資料保留');
   const previous=structuredClone(owner),next=structuredClone(owner),dest=next.f.groups[species].food[type],p=applyFoodLegacyMove(dest,prefix,target(),id);
   if(!p.moves.length)throw Error('沒有可安全移入的資料');
   next.f.updatedAt=new Date().toISOString();next.rev=(next.rev||0)+1;
   if(!await db.replaceUnchanged(previous,next))throw Error('另一個視窗已修改家庭，本次未移轉任何資料');
   snapshot();Object.assign(owner,next);pdf=null;dlg.close();render();toast('已保存 '+p.moves.length+' 個欄位'+(p.blocked.length?'，其餘舊資料仍保留':'；已完成的舊欄位已移除'));
  }catch(e){toast(e.message);}finally{busy=false;importingLegacy=false;schedule();if(dlg.open){for(const b of dlg.querySelectorAll('button'))b.disabled=false;select.disabled=false;show();}}
 },'primary');
 body.append(crmEl('p','確認要移入哪一組。不同內容不會覆蓋；無法安全移入的資料仍留在舊欄位。只有本機保存成功後才會移除已移入的舊欄位。','muted'),select,preview,save);
 select.onchange=show;dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});show();dlg.showModal();
}
function renderFoodEditor(f,o,type,body){
 body.append(check('本次提供',o.enabled!==false,yes=>{snapshot();o.enabled=yes;dirty();render();}));
 const details=crmEl('div','','care-structured-stack'),add=(k,l,opts={})=>details.append(structuredCareField(f,o,k,l,opts));
 if(type!=='snack')add('bowl','餐碗／碗架（數量、顏色、位置及對應毛寶）',{fixed:true,placeholder:'例：兩個碗，白色給甲、灰色給乙，放在廚房'});
 add('item',type==='dry'?'乾糧品項、位置與份量':type==='wet'?'濕食品項、位置與份量':'零食品項、位置與份量',{layout:'food'});
 if(type!=='snack')details.append(leftoverEditor(o));
 if(type==='dry'&&(o.mix||hasCareText(o,'mixItem')||hasCareText(o,'mixAmount'))){const old=section(o.mix?'既有混糧設定':'既有混糧資料（留存）',!!o.mix);old.body.append(check('需要混糧',!!o.mix,yes=>{snapshot();o.mix=yes;dirty();render();}));for(const [key,label] of [['mixItem','另一款飼料'],['mixAmount','混糧比例']]){if(retainedScalarFieldState(o,key).needsReview)retainedField(f,o,key,label,old.body,{scalar:true});else old.body.append(field(o,key,label));}details.append(old.e);}
 if(type==='wet'){add('water','加水方式／水量（共用）',{fixed:true,placeholder:'例：每碗加20cc，或不加水'});add('supplement','保養品與添加方式',{fixed:true,placeholder:'例：品項、對象、份量、時段'});}
 const note=field(o,'note',o.enabled===false?'不提供的原因／平常習慣':'其他餵食交代／個別差異',{long:true});note.classList.add('care-edit-daily');
 details.append(note);
 if(hasCareText(o,'location')||hasCareText(o,'amount')||hasCareText(o,'unit')){
  const old=section('舊版留存資料（待整理）',false);
  retainedField(f,o,'location','既有備品位置',old.body,{editing:true});
  const amount=retainedScalarFieldState(o,'amount'),unit=retainedScalarFieldState(o,'unit');
  if(amount.needsReview||unit.needsReview){retainedField(f,o,'amount','既有份量',old.body,{scalar:true});retainedField(f,o,'unit','既有單位',old.body,{scalar:true});}
  else if(amount.hasContent||unit.hasContent)old.body.append(quantity(o));
  if(!['location','amount','unit'].some(k=>(k==='location'?retainedCareFieldState:retainedScalarFieldState)(o,k).needsReview)&&['location','amount','unit'].some(k=>hasCareText(o,k)))old.body.append(button('移入新版欄位',()=>foodLegacyMoveDialog(f,o,type),'primary'));
  if(old.body.children.length)details.append(old.e);
 }
 if(o.enabled===false){body.append(note);const retained=section('查看／修改留存餵食資料',false);retained.body.append(details);body.append(retained.e);}else body.append(details);
}

function washEditor(f,o,body,editing){
 for(const [k,name] of [['sponge','菜瓜布'],['soap','洗碗精']]){
  const status=washPresence(o,k),defs=[[k+'Feature',name+'特徵／品牌'],[k+'Location',name+'位置'],[k+'Remark',name+'備註（選填）']],box=crmEl('div','','care-structured-stack');
  if(editing){
   box.append(crmEl('strong','寵物'+name));const select=profileSelect(box,'寵物'+name+'有無',[['','尚未確認'],['有','有'],['無','無']],status);select.setAttribute('aria-label','寵物'+name+'有無');
   select.onchange=()=>{snapshot();o[k+'Presence']=select.value;dirty();render();};
   if(status==='有')for(const [key,label] of defs)box.append(structuredCareField(f,o,key,label,{fixed:true,placeholder:key.endsWith('Feature')?'品牌、顏色、外觀':key.endsWith('Location')?'放在哪裡':'例如與家人共用'}));

  }else{
   if(status==='無')box.append(crmEl('p','沒有寵物'+name,'care-read-value'));
   else if(status==='有'){box.append(crmEl('strong','寵物'+name));careReadFields(f,o,defs,box);}
   else if(hasCareText(o,k)||hasCareText(o,k+'Place'))box.append(crmEl('small','寵物'+name+'有無待確認','muted'));
  }
  if(status!=='有'&&defs.some(([key])=>hasCareText(o,key))){const retained=section('留存用品細節（非現行）',false);for(const [key,label] of defs)retainedField(f,o,key,label,retained.body,{editing,options:{fixed:true,cleanupOnly:true,allowAdd:false}});if(retained.body.children.length)box.append(retained.e);}
  const oldRemark=String(washLegacyRemark(o,k)||'').trim(),statusReview=retainedScalarFieldState(o,k).needsReview;
  if(statusReview||oldRemark||hasCareText(o,k+'Place')){
   const old=section('原有'+name+'備註（待整理）',false);
   if(statusReview)retainedField(f,o,k,'原有'+name+'狀態',old.body,{scalar:true});
   else if(oldRemark){
    old.body.append(crmEl('p',oldRemark,'care-read-value'));
    if(editing){
     const clear=button('清除已整理的舊狀態',async()=>{
      let plan;try{plan=planWashLegacyStatusRemoval(o,k);}catch(e){return toast(e.message);}
      const impact=plan.effectiveBefore!==plan.effectiveAfter?'清除後，原本由舊資料推得的用品有無將回到尚未確認。':'目前用品有無不變。';
      if(!await confirmAction('已整理原有'+name+'狀態？','只清除這項舊狀態文字。'+impact+'現行特徵、位置與備註均保留。','確認清除'))return;
      if(entry?.f!==f)return toast('家庭已切換，未清除');
      let latest;try{latest=planWashLegacyStatusRemoval(o,k);}catch(e){return toast(e.message);}
      if(JSON.stringify(latest)!==JSON.stringify(plan))return toast('舊狀態已變動，請重新核對');
      snapshot();o[k]='';dirty();render();
     },'clear');old.body.append(clear);
    }
   }
   retainedField(f,o,k+'Place','原有辨識與位置',old.body,{editing,options:{fixed:true}});
   if(old.body.children.length)box.append(old.e);
  }
  if(box.children.length)body.append(box);
 }
 if(editing)body.append(field(o,'note','洗滌方式與其他交代',{long:true}));else careReadFields(f,o,[['note','洗滌方式與其他交代']],body);
}
// One editor, two display positions. No duplicate rows, storage, or synchronization.
const wbPositionKey='lili-whiteboard-handle-position-v1';
const wbDefaultRatio=.24; // Above typical mid-screen thumb/OS edge-panel positions.
function loadWhiteboardRatio(){try{const raw=localStorage.getItem(wbPositionKey);if(raw!==null){const value=Number(raw);if(Number.isFinite(value)&&value>=0&&value<=1)return value;}}catch{}return wbDefaultRatio;}
function saveWhiteboardRatio(){try{localStorage.setItem(wbPositionKey,String(wbRatio));}catch{}}
let wbDisplay=null,wbFamily=null,wbExpanded=false,wbRatio=loadWhiteboardRatio();
function layoutVisitWhiteboard(){
 const w=wbDisplay;if(!w?.host.isConnected||entry?.f!==w.f||view!=='edit')return;
 const zoom=Number(getComputedStyle(document.body).zoom)||1,v=window.visualViewport,top=v?.offsetTop||0,height=v?.height||innerHeight,width=v?.width||innerWidth;
 // Use viewport CSS pixels despite the compact workspace zoom: nominal 1.5 cm height,
 // and only an 18px wide edge target, keeping the form's input area unobstructed.
 const tabW=18,tabH=Math.min(56,Math.max(32,height-16)),drawerLeft=tabW+3;
 w.tab.style.setProperty('--wb-tab-width',tabW/zoom+'px');
 w.tab.style.setProperty('--wb-tab-height',tabH/zoom+'px');
 const y=top+Math.max(8,Math.min(height-tabH-8,(height-tabH)*wbRatio));
 w.tab.style.top=y/zoom+'px';
 const drawerH=Math.min(390,height*.48,Math.max(100,height-16)),drawerTop=Math.max(top+8,Math.min(y,top+height-drawerH-8));
 w.panel.style.setProperty('--wb-top',drawerTop/zoom+'px');
 w.panel.style.setProperty('--wb-height',drawerH/zoom+'px');
 const rail=document.querySelector('.care-bookmarks')?.getBoundingClientRect().width||26;
 w.panel.style.setProperty('--wb-left',drawerLeft/zoom+'px');
 w.panel.style.setProperty('--wb-width',Math.max(160,Math.min(320,width*.79,width-drawerLeft-rail-8))/zoom+'px');
 // The left-edge handle only appears once the inline board has scrolled out of sight.
 w.tab.hidden=!wbExpanded&&w.host.getBoundingClientRect().bottom>top+75;
}
function setWhiteboardFloating(open,{preservePosition=true}={}){
 const w=wbDisplay;if(!w?.host.isConnected||entry?.f!==w.f||view!=='edit')return false;
 if(w.panel.classList.contains('wb-floating')===open)return true;
 const before=w.host.getBoundingClientRect(),zoom=Number(getComputedStyle(document.body).zoom)||1;
 if(open){
  w.host.style.minHeight=before.height/zoom+'px';w.panel.classList.add('wb-floating');w.placeholder.hidden=false;w.close.hidden=false;
 }else{
  if(w.panel.contains(document.activeElement))document.activeElement.blur();
  w.panel.classList.remove('wb-floating');w.host.style.minHeight='';w.placeholder.hidden=true;w.close.hidden=true;
 }
 wbExpanded=open;w.tab.setAttribute('aria-expanded',String(open));w.tab.textContent=open?'收起':'白板';
 w.panel.querySelectorAll('.care-note-body textarea').forEach(resizeCareNote);
 if(preservePosition&&before.bottom<0){const delta=w.host.getBoundingClientRect().height-before.height;if(Math.abs(delta)>1)window.scrollBy({top:delta/zoom,behavior:'instant'});}
 layoutVisitWhiteboard();return true;
}
function closeFloatingWhiteboard(){return wbExpanded&&setWhiteboardFloating(false);}
function visitWhiteboard(f){
 if(wbFamily!==f.id){wbFamily=f.id;wbExpanded=false;}
 const reopen=wbExpanded,host=crmEl('div','','wb-host'),panel=crmEl('section','','panel visit-whiteboard');panel.id='visitWhiteboard';
 const placeholder=crmEl('div','小白板已拉出，可在左側收起。','wb-placeholder');placeholder.hidden=true;
 const h=crmEl('div','','visit-whiteboard-head'),close=button('收起',()=>setWhiteboardFloating(false),'wb-close');close.hidden=true;
 h.append(heading('家訪小白板'),crmEl('small','僅供內部','muted'),close);panel.append(h,crmEl('p','先記下來，Enter 新增下一項。按住 ⠿ 拖到對應欄位；確認保存後才移出白板。','muted'));
 panel.append(careNoteField(whiteboardSpec(f),'家訪速記','先記重點，不用分類'));
 const tab=button('白板',()=>{},'wb-float-tab');tab.onclick=e=>{if(e.detail===0)setWhiteboardFloating(!wbExpanded);};tab.setAttribute('aria-label','家訪小白板，點按或向右拉出、向左推回，長按上下移動並記住位置');tab.title='小白板・長按上下移動';tab.setAttribute('aria-controls','visitWhiteboard');tab.setAttribute('aria-expanded','false');tab.hidden=true;
 let drag=null;
 function move(e){
  const g=drag;if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.mode&&Math.hypot(dx,dy)>8){
   if(Math.abs(dx)>Math.abs(dy)*1.1&&(g.open?dx<0:dx>0)){
    clearTimeout(g.timer);
    g.mode='slide';if(!g.open)setWhiteboardFloating(true);
    g.width=panel.getBoundingClientRect().width+Math.max(0,panel.getBoundingClientRect().left);panel.classList.add('wb-sliding');
   }else if(g.held&&Math.abs(dy)>Math.abs(dx)*1.1){g.mode='move';tab.classList.add('wb-moving');}
   else if(Math.abs(dx)>22&&Math.abs(dx)>Math.abs(dy)*1.4){clearTimeout(g.timer);g.mode='cancel';}
  }
  if(g.mode==='slide'){
   const width=g.width;
   const shift=g.open?Math.min(0,Math.max(-width,dx)):Math.min(0,Math.max(-width,dx-width));
   const zoom=Number(getComputedStyle(document.body).zoom)||1;
   panel.style.transform='translateX('+shift/zoom+'px)';e.preventDefault();
  }else if(g.mode==='move'){
   const v=window.visualViewport,top=v?.offsetTop||0,height=v?.height||innerHeight,tabH=tab.getBoundingClientRect().height;
   wbRatio=Math.max(0,Math.min(1,(e.clientY-top-g.offset)/Math.max(1,height-tabH)));
   layoutVisitWhiteboard();e.preventDefault();
  }
 }
 function finish(e){
  const g=drag;if(!g||g.id!==e.pointerId)return;clearTimeout(g.timer);drag=null;
  tab.classList.remove('wb-moving');
  if(!g.mode&&!g.held&&g.handle===tab&&e.type==='pointerup'&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<10)setWhiteboardFloating(!g.open);
  if(g.mode==='move'){
   if(e.type==='pointerup')saveWhiteboardRatio();else{wbRatio=g.ratio;layoutVisitWhiteboard();}
  }
  if(g.mode==='slide'){
   const dx=e.clientX-g.x,complete=e.type==='pointerup'&&(g.open?dx<=-30:dx>=30);
   panel.style.transform='';panel.classList.remove('wb-sliding');
   setWhiteboardFloating(complete?!g.open:g.open);
  }
  try{if(g.handle.hasPointerCapture(g.id))g.handle.releasePointerCapture(g.id);}catch{}
 }
 function begin(e){
  if(e.button!==0||drag||e.currentTarget===h&&(!wbExpanded||e.target.closest('button')))return;
  const handle=e.currentTarget;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,offset:e.clientY-tab.getBoundingClientRect().top,ratio:wbRatio,mode:'',held:false,open:wbExpanded,handle};
  try{handle.setPointerCapture(e.pointerId);}catch{}
  if(e.cancelable)e.preventDefault();
  if(handle===tab)drag.timer=setTimeout(()=>{if(drag&&!drag.mode){drag.held=true;tab.classList.add('wb-moving');}},300);
 }
 for(const handle of [tab,h]){
  handle.addEventListener('pointerdown',begin);handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);handle.addEventListener('lostpointercapture',finish);handle.addEventListener('contextmenu',e=>{if(handle===tab||wbExpanded)e.preventDefault();});
 }
 host.append(placeholder,panel,tab);wbDisplay={f,host,panel,placeholder,tab,close,reopen};return host;
}
function refreshVisitWhiteboard(){
 if(view!=='edit'||!entry){wbExpanded=false;wbFamily=null;wbDisplay=null;return;}
 const w=wbDisplay;if(!w?.host.isConnected||w.f!==entry.f)return;
 if(w.reopen){w.reopen=false;setWhiteboardFloating(true,{preservePosition:false});}
 layoutVisitWhiteboard();
}
let wbLayoutFrame=0;
function scheduleWhiteboardLayout(){if(!wbLayoutFrame)wbLayoutFrame=requestAnimationFrame(()=>{wbLayoutFrame=0;layoutVisitWhiteboard();updateCareBookmarks();});}
window.addEventListener('scroll',scheduleWhiteboardLayout,{passive:true,capture:true});
window.addEventListener('resize',scheduleWhiteboardLayout,{passive:true});
window.visualViewport?.addEventListener('resize',scheduleWhiteboardLayout,{passive:true});
window.visualViewport?.addEventListener('scroll',scheduleWhiteboardLayout,{passive:true});

function mediaAvoidanceEditor(f,body){
 const host=crmEl('div','','media-avoidance'),select=crmEl('select'),notes=crmEl('div');select.setAttribute('aria-label','常用避拍項目');
 for(const [v,t] of [['','選擇常用避拍項目'],...mediaAvoidanceOptions.map(t=>[t,t]),['custom','自訂']]){const op=crmEl('option',t);op.value=v;select.append(op);}
 const refresh=(custom=false)=>{notes.replaceChildren();if(!custom&&!hasCareText(f.media,'note'))return;const field=careNoteField(noteSpecs(f).find(s=>s.obj===f.media&&s.key==='note'),'避拍／分享備註','例如：不要拍到指定房間');notes.append(field);if(custom){if(hasCareText(f.media,'note'))field.querySelector('.care-note-add')?.click();else field.querySelector('textarea')?.focus();}};
 select.onchange=()=>{const val=select.value;select.value='';if(!val)return;if(val==='custom'){refresh(true);return;}try{snapshot();if(addMediaAvoidance(f,val,crypto.randomUUID())){dirty();refresh();}else toast('已加入此避拍項目');}catch(e){toast(e.message);}};
 host.append(crmEl('label','避拍項目（選填）'),select,notes);body.append(host);refresh();
}
function renderPetHealth(f,p,body,editing){
 const panel=crmEl('div','','pet-health-simple');panel.append(heading('健康照護・用藥與保養品'));
 const sectionFor=(title)=>{const b=crmEl('div','','pet-health-part');b.append(crmEl('strong',title));panel.append(b);return b;};
 const long=sectionFor('平時健康與照護'),current=sectionFor('這次照護交代（用藥／保養品／觀察）');long.dataset.warningField='longHealth';current.dataset.warningField='currentHealth';
 const spec=k=>noteSpecs(f).find(s=>s.obj===p&&s.key===k);
 const observation=retainedCareFieldState(p,'currentObservation');const existingObservation=observation.hasContent;
 const oldStatus=currentHealthStatus(f,p);
 const longText=petHealthText(f,p,'longHealthNote'),hasCurrent=currentHealthHasText(f,p);
 if(editing){
  const health=button('健康寶寶',()=>{snapshot();setHealthShortcut(f,p,'healthy');dirty();refresh();},'health-shortcut');
  const none=button('本次無額外需求',()=>{if(currentHealthHasText(f,p))return toast('已有這次照護交代，請先核對或結束該項，不會刪除原文');snapshot();setHealthShortcut(f,p,'none');dirty();refresh();},'health-shortcut');
  const hint=crmEl('small','','muted');
  function refresh(){health.setAttribute('aria-pressed',String(p.longHealthStatus==='健康寶寶'));none.setAttribute('aria-pressed',String(currentHealthStatus(f,p)==='無需處置'));none.disabled=currentHealthHasText(f,p);hint.textContent=currentHealthHasText(f,p)&&currentHealthStatus(f,p)==='無需處置'?'原有「無額外需求」與已填交代不同，請核對。':p.currentHealthStatus&&!currentHealthStatus(f,p)?'上期已留存，這次請重新確認。':'';hint.hidden=!hint.textContent;}
  const update=k=>()=>{refreshHealthAfterEdit(f,spec(k));refresh();};
  long.append(health,careNoteField(spec('longHealthNote'),'平時健康與照護','長期固定照護、保養、慢性病或日常注意事項',{hideHead:true,onSave:update('longHealthNote')}));
  current.append(none,careNoteField(spec('currentTreatment'),'這次照護交代','用藥／保養品品項、份量、時段、給法或觀察事項（依家長確認）',{hideHead:true,ensureActive:true,onSave:update('currentTreatment')}));
  if(existingObservation){if(observation.needsReview)retainedField(f,p,'currentObservation','既有觀察紀錄',current,{inactive:false});else current.append(crmEl('small','既有觀察紀錄（仍可編輯）','muted'),careNoteField(spec('currentObservation'),'既有觀察紀錄','',{hideHead:true,allowAdd:false,onSave:update('currentObservation')}));}
  current.append(hint);refresh();
 }else{
  if(p.longHealthStatus==='健康寶寶')long.append(crmEl('p','健康寶寶','care-read-value'));
  careReadFields(f,p,[['longHealthNote','']],long);
  if(!longText&&p.longHealthStatus!=='健康寶寶')long.append(crmEl('small','尚未確認','muted'));
  careReadFields(f,p,[['currentTreatment','']],current);if(observation.needsReview)retainedField(f,p,'currentObservation','既有觀察紀錄',current,{inactive:false});else careReadFields(f,p,[['currentObservation','']],current);
  if(!hasCurrent)current.append(crmEl('p',oldStatus==='無需處置'?'本次無額外需求':'尚未確認','care-read-value'));
  else if(oldStatus==='無需處置')current.append(crmEl('small','原有「無額外需求」與已填交代不同，請核對。','issue'));
  if(p.currentHealthStatus&&!oldStatus)current.append(crmEl('small','上期已留存，這次請重新確認。','muted'));
 }
 if(hasCareText(p,'health')){const old=section('原有健康備註（待整理）',false);retainedField(f,p,'health','原有紀錄',old.body,{editing});if(old.body.children.length)panel.append(old.e);}
 body.append(panel);
}
function renderLegacyGroupHealth(content,f,group,kind){
if(hasCareText(group.health,'status')||hasCareText(group.health,'note')||editingCareBlock===f.id+'|'+kind+'-health'){const old=section('原有共用健康備註（待整理）',false);old.e.querySelector('summary').append(crmEl('span','原有健康狀態・照護／用藥紀錄','care-visit-summary-hint'));careBlock(old.body,f,kind+'-health','原有照護備註','health',body=>{retainedField(f,group.health,'status','原有狀態',body,{scalar:true});retainedField(f,group.health,'note','原有紀錄',body);},body=>{if(!retainedScalarFieldState(group.health,'status').needsReview)body.append(field(group.health,'status','原有狀態',{options:['目前無需處置','需要處置','觀察即可','待家長提供']}));else retainedField(f,group.health,'status','原有狀態',body,{scalar:true});if(!retainedCareFieldState(group.health,'note').needsReview)body.append(field(group.health,'note','原有紀錄',{long:true}));else retainedField(f,group.health,'note','原有紀錄',body);});if(editingCareBlock===f.id+'|'+kind+'-health')old.e.open=true;content.append(old.e);}
}
let careBookmarkNav=null,careBookmarkItems=[];
function careBookmarkOffset(){const r=$('familyReturn')?.getBoundingClientRect();return r&&getComputedStyle($('familyReturn')).position==='sticky'?Math.max(12,r.height+12):16;}
function updateCareBookmarks(){
 const nav=careBookmarkNav;if(!nav?.isConnected||view!=='edit'||!entry)return;
 const v=window.visualViewport,zoom=Number(getComputedStyle(document.body).zoom)||1;
 const top=v?.offsetTop||0,height=v?.height||innerHeight;
 nav.style.maxHeight=Math.max(80,height-16)/zoom+'px';nav.style.top=(top+Math.max(8,(height-nav.getBoundingClientRect().height)/2))/zoom+'px';
 const line=careBookmarkOffset()+35;let selected=careBookmarkItems[0];
 for(const item of careBookmarkItems){if(item.target.getBoundingClientRect().top<=line)selected=item;}
 for(const item of careBookmarkItems){const on=item===selected;item.button.classList.toggle('bookmark-current',on);if(on)item.button.setAttribute('aria-current','location');else item.button.removeAttribute('aria-current');}
}
function installCareBookmarks(content){
 const nav=crmEl('nav','','care-bookmarks');nav.setAttribute('aria-label','照護資料快速跳轉');
 const block=k=>content.querySelector('[data-care-block="'+k+'"]');
 const definitions=[
 ['速記',content.querySelector('.wb-host'),'家訪小白板'],
 ['重點',content.querySelector('#careVisitFocus'),'本次照護重點'],
 ['毛寶',content.querySelector('.petnav'),'毛寶小檔案與健康'],
 ['醫療',content.querySelector('.pet-health-simple')||content.querySelector('.petnav')||block('hospital'),'毛寶健康照護、用藥與保養品'],
 ['乾乾',block(kind+'-dry'),'乾糧'],
 ['濕食',block(kind+'-wet'),'濕食'],
 ['零食',block(kind+'-snack'),'零食'],
 ['飲水',block(kind+'-water'),'飲水'],
 ['洗滌',block(kind+'-wash'),'洗滌'],
 ['陪伴',block(kind+'-play'),'陪伴與互動'],
 ['如廁',block(kind+'-toilet'),'如廁與清潔'],
 ['散步',block(kind+'-walk'),'散步與返家整理'],
 ['垃圾',block(kind+'-waste'),'垃圾處理'],
 ['環境',block('wifi'),'WiFi與環境電器'],
 ['任務',block('extra'),'客製任務'],
 ['複核',content.querySelector('#careVisitReview'),'快速確認與小卡']
 ];
 // Media is immediately above the pet selector; keep its own jump.
 definitions.splice(2,0,['影像',block('media'),'影像分享意願']);
 careBookmarkItems=definitions.filter(([,target])=>target).map(([label,target,title])=>{
  const b=button(label,()=>{if(!target.isConnected||view!=='edit')return;closeFloatingWhiteboard();const y=target.getBoundingClientRect().top+window.scrollY-careBookmarkOffset();window.scrollTo({top:Math.max(0,y),behavior:'instant'});updateCareBookmarks();},'care-bookmark');
  b.title=title;b.setAttribute('aria-label','跳至'+title);b.dataset.bookmark=label;nav.append(b);return {target,button:b};
 });
 content.append(nav);careBookmarkNav=nav;
}
function warningLink(f,item){
 if(!item.target)return crmEl('div',item.message,'issue');
 const b=button('',()=>jumpToWarning(f,item),'issue warning-jump');
 b.append(crmEl('span',item.message,'warning-jump-text'),crmEl('span','›','warning-jump-arrow'));
 b.lastChild.setAttribute('aria-hidden','true');b.setAttribute('aria-label',item.message+'，跳至待確認欄位');return b;
}
async function jumpToWarning(f,item){
 if(entry?.f!==f||photoBusy)return toast('請先完成目前作業，再跳至待確認欄位');
 await localChain;if(entry?.f!==f)return;
 const t=item.target;
 if(!warningItems(f).some(w=>w.message===item.message&&JSON.stringify(w.target)===JSON.stringify(t))){render();return toast('此項已更新，請查看最新待確認清單');}
 if(t.kind){const group=f.groups[t.kind];if(!group||t.petIndex!==undefined&&!group.pets[t.petIndex])return toast('毛寶資料已變動，請重新確認');kind=t.kind;if(t.petIndex!==undefined)petIndex=t.petIndex;else if(petIndex>=group.pets.length)petIndex=0;}
 closeFloatingWhiteboard();view=t.view;
 const passive=['petnav','reservation','reservation-source'].includes(t.block);
 editingCareBlock=passive?'':f.id+'|'+t.block;
 render();
 const content=$('content'),block=[...content.querySelectorAll('[data-care-block],[data-warning-anchor]')].find(e=>e.dataset.careBlock===t.block||e.dataset.warningAnchor===t.block);
 if(!block)return toast('找不到對應欄位，請重新開啟這戶家庭');
 const field=t.field?[...block.querySelectorAll('[data-warning-field]')].find(e=>e.dataset.warningField===t.field):null;
 const row=field&&t.rowId?[...field.querySelectorAll('[data-warning-row]')].find(e=>e.dataset.warningRow===t.rowId):null;
 const destination=row||field||block;
 for(let p=destination;p&&p!==content;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 // Opening a retained-data section can change textarea heights; position after layout settles.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(entry?.f!==f||view!==t.view||!destination.isConnected)return;
  destination.querySelectorAll('.care-note-body textarea').forEach(resizeCareNote);
  content.querySelectorAll('.warning-destination').forEach(e=>e.classList.remove('warning-destination'));
  destination.classList.add('warning-destination');destination.setAttribute('tabindex','-1');
  destination.focus({preventScroll:true});
  const y=destination.getBoundingClientRect().top+window.scrollY-careBookmarkOffset()-8;
  window.scrollTo({top:Math.max(0,y),behavior:'instant'});updateCareBookmarks();scheduleWhiteboardLayout();
  setTimeout(()=>{destination.classList.remove('warning-destination');destination.removeAttribute('tabindex');},4500);
  if(t.rowId&&!row)toast('已定位到對應欄位，請核對原有紀錄');
 }));
}
function renderEdit(content){const f=entry.f;
content.append(visitWhiteboard(f));
const issues=warningItems(f);const focus=crmEl('div','','panel');focus.id='careVisitFocus';focus.append(heading('本次照護重點'));if(issues.length){const pending=section('待確認事項（'+issues.length+'）',false);for(const t of issues)pending.body.append(warningLink(f,t));focus.append(pending.e);}const flagged=tasks(f);if(flagged.length){for(const t of flagged){const item=crmEl('div','','care-read-field');item.append(crmEl('small',t.title,'care-read-label'),crmEl('p',t.detail,'care-read-value'));focus.append(item);}}else focus.append(crmEl('p','目前無已標記的個別複核事項。','muted'));content.append(focus);
if(!f.groups[kind]){kind=Object.keys(f.groups)[0];petIndex=0;}
careBlock(content,f,'media','影像分享意願','media',body=>{body.append(crmEl('p',mediaLabel(f),'care-read-value'));careReadFields(f,f.media,[['note','附帶條件／避拍內容']],body);},body=>{const g=grid();g.append(field(f.media,'status','家長是否同意對外分享服務照片／影片',{options:['pending','yes','no']}));const select=g.querySelector('select');for(const o of select.options)o.textContent=({'pending':'尚未確認','yes':'同意','no':'不同意','':'尚未確認'})[o.value]||o.textContent;select.onchange=()=>{snapshot();f.media.status=select.value||'pending';f.media.decisionEditedAt=new Date().toISOString();dirty();};body.append(g);mediaAvoidanceEditor(f,body);});
const species=document.createElement('div');
species.className='species';
const names={cat:'喵寶',dog:'犬寶'};
for(const k of Object.keys(f.groups)){
 species.append(button(names[k]+'資料',()=>{kind=k;petIndex=0;render();},kind===k?'active':''));
}
for(const k of ['cat','dog']){
 if(f.groups[k])continue;
 const current=kind;
 const canReplace=JSON.stringify(f.groups[current])===JSON.stringify(blanks());
 const label=canReplace?'先填'+names[k]+'資料':'新增'+names[k]+'分頁';
 species.append(button(label,()=>{
  snapshot();
  if(canReplace&&JSON.stringify(f.groups[current])===JSON.stringify(blanks()))delete f.groups[current];
  f.groups[k]=blanks();kind=k;petIndex=0;dirty();render();
 }));
}
content.append(species);
const group=f.groups[kind];

const petDefs=[['name','名字'],['identity','辨識介紹（花色／品種等）'],['personality','個性、喜好與禁忌'],['area','活動／躲藏位置'],['age','年齡'],['sex','性別／稱呼'],['neuter','結紮狀態'],['intro','自由補充的完整介紹']];
const petnav=crmEl('div','','petnav');petnav.dataset.warningAnchor='petnav';group.pets.forEach((p,i)=>petnav.append(button(p.name||'毛寶 '+(i+1),()=>{petIndex=i;editingCareBlock='';render();},petIndex===i?'active':'')));petnav.append(button('新增一位毛寶',()=>{snapshot();group.pets.push({id:crypto.randomUUID(),name:''});petIndex=group.pets.length-1;editingCareBlock=f.id+'|'+kind+'-pet-'+group.pets[petIndex].id;dirty();render();}));content.append(petnav);
if(group.pets.length){petIndex=Math.min(petIndex,group.pets.length-1);const p=group.pets[petIndex];careBlock(content,f,kind+'-pet-'+(p.id||petIndex),(p.name||'毛寶')+'的小檔案','pet',body=>{careReadFields(f,p,petDefs,body);renderPetHealth(f,p,body,false);},body=>{const g=grid();for(const[k,l]of petDefs)g.append(field(p,k,l,{long:k==='intro'}));body.append(g);renderPetHealth(f,p,body,true);body.append(button('刪除這位毛寶',async()=>{if(await confirmAction('刪除這位毛寶？','只移除此毛寶的個別檔案，共用照護流程仍保留。','確認刪除')){snapshot();group.pets.splice(petIndex,1);petIndex=0;editingCareBlock='';dirty();render();}}));});}
careBlock(content,f,'hospital','習慣去的動物醫院','health',body=>careReadFields(f,f,[['hospital','動物醫院']],body),body=>body.append(field(f,'hospital','動物醫院',{long:true})));
careBlock(content,f,'carrier','外出提籠','health',body=>careReadFields(f,f,[['carrierLocation','位置'],['carrierNote','備註']],body),body=>body.append(field(f,'carrierLocation','位置',{long:true,placeholder:'例如：玄關櫃子下層'}),field(f,'carrierNote','備註（選填）',{long:true,placeholder:'例如：哪位毛寶使用、開關方式或外出注意事項'})));
renderLegacyGroupHealth(content,f,group,kind);
for(const type of ['dry','wet','snack','water','wash','play','toilet','walk']){
 if(type==='walk'&&kind!=='dog')continue;const o=group.food[type]||group[type],food=['dry','wet','snack'].includes(type);
 careBlock(content,f,kind+'-'+type,type==='health'?'共用健康舊紀錄與醫院':titles[type],type,body=>{
 if(food&&o.enabled===false){body.append(crmEl('p','本次不需提供'+titles[type]+'。','care-read-value'));careReadFields(f,o,[['note','不提供的原因／平常習慣（非本期指令）']],body,{inactive:true});const retained=section('查看留存品項與份量等資料',false);for(const [key,label] of careDefs(type).filter(([k])=>k!=='note'))retainedField(f,o,key,label,retained.body);if(type==='dry'){if(o.mix)retained.body.append(crmEl('p','既有混糧設定','care-read-value'));retainedField(f,o,'mixItem','混糧品項',retained.body);retainedField(f,o,'mixAmount','混糧比例',retained.body);}if(retained.body.children.length)body.append(retained.e);return;}
 if(type==='wash'){washEditor(f,o,body,false);return;}const legacyKeys=food?['location','amount','unit']:type==='play'?['toys']:[];for(const [key,label] of careDefs(type).filter(([k])=>type!=='toilet'||k!=='waste')){if(legacyKeys.includes(key))retainedField(f,o,key,label,body,{inactive:false});else careReadFields(f,o,[[key,label]],body);}if(type==='dry'&&o.mix){body.append(crmEl('p','需要混糧','care-read-value'));careReadFields(f,o,[['mixItem','另一款飼料'],['mixAmount','兩款比例／各自份量']],body);}else if(type==='dry'&&(hasCareText(o,'mixItem')||hasCareText(o,'mixAmount'))){const retained=section('既有混糧資料（留存）',false);retainedField(f,o,'mixItem','混糧品項',retained.body);retainedField(f,o,'mixAmount','混糧比例',retained.body);if(retained.body.children.length)body.append(retained.e);}if(type==='walk'&&o.parts?.length)body.append(crmEl('p','返家整理：'+o.parts.join('、'),'care-read-value'));
 },body=>{
 if(food){renderFoodEditor(f,o,type,body);return;}if(type==='wash'){washEditor(f,o,body,true);return;}
 if(type==='play'){body.append(structuredCareField(f,o,'likes','喜歡的互動／玩具與位置',{layout:'play'}));if(hasCareText(o,'toys')){const old=section('既有玩具位置（未配對，保留原文）',true);retainedField(f,o,'toys','既有位置',old.body,{editing:true});if(old.body.children.length)body.append(old.e);}body.append(field(o,'note','陪伴方式、個別差異與注意事項',{long:true}));return;}
 if(type==='water'){body.append(structuredCareField(f,o,'place','水碗／飲水機與位置',{layout:'water'}),structuredCareField(f,o,'source','水源與備水位置',{fixed:true}),structuredCareField(f,o,'care','換水／補水方式',{fixed:true}),field(o,'note','其他飲水交代',{long:true}));return;}
 const g=grid();g.classList.add('care-edit-grid');for(const[k,l]of careDefs(type)){if(['amount','unit'].includes(k)){if(k==='amount')g.append(quantity(o));continue;}if(type==='toilet'&&k==='waste')continue;
 const opts=k==='leftover'?['清掉換新','留到下一趟整理','移出洗碗後放回','沿用並補新糧','集中處理，詳見補充']:type==='health'&&k==='status'?['目前無需處置','需要處置','觀察即可','待家長提供']:type==='wash'&&['sponge','soap'].includes(k)?['有，寵物專用','有，使用方式待確認','與人共用','不使用','無','無寵物專用，使用方式待確認','待家長提供']:null;g.append(compactCareField(f,o,k,l,{long:['note','returnNote'].includes(k),options:opts,short:!['note','returnNote'].includes(k),compact:!!opts,placeholder:k==='note'?'記下平常怎麼照護、個別差異或注意事項':''}));}body.append(g);
 if(type==='dry'){body.append(check('需要混糧',!!o.mix,yes=>{snapshot();o.mix=yes;dirty();render();}));if(o.mix){const g=grid();g.append(field(o,'mixItem','另一款飼料'),field(o,'mixAmount','兩款比例／各自份量'));body.append(g);}}
 if(type==='walk'){body.append(heading('返家清潔檢查'));const c=crmEl('div','','checks');for(const part of ['臉／眼周','嘴巴','前腳','後腳','屁股／外陰','身體／雨天擦乾'])c.append(check(part,(o.parts||[]).includes(part),yes=>{snapshot();o.parts=yes?[...new Set([...(o.parts||[]),part])]:(o.parts||[]).filter(x=>x!==part);dirty();}));body.append(c);}
 });
}
careBlock(content,f,kind+'-waste','垃圾處理（選填）','toilet',body=>careReadFields(f,group.toilet,[['waste','垃圾處理方式與位置']],body),body=>body.append(structuredCareField(f,group.toilet,'waste','垃圾處理方式與位置',{placeholder:'例：集中位置、分類、是否帶走'})));
const wifiDefs=[['wifi','WiFi 名稱與密碼']];
careBlock(content,f,'wifi','WiFi','entry',body=>careReadFields(f,f.entry,wifiDefs,body),body=>body.append(field(f.entry,'wifi','WiFi 名稱與密碼')));
careBlock(content,f,'environment','環境與電器備註','entry',body=>careReadFields(f,f,[['environment','門窗、燈、冷氣、風扇及其他電器安排']],body),body=>body.append(field(f,'environment','門窗、燈、冷氣、風扇及其他電器安排',{long:true,placeholder:'例：冷氣定時、離開前關哪些燈、門窗維持原狀'})));
careBlock(content,f,'extra','客製任務／本次特殊交代','entry',body=>careReadFields(f,f,[['extra','其他任務']],body),body=>body.append(field(f,'extra','其他任務',{long:true})));
const review=document.createElement('div');review.className='panel';review.id='careVisitReview';review.append(heading('填完後，快速確認'));review.append(button('檢查還有沒有需要補問的資料',()=>{review.querySelectorAll('.issue').forEach(e=>e.remove());review.querySelectorAll('.warning-empty').forEach(e=>e.remove());const w=warningItems(f);if(!w.length)review.append(crmEl('p','目前沒有偵測到關鍵缺漏，仍請依家訪確認內容為準。','warning-empty'));for(const item of w)review.append(warningLink(f,item));}));content.append(review);renderRun(content,f);
if(hasCareText(f,'importOriginal')){const archive=section('舊版家訪原始紀錄（內部）',false);const pre=document.createElement('pre');pre.className='legacy-original';pre.textContent=f.importOriginal;archive.body.append(pre);content.append(archive.e);}
installCareBookmarks(content);
}
function renderService(content){const f=entry.f;content.append(profilePanel(f));
const contactDefs=[['name','家長姓名／稱呼'],['phone','電話'],['emergency','緊急聯絡人與電話'],['address','服務地址'],['guide','位置指引（選填）']];
careBlock(content,f,'booking','家庭聯繫與地址','booking',body=>{
  careReadFields(f,f,[['name','家庭代表名']],body);
  careReadFields(f,f.contact,contactDefs,body);
 },body=>{const g=grid();g.append(field(f,'name','家庭代表名（也用於檔名）'));for(const[k,l]of contactDefs)g.append(field(f.contact,k,l));body.append(g);});
const entryDefs=[['pickup','鑰匙取得'],['door','門鎖操作與防逃脫'],['return','鑰匙歸還']];
careBlock(content,f,'entry','門禁與進出安全','entry',body=>careReadFields(f,f.entry,entryDefs,body),body=>{const g=grid();for(const[k,l]of entryDefs)g.append(field(f.entry,k,l));body.append(g);});
content.append(standaloneBookingPanel(f));const linePlan=lineReservationPanel(f);if(linePlan)content.append(linePlan);
if(hasCareText(f.booking,'dates')||hasCareText(f.booking,'times')){const old=section('舊版預約紀錄',false);for(const [key,label] of [['dates','舊版預約日期'],['times','舊版時段']]){if(retainedScalarFieldState(f.booking,key).needsReview)retainedField(f,f.booking,key,label,old.body,{scalar:true});else old.body.append(field(f.booking,key,label));}content.append(old.e);}content.append(quotePanel(f));}
function renderRun(content,f){
const run=f.runs.at(-1);content.append(button(run?'建立下一趟勾選':'建立本趟照護小卡',async()=>{const warn=warnings(f);if(f.importReview)warn.push('舊家訪尚未完成本期複核');if(warn.length&&!await confirmAction('還有資料待確認','目前有 '+warn.length+' 項待確認。仍可建立小卡，現場請勿自行推測缺漏指示。','仍建立小卡'))return;const d=day();snapshot();f.runs.push({id:crypto.randomUUID(),label:d.year+'/'+d.month+'/'+d.day+' 第 '+(f.runs.length+1)+' 趟',createdAt:new Date().toISOString(),source:sourceKey(f),tasks:tasks(f),checks:{}});dirty();render();},'primary'));
if(!run){const q=document.createElement('p');q.className='muted';q.textContent='離場前複核小卡只顯示已插旗的個別交代，勾選記錄按趟保留。';content.append(q);return;}
const head=document.createElement('div');head.className='panel';head.append(heading(run.label));const stale=run.source!==sourceKey(f);if(stale){const el=document.createElement('div');el.className='issue';el.textContent='主資料已修改，這張小卡需要更新。已完成勾選不會套用到新的指示。';head.append(el,button('依最新資料更新本趟小卡',async()=>{if(await confirmAction('更新本趟小卡？','本趟原始小卡會保留為上一筆記錄，另建更新版；勾選從頭確認。','建立更新版')){snapshot();f.runs.push({id:crypto.randomUUID(),label:run.label+'（更新）',createdAt:new Date().toISOString(),source:sourceKey(f),tasks:tasks(f),checks:{}});dirty();render();}}));}
if(!run.tasks.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='本趟無特殊複核事項。';head.append(empty);}for(const t of run.tasks){const l=document.createElement('label');l.className='task'+(run.checks[t.id]?' done':'');const c=document.createElement('input');c.type='checkbox';c.checked=!!run.checks[t.id];c.onchange=()=>{snapshot();run.checks[t.id]=c.checked;dirty();l.classList.toggle('done',c.checked);};const body=document.createElement('div');const title=document.createElement('strong');title.textContent=t.title;const detail=document.createElement('p');detail.textContent=t.detail;body.append(title,detail);l.append(c,body);head.append(l);}content.append(head);
if(f.runs.length>1){const old=section('先前趟次記錄',false);for(const r of f.runs.slice(0,-1).reverse()){const d=document.createElement('div');d.className='panel';d.append(heading(r.label));for(const t of r.tasks){const q=document.createElement('p');q.textContent=(r.checks[t.id]?'已完成 · ':'未勾選 · ')+t.title;d.append(q);}old.body.append(d);}content.append(old.e);}}
async function photoBlob(p){
 const local=await db.get('photos',p.id);if(local)return local;
 if(!p.driveId||!ready())throw Error('此原圖尚未存入這台裝置，連線後可在照片區備妥。');
 const blob=await drive.photo(p.driveId);
 if(blob.size!==p.size)throw Error('原圖下載不完整，請稍後再試。');
 await db.put('photos',blob,p.id);return blob;
}
function offlinePhotos(photos){
 const el=document.createElement('p');el.className='muted';el.setAttribute('role','status');
 const save=button('備妥本家離線原圖',async()=>{
  save.disabled=true;let count=0;
  try{for(const photo of photos){await photoBlob(photo);el.textContent='已備妥 '+(++count)+'／'+photos.length+' 張原圖';}}
  catch(error){el.textContent='這台裝置已備妥 '+count+'／'+photos.length+' 張。'+error.message;}
  finally{save.disabled=false;}
 });
 return [save,el];
}
function renderPhotos(content){const intro=document.createElement('div');intro.className='panel';intro.append(heading('這一家的內部照片'));const p=document.createElement('p');p.textContent='位置、用品與空間細節都放這裡；說明可留白。點縮圖查看原檔。僅明確指定的封面照可出現在家長 PDF，其他照片仍為內部使用。';intro.append(p,button('加入照片',()=>{if(photoBusy)return;$('photoFiles').click();},'primary'));if(entry.f.photos.length)intro.append(...offlinePhotos([...entry.f.photos]));content.append(intro);const photos=document.createElement('div');photos.className='photos';for(const p of entry.f.photos){const card=document.createElement('article');card.className='photo';const b=button('',async()=>{try{const owner=entry;const blob=await photoBlob(p);if(entry!==owner||!content.isConnected)return;if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=URL.createObjectURL(blob);$('fullPhoto').src=photoUrl;$('fullPhoto').alt=p.caption||p.name;$('fullCaption').textContent=p.caption;$('lightbox').showModal();}catch(e){toast(e.message);}});b.setAttribute('aria-label','放大照片 '+(p.caption||p.name));const img=document.createElement('img');img.src=p.thumb;img.alt=p.caption||p.name;img.loading='lazy';b.append(img);card.append(b,field(p,'caption','說明（可留白）',{long:true}),button(entry.f.pdfCoverPhotoId===p.id?'✓ 計畫書封面照（取消）':'設為計畫書封面照',async()=>{const owner=entry;if(entry.f.pdfCoverPhotoId!==p.id&&!await confirmAction('使用這張照片作為封面？','請確認只有適合交付家長的影像，沒有門鎖、地址或其他私人資訊。','設為封面'))return;if(entry!==owner||!entry.f.photos.some(x=>x.id===p.id))return;snapshot();if(entry.f.pdfCoverPhotoId===p.id)delete entry.f.pdfCoverPhotoId;else entry.f.pdfCoverPhotoId=p.id;dirty();render();},entry.f.pdfCoverPhotoId===p.id?'active':''),button('移除照片',async()=>{if(await confirmAction('移除此照片？','只從這家的照片區移除，雲端原檔保留。可復原上一步。','確認移除')){snapshot();entry.f.photos=entry.f.photos.filter(x=>x.id!==p.id);if(entry.f.pdfCoverPhotoId===p.id)delete entry.f.pdfCoverPhotoId;dirty();render();}}));photos.append(card);}content.append(photos);}
async function thumbnail(blob){const url=URL.createObjectURL(blob);try{const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('照片無法讀取'));i.src=url;});const factor=Math.min(1,400/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*factor));c.height=Math.max(1,Math.round(img.height*factor));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.72);}finally{URL.revokeObjectURL(url);}}
async function addPhotos(files){if(photoBusy||!entry)return;photoBusy=true;status();const target=entry;try{snapshot();for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>40*1024*1024)throw Error('支援 40 MB 以下 JPG、PNG、WebP');const p={id:crypto.randomUUID(),name:file.name,caption:'',mime:file.type,size:file.size,thumb:await thumbnail(file)};await db.put('photos',file,p.id);target.f.photos.push(p);target.rev++;await persist(target);if(failures.has(target.id))throw Error('照片資料尚未完整保存，請檢查本機空間');}schedule();toast('照片已保存原瀏覽器草稿；雲端狀態請看上方提示。');}catch(e){toast(e.message);}finally{photoBusy=false;$('photoFiles').value='';render();}}
async function renderPlan(content){let currentPDF;const owner=entry;const intro=document.createElement('div');intro.className='panel';intro.append(heading('家長的 A4 照護計畫書'));const p=document.createElement('p');p.className='pdfnote';p.textContent='只包含照護文字及指定封面照（無指定則使用品牌貓圖），其他內部照片不輸出。檔名日期依台灣下載當天自動帶入。';intro.append(p);const name=document.createElement('input');name.value=filename(entry.f);name.setAttribute('aria-label','PDF 檔名');intro.append(name);let includeBooking=true;const bookingChoice=check('包含本期預約安排與報價',true,v=>{includeBooking=v;currentPDF=null;preview.hidden=true;audit.hidden=true;});intro.append(bookingChoice);let useCover=true,confirmedExtras='';const selectedCover=owner.f.photos.find(p=>p.id===owner.f.pdfCoverPhotoId);if(selectedCover)intro.append(check('使用已指定的家庭封面照',true,v=>{useCover=v;currentPDF=null;preview.hidden=true;audit.hidden=true;}));const extraLabel=crmEl('label','本期已確認包含的額外照護（選填，不會更動報價）'),extraInput=document.createElement('textarea');extraInput.rows=2;extraInput.maxLength=1000;extraInput.placeholder='例如：已約定包含的植物澆水；未確認請留空';extraInput.oninput=()=>{confirmedExtras=extraInput.value;currentPDF=null;preview.hidden=true;audit.hidden=true;};extraLabel.append(extraInput);intro.append(extraLabel);const preview=document.createElement('div');preview.className='preview';preview.hidden=true;
const audit=crmEl('div','','pdf-audit-summary');audit.hidden=true;
function showAudit(report){
 const body=crmEl('div','','pdf-audit-detail'),dlg=crmDialog('原始家訪與 PDF 核對（內部）',body);
 const pending=report.total-report.matched;
 body.append(crmEl('p','原文可核對 '+report.matched+'／'+report.total+'；待核對 '+pending+' 項。待核對不等於漏失，改寫、欄位分拆及過期指示也可能造成差異。這不是語意完整度。','muted'));
 const appendRows=(root,groups,matched)=>{for(const g of groups){const rows=g.rows.filter(x=>x.matched===matched);if(!rows.length)continue;const block=crmEl('div','','pdf-audit-group');block.append(crmEl('strong',g.title));for(const row of rows)block.append(crmEl('p',row.text,matched?'muted':'issue'));root.append(block);}};
 if(pending)appendRows(body,report.groups,false);else body.append(crmEl('p','沒有未匹配的原文項目；仍須確認關鍵照護語意。','muted'));
 if(report.matched){const s=section('查看已核對原文（'+report.matched+'）',false);appendRows(s.body,report.groups,true);body.append(s.e);}
 if(report.excluded.length){const s=section('查看不計入的舊預約與行政欄位（'+report.excluded.length+'）',false);for(const x of report.excluded)s.body.append(crmEl('p',x,'muted'));body.append(s.e);}
 dlg.showModal();
}
async function generate(){const warn=warnings(entry.f);if(savedQuote(entry.f)&&savedQuote(entry.f).key!==quoteKey(entry.f))warn.push('本次報價已失效，需重新確認（PDF 不會帶入舊報價）');if(warn.length&&!await confirmAction('有 '+warn.length+' 項資料待確認',warn.join('\n')+'\n\n這份提醒只供保姆補問。仍可預覽給家長的計畫書。','仍產生預覽'))return null;if(owner!==entry||!content.isConnected)return null;const revision=owner.rev,settings=brand,bookingChoiceAtStart=includeBooking,coverAtStart=useCover,extrasAtStart=confirmedExtras;let coverUrl='';if(coverAtStart&&selectedCover){try{coverUrl=URL.createObjectURL(await photoBlob(selectedCover));}catch{coverUrl=selectedCover.thumb||'';}}let result;try{result=await buildPDF(structuredClone(owner.f),{...settings},{includeBooking:bookingChoiceAtStart,coverUrl,confirmedExtras:extrasAtStart});}finally{if(coverUrl.startsWith('blob:'))URL.revokeObjectURL(coverUrl);}
if(owner!==entry||owner.rev!==revision||brand!==settings||includeBooking!==bookingChoiceAtStart||useCover!==coverAtStart||confirmedExtras!==extrasAtStart||!content.isConnected)return null;
currentPDF={result,revision,settings,includeBooking,useCover,confirmedExtras};audit.replaceChildren();audit.hidden=true;if(owner.f.importOriginal){const report=auditLegacyCoverage(owner.f.importOriginal,result.drawnText);audit.hidden=false;const info=crmEl('div','','pdf-audit-info');info.append(crmEl('strong','原始家訪核對・內部'),crmEl('small','待核對 '+(report.total-report.matched)+' 項｜原文可核對 '+report.matched+'／'+report.total,'muted'));audit.append(info,button('查看核對結果',()=>showAudit(report),'pdf-audit-open'));}preview.replaceChildren();for(const data of result.pages){const img=document.createElement('img');img.src=data;img.alt='A4 照護計畫書預覽';preview.append(img);}preview.hidden=false;return result;}
const actions=document.createElement('div');actions.className='actions';actions.append(button('產生／更新 A4 預覽',async()=>{try{await generate();}catch(e){toast('PDF 產生失敗：'+e.message);}},'primary'),button('下載 PDF',async()=>{try{if(owner.f.importReview&&!await confirmAction('舊家訪尚未完成本期複核','可以繼續下載；請先確認本期醫療、飲食、安全等內容。未確認的舊單次指示不會自動列入。','仍下載 PDF'))return;if(owner!==entry||!content.isConnected)return;const result=currentPDF?.revision===owner.rev&&currentPDF.settings===brand&&currentPDF.includeBooking===includeBooking&&currentPDF.useCover===useCover&&currentPDF.confirmedExtras===confirmedExtras&&owner===entry?currentPDF.result:await generate();if(!result)return;const finalName=name.value.trim().replace(/[\\/:*?"<>]/g,'_')||result.name;await saveFile(result.blob,finalName.endsWith('.pdf')?finalName:finalName+'.pdf');}catch(e){if(e.name!=='AbortError')toast('下載未完成：'+e.message);}}));intro.append(actions,audit);content.append(intro,preview);}
async function saveFile(blob,name){if('showSaveFilePicker'in window){try{const handle=await window.showSaveFilePicker({suggestedName:name,startIn:'downloads',types:[{description:'PDF 照護計畫書',accept:{'application/pdf':['.pdf']}}]});const writable=await handle.createWritable();await writable.write(blob);await writable.close();toast('PDF 已儲存到你選擇的位置。');return;}catch(e){if(e.name==='AbortError')return;if(e.name!=='SecurityError'&&e.name!=='NotAllowedError')throw e;}}download(blob,name);toast('PDF 已交給瀏覽器下載。請在系統下載／儲存畫面選擇你的照護計畫書資料夾。');}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function sync(record){if(!record)return;if(!ready()){status();return;}if(syncBusy){schedule();return;}if(!record.f.name.trim()&&!record.f.archived){toast('請先填家庭名稱，再同步 Drive。');return;}if(record.remote&&record.syncedRev===record.rev)return;syncBusy=true;activeSyncId=record.id;status();const rev=record.rev;const snapshot=structuredClone(record.f);try{await localChain;if(failures.has(record.id))throw Error('本機儲存失敗');for(const p of snapshot.photos)if(!p.driveId){const upload=await drive.upload(p.name,await photoBlob(p),'photo-v1',snapshot.id);p.driveId=upload.id;const live=record.f.photos.find(x=>x.id===p.id);if(live)live.driveId=p.driveId;}if(!record.remote&&!record.reservedId){record.reservedId=await drive.reserve();await persist(record);if(failures.has(record.id))throw Error('本機儲存失敗');}const previousAttempt=record.attemptBase;const saved=await drive.save(snapshot,record.remote,'family-v1',record.reservedId,previousAttempt,true,async(observed,targetBase)=>{if(observed)record.remote=observed;record.attemptBase=targetBase;await persist(record);if(failures.has(record.id))throw Error('本機儲存失敗');});const loaded=await drive.load(saved.id);if(loaded.data.id!==snapshot.id||loaded.base!==await digest(snapshot))throw Error('雲端讀回不一致，未標記同步成功');record.remote={id:saved.id,version:loaded.version,etag:loaded.etag,base:loaded.base};delete record.attemptBase;record.syncError='';blocked.delete(record.id);record.syncedAt=Date.now();record.syncedRev=rev;await persist(record);}catch(e){record.syncError=e.message;if(e.status===401){forgetGrant();sessionMessage('remember',null);}if(!record.remote&&e.remoteId)record.remote={id:e.remoteId};if(/衝突|條件寫入|儲存失敗|無法安全|權限/.test(e.message)||e.status===403)blocked.add(record.id);else if(ready()){clearTimeout(syncTimer);syncTimer=setTimeout(drain,15000);}if(blocked.has(record.id)&&entry===record&&e.message.includes('衝突'))toast('同步衝突：請由家庭右上角 ⋯ 開啟家庭維護處理。');}finally{syncBusy=false;activeSyncId=null;status();list();if(record.rev>rev&&!blocked.has(record.id))schedule();}}
function configuredDriveClientId(){
 const configured=String(window.LILI_CONFIG?.googleClientId||'').trim(),stored=String(localStorage.getItem('liliOAuthClientId')||'').trim();
 return [configured,stored].find(id=>id.endsWith('.apps.googleusercontent.com'))||configured||stored;
}
function openDriveSetup(){
 $('clientId').value=configuredDriveClientId();$('setup').showModal();
}
function connectDriveOneClick(){
 if(connecting||syncBusy||$('cloud').disabled)return;
 const id=configuredDriveClientId();if(!id.endsWith('.apps.googleusercontent.com'))return openDriveSetup();
 // Keep the original connect() flow, with no asynchronous work before the OAuth request.
 $('clientId').value=id;return connect();
}
async function connect(session=null){const id=$('clientId').value.trim()||window.LILI_CONFIG?.googleClientId||localStorage.getItem('liliOAuthClientId')||'';if(!id.endsWith('.apps.googleusercontent.com')){toast('需先設定 App 專用的 Google OAuth 用戶端 ID。');return;}if(connecting||syncBusy)return;connecting=true;connectionError='';status();try{localStorage.setItem('liliOAuthClientId',id);await drive.connect(id,session);const grant={token:drive.token,expires:drive.expires};sessionMessage('remember',grant);await rememberGrant(db,grant).catch(()=>{});$('setup').close();$('connection').textContent='已連接保姆 Google Drive';const files=await drive.families();for(const file of files){const known=records.find(r=>r.remote?.id===file.id);if(known&&(known.reviewResolutionPending||known.rev!==known.syncedRev||known.remote.base&&known.remote.version===file.version))continue;const loaded=await drive.load(file.id);const f=loaded.data.schema===2?normalize(loaded.data):migrate(loaded.data,legacyText(loaded.data));let r=known||records.find(x=>x.id===f.id);if(r&&r.rev!==r.syncedRev){toast('發現同一家庭的本機未同步修改，保留草稿，沒有覆寫。');continue;}if(!r){r={id:f.id};records.push(r);}Object.assign(r,{f,remote:{id:file.id,version:loaded.version,etag:loaded.etag,base:loaded.base},rev:1,syncedRev:loaded.data.schema===2?1:0});delete r.attemptBase;r.syncError='';await persist(r);}list();if(entry){entry=records.find(x=>x.id===entry.id);if(entry?.f.archived&&!archiveView)entry=null;render();}await syncBrand(true);blocked.clear();toast('已載入雲端資料，未同步的原瀏覽器草稿會依序同步。');}catch(e){if(e.status===401){forgetGrant();sessionMessage('remember',null);}connectionError=String(e.message||e);toast('連線未完成：'+e.message);}finally{connecting=false;schedule();status();}}
function dataURL(blob){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(blob);});}



function profileSelect(parent,label,options,value){const l=labelText(crmEl('label'),label),s=crmEl('select');for(const [v,t] of options){const o=crmEl('option',t);o.value=v;s.append(o);}s.value=value;l.append(s);parent.append(l);return s;}
function filterDialog(){
 const dlg=crmEl('dialog','','crm-modal family-filter-dialog'),header=crmEl('div','','filter-header'),body=crmEl('div','','filter-body'),footer=crmEl('div','','filter-footer'),controls={};
 const title=heading('家庭篩選');title.id='familyFilterTitle';dlg.setAttribute('aria-labelledby',title.id);
 const close=button('×',()=>dlg.close(),'filter-close');close.setAttribute('aria-label','關閉篩選');header.append(title,close);
 body.append(crmEl('p','同一類可複選，不同類條件會交叉篩選。預設排除重點注意及黑名單；可取消勾選查看。','filter-intro'));
 const add=(k,label,options)=>{const section=crmEl('fieldset','','filter-section'),legend=crmEl('legend',label),choices=crmEl('div','','filter-options');section.append(legend,choices);const existing=Array.isArray(familyFilters[k])?familyFilters[k]:familyFilters[k]?[familyFilters[k]]:[];controls[k]=options.map(([v,t])=>{const l=crmEl('label','','filter-choice'),c=crmEl('input');c.type='checkbox';c.value=v;c.checked=existing.includes(v);l.append(c,crmEl('span',t));choices.append(l);c.addEventListener('change',preview);return c;});body.append(section);};
 const collect=()=>{const q={};for(const[k,cs]of Object.entries(controls)){const v=cs.filter(c=>c.checked).map(c=>c.value);if(v.length)q[k]=v;}if(from.value)q.from=from.value;if(to.value)q.to=to.value;return q;};
 const count=crmEl('small','','filter-result-count');count.setAttribute('aria-live','polite');
 function preview(){const q=collect();if(q.from&&q.to&&q.from>q.to){count.textContent='請確認月份起訖';apply.disabled=true;return;}const n=records.filter(r=>!!r.f.archived===archiveView&&matchesFamily(r.f,$('search').value)&&matchesProfile(r.f,q)).length;count.textContent='符合 '+n+' 戶';apply.textContent='顯示 '+n+' 戶家庭';apply.disabled=false;}
 if(!archiveView)add('booking','預約狀態',[['upcoming','今日／未來有預約'],['none','無今日或未來預約']]);
 add('missingLink','待補連結',[['line','缺少 LINE 個人／群組對話網址'],['map','缺少 Google Maps 地標連結']]);
 add('risk','接案狀態',Object.entries(riskLabel));
 add('excludeRisk','排除家庭',[['blacklist','排除黑名單'],['watch','排除重點注意']]);
 add('memo','便利貼',[['active','有未完成便利貼']]);
 for(const c of controls.risk)c.addEventListener('change',()=>{if(c.checked){const other=controls.excludeRisk.find(x=>x.value===c.value);if(other)other.checked=false;}preview();});
 for(const c of controls.excludeRisk)c.addEventListener('change',()=>{if(c.checked){const other=controls.risk.find(x=>x.value===c.value);if(other)other.checked=false;}preview();});
 add('city','服務縣市',[['嘉義市','嘉義市'],['嘉義縣','嘉義縣'],['unknown','其他／未知']]);
 const districts=[...new Set(records.map(r=>familyArea(r.f).district).filter(Boolean))].sort();if(districts.length)add('district','行政區',districts.map(d=>[d,d]));
 add('type','家庭類型',[['cat','純喵'],['dog','純犬'],['mixed','犬喵同住'],['unknown','尚未建毛寶']]);
 add('count','毛寶數量',[['single','單寵'],['multi','多寵'],['unknown','未建檔']]);
 add('km','基準車程',[5,7,10,15,20,25,30].map(v=>[String(v),v+' km 內']).concat([['unknown','未建檔']]));
 add('service','服務狀態',Object.entries(serviceLabels));
 add('age','服務年資',[['under6','未滿半年'],['6','半年以上'],['12','一年以上'],['24','兩年以上'],['unserved','尚未服務'],['unknown','月份未知']]);
 const months=crmEl('fieldset','','filter-section');months.append(crmEl('legend','最早已知服務月份'));const monthFields=crmEl('div','','filter-months');months.append(monthFields);body.append(months);const from=crmInput(monthFields,'起始',familyFilters.from||'','month'),to=crmInput(monthFields,'結束',familyFilters.to||'','month');from.addEventListener('change',preview);to.addEventListener('change',preview);
 const clear=button('清除全部',()=>{for(const cs of Object.values(controls))for(const c of cs)c.checked=false;from.value='';to.value='';preview();},'filter-clear');
 const apply=button('顯示家庭',()=>{const q=collect();if(q.from&&q.to&&q.from>q.to)return;familyFilters=q;dlg.close();list();},'primary filter-apply');
 const footerActions=crmEl('div','','filter-footer-actions');footerActions.append(clear,apply);footer.append(count,footerActions);dlg.append(header,body,footer);dlg.addEventListener('close',()=>dlg.remove(),{once:true});document.body.append(dlg);keepDialogPosition(dlg).showModal();preview();
}
function profileIcon(kind){
 const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'18',height:'18',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'profile-icon'}))s.setAttribute(k,v);
 const paths={pin:['M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z','M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],chat:['M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l2-4a8.5 8.5 0 1 1 15-4.5Z','M8 10h9','M8 14h6'],route:['M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z','M18 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z','M6 9v2a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V9'],edit:['M13.5 6.5 17.5 10.5','M4 20l5-.8L20 8.2a2.8 2.8 0 0 0-4-4L5 15.2 4 20Z']};
 for(const d of paths[kind]||[]){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);s.append(p);}return s;
}
function profileExternal(label,url,icon,secondary=false){const a=crmEl('a','','profile-link profile-action'+(secondary?' profile-secondary':''));a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.append(profileIcon(icon),crmEl('span',label));return a;}
function profilePanel(f){
 const p=readProfile(f.profile),box=crmEl('div','','panel profile-panel'),a=familyArea(f),age=profileAge(f,taipeiDate()),service=effectiveServiceState(p);
 const meta=crmEl('div','','profile-meta');for(const [label,cls] of [[serviceLabels[service],''],[a.city+a.district,''],[p.km!==''?'基準 '+p.km+' km':'距離未建檔',''],[age!==null?'最早已知服務 '+(p.firstServiceDate||p.firstServiceMonth)+'（約 '+age+' 個月）':service==='unserved'?'':'首次服務月份未知','profile-tenure']])if(label)meta.append(crmEl('span',label,'profile-chip '+cls));
 box.append(heading('家庭工作站'),meta);
 const actions=crmEl('div','','profile-actions'),routing=routeLinks(f),target=routing.target;
 if(routing.navigation)actions.append(profileExternal(target.source==='link'?'開啟導航・原圖釘':'開啟導航',routing.navigation,'pin'));
 if(p.lineUrl)actions.append(profileExternal('聯繫家長・LINE',p.lineUrl,'chat'));
 if(routing.baseline)actions.append(profileExternal('查基準車程',routing.baseline,'route',true));
 else if(routing.manual){
  const b=button('',()=>manualBaselineDialog(routing),'profile-action profile-secondary');b.append(profileIcon('route'),crmEl('span','查基準車程'));actions.append(b);
 }
 const edit=button('',()=>profileDialog(f),'profile-action profile-secondary');edit.append(profileIcon('edit'),crmEl('span','編輯家庭資料'));actions.append(edit);box.append(actions);
 if(target.source==='link')box.append(crmEl('small','導航目的地：原始 Google Maps 地標。短網址尚無法直接解析；基準車程可開原圖釘後手動設定起點。','profile-hint'));
 else if(target.destination)box.append(crmEl('small','導航目的地：'+({coordinate:'精準圖釘定位','map-address':'Google Maps 地標',address:'中文服務地址'}[target.source]||'已指定位置')+'｜機車路線，請核對終點。','profile-hint'));
 else if(target.blocked)box.append(crmEl('small','指定定位尚無法安全辨識，未改用中文地址。請在編輯家庭資料核對地標或座標。','profile-hint'));
 if(p.referral)box.append(crmEl('p','認識來源／推薦人：'+p.referral,'profile-hint'));renderIntakeRetirement(f,box);return box;
}
function renderIntakeRetirement(f,box){
 const profile=f.profile||{},pending=pendingIntakeEntries(profile);
 if(pending.length){
  const sec=section('家訪前待確認需求（內部）',false);
  for(const item of pending){
   if(item.needsReview)retainedField(f,profile,item.key,item.label,sec.body,{scalar:true});
   else{const line=crmEl('p',item.label+'：'+item.value);line.style.whiteSpace='pre-wrap';sec.body.append(line);}
  }
  if(pending.some(item=>!item.needsReview))sec.body.append(button('整理待確認需求',()=>pendingIntakeDialog(f),'care-block-action'));
  box.append(sec.e);
 }
 if(hasCareText(profile,'intakeOriginal')){
  const raw=section('家訪前原始回覆（內部留存）',false);
  if(retainedScalarFieldState(profile,'intakeOriginal').needsReview)retainedField(f,profile,'intakeOriginal','原始回覆全文',raw.body,{scalar:true});
  else raw.body.append(crmEl('pre',profile.intakeOriginal,'legacy-original'));
  box.append(raw.e);
 }
}
function pendingIntakeDialog(f){
 const pending=pendingIntakeEntries(f.profile||{}).filter(item=>!item.needsReview);
 if(!pending.length)return toast('沒有可整理的待確認需求');
 const body=crmEl('div','','care-structured-stack'),dlg=crmDialog('整理待確認需求',body),inputs=[];
 body.append(crmEl('p','已移入正式欄位或不再需要的項目，可清空後保存。原始家長回覆、正式預約與其他家庭資料均保留。','muted'));
 for(const item of pending){
  const field=crmEl('div','','field'),head=crmEl('div','','fieldhead'),input=crmEl('textarea');
  input.value=item.value;input.rows=2;input.setAttribute('aria-label',item.label);
  head.append(crmEl('span',item.label),button('清除',()=>{input.value='';},'clear'));
  field.append(head,input);body.append(field);inputs.push({item,input});
 }
 const all=button('全部清空待確認項目',()=>{for(const {input} of inputs)input.value='';});
 let busy=false;
 const save=button('保存整理結果',async()=>{
  if(busy)return;
  if(entry?.f!==f)return toast('家庭已切換，未保存');
  const changes=inputs.map(({item,input})=>({key:item.key,expected:item.value,value:input.value}));
  let plan;try{plan=planPendingIntakeEdit(f.profile,changes);}catch(e){return toast(e.message);}
  if(!plan.changed.length){dlg.close();return;}
  busy=true;save.disabled=true;
  try{
   if(!await confirmAction('保存待確認需求的整理結果？','只更新本次修改或清空的待確認項目；原始回覆、正式預約、歷史服務及其他資料不變。','確認保存'))return;
   if(entry?.f!==f)return toast('家庭已切換，未保存');
   plan=planPendingIntakeEdit(f.profile,changes);snapshot();f.profile=plan.profile;dirty();dlg.close();render();
  }catch(e){toast(e.message);}finally{busy=false;save.disabled=false;}
 },'primary');
 body.append(all,save);dlg.showModal();
}
function manualBaselineDialog(routing){
 const body=crmEl('div'),dlg=crmDialog('查基準車程・原圖釘',body);
 body.append(crmEl('p','此分享連結無法直接取得座標。保留原圖釘，不使用中文地址。','muted'),crmEl('p','① 開啟原圖釘，按「路線」。② 起點選嘉義福容 VOCO。③ 選機車路線，核對公里數。'));
 const input=crmEl('input');input.value=routing.origin;input.readOnly=true;input.setAttribute('aria-label','基準車程起點');
 body.append(input,button('複製起點',async()=>{try{await navigator.clipboard.writeText(input.value);toast('已複製起點');}catch{input.focus();input.select();toast('請使用手機的複製功能');}}),profileExternal('開啟原圖釘',routing.navigation,'pin'));dlg.showModal();
}
function newIntakeDialog(){
 const body=crmEl('div','','new-intake'),dlg=crmDialog('新客快速建檔',body),paste=crmEl('textarea'),parseHint=crmEl('p','可整篇貼上預約照護表；解析後核對，不會自動確認預約。','muted');paste.placeholder='貼上家長回傳的 1～9 題完整內容';paste.rows=5;let raw='',pets=[],saving=false;
 body.append(parseHint,paste);
 const fields=crmEl('div','','intake-fields'),parent=crmInput(fields,'家長稱呼','','text'),phone=crmInput(fields,'聯絡電話','','tel'),address=crmInput(fields,'服務地址','','text'),referral=crmInput(fields,'認識來源／推薦人','','text'),links=section('地標、LINE、公里數（選填）',false),map=crmInput(links.body,'Google Maps 地標連結或座標','','text'),line=crmInput(links.body,'LINE 個人／群組對話網址','','url'),km=crmInput(links.body,'單程機車公里','','number','0.01');km.min='0';
 const requests=section('家訪前待確認需求',false),dates=crmInput(requests.body,'服務日期（尚未確認）','','text'),visits=crmInput(requests.body,'每日趟次及時段','','text'),service=crmInput(requests.body,'服務方案（尚未確認）','','text'),home=crmInput(requests.body,'免費家訪安排','','text'),environment=crmInput(requests.body,'毛寶活動空間','','text'),petNotes=crmEl('textarea'),petBox=crmEl('div','','intake-pets'),family=crmEl('p','','muted');
 petNotes.placeholder='共同描述、無法確認個別歸屬的資訊';petNotes.setAttribute('aria-label','毛寶合寫資料／待核對');requests.body.append(crmEl('label','毛寶合寫資料／待核對'),petNotes);
 const readPets=()=>pets.map(x=>({type:x.type.value,...Object.fromEntries(Object.entries(x.inputs).map(([k,i])=>[k,i.value.trim()]))}));
 const refreshName=()=>{family.textContent='家庭名稱：'+(familyNameFromPets(readPets())||'請填毛寶名字');};
 function addPet(data={}){const card=crmEl('div','','intake-pet'),type=profileSelect(card,'毛寶類型',[['','待確認'],['cat','貓'],['dog','狗']],data.type||''),inputs={};for(const [k,l] of [['name','毛寶名字（必填）'],['identity','品種／花色與辨識特徵'],['age','年齡'],['sex','性別'],['neuter','結紮狀態'],['health','健康狀況'],['personality','個性']])inputs[k]=crmInput(card,l,data[k]||'','text');const extra=section('原始毛寶描述／補充',false);inputs.intro=crmEl('textarea');inputs.intro.value=data.intro||'';inputs.intro.setAttribute('aria-label','原始毛寶描述');extra.body.append(inputs.intro);card.append(extra.e);const x={card,type,inputs};pets.push(x);inputs.name.addEventListener('input',refreshName);card.append(button('移除此毛寶',()=>{if(pets.length===1)return toast('至少保留一位毛寶');pets=pets.filter(y=>y!==x);card.remove();refreshName();}));petBox.append(card);refreshName();}
 const parse=button('解析回覆表',async()=>{const data=parseNewClientForm(paste.value);if(data.recognized<2)return toast('未辨識到足夠的題號與標題；可改為手動填寫。');if(raw&&!await confirmAction('重新解析？','會替換此建檔視窗的欄位；原有家庭不受影響。','重新解析'))return;raw=data.original;parent.value=data.parent;phone.value=data.phone;address.value=data.address;referral.value=data.referral;map.value=data.map;dates.value=data.dates;visits.value=data.visits;service.value=data.service;home.value=data.homeVisit;environment.value=data.environment;petNotes.value=data.petNotes;petBox.replaceChildren();pets=[];for(const p of data.pets.length?data.pets:[{}])addPet(p);requests.e.open=true;if(data.map)links.e.open=true;parseHint.textContent='已辨識 '+data.recognized+' 題；請核對所有欄位。'+(data.serviceRaw&&!data.service?' 服務選項未明確勾選，保留原文，待確認。':'')+(data.pets.some(p=>!p.name)?' 毛寶名字未辨識，請補上。':'')+(data.warnings.length?' '+data.warnings.join(' '):'');},'primary');
 body.append(parse,family,petBox,button('＋新增一位毛寶',()=>addPet()),fields,requests.e,links.e);addPet();
 body.append(button('建立家庭・開始填寫',async()=>{if(saving)return;const ps=readPets();if(!ps.length||ps.some(p=>!p.name))return toast('請填寫每位毛寶名字');if(ps.some(p=>!['cat','dog'].includes(p.type)))return toast('請確認每位毛寶類型');const name=familyNameFromPets(ps);if(records.some(r=>!r.f.archived&&r.f.name.trim()===name))return toast('已有同名家庭，請先搜尋原檔');const normalizedPhone=s=>String(s||'').replace(/\D/g,'').replace(/^886/,'0');if(phone.value&&records.some(r=>!r.f.archived&&normalizedPhone(r.f.contact?.phone)===normalizedPhone(phone.value))&&!await confirmAction('可能是既有家庭','此手機已在其他家庭中，請確認確實需要另建。','仍建立'))return;const p=readProfile({serviceState:'unserved',mapUrl:map.value,lineUrl:line.value,km:km.value,kmEvidence:km.value?'主理人確認':'',referral:referral.value,intakeOriginal:raw||paste.value,intakeDates:dates.value,intakeVisits:visits.value,intakeService:service.value,intakeHomeVisit:home.value,intakePetNotes:petNotes.value});if(map.value.trim()&&!p.mapUrl)return toast('請核對 Google Maps 地標連結或座標格式');if(line.value.trim()&&!p.lineUrl)return toast('請貼 LINE 官方帳號後台的個人／群組對話網址');if(km.value!==''&&p.km==='')return toast('請核對單程機車公里數格式');if(p.lineUrl&&records.some(r=>readProfile(r.f.profile).lineUrl===p.lineUrl))return toast('此 LINE 聊天室已屬另一家庭');saving=true;try{const n=fresh();n.name=name;n.contact={name:parent.value.trim(),phone:phone.value.trim(),address:address.value.trim()};n.profile=p;n.environment=environment.value.trim();n.groups={};for(const {type,...pet} of ps){n.groups[type]??=blanks();n.groups[type].pets.push({id:crypto.randomUUID(),...pet});}n.updatedAt=new Date().toISOString();const r={id:n.id,f:n,remote:null,rev:1,syncedRev:0};await persist(r);if(failures.has(r.id))return toast('本機保存失敗，請重試');records.push(r);dlg.close();archiveView=false;await openRecord(r.id);view='edit';render();schedule();}finally{saving=false;}},'primary'));dlg.showModal();
}
function profileDialog(f){if(!f)return newIntakeDialog();const body=crmEl('div'),dlg=crmDialog(f?'家庭基本資訊（內部）':'快速建立家庭',body),p=readProfile(f?.profile);const history=crmEl('div'),links=section('地標、LINE 與公里數（選填）',!!f),name=crmInput(body,'家庭名稱（必填）',f?.name||'','text'),parent=crmInput(body,'家長稱呼',f?.contact?.name||'','text'),phone=crmInput(body,'聯絡電話',f?.contact?.phone||'','tel'),address=crmInput(body,'服務地址',f?.contact?.address||'','text'),service=profileSelect(history,'服務狀態',Object.entries(serviceLabels),f?effectiveServiceState(p):'unserved'),exact=crmInput(history,'最早已知服務日期（有明確日期才填）',p.firstServiceDate,'date'),month=crmInput(history,'服務月份（日期未知時填）',p.firstServiceMonth,'month'),map=crmInput(links.body,'Google Maps 地標連結或座標',p.mapUrl,'text'),line=crmInput(links.body,'LINE 個人／群組對話網址',p.lineUrl,'url'),km=crmInput(links.body,'嘉義福容 VOCO 單程機車公里',p.km,'number','0.01'),referral=crmInput(body,'認識來源／推薦人',p.referral,'text'),destination=crmInput(links.body,'精準定位經緯度（選填）',p.routeDestination,'text');links.body.append(crmEl('p','精準座標優先，其次地標連結；只有兩項均未設定才使用中文地址。更換地標時請確認舊座標是否仍適用。','muted'));if(f)body.append(history);body.append(links.e);if(!f)body.prepend(crmEl('p','只填家庭名稱即可建立新客；其他已知資料選填，家訪時再補。','muted'));km.min='0';exact.max=taipeiDate();month.max=taipeiDate().slice(0,7);const updateService=()=>{const historical=hasHistoricalService({firstServiceDate:exact.value,firstServiceMonth:month.value});if(historical)service.value='served';service.disabled=historical;};exact.onchange=()=>{if(exact.value)month.value=exact.value.slice(0,7);updateService();};month.onchange=()=>{if(exact.value&&exact.value.slice(0,7)!==month.value)exact.value='';updateService();};updateService();body.append(crmEl('p','僅保存內部連結與基本資訊。','muted'));body.append(button(f?'保存家庭基本資訊':'建立家庭・開始填寫',async()=>{if(!name.value.trim())return toast('請輸入家庭名稱');const q=readProfile({...p,stage:f?p.stage:'unknown',serviceState:hasHistoricalService({firstServiceDate:exact.value,firstServiceMonth:month.value})?'served':service.value,firstServiceDate:exact.value,firstServiceMonth:month.value,firstServiceEvidence:month.value===p.firstServiceMonth&&exact.value===p.firstServiceDate?p.firstServiceEvidence:'主理人填寫',mapUrl:map.value.trim(),lineUrl:line.value.trim(),km:km.value,kmEvidence:km.value===p.km?p.kmEvidence:'主理人確認',referral:referral.value,routeDestination:destination.value});if(destination.value.trim()&&routeTarget({profile:{routeDestination:destination.value},contact:{}}).source!=='coordinate')return toast('請輸入有效的經緯度，例如 23.4,120.4');if(map.value.trim()&&!q.mapUrl)return toast('請核對 Google Maps 地標連結或座標格式');if(line.value.trim()&&!q.lineUrl)return toast('請貼 LINE 官方帳號後台的個人／群組對話網址');if(km.value!==''&&q.km==='')return toast('請核對單程機車公里數格式');if(exact.value&&(!validServiceDate(exact.value)||exact.value>taipeiDate()))return toast('請確認實際服務日期');if(month.value&&(!q.firstServiceMonth||month.value>taipeiDate().slice(0,7)))return toast('請確認實際服務月份，不可填未來月份');if(q.lineUrl&&records.some(r=>r.id!==f?.id&&readProfile(r.f.profile).lineUrl===q.lineUrl))return toast('此 LINE 聊天室已屬另一家庭，請核對');if(!f&&records.some(r=>r.f.name.trim()===name.value.trim()))return toast('已有同名家庭，請搜尋原檔');if(f){if(entry?.f!==f)return toast('家庭已切換');if(q.mapUrl!==p.mapUrl&&p.routeDestination&&q.routeDestination===p.routeDestination){if(!await confirmAction('更換地標定位？','舊的精準座標會優先於新地標。確認後清除舊座標，改用本次設定的地標；取消則保留表單供核對。','使用新地標'))return;if(entry?.f!==f)return toast('家庭已切換');q.routeDestination='';}snapshot();f.name=name.value.trim();if((f.contact.name||'')!==parent.value.trim())f.contact.name=parent.value.trim();if((f.contact.address||'')!==address.value.trim())f.contact.address=address.value.trim();if((f.contact.phone||'')!==phone.value.trim())f.contact.phone=phone.value.trim();f.profile=q;dirty();dlg.close();render();}else{const n=fresh();n.name=name.value.trim();n.updatedAt=new Date().toISOString();if(parent.value.trim())n.contact.name=parent.value.trim();if(address.value.trim())n.contact.address=address.value.trim();if(phone.value.trim())n.contact.phone=phone.value.trim();n.profile=q;const r={id:n.id,f:n,remote:null,rev:1,syncedRev:0};await persist(r);if(failures.has(r.id))return toast('本機保存失敗');records.push(r);dlg.close();if(archiveView)familyPage=0;archiveView=false;await openRecord(r.id);view='edit';render();schedule();}},'primary'));dlg.showModal();}
async function importProfiles(file){if(importingLegacy||photoBusy||draining||syncBusy||connecting||brandSyncActive)return toast('請先完成現有同步');importingLegacy=true;importError='';status();try{if(file.size>20*1024*1024)throw Error('檔案過大');await localChain;const safe=()=>ready()&&!draining&&!syncBusy&&!connecting&&!brandSyncActive&&!photoBusy&&!brandState.dirty&&records.every(r=>r.remote&&r.rev===r.syncedRev&&!failures.has(r.id)&&!pending.get(r.id));if(!safe())throw Error('請先全域同步並連接 Drive');const packet=JSON.parse(await file.text()),plan=prepareProfilePatch(packet,records.map(r=>r.f));const body=crmEl('div'),dlg=crmDialog('家庭工作站增量回填',body),items=crmEl('div','','sync-list'),selected=[];body.append(crmEl('p','一般欄位只補空白；首次服務日期精修僅在舊月份與證據吻合時更新，不覆蓋人工修改，不改預約、照護、正式報價。','muted'));for(const p of plan.accepted){const box=crmEl('div','','sync-item'),c=crmCheck(box,(p.new?'新增｜':'更新｜')+p.name,!p.new);selected.push([p,c]);box.append(crmEl('small',[p.patch.mapUrl?'地標':'',p.patch.lineUrl?'LINE':'',p.patch.km!==undefined?'公里 '+p.patch.km:'',p.refinement?((p.oldMonth||'未建檔')+' → '+p.patch.firstServiceDate):p.patch.firstServiceMonth||'',p.patch.serviceState||p.patch.firstServiceDate||p.patch.firstServiceMonth?serviceLabels[effectiveServiceState(p.patch)]:'',p.watch?'重點注意':'',...p.conflicts].filter(Boolean).join('・')));items.append(box);}for(const p of plan.skipped)items.append(crmEl('p',p.name+'：'+p.reason,'muted'));body.append(crmEl('strong','可更新／新增 '+plan.accepted.length+' 戶'),items);const apply=button('確認回填勾選家庭',async()=>{apply.disabled=true;try{await localChain;if(!safe())throw Error('資料狀態已改變，請重新預覽');const wanted=new Set(selected.filter(([,c])=>c.checked).map(([p])=>p.id)),latest=prepareProfilePatch(packet,records.map(r=>r.f));let n=0,fail=[];for(const p of latest.accepted.filter(p=>wanted.has(p.id))){const r=records.find(r=>r.id===p.id),f=applyProfilePatch(r?.f,p),next=r?{...structuredClone(r),f,rev:r.rev+1}:{id:f.id,f,remote:null,rev:1,syncedRev:0};f.updatedAt=new Date().toISOString();try{await db.put('families',next);if(r)Object.assign(r,next);else records.push(next);n++;}catch(e){fail.push(p.name+'：'+e.message);}}if(fail.length)importError=fail.join('\n');pdf=null;undo=[];dlg.close();render();toast('已回填 '+n+' 戶，請確認全域同步。'+(fail.length?' 部分保存失敗。':''));}catch(e){toast(e.message);apply.disabled=false;}},'primary');apply.disabled=!plan.accepted.length;body.append(apply);await new Promise(resolve=>{dlg.addEventListener('close',resolve,{once:true});dlg.showModal();});}catch(e){importError=String(e.message||e);toast('回填未完成：'+e.message);}finally{importingLegacy=false;$('profileFile').value='';schedule();status();}}
async function importLineHistory(file){
 if(importingLegacy||photoBusy||draining||syncBusy||connecting||brandSyncActive)return toast('請先完成現有同步，再匯入 LINE 歷史報價。');
 importingLegacy=true;importError='';status();
 try{
  if(file.size>20*1024*1024)throw Error('匯入檔過大');
  await localChain;
  const safe=()=>ready()&&!draining&&!syncBusy&&!connecting&&!brandSyncActive&&!photoBusy&&!brandState.dirty&&records.every(r=>r.remote&&r.rev===r.syncedRev&&!failures.has(r.id)&&!pending.get(r.id));
  if(!safe())throw Error('請先讓現有家庭全域同步完成，並保持 Google Drive 連線');
  const packet=JSON.parse(await file.text()),plan=prepareLineHistory(packet,records.map(r=>r.f));
  const body=crmEl('div'),dlg=crmDialog('LINE 歷史報價增量匯入',body);
  body.append(crmEl('p','只補充既有家庭的內部歷史來源與已確認的黑名單，不改預約、正式報價、家庭專屬價或照護資料。','muted'));
  const list=crmEl('div','','sync-list'),selected=[];
  for(const p of plan.accepted){const box=crmEl('div','','sync-item'),check=crmCheck(box,p.name+'｜'+p.add.length+' 則'+(p.black?'・設為黑名單':''),true);selected.push([p,check]);list.append(box);}
  for(const p of plan.skipped)list.append(crmEl('p',p.name+'：'+p.reason,'muted'));
  body.append(crmEl('strong','可更新 '+plan.accepted.length+' 戶・'+plan.accepted.reduce((n,p)=>n+p.add.length,0)+' 則來源'),list);
  const apply=button('確認匯入勾選家庭',async()=>{
   apply.disabled=true;try{
    await localChain;if(!safe())throw Error('資料狀態已變更，請完成同步後重新預覽');
    const wanted=new Set(selected.filter(([,c])=>c.checked).map(([p])=>p.id)),latest=prepareLineHistory(packet,records.map(r=>r.f));let count=0,entries=0,fail=[];
    for(const p of latest.accepted.filter(p=>wanted.has(p.id))){
     const r=records.find(r=>r.id===p.id),next={...structuredClone(r),f:applyLineHistory(r.f,p),rev:r.rev+1};next.f.updatedAt=new Date().toISOString();
     try{await db.put('families',next);Object.assign(r,next);count++;entries+=p.add.length;}catch(e){fail.push(p.name+'：'+String(e.message||e));}
    }
    if(fail.length)importError=fail.join('\n');pdf=null;undo=[];dlg.close();render();toast('已補入 '+count+' 戶、'+entries+' 則歷史來源。'+(fail.length?'部分失敗，請查看同步明細。':'請確認全域同步完成。'));
   }catch(e){toast(e.message);apply.disabled=false;}
  },'primary');apply.disabled=!plan.accepted.length;body.append(apply);
  await new Promise(resolve=>{dlg.addEventListener('close',resolve,{once:true});dlg.showModal();});
 }catch(e){importError=String(e.message||e);toast('歷史報價匯入未完成：'+e.message);}finally{importingLegacy=false;$('lineHistoryFile').value='';schedule();status();}
}

async function importLegacy(file){
 if(importingLegacy||photoBusy)return toast('目前有其他資料正在處理，請稍後再操作。');
 importingLegacy=true;importError='';status();
 try{
  if(file.size>20*1024*1024)throw Error('匯入檔太大，請分批處理');
  if(!ready())throw Error('請先連接 Google Drive 並完成雲端家庭載入，避免重複匯入');
  await localChain;
  const packet=JSON.parse(await file.text());
  let plan=prepareLegacyBatch(packet,records.map(r=>r.f));
  const dlg=document.createElement('dialog');dlg.className='crm-modal';
  const title=document.createElement('h2');title.textContent='舊客批次匯入預覽';
  const desc=document.createElement('p');desc.textContent='可新增 '+plan.accepted.length+' 戶，略過 '+plan.skipped.length+' 戶。只新增、不覆蓋；全部標記舊資料待複核。';
  dlg.append(desc);
  const details=document.createElement('div');details.className='legacy-preview';
  for(const f of plan.accepted){const p=document.createElement('p');p.textContent='新增｜'+f.name;details.append(p);}
  for(const s of plan.skipped){const p=document.createElement('p');p.textContent='略過｜'+s.name+'：'+s.reason;details.append(p);}
  dlg.append(details);
  const actions=document.createElement('div');actions.className='row';
  const proceed=button('確認匯入 '+plan.accepted.length+' 戶',()=>dlg.close('yes'),'primary');proceed.disabled=!plan.accepted.length;
  const cancel=button('取消',()=>dlg.close('no'));actions.append(cancel,proceed);dlg.prepend(dialogCloseHeader(dlg,title,cancel));dlg.append(actions);document.body.append(dlg);
  const answer=await new Promise(resolve=>{dlg.addEventListener('close',()=>resolve(dlg.returnValue==='yes'),{once:true});dlg.showModal();});dlg.remove();
  if(!answer)return;
  if(!ready())throw Error('雲端連線已失效，請重新連接後再匯入');
  plan=prepareLegacyBatch(packet,records.map(r=>r.f));
  let count=0;const failed=[];
  for(const f of plan.accepted){
   const r={id:f.id,f,remote:null,rev:1,syncedRev:0};
   try{await db.put('families',r);records.push(r);count++;}catch(e){failed.push(f.name+'：'+String(e.message||e));}status();
  }
  if(failed.length)importError=failed.join('\n');list();schedule();
  toast('已新增 '+count+' 戶本機家庭草稿，略過 '+plan.skipped.length+' 戶；將沿用既有 Drive 同步流程。'+(failed.length?'\n未保存：'+failed.join('、'):'')+'\n請確認同步完成後再進行跨瀏覽器驗收。');
 }catch(e){importError=String(e.message||e);toast('匯入未完成：'+e.message);}finally{importingLegacy=false;$('legacyImportFile').value='';status();}
}
async function backup(){if(!entry)return;try{await localChain;const f=structuredClone(entry.f),originals={};for(const p of f.photos)originals[p.id]=await dataURL(await photoBlob(p));download(new Blob([JSON.stringify({format:'lili-homecare-backup',version:2,family:f,originals,brand})],{type:'application/json'}),(f.name||'家庭')+'_完整內部備份.json');toast('完整備份已交給瀏覽器下載，內含原始照片，請勿傳給家長。');}catch(e){toast('備份未完成：'+e.message);}}
async function restore(file){try{const b=JSON.parse(await file.text());if(b.format!=='lili-homecare-backup'||![1,2].includes(b.version)||!b.originals)throw Error('不是完整備份');const f=b.version===2?normalize(b.family):migrate(b.family,legacyText(b.family));const staged=[];for(const p of f.photos){const data=b.originals[p.id];if(typeof data!=='string'||!data.startsWith('data:'+p.mime+';base64,'))throw Error('照片原檔缺漏：'+p.name);const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));if(bytes.length!==p.size)throw Error('照片原檔大小不符');const newId=crypto.randomUUID();staged.push([newId,new Blob([bytes],{type:p.mime})]);p.id=newId;delete p.driveId;}if(!await confirmAction('還原成獨立家庭副本？','會保留現有資料，不會覆蓋同名家庭。','確認還原'))return;for(const[id,blob]of staged)await db.put('photos',blob,id);f.id=crypto.randomUUID();f.name+='（還原副本）';const r={id:f.id,f,remote:null,rev:1,syncedRev:0};records.push(r);await persist(r);if($('appMenu').open)$('appMenu').close();await openRecord(r.id);if(b.brand&&['service','promise','contact'].every(k=>typeof b.brand[k]==='string')&&await confirmAction('也還原共用品牌設定？','這會更新本機及後續同步的全家庭共用設定。','還原品牌設定')){brand=readBrand({service:b.brand.service,promise:b.brand.promise,contact:b.brand.contact,rates:b.brand.rates||brandDefaults.rates});brandState.dirty=true;await db.put('settings',brandState,'brandSync');await db.put('settings',brand,'brand');}schedule();toast('已還原為原瀏覽器草稿，請確認內容後同步 Drive。');}catch(e){toast('還原失敗：'+e.message);}finally{$('restoreFile').value='';}}

async function returnDirectory({archive=archiveView,preserveOrigins=false}={}){
 if(photoBusy){toast('照片正在保存，請稍候。');return;}
 await localChain;
 if(entry&&failures.has(entry.id)){toast('目前家庭本機儲存失敗，請先下載備份。');return;}
 if(!preserveOrigins)navForgetOrigins();
 if(archiveView!==archive){familyPage=0;delete familyFilters.booking;}archiveView=archive;$('archive').textContent=archiveView?'返回家庭檔案':'已刪除家庭';
 entry=null;undo=[];pdf=null;view='service';
 try{await db.put('settings','','lastFamily');}catch(e){toast('未能保存上次瀏覽位置：'+e.message);}
 render();
}


async function cleanupCareData(mode){
 if(importingLegacy||draining||syncBusy||photoBusy||connecting||brandSyncActive)return toast('請等目前作業完成');
 importingLegacy=true;status();
 try{
  await localChain;
  const compute=f=>{if(mode==='flags'){const r=clearCareFlags(f);return {copy:r.copy,count:r.count,review:0};}if(mode==='supplies')return tidyLegacySupplies(f);if(mode==='dedupe')return dedupeLegacySupplies(f);const r=relocateLegacyHospital(f);return {copy:r.copy,count:r.moved,review:r.review};};
  const plan=records.filter(r=>mode==='flags'||!r.f.archived).map(r=>({r,f:r.f,rev:r.rev,result:compute(r.f)}));
  const count=plan.reduce((n,x)=>n+x.result.count,0),review=plan.filter(x=>x.result.review);
  const body=crmEl('div'),dlg=crmDialog(mode==='flags'?'清除全域小卡旗標':mode==='supplies'?'整理備品位置與菜瓜布':mode==='dedupe'?'整理重複備品位置':'整理舊家訪醫院',body);
  body.append(crmEl('p',mode==='flags'?'全部家庭目前的旗標（含已刪除家庭）都改為不加入小卡。文字、時效、待確認狀態及已產生的歷史小卡不變。':mode==='supplies'?'只補入原備註中明確的備品位置，保留原文與時效，不覆蓋已有欄位。將已記載有菜瓜布但使用方式待確認的項目改為寵物專用，共用或否定例外保留。':mode==='dedupe'?'只有已在備品位置欄完整保留且有效期限一致的獨立重複文字才移除；保留原問卷、其他交代、旗標及歷史。':'只搬移原問卷「指定救援醫院」與舊其他任務完全相符的資料，保留完整原文，搬移後仍待你確認。','muted'));
  body.append(crmEl('strong','預計 '+plan.filter(x=>x.result.count).length+' 戶，'+count+' 項'));
  if(mode==='dedupe')for(const x of plan.filter(x=>x.result.count)){const s=section(x.f.name+'｜'+x.result.count+' 項',false);for(const c of x.result.changes)s.body.append(crmEl('p',(c.kind==='cat'?'喵寶':'犬寶')+'・'+titles[c.type]+'：移除重複行「'+c.removed+'」；保留備品位置「'+c.kept+'」'));body.append(s.e);}if(review.length){const s=section('有差異，未自動修正（'+review.length+' 戶）',false);for(const x of review)s.body.append(crmEl('p',x.f.name));body.append(s.e);}
  const cancel=dlg.querySelector(':scope > button:last-child');
  const apply=button(mode==='flags'?'確認清除全部旗標':mode==='supplies'?'確認整理備品與菜瓜布':mode==='dedupe'?'確認清理重複行':'確認搬移醫院',async()=>{
   if(apply.disabled)return;if(!ready()||draining||syncBusy||connecting||photoBusy||brandSyncActive)return toast('請先連線 Drive 並完成同步。');
   apply.disabled=true;cancel.disabled=true;
   try{
    await localChain;let saved=0,skip=0;
    for(const x of plan){
     if(!x.result.count)continue;const r=x.r;
     if(!records.includes(r)||r.f!==x.f||r.rev!==x.rev||!r.remote||r.rev!==r.syncedRev||pending.get(r.id)||failures.has(r.id)||blocked.has(r.id)){skip++;continue;}
     const result=compute(r.f);if(!result.count)continue;
     result.copy.updatedAt=new Date().toISOString();const next={...r,f:result.copy,rev:r.rev+1};
     if(!await db.replaceUnchanged(r,next)){skip++;continue;}Object.assign(r,next);saved+=result.count;
    }
    dlg.close();undo=[];pdf=null;render();toast('已保存 '+saved+' 項，略過 '+skip+' 戶；請核對同步狀態。'+(review.length?' 另有 '+review.length+' 戶待核對。':''));
   }catch(e){toast('未全部完成，可重新開啟檢查。'+e.message);}
   finally{apply.disabled=false;cancel.disabled=false;}
  },'primary');
  apply.disabled=!count;body.append(apply);dlg.addEventListener('cancel',e=>{if(cancel.disabled)e.preventDefault();});
  await new Promise(resolve=>{dlg.addEventListener('close',resolve,{once:true});dlg.showModal();});
 }catch(e){toast('無法完成預覽：'+e.message);}
 finally{importingLegacy=false;schedule();status();}
}
async function importCareFields(file){
 if(importingLegacy||syncBusy||draining||photoBusy||connecting)return toast('請等目前作業完成');
 importingLegacy=true;status();
 try{
  if(file.size>20*1024*1024)throw Error('修正檔過大');
  let packet=JSON.parse(await file.text());await localChain;
  let refinement=null;if(packet?.format==='lili-food-refinement'){refinement=prepareFoodRefinement(packet,records.map(r=>r.f));packet=refinement.packet;}
  const plan=inspectCarePatch(packet,records.map(r=>r.f));
  const body=crmEl('div'),dlg=crmDialog('逐戶預覽照護修正',body),choices=[];
  body.append(crmEl('p','勾選要採用的修正組。同組欄位一起搬移；任一舊值、旗標或家庭來源不符，就整組略過。'));if(refinement){const s=refinement.summary;body.append(crmEl('strong','飲食精修：可補 '+s.eligible+' 欄・已相同 '+s.unchanged+' 欄・略過 '+s.skipped+' 欄・可移除重複行 '+s.removed+' 行'));if(s.review.length){const d=section('略過原因（'+s.review.length+'）',false);for(const x of s.review)d.body.append(crmEl('p',x.name+'｜'+x.block+'｜'+x.reason));body.append(d.e);}}
  const bulk=crmEl('div','','row'),selectionCount=crmEl('small','','muted');
  const refreshSelection=()=>{const eligible=choices.filter(({set,c})=>set.result==='ready'&&!c.disabled),selected=eligible.filter(({c})=>c.checked).length;selectionCount.textContent='已勾選 '+selected+'／'+eligible.length+' 組可套用修正';};
  const setAll=value=>{for(const {set,c} of choices){if(set.result==='ready'&&!c.disabled)c.checked=value;}refreshSelection();};
  const selectAll=button('全選可套用',()=>setAll(true)),clearAll=button('取消全選',()=>setAll(false));
  bulk.append(selectAll,clearAll,selectionCount);body.append(bulk);
  for(const h of plan){
   const box=section(h.name,false);
   for(const set of h.sets){
    const label=set.label+(set.result==='done'?'（已匯入）':set.result==='conflict'?'（舊值或來源不符，略過）':'');
    const c=crmCheck(box.body,label,false);c.disabled=set.result!=='ready';choices.push({h,set,c});c.addEventListener('change',refreshSelection);
    for(const change of set.changes){
     if(change.before.value===change.after.value&&change.before.rows===change.after.rows)continue;
     const family=records.find(r=>r.id===h.id)?.f;
     const [sp,section,key]=change.path.split('/');
     const pet=family?.groups[sp]?.pets.find(x=>section==='pet:'+x.id);
     const label=pet?(pet.name+'・毛寶介紹'):[sp==='cat'?'喵寶':sp==='dog'?'犬寶':'家庭',titles[section]||section,fields[section]?.find(x=>x[0]===key)?.[1]||key].join('・');
     const p=crmEl('p',label+'\n原有　'+(change.before.value||'空白')+'\n改為　'+(change.after.value||'空白')+(change.before.rows!==change.after.rows?'\n修正後的提醒：'+(change.after.rows?JSON.parse(change.after.rows).map(r=>(r.closed?'已結束':r.temp?'限本期':'長期')+(r.flag?'・列入小卡':'')+' '+r.text).join('\n'):'依欄位預設'):''));p.style.whiteSpace='pre-wrap';box.body.append(p);
    }
   }
   body.append(box.e);
  }
  const cancel=dlg.querySelector(':scope > button:last-child');
  dlg.addEventListener('cancel',e=>{if(apply.disabled)e.preventDefault();});
  const apply=button('套用勾選的照護修正',async()=>{
   if(!ready())return toast('請先連接 Google Drive，再套用修正。');
   apply.disabled=true;cancel.disabled=true;
   try{
    if(!ready()||draining||syncBusy||connecting||photoBusy)throw Error('請連接 Drive 並等目前同步完成，再套用。');
    await localChain;let saved=0,skipped=0;
    for(const h of plan){
     const ids=new Set(choices.filter(x=>x.h===h&&x.c.checked).map(x=>x.set.id));
     if(!ids.size)continue;
     const r=records.find(x=>x.id===h.id);
     if(!r?.remote||r.rev!==r.syncedRev||pending.get(h.id)||failures.has(h.id)){skipped+=ids.size;continue;}
     const {copy,count}=applyCarePatch({...packet,families:packet.families.filter(x=>x.id===h.id)},r.f,ids);
     skipped+=ids.size-count;if(!count)continue;
     copy.updatedAt=new Date().toISOString();const next={...r,f:copy,rev:r.rev+1};
     if(!await db.replaceUnchanged(r,next)){skipped+=count;continue;}
     Object.assign(r,next);saved+=count;
    }
    dlg.close();undo=[];pdf=null;render();toast('已存本機 '+saved+' 組，略過 '+skipped+' 組。請核對同步狀態。');
   }catch{toast('本次未全部套用。已保存的組別會在下次預覽標為已匯入。');}finally{apply.disabled=false;cancel.disabled=false;}
  },'primary');
  refreshSelection();body.append(apply);await new Promise(resolve=>{dlg.addEventListener('close',resolve,{once:true});dlg.showModal();});
 }catch{toast('無法預覽修正檔，請確認格式及家庭來源。');}finally{importingLegacy=false;$('carePatchFile').value='';schedule();status();}
}


async function importLineBookings(file){
 if(importingLegacy||syncBusy||draining||photoBusy||connecting||brandSyncActive)return toast('請先完成現有同步');
 importingLegacy=true;status();
 try{
  if(file.size>5*1024*1024)throw Error('預約匯入檔過大');
  const packet=JSON.parse(await file.text());await localChain;
  const manual={},body=crmEl('div'),dlg=crmDialog('LINE 預約增量匯入',body);
  const plan=inspectLineReservations(packet,records.map(r=>r.f),manual);
  const summary=crmEl('strong'),items=crmEl('div','','sync-list'),feedback=crmEl('p','','muted');
  body.append(crmEl('p','已確認日期先保留。資料完整且沒有本次預約的單一週期會直接建立預約；其他週期保留在家庭的LINE預約區。既有預約與報價不覆蓋，未確認分鐘／時間不自行填入。','muted'),summary,items,feedback);
  const available=records.filter(x=>!x.f.archived&&x.f.clientRisk?.status!=='blacklist').sort((a,b)=>a.f.name.localeCompare(b.f.name,'zh-Hant-TW'));
  const rows=new Map();
  for(const p of plan){
   const box=section(p.r.familyName+'｜'+p.r.days[0].date+(p.r.days.length>1?'～'+p.r.days.at(-1).date:''),false);
   const state=crmEl('p','','muted');box.body.append(state);
   if(p.result==='unmatched'){
    const select=profileSelect(box.body,'對應既有家庭（可略過）',[['','尚未對應'],...available.map(x=>[x.id,x.f.name||'未命名家庭'])],'');
    select.onchange=()=>{if(select.value)manual[p.r.id]=select.value;else delete manual[p.r.id];refresh();};
   }
   const detail=crmEl('p',reservationLines(p.r).join('\n'));detail.style.whiteSpace='pre-wrap';box.body.append(detail,crmEl('p',p.r.notes,'muted'));
   rows.set(p.r.id,{box,state});items.append(box.e);
  }
  const cancel=dlg.querySelector(':scope > button:last-child');let busy=false;
  const safe=()=>ready()&&!draining&&!syncBusy&&!connecting&&!photoBusy&&!brandSyncActive;
  const refresh=()=>{
   const latest=inspectLineReservations(packet,records.map(r=>r.f),manual);
   let count=0;for(const p of latest){const row=rows.get(p.r.id);const status=p.result==='ready'?'可匯入：'+p.f.name:p.result==='done'?'已匯入，不重複':p.result==='conflict'?p.reason:'未對應家庭，略過';row.state.textContent=status;if(p.result==='ready')count++;}
   summary.textContent='可匯入 '+count+'／'+latest.length+' 個週期';apply.disabled=busy||!count;apply.textContent='一鍵匯入 '+count+' 個已確認週期';
   return latest;
  };
  const apply=button('一鍵匯入',async()=>{
   if(busy)return;if(!safe())return toast('請先連接 Drive 並完成同步。');
   busy=true;apply.disabled=true;cancel.disabled=true;
   try{
    await localChain;if(!safe())throw Error('同步狀態已變動');
    const latest=inspectLineReservations(packet,records.map(r=>r.f),manual),byFamily=new Map();
    for(const p of latest.filter(p=>p.result==='ready')){const rs=byFamily.get(p.f.id)||[];rs.push(p.r);byFamily.set(p.f.id,rs);}
    let count=0,adopted=0,skipped=0;
    for(const [id,rs] of byFamily){const r=records.find(x=>x.id===id);
     if(!r?.remote||r.rev!==r.syncedRev||pending.get(id)||failures.has(id)){skipped+=rs.length;continue;}
     const {next,adopted:n}=applyLineReservations(r.f,rs);next.updatedAt=new Date().toISOString();const replacement={...r,f:next,rev:r.rev+1};
     if(!await db.replaceUnchanged(r,replacement)){skipped+=rs.length;continue;}
     Object.assign(r,replacement);count+=rs.length;adopted+=n;
    }
    dlg.close();undo=[];pdf=null;render();toast('已存 '+count+' 個週期（直接建立 '+adopted+'、保留 '+(count-adopted)+'），略過 '+(latest.length-count)+'。請核對同步狀態。');
   }catch(e){feedback.textContent='匯入未完整完成：'+e.message+'；已保存的週期下次不重複。';}
   finally{busy=false;cancel.disabled=false;refresh();}
  },'primary');
  dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});body.append(apply);refresh();
  await new Promise(resolve=>{dlg.addEventListener('close',resolve,{once:true});dlg.showModal();});
 }catch(e){toast('無法匯入LINE預約：'+e.message);}
 finally{importingLegacy=false;$('lineBookingFile').value='';schedule();status();}
}
function standaloneBookingPanel(f){const box=crmEl('div','','panel');box.dataset.warningAnchor='reservation';box.append(heading('預約安排'),crmEl('p','家訪前也能先記日期、時段或預估服務時間，未確認資料可留空；不會自動報價。','muted'),bookingEditor(f.booking,f.groups));return box;}
function lineReservationPanel(f){
 const box=crmEl('div','','panel'),all=readLineReservations(f);box.dataset.warningAnchor='reservation-source';
 if(!all.length)return null;
 box.append(heading('預約來源紀錄／待補方案'),crmEl('p','待補方案尚未成為正式預約；已採用是當時的來源紀錄，日期以「已建立的預約」為準。','muted'));
 for(const r of all){const adopted=r.state==='adopted',sectionBox=section(r.days[0].date+(r.days.length>1?'～'+r.days.at(-1).date:'')+'｜'+(adopted?'已採用・來源紀錄':isManualReservation(r)?'日期已記錄・待補方案':'已確認・待採用'),!adopted);
 const detail=crmEl('p',reservationLines(r).join('\n'));detail.style.whiteSpace='pre-wrap';sectionBox.body.append(detail,crmEl('p',r.notes,'muted'));
 if(r.quotedTotal!==null)sectionBox.body.append(crmEl('p','LINE 記載金額 '+money(r.quotedTotal)+'（未自動成為正式報價）','muted'));
 if(adopted){const active=bookingSegments(f.booking),missing=r.days.filter(d=>!active.some(s=>s.a<=d.date&&d.date<=s.b));if(missing.length)sectionBox.body.append(crmEl('p','其中 '+missing.length+' 天不在目前正式預約內；僅保留來源紀錄，不計入本期收款。','muted'));}
 else{
  let plan=null,reason='';try{plan=planRecordedReservation(f,r);reason=plan.reason;}catch(e){reason=e.message;}
  if(plan?.segments)sectionBox.body.append(button('採用為正式預約',()=>{
   if(entry?.f!==f)return toast('家庭已切換');
   try{const current=planRecordedReservation(f,r);if(!current.segments)return toast(current.reason);snapshot();const result=saveRecordedReservation(f,r);if(!result.adopted)return toast(result.reason);dirty();render();toast('已追加本期正式預約，其他預約與報價不變');}
   catch(e){toast(e.message);}
  },'primary'));
  else if(reason)sectionBox.body.append(crmEl('p','尚未採用：'+reason,'issue'));
  sectionBox.body.append(button('編輯預約・保存目前資料',()=>editLineReservation(f,r),plan?.segments?'':'primary'));
 }
 sectionBox.body.append(button(adopted?'移除這筆來源紀錄':'移除此筆待補預約',async()=>{const owner=entry,revision=owner?.rev;if(!await confirmAction(adopted?'移除這筆來源紀錄？':'移除這筆待補預約？',adopted?'只移除這筆來源紀錄；上方正式預約、報價及歷史紀錄不變。':'只移除此筆待補日期及需求；其他正式預約與報價不變。','移除'))return;if(entry!==owner||owner?.f!==f||owner.rev!==revision)return toast('家庭或預約已變動，請重新開啟');try{snapshot();removeRecordedReservation(f,r.id);dirty();render();toast('已移除紀錄，正式預約與報價未變動');}catch(e){toast(e.message);}},'clear'));
 box.append(sectionBox.e);}
 return box;
}
function editLineReservation(f,r){
 if(entry?.f!==f)return toast('家庭已切換');
 bookingEditor(f.booking,f.groups,{f,r});
}

function batchKmDialog(){
 const body=crmEl('div','','batch-km'),dlg=crmDialog('批次更新公里數',body),listBox=crmEl('div','','batch-km-list'),hint=crmEl('p','固定起點：嘉義福容 VOCO｜單程機車距離。空白不會清除原有紀錄，只更新有填寫且不同的數字。','muted');
 const items=records.filter(r=>!r.f.archived&&r.f.name.trim()).map(r=>({id:r.id,name:r.f.name,parent:r.f.contact?.name||'',before:readProfile(r.f.profile).km,value:readProfile(r.f.profile).km})).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'));
 const draftKey='lili-batch-km-draft-v1';let draftAvailable=true,restored=0;try{const draft=JSON.parse(localStorage.getItem(draftKey)||'[]');if(Array.isArray(draft))for(const x of items){const v=draft.find(y=>y?.id===x.id&&typeof y.value==='string'&&typeof y.before==='string');if(v&&v.value!==x.before){x.before=v.before;x.value=v.value;restored++;}}}catch{draftAvailable=false;}
 function saveDraft(){try{const edits=items.filter(x=>x.value!==x.before&&x.value.trim()!=='').map(({id,before,value})=>({id,before,value}));if(edits.length)localStorage.setItem(draftKey,JSON.stringify(edits));else localStorage.removeItem(draftKey);draftAvailable=true;}catch{draftAvailable=false;}}
 const tools=crmEl('div','','batch-km-tools'),search=crmEl('input'),filter=crmEl('select');search.placeholder='搜尋家庭／家長';search.setAttribute('aria-label','搜尋家庭／家長');for(const [v,t] of [['all','全部家庭'],['missing','缺少公里數'],['edited','本次修改']]){const o=crmEl('option',t);o.value=v;filter.append(o);}filter.setAttribute('aria-label','公里數篩選');tools.append(search,filter);
 const summary=crmEl('p','','muted'),pasteBox=section('貼上查詢結果（選用）',false),paste=crmEl('textarea');paste.placeholder='每行：完整家庭名稱 空格 公里數\n例如：範例家庭 7.2';pasteBox.body.append(paste);
 let busy=false;const errorsBox=crmEl('p','','sync-error'),draftNote=crmEl('small','','muted');
 function preview(){return planBatchKm(records.map(r=>r.f),items);}
 function update(){const p=preview();summary.textContent='共 '+items.length+' 戶｜原先缺少 '+items.filter(x=>x.before==='').length+' 戶｜本次修改 '+p.changes.length+' 戶'+(p.errors.length?'｜'+p.errors.length+' 項需修正':'');errorsBox.textContent=p.errors.join('；');draftNote.textContent=draftAvailable?'草稿暫存在本機瀏覽器'+(restored?'｜已恢復 '+restored+' 筆':''):'本機草稿暫存不可用，請勿關閉或重新整理';save.disabled=busy||!p.changes.length||!!p.errors.length;}
 function draw(){listBox.replaceChildren();const q=search.value.trim().toLowerCase();for(const x of items){if(q&&!(x.name+' '+x.parent).toLowerCase().includes(q)||filter.value==='missing'&&x.before!==''||filter.value==='edited'&&(x.value.trim()===''||x.value===x.before))continue;const row=crmEl('div','','batch-km-row'),left=crmEl('div','','batch-km-name');left.append(crmEl('strong',x.name),crmEl('small',(items.filter(y=>y.name===x.name).length>1&&x.parent?x.parent+'｜':'')+(x.before===''?'原先未填':'原有 '+x.before+' km'),'muted'));const input=crmEl('input');input.type='text';input.inputMode='decimal';input.value=x.value;input.placeholder='—';input.setAttribute('aria-label',x.name+' 單程公里數');input.addEventListener('input',()=>{x.value=input.value;saveDraft();update();});const field=crmEl('div','','batch-km-value');field.append(input,crmEl('span','km'));row.append(left,field);listBox.append(row);}if(!listBox.children.length)listBox.append(crmEl('p','沒有符合的家庭。','muted'));update();}
 const pasteButton=button('帶入清單（不立即儲存）',()=>{const next=[],errors=[],seen=new Set();for(const line of paste.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){const hit=line.match(/^(.+?)[\s：:，,=]+((?:\d+(?:\.\d{1,2})?|\.\d{1,2}))(?:\s*(?:km|公里))?$/i);if(!hit){errors.push('無法辨識：'+line);continue;}const matches=items.filter(x=>x.name===hit[1].trim());if(matches.length!==1||seen.has(matches[0]?.id)){errors.push('找不到唯一家庭或重複：'+hit[1]);continue;}if(Number(hit[2])>1000){errors.push('公里數超出範圍：'+hit[1]);continue;}seen.add(matches[0].id);next.push([matches[0],hit[2]]);}if(errors.length)return toast(errors.join('；'));for(const [x,v] of next)x.value=v;saveDraft();draw();toast('已帶入 '+next.length+' 戶，請核對後一次儲存');});pasteBox.body.append(pasteButton);
 const save=button('一次儲存修改',async()=>{if(busy)return;const p=preview();if(p.errors.length)return toast(p.errors.join('；'));if(!p.changes.length)return;const details=p.changes.map(c=>c.name+'：'+(c.before||'未填')+' → '+c.after+' km').join('\n');if(!await confirmAction('確認更新 '+p.changes.length+' 戶公里數？',details,'儲存'))return;if(importingLegacy||draining||syncBusy||connecting||brandSyncActive||photoBusy)return toast('請先等目前同步或操作完成，再按一次儲存；已填數值保留。');busy=true;importingLegacy=true;clearTimeout(syncTimer);update();status();try{await localChain;const latest=preview();if(latest.errors.length||JSON.stringify(latest.changes)!==JSON.stringify(p.changes))throw Error('家庭資料已變更，請重新確認');const pairs=latest.changes.map(c=>{const r=records.find(x=>x.id===c.id);if(!r||pending.get(r.id)||failures.has(r.id)||blocked.has(r.id))throw Error(c.name+'：有待處理的保存或同步問題');const previous=structuredClone(r),next=structuredClone(r);next.f.profile={...(next.f.profile||{}),km:c.after,kmEvidence:'主理人批次確認｜嘉義福容 VOCO 單程機車'};next.f.updatedAt=new Date().toISOString();next.rev=(next.rev||0)+1;return {previous,next,r};});if(!await db.replaceBatchUnchanged(pairs))throw Error('有家庭在另一個視窗被修改；本次未寫入任何公里數，請重新開啟工作台');for(const {r,next} of pairs)Object.assign(r,next);try{localStorage.removeItem(draftKey);}catch{}pdf=null;undo=[];dlg.close();render();toast('已一次保存 '+pairs.length+' 戶公里數至本機'+(ready()?'，將依正常流程同步 Drive。':'；連接 Drive 後同步。'));}catch(e){toast(e.message);}finally{busy=false;importingLegacy=false;schedule();if(dlg.open)update();}},'primary');
 const discard=button('清除本次草稿',async()=>{if(busy||!await confirmAction('清除公里數草稿？','只清除本次尚未儲存的輸入，不改動已保存家庭。','清除'))return;for(const x of items){const r=records.find(y=>y.id===x.id);x.before=readProfile(r?.f.profile).km;x.value=x.before;}restored=0;saveDraft();draw();});body.append(hint,tools,summary,draftNote,errorsBox,pasteBox.e,listBox,save,discard);search.addEventListener('input',draw);filter.onchange=draw;dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});draw();dlg.showModal();
}

function wireMenu(){
 const feedbackSelect=$('pickerFeedbackMode'),volumeSlider=$('pickerFeedbackVolume'),volumeLabel=$('pickerFeedbackVolumeValue');
 volumeSlider.min=String(feedbackVolume.min);volumeSlider.max=String(feedbackVolume.max);volumeSlider.step=String(feedbackVolume.step);
 const syncFeedbackVolume=()=>{volumeSlider.value=String(pickerFeedback.volume);volumeLabel.textContent=pickerFeedback.volume+'%';volumeSlider.setAttribute('aria-valuetext',pickerFeedback.volume+'%');volumeSlider.disabled=!['both','sound'].includes(pickerFeedback.mode);};
 feedbackSelect.value=pickerFeedback.mode;syncFeedbackVolume();
 volumeSlider.addEventListener('input',()=>{pickerFeedback.setVolume(volumeSlider.value);syncFeedbackVolume();});
 feedbackSelect.addEventListener('change',()=>{pickerFeedback.setMode(feedbackSelect.value);syncFeedbackVolume();pickerFeedback.unlock();});
 $('pickerFeedbackPreview').onclick=()=>{pickerFeedback.unlock();pickerFeedback.tick();};
 $('clearCareFlags').onclick=()=>cleanupCareData('flags');$('relocateHospital').onclick=()=>cleanupCareData('hospital');$('tidySupplies').onclick=()=>cleanupCareData('supplies');$('dedupeSupplies').onclick=()=>cleanupCareData('dedupe');
 $('lineBookingImport').onclick=()=>$('lineBookingFile').click();$('lineBookingFile').onchange=e=>{if(e.target.files[0])importLineBookings(e.target.files[0]);};
 $('carePatchImport').onclick=()=>$('carePatchFile').click();$('carePatchFile').onchange=e=>{if(e.target.files[0])importCareFields(e.target.files[0]);};
 const menu=$('appMenu');
 navLayer(menu,()=>{const d=$('advancedMaintenance');if(!d.open)return false;d.open=false;return true;});
 $('menuOpen').onclick=()=>{if(!menu.open){$('advancedMaintenance').open=false;menu.showModal();}};
 $('menuClose').onclick=()=>menu.close();
 // Close the navigation dialog before existing action handlers open their own dialogs/file pickers.
 const keepMenu=new Set(['driveSetup','menuQuote','menuIncome','menuRoute','menuCalendarAudit','batchKm','brandEdit','rateEdit','archive','restore','legacyImport','lineHistoryImport','carePatchImport','relocateHospital','tidySupplies','dedupeSupplies','clearCareFlags','lineBookingImport','profileImport']);
 menu.addEventListener('click',e=>{const b=e.target.closest('.menu-items button');if(b&&menu.open&&!keepMenu.has(b.id))menu.close();},true);
 $('menuDirectory').onclick=()=>returnDirectory({archive:false});$('driveSetup').onclick=openDriveSetup;
 $('menuQuote').onclick=()=>quickInquiry();$('menuIncome').onclick=$('incomeReview').onclick=()=>incomeReviewDialog();$('batchKm').onclick=()=>batchKmDialog();$('menuRoute').onclick=$('dailyRoute').onclick=()=>dailyRouteDialog();$('menuCalendarAudit').onclick=$('calendarAudit').onclick=()=>calendarAuditDialog();
}

initNavigation();wireStaticCloseHeaders();wireMenu();wireFamilyPages();$('familyPrev').onclick=()=>turnFamilyPage(-1);$('familyNext').onclick=()=>turnFamilyPage(1);$('syncIndicator').onclick=openSyncDetail;$('quickQuote').onclick=()=>quickInquiry();$('new').onclick=()=>profileDialog(null);$('filterFamilies').onclick=filterDialog;$('clearFamilyFilters').onclick=()=>{familyFilters=defaultFamilyFilters();list();};$('upcomingFamilies').onclick=()=>{const current=familyFilters.booking;const only=Array.isArray(current)?current.length===1&&current[0]==='upcoming':current==='upcoming';if(only)delete familyFilters.booking;else familyFilters.booking=['upcoming'];list();};$('profileImport').onclick=()=>$('profileFile').click();$('profileFile').onchange=e=>{if(e.target.files[0])importProfiles(e.target.files[0]);};$('demo').onclick=()=>newRecord(true);$('familySort').onchange=()=>{familySort=$('familySort').value;list();};wireFamilySearch();$('families').onclick=e=>{settleFamilyPage();const menu=e.target.closest('[data-risk-menu]');if(menu){e.stopPropagation();riskMenu(records.find(r=>r.id===menu.dataset.riskMenu));return;}const b=e.target.closest('[data-id]');if(b){if(photoBusy){toast('請等待照片保存完成');return;}if(!archiveView&&$('search').value.trim())saveRecentSearch(b.dataset.id);openRecord(b.dataset.id);}};$('cloud').onclick=connectDriveOneClick;$('closeSetup').onclick=()=>$('setup').close();$('connectSetup').onclick=()=>connect();$('lineHistoryImport').onclick=()=>$('lineHistoryFile').click();$('lineHistoryFile').onchange=e=>{if(e.target.files[0])importLineHistory(e.target.files[0]);};$('legacyImport').onclick=()=>$('legacyImportFile').click();$('legacyImportFile').onchange=e=>{if(e.target.files[0])importLegacy(e.target.files[0]);};$('restore').onclick=()=>$('restoreFile').click();$('restoreFile').onchange=e=>{if(e.target.files[0])restore(e.target.files[0]);};$('photoFiles').onchange=e=>addPhotos([...e.target.files]);$('closePhoto').onclick=()=>$('lightbox').close();$('lightbox').onclose=()=>{if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;$('fullPhoto').removeAttribute('src');};window.addEventListener('online',()=>{if(ready())schedule();else resumeConnection();status();});window.addEventListener('offline',status);window.addEventListener('beforeunload',e=>{if(localFailure||photoBusy||[...pending.values()].some(Boolean)||navOpenDialogs().some(d=>navProtectedDialog(d)&&navTouched.has(d))){e.preventDefault();e.returnValue='';}});list();const last=await db.get('settings','lastFamily');if(last&&records.some(r=>r.id===last&&!r.f.archived))await openRecord(last);else navSync();

$('archive').onclick=()=>{if(navOriginReady()&&!entry&&archiveView)return navRestoreOrigin();if($('appMenu').open&&!archiveView)return navEnterPage('archive',()=>returnDirectory({archive:true,preserveOrigins:true}));$('appMenu').close();return returnDirectory({archive:!archiveView});};
$('brandEdit').onclick=()=>{for(const key of Object.keys(brandDefaults))$(key).value=brand[key];$('brandStatus').textContent=brandState.error|| (brandState.dirty?'已存本機，等待雲端同步':brandState.remote?'已同步至 Drive':'此裝置的設定');$('brandDialog').showModal();};
$('brandClose').onclick=()=>$('brandDialog').close();
async function syncBrand(pull=false){
 brandSyncActive=true;status();try{
  const role='brand-v1',id='shared-brand';if(!brandState.remote||pull){
   const files=await drive.list("'"+drive.root+"' in parents and trashed=false and appProperties has {key='liliRole' and value='brand-v1'}");
   if(files.length>1)throw Error('品牌設定有多份，請先保留本機備份');
   if(files.length){const remote=await drive.load(files[0].id);
    if(!brandState.dirty){brand=readBrand(remote.data.settings);await db.put('settings',brand,'brand');pdf=null;}
    else if(remote.base!==brandState.remote?.base&&remote.base!==brandState.attemptBase&&remote.base!==await digest({id,name:'共用品牌設定',settings:brand}))throw Error('品牌設定有其他裝置的修改，兩邊內容均已保留');
    brandState.remote={id:files[0].id,version:remote.version,base:remote.base};if(!brandState.dirty)delete brandState.attemptBase;
   }
  }
  if(brandState.dirty){const savedBrand=structuredClone(brand),data={id,name:'共用品牌設定',settings:savedBrand};
   if(!brandState.reservedId){brandState.reservedId=await drive.reserve();await db.put('settings',brandState,'brandSync');}
   const saved=await drive.save(data,brandState.remote,role,brandState.reservedId,brandState.attemptBase,true,async(observed,targetBase)=>{if(observed)brandState.remote=observed;brandState.attemptBase=targetBase;await db.put('settings',brandState,'brandSync');}),read=await drive.load(saved.id);
   if(read.base!==await digest(data))throw Error('品牌設定讀回不一致');
   brandState.remote={id:saved.id,base:read.base,version:read.version};delete brandState.attemptBase;brandState.dirty=JSON.stringify(savedBrand)!==JSON.stringify(brand);
  }
  brandState.error='';await db.put('settings',brandState,'brandSync');
 }catch(e){brandState.error=e.message;}
 brandSyncActive=false;$('brandEdit').title=brandState.error||'全家庭共用設定';status();
}
$('brandSave').onclick=async()=>{const next={...brand,...Object.fromEntries(['service','promise','contact'].map(k=>[k,$(k).value]))};try{brandState.dirty=true;await db.put('settings',brandState,'brandSync');await db.put('settings',next,'brand');brand=next;pdf=null;$('brandDialog').close();render();schedule();toast('品牌設定已存本機，連線後同步到保姆 Drive');}catch(e){toast('品牌設定未保存：'+e.message);}};
async function sessionMessage(type,value){
 try{if(!('serviceWorker' in navigator))return;const reg=await navigator.serviceWorker.ready,worker=reg.active;if(!worker)return;
 const channel=new MessageChannel();return await new Promise(resolve=>{const t=setTimeout(()=>resolve(null),800);channel.port1.onmessage=e=>{clearTimeout(t);resolve(e.data);};worker.postMessage({type,value},[channel.port2]);});}catch{return null;}
}
async function resumeConnection(){
 if(!navigator.onLine||ready()||connecting)return;
 const session=await recallGrant(db)||await sessionMessage('recall');
 if(session?.expires>Date.now()+5000&&navigator.onLine&&!connecting)await connect(session);
}
if('serviceWorker' in navigator){
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(ready())sessionMessage('remember',{token:drive.token,expires:drive.expires});
 });
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{reg.update().catch(()=>{});document.addEventListener('visibilitychange',()=>{if(!document.hidden){reg.update().catch(()=>{});if(ready())schedule();else resumeConnection();}else if(ready()&&!draining){clearTimeout(syncTimer);void drain();}});return resumeConnection();}).catch(()=>{});
}
setInterval(status,15000);status();

function bookingPeriodDialog(f,g){
 const owner=entry,revision=owner?.rev,body=crmEl('div','','care-structured-stack'),dlg=crmDialog('分開調整日期時段',body),selected=new Set(),periods=g.visits.map(v=>v.period||''),preview=crmEl('p','','muted');
 body.append(crmEl('p','只勾選需要不同時段的日期；方案、分鐘、其他日期與原有備註保留。','muted'));
 const dates=crmEl('div','','checks');for(const date of g.dates)dates.append(check(date,false,yes=>{if(yes)selected.add(date);else selected.delete(date);show();}));body.append(dates);
 g.visits.forEach((v,i)=>{const select=profileSelect(body,'第 '+(i+1)+' 趟偏好時段',reservationPeriods.map(x=>[x,x||'未指定／由保姆安排']),periods[i]);select.onchange=()=>{periods[i]=select.value;show();};if(v.arrivalAt||v.start&&v.end)body.append(crmEl('small','已安排抵達 '+(v.arrivalAt||v.start+'～'+v.end)+'；此處僅改偏好，原抵達時間保留。','muted'));});
 const save=button('儲存時段調整',async()=>{if(owner!==entry||owner.f!==f||owner.rev!==revision)return toast('家庭已變動，請重新開啟');try{const rs=changeBookingPeriods(bookingSegments(f.booking),g.indices,[...selected],periods);const q=savedQuote(f);if(q?.key===quoteKey(f)&&!await confirmAction('調整日期時段？','日期、服務分鐘與價格不會自動更動；已確認報價將保留原紀錄，但需重新核對。','確認調整'))return;if(owner!==entry||owner.f!==f||owner.rev!==revision)return toast('家庭已變動，請重新開啟');snapshot();f.booking.segments=rs.map(x=>JSON.stringify(x));bindPendingNotes(f);dirty();dlg.close();render();toast('已調整時段，日期與照護期限不變；如有既有報價請核對');}catch(e){toast(e.message);}},'primary');
 function show(){preview.textContent=selected.size?'本次調整 '+selected.size+' 天，其他 '+(g.dates.length-selected.size)+' 天維持原安排。':'請選取要調整的日期';save.disabled=!selected.size||periods.every((p,i)=>p===(g.visits[i].period||''));}body.append(preview,save);show();dlg.showModal();
}
function bookingEditor(b,groups,imported=null,calendar=null){
 const outer=document.createElement('div');const root=document.createElement('div');root.className='booking-editor';let selected=new Set(),edit=[];let month=new Date();month.setDate(1);const mixed=Boolean(groups.cat&&groups.dog);
 const services=mixed?[mixedPlan]:groups.dog?['生活照顧','照顧＋散步']:['生活照顧','陪伴專案'];
 const standardMinutes=s=>groups.cat?.pets.length||groups.dog?.pets.length?String(rate(groups.cat?.pets.length||0,groups.dog?.pets.length||0,s,currentRates())?.min??''):'';const blank=()=>({service:'',minutes:'',start:'',end:'',note:'',period:''});
 let visits=[];
 const owner=calendar?.record||entry,revision=owner?.rev,draft=calendar?structuredClone(calendar.draft):imported?structuredClone(imported.r):null;
 let importGroups=[],importIndex=0;
 if(draft){const map=new Map();for(const d of draft.days){const key=JSON.stringify([d.visits,d.existingCount||0,d.arrivalHints||null]);if(!map.has(key))map.set(key,{dates:[],existingCount:d.existingCount||0,arrivalHints:d.arrivalHints||[],visits:d.visits?d.visits.map(v=>({...v,minutes:v.minutes===null?'':String(v.minutes)})):[]});map.get(key).dates.push(d.date);}importGroups=[...map.values()];
  // Suggest a duration on first import only. A saved blank is an explicit pending decision.
  if(calendar||!draft.originalDays&&!isManualReservation(draft)){
   for(const group of importGroups)for(const visit of group.visits){
    if(visit.service&&!visit.minutes)visit.minutes=standardMinutes(visit.service);
   }
  }
 }
 const stash=()=>{if(draft){importGroups[importIndex]={...importGroups[importIndex],dates:[...selected].sort(),visits:structuredClone(visits)};}};
 const loadGroup=i=>{importIndex=i;const g=importGroups[i];selected=new Set(g.dates);visits=structuredClone(g.visits);const a=g.dates[0];if(a)month=new Date(Number(a.slice(0,4)),Number(a.slice(5,7))-1,1);};
 if(draft)loadGroup(0);
 const el=(tag,t,cl)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cl)n.className=cl;return n;};
 const line=()=>el('div','','row');
 const save=rs=>{snapshot();b.segments=rs.map(r=>JSON.stringify(r));if(rs.length){b.services=[...new Set(rs.flatMap(r=>r.visits.map(v=>v.service)))];}else if(!b.dates&&!b.times)b.services=[];bindPendingNotes(entry.f);dirty();if(modal.open)modal.close();render();};
 const wheel=(v,key,onRange)=>{const w=el('div','','booking-wheel');const val=v[key]||'';let h=val?Number(val.slice(0,2)):null,m=val?Number(val.slice(3)):null;const sync=()=>{v[key]=h===null||m===null?'':String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');if(v[key]){delete v.arrivalMode;if(v.arrivalAt){delete v.arrivalAt;onRange?.();}}};for(const [values,get,set,label] of [[Array.from({length:24},(_,i)=>i),()=>h,x=>{h=x;sync();},'小時'],[[0,15,30,45],()=>m,x=>{m=x;sync();},'分鐘']]){const sc=el('div','','booking-scroll');sc.setAttribute('aria-label',label);const choices=[null,...[...new Set([...values,...(get()===null?[]:[get()])])].sort((a,b)=>a-b)];const feedback=bindWheelFeedback(sc,pickerFeedback,Math.max(0,choices.indexOf(get())));for(const x of choices){const item=el('button',x===null?'—':String(x).padStart(2,'0'));item.type='button';item.onclick=()=>{const index=choices.indexOf(x);feedback.choose(index);sc.scrollTop=index*32;set(x);};sc.append(item);}w.append(sc);let timer;sc.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(()=>{set(choices[Math.max(0,Math.min(choices.length-1,Math.round(sc.scrollTop/32)))]);},100);});requestAnimationFrame(()=>{const index=Math.max(0,choices.indexOf(get()));feedback.reset(index);sc.scrollTop=index*32;});}return w;};
 const modal=crmDialog(calendar?'核對帶入｜'+owner.f.name:draft?'編輯已記錄預約':'新增／編輯預約',root);if(calendar)modal.classList.add('calendar-booking-dialog');const connectionPanel=calendar?.connectionPanel();function draw(){const top=modal.scrollTop,left=modal.scrollLeft;root.replaceChildren();root.append(el('p',calendar?'只補你選的日期及缺少的趟次。原有趟次保持不變；標題可辨識的整點／時分已預填；標題中的 🎀 代表陪伴專案（僅適用貓家庭）。方案切換會更新預設分鐘，仍可修改。區塊長度不推算服務時間或金額。':'日期可先記錄。趟次、方案、分鐘尚未確認均可留空；家訪資料不必先填完整。','muted'));if(draft){const options=line();importGroups.forEach((g,i)=>options.append(button((i+1)+'｜'+(g.dates[0]||'未選日期')+(g.dates.length>1?' 等 '+g.dates.length+' 天':'')+(calendar?'｜'+(g.visits.slice(g.existingCount).map(v=>v.arrivalAt||'抵達待確認').join('、')):''),()=>{stash();loadGroup(i);draw();},i===importIndex?'active':'')));root.append(options);const fill=line();for(const s of services)fill.append(button('未填方案套用 '+serviceName(s,groups),()=>{stash();for(const g of importGroups)for(const v of g.visits.slice(calendar?g.existingCount:0)){if(!v.service)v.service=s;if(!v.minutes)v.minutes=standardMinutes(v.service);}loadGroup(importIndex);draw();}));root.append(fill);}if(calendar){root.append(el('strong','這組日期：'+bookingDateLabel([...selected])),el('p','每日 '+visits.length+' 趟，其中 '+importGroups[importIndex].existingCount+' 趟已存在。','muted'));if(selected.size>1)root.append(button('分開設定每一天',()=>{stash();const g=importGroups[importIndex];importGroups.splice(importIndex,1,...g.dates.map(date=>({...structuredClone(g),dates:[date]})));loadGroup(importIndex);draw();}));}else{const nav=line();nav.append(button('‹',()=>{month.setMonth(month.getMonth()-1);draw();}),el('strong',month.getFullYear()+' 年 '+(month.getMonth()+1)+' 月'),button('›',()=>{month.setMonth(month.getMonth()+1);draw();}));root.append(nav);const cal=el('div','','booking-calendar');for(const d of ['日','一','二','三','四','五','六'])cal.append(el('small',d));for(let i=0;i<month.getDay();i++)cal.append(el('span'));for(let d=1;d<=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();d++){const iso=month.getFullYear()+'-'+String(month.getMonth()+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');const occupied=bookingSegments(b).some((r,i)=>!edit.includes(i)&&r.a<=iso&&r.b>=iso)||!!draft&&importGroups.some((g,i)=>i!==importIndex&&g.dates.includes(iso))||reservationDateConflict(owner.f,[iso],draft?.id||'',edit);const chosen=selected.has(iso);const cell=button(String(d),()=>{pickerFeedback.tick();if(selected.has(iso))selected.delete(iso);else selected.add(iso);draw();},chosen?'active booking-selected':occupied?'booking-occupied':'');cell.disabled=occupied&&!chosen;cell.setAttribute('aria-pressed',String(chosen));cell.setAttribute('aria-label',iso+(occupied?'，已有其他預約':chosen?'，已選取':''));cal.append(cell);}root.append(cal,el('p','逐日點選，可跨月複選；再點一次取消。灰色日期已安排其他方案。','muted'));if(selected.size){root.append(el('p','已選 '+selected.size+' 天｜'+bookingDateLabel([...selected]),'booking-selection'),button('清除選取日期',()=>{selected.clear();draw();}));}else root.append(el('p','尚未選擇日期','muted'));root.append(el('strong','每日出勤次數'));const counts=line();for(let n=1;n<=4;n++)counts.append(button(n+' 次',()=>{while(visits.length<n)visits.push(blank());visits=visits.slice(0,n);draw();},visits.length===n?'active':''));counts.append(button('趟次待確認',()=>{visits=[];draw();},!visits.length?'active':''));root.append(counts);}
 visits.forEach((v,i)=>{const card=el('div','','booking-visit');const top=line();top.append(el('strong','第 '+(i+1)+' 趟'));if(calendar&&i<importGroups[importIndex].existingCount){card.append(top,el('small','既有趟次・保留不變','muted'),el('div',[serviceName(v.service,groups),v.minutes+' 分鐘',v.period,v.arrivalAt|| (v.start&&v.end?v.start+'～'+v.end:''),v.note].filter(Boolean).join('｜')));root.append(card);return;}if(i&&(!calendar||importGroups[importIndex].existingCount===0))top.append(button('同第一趟方案',()=>{v.service=visits[0].service;v.minutes=visits[0].minutes;draw();}));card.append(top);const preferred=profileSelect(card,'偏好時段（選填）',reservationPeriods.map(x=>[x,x||'未指定／由保姆安排']),v.period||'');preferred.onchange=()=>{v.period=preferred.value;if(v.period)delete v.arrivalMode;};const point=crmInput(card,'預計抵達時間（選填）',v.arrivalAt||'','time');point.className='booking-arrival-point';
 const setPoint=time=>{if(time){v.arrivalAt=time;v.start='';v.end='';delete v.arrivalMode;}else delete v.arrivalAt;draw();};
 point.onchange=()=>setPoint(point.value);
 if(calendar){
  const g=importGroups[importIndex],hints=g.arrivalHints?.[i-g.existingCount]||[];
  if(hints.length&&(!v.arrivalAt||g.existingCount)){
   card.append(el('small',g.existingCount?'同日已有趟次，請自行確認哪個標題時間屬於新趟次。':'月曆標題時間與區塊未能一致，請確認是否採用。','muted'));
   const choices=line();for(const h of hints)choices.append(button('採用 '+h.time+(h.withinBlock?'':'（區塊外）'),()=>setPoint(h.time)));card.append(choices);
  }else if(v.arrivalAt&&hints.some(h=>h.time===v.arrivalAt))card.append(el('small','來自日曆標題，可直接修改。','muted'));
 }
 card.append(el('small','或使用預計抵達區間（選填）'));const times=line();for(const [key,label] of [['start','開始'],['end','結束']]){const part=el('div','','booking-time');part.append(el('small',label),wheel(v,key,()=>{point.value='';}));times.append(part);}card.append(times);card.append(button('不指定抵達時間',()=>{v.start='';v.end='';v.period='';delete v.arrivalAt;v.arrivalMode='flex';draw();},v.arrivalMode==='flex'?'active':''),button('抵達時間待確認',()=>{v.start='';v.end='';v.period='';delete v.arrivalMode;delete v.arrivalAt;draw();},!v.arrivalMode&&!v.arrivalAt&&!v.start&&!v.end&&!v.period?'active':''));const note=el('input');note.placeholder='補充說明（選填）';note.value=v.note;note.oninput=()=>v.note=note.value;card.append(note,el('small','服務方案'));const options=line();for(const s of services)options.append(button(serviceName(s,groups),()=>{if(v.service!==s||!v.minutes){v.service=s;v.minutes=standardMinutes(s);}draw();},v.service===s||mixed&&mixedService(v.service)?'active':''));options.append(button('方案待確認',()=>{v.service='';draw();},!v.service?'active':''));if(services.length>1)options.append(button('候選方案待分配',()=>{v.service='';v.minutes='';const list=services.map(s=>[serviceName(s,groups),standardMinutes(s)].filter(Boolean).join(' ')+(standardMinutes(s)?' 分鐘':'')).join('、');const note='本期預計穿插：'+list+'；各日期方案待確認。';if(!v.note.includes(note))v.note=[v.note,note].filter(Boolean).join('\n');draw();}));if(mixed)options.append(el('small',mixedCare));card.append(options,el('small','服務時間'));const mins=line();for(const m of ['30','40','45','50','60','70','75','80','90','120','180'])mins.append(button(m+' 分',()=>{v.minutes=m;draw();},v.minutes===m?'active':''));mins.append(button('分鐘待確認',()=>{v.minutes='';draw();},!v.minutes?'active':''));card.append(mins);const custom=crmInput(card,'自訂服務分鐘（選填）',v.minutes);custom.min='1';custom.max='720';custom.oninput=()=>v.minutes=custom.value;root.append(card);});

 if(connectionPanel){root.append(connectionPanel);calendar.refreshConnections();}
 root.append(button(calendar?'預覽並確認新增趟次':draft?'保存目前資料（可未填完）':edit.length?'儲存選取日期的修改':'儲存預約（可未填完）',async()=>{
  if(calendar){stash();const days=importGroups.flatMap(g=>g.dates.map(date=>({date,visits:structuredClone(g.visits)}))).sort((a,b)=>a.date.localeCompare(b.date));await calendar.commit(days,modal);return;}
  if(draft){stash();if(entry!==owner||owner.f!==imported.f||owner.rev!==revision)return toast('家庭資料已變動，請重新開啟');if(importGroups.some(g=>!g.dates.length))return toast('每組須保留至少一天');const dates=new Set();const days=[];for(const g of importGroups)for(const date of g.dates){if(dates.has(date))return toast('不同組日期重疊，請調整');dates.add(date);days.push({date,visits:g.visits.length?g.visits.map(v=>({...v,minutes:v.minutes===''?null:Number(v.minutes)})):null});}draft.days=days.sort((a,b)=>a.date.localeCompare(b.date));try{planRecordedReservation(owner.f,draft);snapshot();const result=saveRecordedReservation(owner.f,draft);dirty();modal.close();render();toast(result.adopted?'已追加本期正式預約，其他預約與報價不變':'已保存目前資料；尚未採用：'+result.reason);}catch(e){toast(e.message);}return;}
  if(!selected.size)return toast('請至少選擇一天');if(entry!==owner||entry.f.booking!==b||entry.rev!==revision)return toast('家庭資料已變動，請重新開啟預約');
  if(visits.some(v=>v.minutes!==''&&(!/^\d+$/.test(v.minutes)||Number(v.minutes)<1||Number(v.minutes)>720)))return toast('服務分鐘須為 1～720 的整數，未確認可留空');
  if(visits.some(v=>!!v.start!==!!v.end||v.start&&v.end<=v.start))return toast('請確認每趟抵達時段的開始及結束時間');
  try{const dates=[...selected];if(reservationDateConflict(owner.f,dates,'',edit))throw Error('日期與其他預約重疊，請先調整');const pending=manualReservation(crypto.randomUUID(),dates,visits),segments=reservationSegments(pending,groups);if(!segments){if(edit.length){if(!await confirmAction('將此組改為方案待確認？','保留選取日期與已知需求；原已確認方案將不再計價，既有報價需重新核對。','確認改為待補'))return;if(entry!==owner||owner.rev!==revision)return toast('家庭資料已變動，請重新開啟預約');const prior=bookingSegments(b).filter((_,i)=>edit.includes(i));pending.originalDays=prior.flatMap(r=>{const out=[];for(let t=Date.parse(r.a);t<=Date.parse(r.b);t+=86400000)out.push({date:new Date(t).toISOString().slice(0,10),visits:r.visits.map(v=>({...v,minutes:Number(v.minutes)}))});return out;});}if((owner.f.lineReservations?.length||0)>=500)throw Error('預約紀錄已達上限，請整理既有紀錄');snapshot();owner.f.lineReservations??=[];owner.f.lineReservations.push(pending);if(edit.length){const remaining=bookingSegments(b).filter((_,i)=>!edit.includes(i));b.segments=remaining.map(x=>JSON.stringify(x));b.services=[...new Set(remaining.flatMap(x=>x.visits.map(v=>v.service)))];}bindPendingNotes(owner.f);dirty();modal.close();render();toast('日期及已知需求已保存，其他項目可之後補充');return;}const rs=replaceBookingDates(bookingSegments(b),edit,dates,visits);edit=[];selected.clear();visits=[];save(rs);}catch(e){toast(e.message);}
 },'active'));
 if(edit.length)root.append(button('取消修改',()=>{edit=[];selected.clear();visits=[blank()];modal.close();}));
 if(modal.open){modal.scrollTop=top;modal.scrollLeft=left;}
 }
 function summary(){
  outer.replaceChildren(button('＋ 新增預約',()=>{edit=[];selected.clear();visits=[];draw();modal.showModal();},'primary'));
  const rs=bookingSegments(b);if(!rs.length)return;outer.append(heading('已建立的預約'));
  try{
   const today=taipeiDate(),review=historicalBookingReview(owner.f,rs,today),active=review.cycles.filter(c=>c.b>=today),past=review.cycles.filter(c=>c.b<today).reverse(),history=section('歷史預約（'+past.length+' 期）',false);
   history.e.className='booking-history';
   if(!active.length)outer.append(el('p','目前沒有進行中或未來的預約。','muted'));
   for(const cycle of [...active,...past]){
    const ended=cycle.b<today;
    const card=el('div','','booking-visit'+(ended?' booking-past':''));card.append(el('strong',cycle.a.replace(/-/g,'/')+(cycle.a===cycle.b?'':'～'+cycle.b.replace(/-/g,'/'))),el('small','本期共 '+cycle.segments.reduce((n,s)=>n+days(s.a,s.b)*s.visits.length,0)+' 趟'));
    const localGroups=bookingDateGroups(cycle.segments);
    for(const local of localGroups){const g={...local,indices:local.indices.map(i=>cycle.indices[i])};
    if(localGroups.length>1)card.append(el('strong',bookingDateLabel(g.dates)));
    card.append(el('small',g.dates.length+' 天｜每日 '+g.visits.length+' 趟，共 '+g.dates.length*g.visits.length+' 趟'));
    const details=bookingLines({segments:[JSON.stringify({a:g.dates[0],b:g.dates[0],visits:g.visits})]},groups).slice(1,-1);
    for(const t of details)card.append(el('div',t));
    const actions=line();actions.append(button('編輯這組日期',()=>{edit=[...g.indices];selected=new Set(g.dates);visits=structuredClone(g.visits);const a=g.dates[0];month=new Date(Number(a.slice(0,4)),Number(a.slice(5,7))-1,1);draw();modal.showModal();}),button('移除這組日期',async()=>{if(await confirmAction('移除這組預約日期？','只移除這組 '+g.dates.length+' 天，其他方案不變。'+(ended?' 此筆歷史收入將依剩餘正式預約重新核對。':''))){if(entry!==owner||owner.rev!==revision)return toast('家庭資料已變動，請重新開啟');edit=[];selected.clear();visits=[blank()];save(rs.filter((_,j)=>!g.indices.includes(j)));}}));if(g.dates.length>1)actions.prepend(button('分開調整日期時段',()=>bookingPeriodDialog(entry.f,g)));card.append(actions);
    }
    const f=owner.f,h=ended?historicalCycleStatus(review,cycle):null,q=ended?h?.quote:confirmedCycleQuote(f,rs,cycle),pay=el('div','','booking-collection');
    const state=el('small',ended?(h?.entry?(h.entry.cycles>1?'已結束・合併報價已認列（合計 '+money(h.entry.total)+'）':'已結束・已認列收入 '+money(h.entry.total)):'已結束・'+(h?.reason||'費用尚未確認')):q?(quotePriorCredit(q)?'已確認照護費 '+money(quoteServiceTotal(q))+'｜應收餘額 '+money(q.total):'已確認本期費用 '+money(q.total)):'本期費用尚未確認','muted');
    const guard=()=>entry===owner&&owner.rev===revision;
    pay.append(state);
    if(ended&&h?.entry?.cycles>1){pay.append(button('查看合併報價',()=>{if(guard())historyDialog(f);}));}
    else if(ended){if(q)pay.append(button('查看歷史報價',()=>{if(guard())openHistoricalQuote(f,cycle,q);}));else pay.append(button('補登本期確認報價',()=>{if(guard())quoteDialog(f,cycle);},'primary'));}
    else pay.append(button('複製收款訊息',()=>{if(!guard())return toast('預約已變動，請重新開啟');openCycleCollection(f,cycle,true);},'primary'),button(q?'查看／調整本期收款':'確認本期報價',()=>{if(!guard())return toast('預約已變動，請重新開啟');if(q)openCycleCollection(f,cycle,false);else openCycleQuote(f,cycle); }));
    card.append(pay);(ended?history.body:outer).append(card);
   }
   if(active.length)outer.append(el('strong','目前預約共計 '+active.reduce((n,c)=>n+c.segments.reduce((m,s)=>m+days(s.a,s.b)*s.visits.length,0),0)+' 趟到府照護。'));
   if(past.length)outer.append(history.e);
  }catch(e){outer.append(el('p','既有日期資料異常：'+e.message+'。請保留原始資料，不自動修改。','issue'));}

 }
 if(draft){draw();modal.showModal();calendar?.refreshConnections();}else summary();return outer;
}

function labelText(e,t){const m=String(t).match(/^(.*?)([（(][^（）()]+[）)])$/s),target=e.tagName==='LABEL'&&!e.childNodes.length?crmEl('span','','input-label-text'):e;if(m&&m[1].trim())target.append(document.createTextNode(m[1]),crmEl('small',m[2],'label-qualifier'));else target.append(document.createTextNode(t));if(target!==e){e.title=String(t);if([...String(t)].length>14)e.classList.add('wide-field-label');e.append(target);}return e;}
function crmEl(tag,t='',cl=''){const e=document.createElement(tag);e.textContent=t;e.className=cl;return e;}
function dialogCloseHeader(d,title,cancel){
 const header=crmEl('div','','dialog-close-header');
 const x=button('×',()=>{if(d.open&&!cancel.disabled)cancel.click();},'dialog-close-x');
 x.setAttribute('aria-label','關閉視窗');x.title='關閉視窗';header.append(title,x);return header;
}
function wireStaticCloseHeaders(){
 for(const [id,cancelId] of [['confirm','cancelConfirm'],['brandDialog','brandClose'],['setup','closeSetup']]){
  const d=$(id),title=d.querySelector(':scope > h2');if(!title)continue;
  const header=dialogCloseHeader(d,title,$(cancelId));d.prepend(header);
 }
}
function crmDialog(title,body){const d=crmEl('dialog','','crm-modal'),cancel=button('關閉／取消',()=>d.close());d.append(dialogCloseHeader(d,heading(title),cancel),body,cancel);d.addEventListener('close',()=>{if(!d.open&&!navSuspended.has(d))d.remove();});const show=d.showModal.bind(d);d.showModal=()=>{if(!d.isConnected)document.body.append(d);show();};return keepDialogPosition(d);}
function numericWheel(input,label){
 const wrap=crmEl('div','','number-wheel-field');const trigger=button('↕',()=>openNumericWheel(input,label),'number-wheel-trigger');trigger.setAttribute('aria-label','滾動選擇 '+label);trigger.title='滾動選擇 '+label;wrap.append(input,trigger);return wrap;
}
function openNumericWheel(input,label){
 const body=crmEl('div','','numeric-picker'),dlg=crmDialog(label+'・數字滾輪',body);
 const rawStep=Number(input.step),step=Number.isFinite(rawStep)&&rawStep>0?rawStep:1;
 const precision=Math.min(8,(String(step).split('.')[1]||'').length);
 const min=input.min!==''?Number(input.min):-Infinity,max=input.max!==''?Number(input.max):Infinity;
 const clamp=n=>Math.min(max,Math.max(min,n)),round=n=>Number(n.toFixed(precision));
 let value=round(clamp(input.value===''?0:Number(input.value)||0)),factor=1,values=[],timer,revision=0;
 const tools=crmEl('div','','numeric-picker-tools'),jump=crmEl('select');jump.setAttribute('aria-label','滾動步幅');
 for(const n of [1,10,100]){const o=crmEl('option','每格 '+round(step*n));o.value=String(n);jump.append(o);}
 const direct=crmEl('input');direct.type='text';direct.inputMode=precision?'decimal':'numeric';direct.value=String(value);direct.setAttribute('aria-label','直接輸入數字');tools.append(jump,direct);
 const wheel=crmEl('div','','booking-wheel numeric-picker-wheel'),sc=crmEl('div','','booking-scroll');sc.setAttribute('aria-label',label+' 數字選擇');wheel.append(sc);body.append(tools,wheel);const feedback=bindWheelFeedback(sc,pickerFeedback);
 const read=()=>{const n=Number(direct.value);return direct.value.trim()!==''&&Number.isFinite(n)&&n>=min&&n<=max?n:null;};
 const select=n=>{value=n;direct.value=String(n);for(const el of sc.children)el.setAttribute('aria-pressed',String(Number(el.dataset.value)===n));};
 const rebuild=()=>{clearTimeout(timer);const rev=++revision;const gap=step*factor;values=[...new Set(Array.from({length:101},(_,i)=>round(clamp(value+(i-50)*gap))))].sort((a,b)=>a-b);feedback.reset(Math.max(0,values.indexOf(value)));sc.replaceChildren();for(const n of values){const el=button(String(n),()=>{const index=values.indexOf(n);feedback.choose(index);sc.scrollTop=index*32;select(n);});el.dataset.value=String(n);sc.append(el);}select(value);requestAnimationFrame(()=>{if(rev===revision){const index=Math.max(0,values.indexOf(value));feedback.reset(index);sc.scrollTop=index*32;}});};
 sc.addEventListener('scroll',()=>{clearTimeout(timer);const rev=revision;timer=setTimeout(()=>{if(rev!==revision||!dlg.open)return;const n=values[Math.max(0,Math.min(values.length-1,Math.round(sc.scrollTop/32)))];if(n!==undefined)select(n);},90);});
 jump.onchange=()=>{const n=read();if(n!==null)value=round(n);factor=Number(jump.value);rebuild();};direct.onchange=()=>{const n=read();if(n!==null){value=round(n);rebuild();}};
 const commit=n=>{clearTimeout(timer);input.value=n;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));dlg.close();};
 body.append(crmEl('p','上下滑動選數字，可切換步幅或直接輸入。','muted'),button('套用數字',()=>{const n=read();if(n===null)return toast('請輸入有效數字');commit(String(n));},'primary'));
 if(!input.required)body.append(button('清空數字',()=>commit('')));
 dlg.addEventListener('close',()=>clearTimeout(timer));dlg.showModal();rebuild();
}
function crmInput(parent,label,value='',type='number',step='1'){const l=labelText(crmEl('label'),label);const i=crmEl('input');i.type=type;if(type==='number')i.step=step;i.value=value;l.append(type==='number'?numericWheel(i,label):i);parent.append(l);return i;}
function crmCheck(parent,label,value){const l=crmEl('label');const i=crmEl('input');i.type='checkbox';i.checked=value;l.append(i,document.createTextNode(label));parent.append(l);return i;}

function quickInquiry(f=null){
 const body=crmEl('div','','quick-inquiry'),dlg=crmDialog('快速詢價・LINE 回覆',body);let quickScroll=0;
 const studio=crmEl('div','','custom-quote-studio'),studioToggle=navUI(button('進階',()=>{if(studio.hidden)quickScroll=dlg.scrollTop;studio.hidden=!studio.hidden;studioToggle.setAttribute('aria-expanded',String(!studio.hidden));studioToggle.textContent=studio.hidden?'進階':'收合進階';draw();if(!studio.hidden)requestAnimationFrame(()=>{if(!studio.hidden)studio.scrollIntoView({block:'start',behavior:'smooth'});});else dlg.scrollTop=quickScroll;},'quote-studio-toggle'));studio.hidden=true;studioToggle.setAttribute('aria-expanded','false');dlg.querySelector('.dialog-close-header').insertBefore(studioToggle,dlg.querySelector('.dialog-close-x'));
 body.append(crmEl('p',f?(f.name||'未命名家庭')+'｜獨立依現行費率試算，不會帶入正式預約日期；若要收已建立預約的費用，請從上方該週期卡片操作。':'不用建立家庭、預約或連接 Drive；試算紀錄只保留在目前瀏覽器，可自行續編。','muted'));
 const form=crmEl('div','','crm-fields');body.append(form);
 const count=(label)=>{const block=crmEl('div','','quick-count'),head=crmEl('label',label),row=crmEl('div','','quick-stepper'),i=crmEl('input');i.type='number';i.min='0';i.step='1';i.value='0';i.setAttribute('aria-label',label);
 row.append(numericWheel(i,label));block.append(head,row);form.append(block);return i;};
 const cats=count('喵寶數量'),dogs=count('犬寶數量'),rabbits=count('兔寶數量');if(f){cats.value=f.groups.cat?.pets.length||0;dogs.value=f.groups.dog?.pets.length||0;}
 const choose=(parent,label,options,initial)=>{const l=labelText(crmEl('label'),label),s=crmEl('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const o=crmEl('option',t);o.value=v;s.append(o);}s.value=initial;l.append(s);parent.append(l);return s;};
 const med=choose(form,'是否需要餵藥／特殊醫囑',[['unknown','尚未確認'],['no','沒有'],['yes','有，需確認細節']],'unknown');
 const walk=choose(form,'犬寶散步需求',[['unknown','尚未確認'],['no','不需要'],['yes','一般散步'],['long','較長時間散步']],'unknown');
 const km=crmInput(form,'單程機車公里（選填）',f?(readProfile(f.profile).km||savedQuote(f)?.km||''):'','number','0.01');km.min='0';km.placeholder='未知可留空';
 // Rabbit care selection and two independent LINE messages in the existing quote board.
 const rabbitBox=crmEl('div','','booking-visit'),rabbitFields=crmEl('div','','crm-fields');
 const rabbitIntro=crmEl('textarea');rabbitIntro.rows=7;rabbitIntro.readOnly=true;rabbitIntro.setAttribute('aria-label','LINE 兔寶照護方式確認文字');
 const rabbitCopy=button('複製第一段・兔寶照護方式',()=>copyInquiryText(rabbitIntro,'rabbit'),'primary');
 rabbitBox.append(heading('第一段｜兔寶照護方式確認'),rabbitIntro,rabbitCopy,heading('家長回覆後選擇方案'),rabbitFields);body.append(rabbitBox);rabbitBox.hidden=true;
 const rabbitMode=choose(rabbitFields,'兔寶照護方式',[['pending','尚待家長選擇'],...Object.entries(rabbitCareModes).map(([v,x])=>[v,x.title])],'pending');
 const rabbitStart=choose(rabbitFields,'交替照護首日',[['deep','先深度清整'],['basic','先基本維護']],'deep');
 const rabbitCustom=section('兔寶客製工時／套組費（選填）',false),rabbitCustomGrid=crmEl('div','','crm-fields');rabbitCustom.body.append(rabbitCustomGrid);rabbitBox.append(rabbitCustom.e);
 const rabbitBasicMinutes=crmInput(rabbitCustomGrid,'基本維護分鐘',rabbitBundles.basic.minutes),rabbitBasicFee=crmInput(rabbitCustomGrid,'基本維護加購費（元／趟）',rabbitBundles.basic.fee);
 const rabbitDeepPricing=choose(rabbitCustomGrid,'深度清整計價方式',[['auto','依工時自動計算（單兔）'],['manual','自訂套組金額']],'auto');
 const rabbitDeepMinutes=crmInput(rabbitCustomGrid,'深度清整分鐘',rabbitBundles.deep.minutes),rabbitDeepFee=crmInput(rabbitCustomGrid,'深度清整加購費（元／趟）',rabbitBundles.deep.fee);
 for(const i of [rabbitBasicMinutes,rabbitDeepMinutes]){i.min='1';i.max='720';}for(const i of [rabbitBasicFee,rabbitDeepFee]){i.min='0';i.max='1000000';}
 rabbitCustom.body.append(crmEl('p','基本維護10分鐘100元；單兔深度清整30分鐘400元，每增加10分鐘加100元（按分鐘計算）。更改深度清整工時即更新費用。多兔／多區或特殊設備可自訂，未確認留空。套組已含工時，不重複加時。','muted'));
 const rabbitHint=crmEl('p','','muted'),rabbitScheduleInfo=crmEl('div','','crm-result');rabbitBox.append(rabbitHint,rabbitScheduleInfo);
 let rabbitCountBefore=Number(rabbits.value);
 rabbits.addEventListener('input',()=>{const n=Number(rabbits.value);if(n===rabbitCountBefore)return;rabbitCountBefore=n;if(n===0){rabbitMode.value='pending';rabbitStart.value='deep';}if(n<=1){rabbitDeepPricing.value='auto';rabbitBasicMinutes.value=String(rabbitBundles.basic.minutes);rabbitBasicFee.value=String(rabbitBundles.basic.fee);rabbitDeepMinutes.value=String(rabbitBundles.deep.minutes);rabbitDeepFee.value=String(rabbitBundles.deep.fee);}else{rabbitDeepPricing.value='manual';for(const i of [rabbitBasicMinutes,rabbitBasicFee,rabbitDeepMinutes,rabbitDeepFee])i.value='';rabbitCustom.e.open=true;}});
 const rabbitValues=()=>({count:rabbits.value===''?NaN:rabbits.value,mode:rabbitMode.value,start:rabbitStart.value,basicMinutes:rabbitBasicMinutes.value,basicFee:rabbitBasicFee.value,deepMinutes:rabbitDeepMinutes.value,deepPricing:rabbitDeepPricing.value,deepFee:rabbitDeepFee.value});
 function drawRabbit(){
  const n=Number(rabbits.value),active=n>0,mode=rabbitMode.value;
  const auto=n===1&&rabbitDeepPricing.value==='auto';rabbitDeepPricing.querySelector('option[value=auto]').disabled=n>1;rabbitDeepFee.readOnly=auto;rabbitDeepMinutes.min=auto?'30':'1';if(auto){const fee=rabbitDeepFeeForMinutes(rabbitDeepMinutes.value);rabbitDeepFee.value=fee===null?'':String(fee);}
  rabbitBox.hidden=!active;rabbitIntro.value=rabbitIntroMessage(n);rabbitCopy.disabled=!rabbitIntro.value;
  rabbitStart.closest('label').hidden=mode!=='alternate';rabbitCustom.e.hidden=mode==='pending';
  rabbitHint.textContent=mode==='pending'?'先複製第一段，等家長選好；未選定不產生完整貓兔報價。':'依實際照護日計算；深度清整日只安排一趟深度清整，同日其他趟基本維護。基本維護須處理必要髒污。多隻兔寶、多區或特殊設備請確認客製工時與套組費。';
  rabbitScheduleInfo.textContent='';
 }
 const addonSection=section('其他特寵加購（選填）',false),addonGrid=crmEl('div','','crm-fields');addonSection.body.append(addonGrid);body.append(addonSection.e);
 const addonInputs={};const ar=currentRates().addons;
 for(const [key,label,max] of [['tank','特寵／魚缸（缸／種類）',100],['cage','鼠寶／其他小型特寵重點籠具清整（籠）',100],['refill','鼠寶／其他小型特寵日常補給與基本維護（每次）',1]]){const i=crmInput(addonGrid,label+' '+money(ar[key])+(key==='refill'?'':'起'),0);i.min='0';i.max=String(max);addonInputs[key]=i;}
 const addonAdjust=crmInput(addonGrid,'加購難度額外調整（元／趟）','0'),addonMinutes=crmInput(addonGrid,'加購照護分鐘（未知留空）',''),addonTimeFee=crmInput(addonGrid,'額外工時費（0＝已含／不另收）','');for(const i of [addonAdjust,addonMinutes,addonTimeFee])i.min='0';addonMinutes.placeholder='常規鼠寶清整15～25分鐘';addonTimeFee.placeholder='未知留空；已含請填0';
 addonSection.body.append(crmEl('p','鼠寶日常補給：以食物與乾淨飲水為主，留意孩子狀態及必要髒污。重點籠具清整：依設備情況整理食器、飲水裝置、排泄區與底盤，不含整座籠舍拆洗。常規單籠清整建議15～25分鐘，預帶20分鐘及不另收工時費，可自行覆寫。加購照護時間會加入方案總時長；如需額外收費請填金額，未核定留空。其他加購或多籠須另估。兔寶已使用上方照護方式時，這裡只填其他特寵，勿重複計同一籠。每趟同樣加購，若各日期不同須分開試算。','muted'));
 let autoMinutes=false,autoFee=false,wasStandard=false;
 const updateAddonDefaults=()=>{
  const defaults=addonTimeDefaults(Object.fromEntries(Object.entries(addonInputs).map(([k,i])=>[k,i.value])));
  if(defaults&&!wasStandard){
   if(addonMinutes.value===''){addonMinutes.value=String(defaults.minutes);autoMinutes=true;}
   if(addonTimeFee.value===''){addonTimeFee.value=String(defaults.timeFee);autoFee=true;}
  }else if(!defaults){
   if(autoMinutes)addonMinutes.value='';
   if(autoFee)addonTimeFee.value='';
   autoMinutes=false;autoFee=false;
  }
  wasStandard=!!defaults;
  if(Object.values(addonInputs).every(i=>Number(i.value||0)===0)){addonMinutes.value='';addonTimeFee.value='';addonAdjust.value='0';}
 };
 for(const i of Object.values(addonInputs)){i.addEventListener('input',updateAddonDefaults);i.addEventListener('change',updateAddonDefaults);}
 for(const event of ['input','change']){addonMinutes.addEventListener(event,()=>{autoMinutes=false;});addonTimeFee.addEventListener(event,()=>{autoFee=false;});}
 const addonValues=()=>({...Object.fromEntries(Object.entries(addonInputs).map(([k,i])=>[k,i.value])),adjust:addonAdjust.value,minutes:addonMinutes.value,timeFee:addonTimeFee.value});
 const periodBox=crmEl('div','','booking-visit quick-period-box'),periodList=crmEl('div','','quick-period-list'),periodSummary=crmEl('p','','muted');
 body.append(periodBox);periodBox.append(heading('照護日期（選填）'),crmEl('p','不填日期即可試算常態單趟費用；不同日期的每日趟數可分段設定。','muted'),periodList);
 const periods=[];
 navLayer(dlg,()=>{const p=periods.find(p=>!p.calendar.hidden);if(p){closeCalendar(p);return true;}if(!studio.hidden){studioToggle.click();return true;}return false;});
 const today=taipeiDate(),startMonth=()=>new Date(Number(today.slice(0,4)),Number(today.slice(5,7))-1,1);
 const dateLabel=p=>p.a?(p.a.replace(/-/g,'/')+(p.b&&p.b!==p.a?' ～ '+p.b.replace(/-/g,'/'):'')):'選擇照護日期';
 function closeCalendar(p){p.calendar.hidden=true;p.pick.setAttribute('aria-expanded','false');p.anchor='';}
 function showCalendar(p){
  for(const other of periods)if(other!==p)closeCalendar(other);
  p.anchor='';p.calendar.hidden=false;p.pick.setAttribute('aria-expanded','true');
  if(p.a)p.month=new Date(Number(p.a.slice(0,4)),Number(p.a.slice(5,7))-1,1);
  paintCalendar(p);
 }
 function updatePeriod(p){p.pick.textContent=dateLabel(p);p.wheelWrap.hidden=!p.a;p.remove.hidden=!p.a&&periods.length===1;}
 function paintCalendar(p){
  const nav=crmEl('div','','quick-calendar-nav'),year=p.month.getFullYear(),month=p.month.getMonth(),holidays=currentRates().holiday;
  const prev=navUI(button('‹',()=>{p.month.setMonth(month-1);paintCalendar(p);})),next=navUI(button('›',()=>{p.month.setMonth(month+1);paintCalendar(p);}));
  prev.setAttribute('aria-label','上個月');next.setAttribute('aria-label','下個月');
  nav.append(prev,crmEl('strong',year+' 年 '+(month+1)+' 月'),next);
  const cal=crmEl('div','','booking-calendar');
  for(const d of ['日','一','二','三','四','五','六'])cal.append(crmEl('small',d));
  for(let i=0;i<p.month.getDay();i++)cal.append(crmEl('span'));
  for(let d=1;d<=new Date(year,month+1,0).getDate();d++){
   const iso=year+'-'+String(month+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
   const chosen=!!p.a&&p.a<=iso&&iso<=(p.b||p.a);
   const cell=button(String(d),()=>{
    if(!p.anchor||p.anchor!==iso)pickerFeedback.tick();
    if(!p.anchor){p.a=iso;p.b=iso;p.anchor=iso;updatePeriod(p);paintCalendar(p);}
    else{const dates=[p.anchor,iso].sort();p.a=dates[0];p.b=dates[1];updatePeriod(p);closeCalendar(p);}
    draw();
   },chosen?'booking-selected':'');
   cell.setAttribute('aria-pressed',String(chosen));cell.setAttribute('aria-label',iso);
   if(holidays.some(h=>h.active&&h.a<=iso&&iso<=h.b)){cell.classList.add('quick-holiday-day');cell.title='特殊檔期';}
   cal.append(cell);
  }
  const hint=crmEl('small',p.anchor?'再點結束日期，單日可直接完成。':'點選開始日期，再點結束日期。','muted');
  const done=navUI(button('完成',()=>closeCalendar(p)));done.disabled=!p.a;
  const foot=crmEl('div','','quick-calendar-foot');foot.append(hint,done);
  p.calendar.replaceChildren(nav,cal,foot);
 }
 function addPeriod(open=false){
  const row=crmEl('div','','quick-period-row'),top=crmEl('div','','quick-period-top'),rec={row,a:'',b:'',n:1,anchor:'',month:startMonth()};
  rec.pick=navUI(button('選擇照護日期',()=>rec.calendar.hidden?showCalendar(rec):closeCalendar(rec),'quick-date-pick'));rec.pick.setAttribute('aria-expanded','false');
  rec.remove=button('×',()=>{periods.splice(periods.indexOf(rec),1);row.remove();if(!periods.length)addPeriod();for(const p of periods)updatePeriod(p);draw();},'clear');rec.remove.setAttribute('aria-label','清除日期區間');
  rec.calendar=crmEl('div','','quick-calendar-panel');rec.calendar.hidden=true;
  const wheel=crmEl('div','','booking-wheel quick-count-wheel'),sc=crmEl('div','','booking-scroll');
  sc.setAttribute('aria-label','每日出勤次數');const feedback=bindWheelFeedback(sc,pickerFeedback);rec.wheelWrap=crmEl('div','','quick-wheel-wrap');rec.wheelWrap.append(crmEl('span','每日出勤'),wheel);wheel.append(sc);
  const setN=n=>{if(rec.n!==n){rec.n=n;draw();}for(const [i,item] of [...sc.children].entries())item.setAttribute('aria-pressed',String(i+1===rec.n));};
  let timer;
  for(let n=1;n<=4;n++){const item=button(n+' 趟',()=>{clearTimeout(timer);feedback.choose(n-1);sc.scrollTop=(n-1)*32;setN(n);});item.setAttribute('aria-pressed',String(n===1));sc.append(item);}
  sc.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(sc.isConnected&&!rec.wheelWrap.hidden)setN(Math.max(1,Math.min(4,Math.round(sc.scrollTop/32)+1)));},90);});
  top.append(rec.pick,rec.remove);row.append(top,rec.calendar,rec.wheelWrap);periods.push(rec);periodList.append(row);
  for(const p of periods)updatePeriod(p);
  if(open)showCalendar(rec);
 }
 addPeriod();periodBox.append(button('＋ 新增日期區間',()=>{const empty=periods.find(p=>!p.a);if(empty)showCalendar(empty);else addPeriod(true);draw();}),periodSummary);
 const advanced=section('檔期優惠（選填）',false),exclude=crmCheck(advanced.body,'本次免收特殊檔期加成',false);advanced.body.append(crmEl('p','只影響這次試算，不修改價目表或家庭專屬價。','muted'));periodBox.append(advanced.e);
 body.append(crmEl('p','車程費用可等地址確認後再算；餵藥不自動加價，需依照護內容評估。','muted'));
 const planBox=crmEl('div','','booking-visit');planBox.append(heading('方案搭配'));body.append(planBox);
 const planMode=choose(planBox,'本期方案',[['compare','兩種方案比較'],['life','全採生活照顧'],['companion','全採陪伴專案'],['mix','依趟數混搭']],'compare');
 const mixFields=crmEl('div','','crm-fields'),lifeTrips=crmInput(mixFields,'生活照顧趟數',''),companionTrips=crmEl('p','','muted');lifeTrips.min='0';planBox.append(mixFields,companionTrips);mixFields.hidden=true;companionTrips.hidden=true;
 // One temporary quote: plan, extra minutes, load reference, final total and LINE message.
 let familyRates={};try{const v=JSON.parse(f?.booking?.familyRates||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))familyRates=v;}catch{}
 const familySource=Object.keys(familyRates).some(k=>k.includes('|'))?crmCheck(body,'試算使用已保存的家庭專屬價（標準時間相符或同方案只有一筆）',false):null;
 const extensionBox=crmEl('div','','booking-visit'),extensionFields=crmEl('div','','crm-fields');extensionBox.append(heading('加時與負荷試算'),extensionFields);body.append(extensionBox);
 const extensionKind=choose(extensionFields,'加時用途',[['none','不加時'],['work','延長照護／清整作業'],['companion','延長陪伴互動']],'none');
 const extensionMinutes=crmInput(extensionFields,'每趟加時分鐘','15');extensionMinutes.min='1';extensionMinutes.max='720';
 const loadBand=choose(extensionFields,'照護負荷參考（內部）',quoteLoadBands.map(b=>[b.id,b.label+(b.id?'｜'+money(b.low)+(b.high!==b.low?'～'+money(b.high):'')+'／小時':'')]),'');
 const extensionHint=crmEl('p','','muted');extensionBox.append(extensionHint);
 let adopted={},adoptedLoad={};
 function clearAdoption(){adopted={};adoptedLoad={};}
 for(const i of [cats,dogs,walk,med,extensionKind,extensionMinutes,familySource,planMode,lifeTrips].filter(Boolean))for(const event of ['input','change'])i.addEventListener(event,clearAdoption);
 for(const event of ['input','change'])loadBand.addEventListener(event,()=>{adoptedLoad={};});
 const cards=crmEl('div','','quick-options');body.append(cards,studio);
 const studioBox=buildCustomStudio(studio,()=>({c:cats.value,d:dogs.value,km:km.value,load:loadBand.value}));
 let legacyMinutes=null,legacyService=null,legacyOut=null;
 if(f){
  const prev=bookingSegments(f.booking),source=oldBookingText(f);
  const old=crmEl('details','','quote-advanced');old.append(crmEl('summary','舊規格／自訂時間比較'));body.append(old);
  const oldText=[...prev.map(s=>s.a+'～'+s.b+'｜'+s.visits.map(v=>v.minutes+' 分鐘 '+serviceName(v.service,f.groups)).join('、')),source].filter(Boolean).join('\n');
  if(oldText)old.append(crmEl('p','歷史／既有預約參考（不會直接成為本期預約）：\n'+oldText,'legacy-original'));
  else old.append(crmEl('p','尚無可辨識的舊預約規格，可自行輸入原服務時間。','muted'));
  const rows=prev.flatMap(s=>s.visits);
  const unique=[...new Set(rows.map(v=>v.service+'|'+v.minutes))];
  const rawM=[...new Set(Array.from(source.matchAll(/(\d{1,3})\s*分鐘/g),m=>m[1]))];
  const initial=unique.length===1?unique[0].split('|')[1]:!unique.length&&rawM.length===1?rawM[0]:'';
  legacyMinutes=crmInput(old,'原服務／希望服務分鐘',initial);legacyMinutes.min='1';legacyMinutes.max='720';
  legacyService=choose(old,'原方案類型',[['','不確定，依時間比較'],['生活照顧','生活照顧方案'],['陪伴專案','陪伴專案'],['照顧＋散步','照顧＋散步'],[mixedPlan,mixedPlan]],unique.length===1?unique[0].split('|')[0]:'');
  legacyOut=crmEl('div','','crm-result');old.append(legacyOut);
  old.append(crmEl('p','比例試算是內部參考，不是正式費率；不得自動縮短最低服務時間，仍需自行判斷及確認承接。','muted'));
 }

 const preview=crmEl('textarea');preview.rows=8;preview.readOnly=true;preview.setAttribute('aria-label','LINE 報價回覆文字');
 const copy=button('複製 LINE 報價回覆',()=>copyInquiryText(preview,'quote'),'primary');
 const output=crmEl('div','','quick-output'),outputTitle=heading('可直接貼到 LINE 的回覆'),outputHint=crmEl('p','','muted');output.append(outputTitle,outputHint,preview,copy);body.append(output);
 const payment=section('收款訊息',false);output.append(payment.e);
 const paymentBody=payment.body, paymentSettings=section('收款帳號設定（本機）',false);
 let bankData={bank:'',account:''};try{const old=JSON.parse(localStorage.getItem('lili-collection-bank-v1')||'null');if(old&&collectionBankValid(old.bank,old.account))bankData=old;}catch{}
 const bank=crmInput(paymentSettings.body,'銀行代碼與名稱',bankData.bank,'text'),account=crmInput(paymentSettings.body,'收款帳號',bankData.account,'text');account.inputMode='numeric';account.autocomplete='off';bank.autocomplete='off';
 const savedBank=crmEl('small','','muted');
 const saveBank=button('儲存本機收款帳號',()=>{const next={bank:bank.value.trim(),account:account.value.trim()};if(!collectionBankValid(next.bank,next.account))return toast('請輸入三位銀行代碼與銀行名稱，以及正確的純數字帳號');try{localStorage.setItem('lili-collection-bank-v1',JSON.stringify(next));bankData=next;paymentSettings.e.open=false;toast('收款帳號已儲存於這個瀏覽器');drawPayment();}catch{toast('無法儲存本機設定，請檢查瀏覽器權限');}},'primary');
 paymentSettings.body.append(crmEl('p','僅儲存在目前使用的瀏覽器，不上傳 Drive、不寫入公開程式；換裝置需重新設定。','muted'),saveBank,button('清除本機收款帳號',()=>{try{localStorage.removeItem('lili-collection-bank-v1');bankData={bank:'',account:''};bank.value='';account.value='';drawPayment();toast('本機收款帳號已清除');}catch{toast('無法清除本機設定');}}));
 const payWho=choose(paymentBody,'家長稱呼',[['媽媽','媽媽'],['爸爸','爸爸']],'媽媽');
 const payService=choose(paymentBody,'收款方案',[['','請選擇已確認的方案']],'');
 const payMedical=crmCheck(paymentBody,'醫囑照護與最終費用已確認',false);
 const payInfo=crmEl('p','','muted'),payPreview=crmEl('textarea');payPreview.rows=8;payPreview.readOnly=true;payPreview.setAttribute('aria-label','LINE 收款訊息');
 const payCopy=button('複製收款訊息',async()=>{if(payCopy.disabled||!payPreview.value)return;try{await navigator.clipboard.writeText(payPreview.value);toast('已複製收款訊息，可貼到 LINE');}catch{payPreview.focus({preventScroll:true});payPreview.select();try{if(document.execCommand('copy')){toast('已複製收款訊息');return;}}catch{}toast('已選取文字，請使用手機複製功能');}},'primary');
 paymentBody.append(savedBank,paymentSettings.e,payInfo,payPreview,payCopy);
 if(!collectionBankValid(bankData.bank,bankData.account))paymentSettings.e.open=true;
 let paymentQuote=null,medicalKey='';
 function drawPayment(){
  const q=paymentQuote,options=q&&!q.error?q.options.filter(o=>!o.reference&&o.unit!==null):[];
  const old=payService.value;payService.replaceChildren();for(const [v,t] of [['','請選擇已確認的方案'],...options.map(o=>[o.service,o.title])]){const op=crmEl('option',t);op.value=v;payService.append(op);}
  if(options.some(o=>o.service===old))payService.value=old;
  payService.parentElement.hidden=!!q?.mixed||options.length<=1;
  const requiresMedical=!!q?.warnings?.some(t=>t.includes('有醫囑／餵藥需求'));payMedical.parentElement.hidden=!requiresMedical;
  const nextKey=JSON.stringify(q);if(nextKey!==medicalKey){payMedical.checked=false;medicalKey=nextKey;}
  const r=collectionMessage(q,{service:payService.value,recipient:payWho.value,bank:bankData.bank,account:bankData.account,confirmedMedical:payMedical.checked});
  savedBank.textContent=collectionBankValid(bankData.bank,bankData.account)?'已設定收款帳號（末四碼 '+bankData.account.slice(-4)+'）':'尚未設定收款帳號';
  const unsaved=bank.value.trim()!==bankData.bank||account.value.trim()!==bankData.account;
  payInfo.textContent=unsaved?'收款帳號有未儲存的修改，請先確認保存。':r.error||(r.total!==null?'本次合計 '+money(r.total)+'｜請核對後再複製':'');
  payPreview.value=unsaved?'':r.message;payCopy.disabled=unsaved||!r.ready;
 }
 // Local inquiry drafts are separate from official bookings, quotations and bank settings.
 const draftKey='lili-quick-inquiry-drafts-v1',draftScope=f?.id||'',history=section('詢價紀錄・續編（本機）',false),historyInfo=crmEl('p','','muted'),historyList=crmEl('div'),draftLabel=crmInput(history.body,'詢價辨識名稱（選填）','','text');draftLabel.maxLength=80;
 let draftId='',draftRevision='',draftPrevious=null;
 history.body.append(historyInfo,button('儲存目前試算',()=>{if(persistDraft())toast('已保存本機詢價紀錄');},'primary'),historyList);
 body.insertBefore(history.e,form);
 const snapshotInquiry=()=>({c:cats.value,d:dogs.value,r:rabbits.value,med:med.value,walk:walk.value,km:km.value,rabbit:rabbitValues(),addons:addonValues(),periods:periods.map(p=>({a:p.a,b:p.b,n:p.n})),exclude:exclude.checked,planMode:planMode.value,lifeTrips:lifeTrips.value,familySource:familySource?.checked===true,extension:{kind:extensionKind.value,minutes:extensionMinutes.value,adopted:structuredClone(adopted)},load:{band:loadBand.value,adopted:structuredClone(adoptedLoad)}});
 function readInquiryDrafts(){
  const v=JSON.parse(localStorage.getItem(draftKey)||'[]');
  if(!Array.isArray(v)||v.length>100||v.some(x=>!x||typeof x.id!=='string'||typeof x.scope!=='string'||typeof x.updated!=='string'||typeof x.label!=='string'||!x.data||typeof x.data!=='object'||!Array.isArray(x.data.periods)||x.data.periods.length>100||!Array.isArray(x.copies)||x.copies.length>30||x.copies.some(y=>!y||!['rabbit','quote'].includes(y.stage)||typeof y.text!=='string'||y.text.length>30000||typeof y.date!=='string')))throw Error('詢價紀錄格式異常');
  return v;
 }
 function persistDraft(stage='',text=''){
  try{
   const now=new Date().toISOString(),v=readInquiryDrafts(),existing=v.find(x=>x.id===draftId);
   if(draftId&&(!existing||existing.updated!==draftRevision))throw Error('這筆紀錄已在另一個視窗變更，請重新載入以免覆蓋。');
   if(!existing&&v.length>=100)throw Error('詢價紀錄已滿100筆，請先移除不需要的紀錄。');
   const copies=existing?.copies?.slice()||[];
   if(stage&&text&&(!copies.length||copies.at(-1).stage!==stage||copies.at(-1).text!==text)){if(copies.length>=30)throw Error('此筆複製紀錄已滿30則，請另開新詢價保存。');copies.push({stage,text,date:now});}
   const record={id:existing?.id||crypto.randomUUID(),scope:draftScope,label:draftLabel.value.trim().slice(0,80),updated:now,data:snapshotInquiry(),copies};
   localStorage.setItem(draftKey,JSON.stringify([record,...v.filter(x=>x.id!==record.id)]));draftId=record.id;draftRevision=now;draftPrevious=JSON.stringify(record.data);renderHistory();return true;
  }catch(e){toast('詢價紀錄未保存：'+e.message);return false;}
 }
 async function copyInquiryText(field,stage){
  const value=field.value;if(!value)return;
  // Save input state even if Android later requires a manual clipboard action.
  const saved=persistDraft();let copied=false;
  try{await navigator.clipboard.writeText(value);copied=true;}catch{field.focus({preventScroll:true});field.select();try{copied=document.execCommand('copy');}catch{}}
  if(copied){const archived=saved&&persistDraft(stage,value);toast(archived?'已複製，並保存本機詢價紀錄。':'已複製，但詢價紀錄未能完整保存。');}
  else toast('已選取文字，請使用手機的複製功能。'+(saved?' 試算已保留。':''));
 }
 function restoreInquiry(record){
  const x=record.data,assign=(i,v)=>{if(i)i.value=String(v??'');};
  for(const [i,v] of [[cats,x.c],[dogs,x.d],[rabbits,x.r],[med,x.med],[walk,x.walk],[km,x.km],[rabbitMode,x.rabbit?.mode||'pending'],[rabbitStart,x.rabbit?.start||'deep'],[rabbitBasicMinutes,x.rabbit?.basicMinutes??rabbitBundles.basic.minutes],[rabbitBasicFee,x.rabbit?.basicFee??rabbitBundles.basic.fee],[rabbitDeepMinutes,x.rabbit?.deepMinutes??rabbitBundles.deep.minutes],[rabbitDeepFee,x.rabbit?.deepFee??rabbitBundles.deep.fee],[planMode,x.planMode],[lifeTrips,x.lifeTrips],[extensionKind,x.extension?.kind],[extensionMinutes,x.extension?.minutes],[loadBand,x.load?.band],[draftLabel,record.label]])assign(i,v);
  rabbitCountBefore=Number(rabbits.value);
  const previousFee=rabbitDeepFeeForMinutes(rabbitDeepMinutes.value);rabbitDeepPricing.value=rabbitCountBefore>1?'manual':x.rabbit?.deepPricing==='auto'?'auto':x.rabbit?.deepPricing==='manual'?'manual':previousFee!==null&&Number(rabbitDeepFee.value)===previousFee?'auto':'manual';
  const retiredPlant=Number(x.addons?.plant||0)>0;
  for(const [k,i] of Object.entries(addonInputs))assign(i,x.addons?.[k]??0);
  assign(addonAdjust,retiredPlant?0:x.addons?.adjust??0);assign(addonMinutes,retiredPlant?'':x.addons?.minutes);assign(addonTimeFee,retiredPlant?'':x.addons?.timeFee);
  autoMinutes=false;autoFee=false;wasStandard=!!addonTimeDefaults(Object.fromEntries(Object.entries(addonInputs).map(([k,i])=>[k,i.value])));
  exclude.checked=x.exclude===true;if(familySource)familySource.checked=x.familySource===true;
  adopted=structuredClone(x.extension?.adopted||{});adoptedLoad=structuredClone(x.load?.adopted||{});
  for(const p of periods.splice(0))p.row.remove();
  for(const v of x.periods){addPeriod();const p=periods.at(-1);p.a=String(v.a||'');p.b=String(v.b||'');p.n=[1,2,3,4].includes(v.n)?v.n:1;for(const [j,b] of [...p.row.querySelectorAll('.quick-count-wheel button')].entries())b.setAttribute('aria-pressed',String(j+1===p.n));updatePeriod(p);const wheel=p.row.querySelector('.quick-count-wheel .booking-scroll');if(wheel)wheel.scrollTop=(p.n-1)*32;}
  if(!periods.length)addPeriod();for(const p of periods)updatePeriod(p);
  draftId=record.id;draftRevision=record.updated;draftPrevious=JSON.stringify(snapshotInquiry());history.e.open=false;draw();renderHistory();toast(retiredPlant?'已帶回試算；舊澆水加購已停用，請重新確認其他特寵工時與費用。原複製文字仍保留。':'已帶回試算條件；依現行價目重算，原複製文字仍保留。');
 }
 function renderHistory(){
  historyList.replaceChildren();let v;
  try{v=readInquiryDrafts().filter(x=>x.scope===draftScope);}catch(e){historyInfo.textContent='無法讀取本機詢價紀錄，不會覆蓋。';return;}
  historyInfo.textContent=(draftId?'正在續編一筆紀錄。':'可先保存或複製第一段，之後再從這裡續編。')+' 僅本機、非正式預約或報價；載入依當下價目重新試算，原複製文字保留。';
  if(!v.length){historyList.append(crmEl('p','尚無詢價紀錄。','muted'));return;}
  for(const record of v){
   const x=record.data,row=crmEl('div','','booking-visit');
   const counts=(Number(x.c)||0)+'喵／'+(Number(x.d)||0)+'犬／'+(Number(x.r)||0)+'兔';
   row.append(crmEl('strong',record.label?record.label+'｜'+counts:counts),crmEl('small',new Date(record.updated).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})+'｜'+(record.copies.some(c=>c.stage==='quote')?'有報價複製紀錄':record.copies.some(c=>c.stage==='rabbit')?'已複製兔寶詢問':'試算草稿')+(draftId===record.id?'｜目前續編':''),'muted'));
   if(x.periods.some(p=>p.a))row.append(crmEl('small',x.periods.filter(p=>p.a).map(p=>p.a+(p.b&&p.b!==p.a?'～'+p.b:'')).join('、'),'muted'));
   row.append(button('續編這筆詢價',async()=>{if(record.id===draftId)return;if((!draftPrevious||JSON.stringify(snapshotInquiry())!==draftPrevious)&&!await confirmAction('載入這筆詢價？','會替換目前畫面上未儲存的試算；已保存的其他紀錄不受影響。','載入'))return;try{const fresh=readInquiryDrafts().find(x=>x.id===record.id&&x.scope===draftScope);if(!fresh)return toast('這筆詢價紀錄已不存在');restoreInquiry(fresh);}catch(e){toast('無法載入詢價：'+e.message);}}));
   if(record.copies.length){const saved=section('已複製文字（歷史）',false);for(const c of record.copies){const t=crmEl('textarea');t.rows=4;t.readOnly=true;t.value=c.text;t.setAttribute('aria-label',c.stage==='rabbit'?'歷史兔寶詢問文字':'歷史報價文字');saved.body.append(crmEl('small',(c.stage==='rabbit'?'兔寶照護方式':'完整報價')+'｜'+new Date(c.date).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}),'muted'),t);}row.append(saved.e);}
   row.append(button('移除此筆詢價',async()=>{if(!await confirmAction('移除此筆詢價？','只刪除本機試算與複製紀錄，不影響家庭或正式預約。','移除'))return;try{const v=readInquiryDrafts(),old=v.find(x=>x.id===record.id);if(!old||old.updated!==record.updated)return toast('紀錄已變更，請重新開啟');localStorage.setItem(draftKey,JSON.stringify(v.filter(x=>x.id!==record.id)));if(draftId===record.id){draftId='';draftRevision='';draftPrevious=null;}renderHistory();}catch(e){toast('無法移除：'+e.message);}},'clear'));
   historyList.append(row);
  }
 }
 history.body.addEventListener('input',e=>e.stopPropagation());history.body.addEventListener('change',e=>e.stopPropagation());
 // Payment-only inputs need not rebuild the quick quote or reset confirmation.
 for(const event of ['input','change'])paymentBody.addEventListener(event,e=>{e.stopPropagation();drawPayment();});

 function draw(){
  drawRabbit();
  walk.parentElement.hidden=!(Number(dogs.value)>0);
  const pureCat=Number(cats.value)>0&&Number(cats.value)<=6&&Number(dogs.value)===0;planBox.hidden=!pureCat;
  const input={c:cats.value===''?NaN:cats.value,d:dogs.value===''?NaN:dogs.value,med:med.value,walk:walk.value,km:km.value,periods:periods.map(p=>({a:p.a,b:p.b,n:p.n})),excludeHoliday:exclude.checked,addons:addonValues(),rabbit:rabbitValues(),familyRates:familySource?.checked?familyRates:undefined,extension:{kind:extensionKind.value,minutes:extensionMinutes.value,adopted},load:{band:loadBand.value,adopted:adoptedLoad}};
  extensionMinutes.closest('label').hidden=extensionKind.value==='none';
  extensionHint.textContent=extensionKind.value==='none'?'選擇加時用途與分鐘，即可在下方方案採用試算；負荷只提供內部參考，未採用不加價。':'加時按純照護費換算，每15分鐘向上取至 NT$25 級距，再依實際分鐘比例取整。不含車程、節日、特寵加購；每趟相同，未採用不進報價。';
  const baseline=quickPeriodQuote(input,currentRates());
  const mode=pureCat?planMode.value:'compare';
  mixFields.hidden=mode!=='mix';companionTrips.hidden=mode!=='mix';
  if(mode==='mix'){lifeTrips.max=String(baseline.trips||0);const n=Number(lifeTrips.value);companionTrips.textContent=baseline.trips&&lifeTrips.value!==''&&Number.isSafeInteger(n)&&n>=0&&n<=baseline.trips?'陪伴專案 '+(baseline.trips-n)+' 趟｜本期共 '+baseline.trips+' 趟':'請先選日期，並填寫生活照顧趟數；其餘自動分配為陪伴專案。';}
  const q=mode==='compare'?baseline:quickPeriodQuote({...input,planMode:mode,lifeTrips:lifeTrips.value},currentRates());
  periodSummary.textContent=baseline.error?'請確認日期、毛寶數量及車程欄位。':baseline.trips?'共 '+baseline.trips+' 趟｜'+baseline.dateLabel:'尚未指定日期・常態單趟報價';
  advanced.e.hidden=!baseline.trips;
  cards.replaceChildren();cards.hidden=false;studioBox.update(quickPeriodQuote({...input,addons:undefined,rabbit:undefined,extension:undefined,load:undefined},currentRates()));
  const hasRabbit=Number(rabbits.value)>0;if(hasRabbit){rabbitScheduleInfo.textContent=q.rabbit?.pending?q.rabbit.reason:q.rabbit?.active?rabbitSummaryLines(q.rabbit,true).join('\n'):'先設定貓兔數量與日期。';}
  outputTitle.textContent=hasRabbit?'第二段｜完整報價（家長選好兔寶方案後）':'可直接貼到 LINE 的回覆';outputHint.hidden=!hasRabbit;
  if(q.error){cards.append(crmEl('p',q.error,'issue'));if(legacyOut)legacyOut.textContent=q.error;preview.value='';output.hidden=true;copy.disabled=true;paymentQuote=q;drawPayment();return;}
  if(!q.options.length&&Number(cats.value)>=7&&Number(dogs.value)===0)cards.append(crmEl('p','七喵以上需個別報價。原多貓價目只供內部參考，不自動承諾分鐘或金額。','issue'));
  for(const o of q.options){
   const card=crmEl('div','','booking-visit');card.append(crmEl('strong',(o.recommended?'推薦｜':o.reference?'參考｜':'')+o.title),crmEl('strong',(q.rabbit?.active?'原喵／犬寶 ': '')+(q.addons.active&&q.addons.minutes===null?'原方案 '+o.min+' 分鐘（待評估）':o.min+' 分鐘')+' · '+money((o.unit??o.fee)+(q.uniformSurcharge??0))+'／趟'+(q.addons.pending?' 起':'')+(q.trips&&q.uniformSurcharge===null?'（常態）':''),'quick-price'),crmEl('p',o.detail),crmEl('small','計價依據：'+rateBasis(Number(cats.value),Number(dogs.value)),'muted'));
   if(o.baseSource==='家庭專屬價')card.append(crmEl('small','已帶入本機家庭專屬價：'+money(o.baseFee)+'／'+o.baseMin+' 分鐘','muted'));else if(familySource?.checked)card.append(crmEl('small','未找到唯一適用專屬價，此方案仍以現行價目試算。','muted'));
   if(q.addons.active)card.append(crmEl('p','其他特寵加購 '+money(q.addons.subtotal)+(q.addons.timeFee>0?'＋額外工時 '+money(q.addons.timeFee):'')+'／趟'+(q.addons.pending?'｜工時或費用待確認':''),'muted'));
   if(q.rabbit?.active){
    if(q.rabbit.pending)card.append(crmEl('p','原喵／犬寶方案參考，兔寶工時及金額尚未計入。','issue'));
    else for(const v of o.rabbitVariants||[])card.append(crmEl('p','＋兔寶'+v.title+'：'+v.min+' 分鐘，'+money(v.unit??o.fee+v.fee)+'／趟'+(!q.travelKnown?'（未含車程）':'')+(q.mixed?'（常態；日期待分配）':'（常態）'),'crm-result'));
   }
   if(o.unit!==null)card.append(crmEl('small',(q.travel===0?'本次無需車程費用':'已含車程費用')+(q.uniformSurcharge>0?'；已含本期檔期加成':'')));else card.append(crmEl('small','內部基礎費率；尚未計入車程費用，不直接對外報價'));
   if(extensionKind.value!=='none'&&!o.reference){
    const e=o.extension;
    if(e){
     card.append(crmEl('p',(o.extensionAccepted?'已採用｜':'建議加時｜')+e.minutes+' 分鐘 '+money(e.fee)+'／趟（每15分鐘 '+money(e.per15)+'）','crm-result'));
     card.append(crmEl('small','依 '+e.description+' '+money(e.basis.fee)+'／'+e.basis.min+' 分鐘換算；採用後報價及收款訊息同步更新。','muted'));
     if(e.upgrade)card.append(crmEl('p','若已包含完整陪伴專案內容，建議改選既有 '+e.upgrade.min+' 分鐘陪伴專案 '+money(e.upgrade.fee)+'（純照護費）；只有額外互動才採加時。','issue'));
     card.append(button(o.extensionAccepted?'取消加時':'採用此加時 '+money(e.fee),()=>{if(o.extensionAccepted)delete adopted[o.service];else adopted[o.service]=e.signature;delete adoptedLoad[o.service];draw();},o.extensionAccepted?'':'primary'));
    }else card.append(crmEl('p',extensionKind.value==='companion'&&Number(dogs.value)>0?'犬寶或犬喵整合尚無已確認的獨立陪伴費率，請個別評估。':'請填寫有效加時分鐘（1～720）；無現行或專屬費率者需個別評估。','issue'));
   }
   if(o.load){
    const l=o.load;
    card.append(crmEl('p',l.label+'｜照護費參考 '+money(l.lowFee)+(l.highFee!==l.lowFee?'～'+money(l.highFee):'')+'／趟（不含車程、特殊檔期、特寵）','crm-result'));
    card.append(crmEl('small','依此方案'+(o.extensionAccepted?'含已採用加時':'原')+'工時計算；僅供內部議價，不降低目前照護費、不自動加乘。','muted'));
    if(o.loadAccepted)card.append(button('取消負荷參考價',()=>{delete adoptedLoad[o.service];draw();}));
    else for(const n of [...new Set([l.adoptLow,l.adoptHigh])])if(n>o.serviceFee)card.append(button('採用照護費 '+money(n)+'／趟',()=>{adoptedLoad[o.service]={signature:l.signature,amount:n};draw();}));
   }
   if(q.trips&&!o.reference){
    const breakdown=crmEl('div','','crm-result quick-breakdown');
    const n=o.selectedTrips??q.trips,base=o.unit??o.fee;
    if(q.mixed){
     if(q.uniformSurcharge!==null)breakdown.append(crmEl('p','本期單趟 '+money(base+q.uniformSurcharge)+' × '+n+' 趟 = '+money((base+q.uniformSurcharge)*n)));
     else{breakdown.append(crmEl('p','常態 '+money(base)+' × '+n+' 趟 = '+money(base*n)));for(const band of q.bands)breakdown.append(crmEl('small',band.label+' '+money(base+band.fee)+'／趟（日期待分配）'));}
    }else{
     for(const band of q.bands)breakdown.append(crmEl('p',band.label+' '+money(base)+(band.fee?' ＋ '+money(band.fee)+' ＝ '+money(base+band.fee):'')+'／趟 × '+band.n+' 趟 = '+money((base+band.fee)*band.n)));
     if(q.rabbit?.active&&!q.rabbit.pending)breakdown.append(crmEl('p','兔寶加購合計 '+money(q.rabbit.total)+'｜全期照護 '+o.rabbitMinutesTotal+' 分鐘'));
     if(o.total!==null)breakdown.append(crmEl('strong',(q.addons.pending||q.rabbit?.pending?'已知項目預估合計 ':'本次預估合計 ')+money(o.total),'quick-total'));
     else breakdown.append(crmEl('strong','照護費小計 '+money(o.baseTotal+q.holidayTotal),'quick-total'),crmEl('small','未含車程費用，僅供內部參考'));
    }
    card.append(breakdown);
   }
   cards.append(card);
  }
  if(q.mixed){const combined=crmEl('div','','booking-visit');combined.append(heading('混搭報價合計'));if(q.rabbit?.active&&!q.rabbit.pending)combined.append(crmEl('p','兔寶加購合計 '+money(q.rabbit.total)+'｜全期照護 '+q.combinedMinutes+' 分鐘'));if(q.uniformSurcharge===null)combined.append(crmEl('p','全期檔期加成 '+money(q.holidayTotal)+'（不需先分配日期）'));combined.append(crmEl('strong',(q.combinedTotal===null?'未含車程費用小計 ':q.addons.pending||q.rabbit?.pending?'已知項目預估合計 ':'本次預估合計 ')+money(q.combinedTotal??q.combinedBase+q.holidayTotal),'quick-total'));cards.append(combined);}
  if(q.travelKnown)cards.append(crmEl('p',q.travel===0?'服務距離已確認，無需車程費用':'每趟車程費用 '+money(q.travel),'muted'));
  for(const msg of q.warnings)cards.append(crmEl('p',msg,'issue'));
  cards.append(crmEl('p',q.trips?'已依所選日期與現行檔期規則試算；不代表已成立預約。':'常態檔期參考；特殊檔期及正式預約仍須另行確認。','muted'));
  if(legacyOut){const a=legacyQuoteReference(Number(cats.value),Number(dogs.value),legacyService.value,legacyMinutes.value,currentRates());if(a){const total=q.travelKnown?a.estimate+q.travel:null;legacyOut.textContent=['時間最接近的現行方案：'+a.nearest.title+'｜'+a.nearest.min+' 分鐘／'+money(a.nearest.fee+(q.travelKnown?q.travel:0))+(q.travelKnown?'（含車程費用）':'（照護費參考）'),'依原規格試算：以 '+a.basis.title+' '+a.basis.min+' 分鐘的費率為基準',legacyMinutes.value+' 分鐘 ÷ 60 × '+money(a.hourly)+'／小時（時薪顯示四捨五入）','比例試算照護費 '+money(a.estimate)+(total!==null?'；含車程費用 '+money(total)+'／趟':''),'非正式報價，須由保姆確認最低服務時間、照護內容與承接意願。'].join('\n');}else legacyOut.textContent=legacyMinutes.value?'此規格需個別評估，無可用的標準比例參考。':'輸入分鐘數，即可比較最接近的現行方案。';}preview.value=q.message;output.hidden=false;copy.disabled=!q.message;outputHint.textContent=hasRabbit?(q.rabbit?.pending?'先確認兔寶照護方式、日期與套組工時費用，再產生完整報價。':q.addons.pending?'其他加購尚未確認，請先補齊工時與費用。':'已合併兔寶照護與原喵寶／犬寶方案，無需另外手填金額。'):'';paymentQuote=q;drawPayment();
 }
 body.addEventListener('input',draw);body.addEventListener('change',draw);draw();draftPrevious=JSON.stringify(snapshotInquiry());renderHistory();dlg.showModal();
}

// Internal scenario calculator. No client information or private rates are embedded in the public app.
function buildCustomStudio(root,conditions){
 const key='lili-internal-quote-anchors-v1';let anchors=[];try{const a=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(a))anchors=a.filter(x=>x&&typeof x.name==='string');}catch{}
 const state=crmEl('p','','muted'),basis=crmEl('select'),applyBasis=button('帶入參考工時／費率',()=>{applyReference();});
 const source=crmEl('p','優先比對物種及數量；歷史條件未完全相同時，只提供可調整的內部參考。','muted');
 root.append(heading('進階報價工作室'),state,source,basis,applyBasis);
 const work=section('照護工時與額外負荷',true),g=crmEl('div','','crm-fields');
 const taskPanel=crmEl('div','','task-estimator'),taskGrid=crmEl('div','','crm-fields'),taskInfo=crmEl('div','','crm-result');
 taskPanel.append(crmEl('p','先填同一趟要照護的設備與空間，再切換服務深度。沒有的項目填 0；未知數量留空。','muted'));
 const depth=crmEl('select');depth.setAttribute('aria-label','清洗深度');for(const [v,t] of [['full','全細洗｜完整清洗'],['refill','純補不洗｜補給＋砂盆'],['maintenance','維護洗｜指定數量清洗']]){const o=crmEl('option',t);o.value=v;depth.append(o);}taskPanel.append(depth,taskGrid);
 const devices=[['bowls','一般食／水碗',1.5,.5],['feeders','餵食器碗',2,.75],['fountains','自動飲水機',8,1]].map(([key,label,full,refill])=>{const i=crmInput(taskGrid,label+'數量','');i.min='0';i.step='1';return {key,label,full,refill,i};});
 const litter=crmInput(taskGrid,'貓砂盆數量',''),floors=crmInput(taskGrid,'照護樓層數','1'),zones=crmInput(taskGrid,'獨立照護空間數','1'),doors=crmInput(taskGrid,'需擋貓的門禁進出次數','');
 for(const i of [litter,floors,zones,doors]){i.min='0';i.step='1';}floors.min='1';zones.min='1';
 const waterLabel=labelText(crmEl('label'),'水源／備品位置'),water=crmEl('select');for(const [v,t] of [['local','各層可就近取用'],['shared','集中一處，需跨樓層搬運']]){const o=crmEl('option',t);o.value=v;water.append(o);}waterLabel.append(water);taskGrid.append(waterLabel);
 const partial=crmEl('div','','crm-fields task-partial');taskPanel.append(partial);for(const d of devices){d.wash=crmInput(partial,d.label+'需洗數量','0');d.wash.min='0';d.wash.step='1';}
 const extras=section('清潔、回報與額外搬運',true),eg=crmEl('div','','crm-fields');extras.body.append(eg);
 const setup=crmInput(eg,'備料／收尾分鐘','10'),spot=crmInput(eg,'地面／落屑清潔分鐘','0'),special=crmInput(eg,'個別照護／其他分鐘','0'),report=crmInput(eg,'照護日誌／回報分鐘','8'),runs=crmInput(eg,'額外往返搬運分鐘','0');
 for(const i of [setup,spot,special,report,runs]){i.min='0';i.step='1';}
 const coeff=section('每項時間係數與預留（暫定，可調）',false),cg=crmEl('div','','crm-fields');coeff.body.append(cg);
 const coef=(label,value)=>{const i=crmInput(cg,label,String(value));i.min='0';i.step='0.25';return i;};
 for(const d of devices){d.rFull=coef(d.label+'清洗／分',d.full);d.rRefill=coef(d.label+'補給／分',d.refill);}
 const litterRate=coef('每盆砂盆清理與拍照',2.5),floorLocal=coef('每額外樓層・就近取用',2),floorShared=coef('每額外樓層・集中搬運',5),zoneRate=coef('每額外空間整理切換',1),doorRate=coef('每次門禁擋貓',1),bufferLow=coef('順利預留％',10),bufferHigh=coef('較慢預留％',20);
 const rateHint=crmEl('p','係數為依整體與分區實務工時初步校準的可調估值，不是逐項實測。清洗含移除剩食、擦乾、補給及復位；餵食器僅洗碗，不含整機維修。砂盆含一般清理與拍照，軟便、嘔吐、全盆洗等額外工作另計。樓層搬運與門禁分開，不重複加時間。','muted');
 taskPanel.append(extras.e,coeff.e,rateHint,taskInfo);
 work.body.append(taskPanel,g);
 const base=crmInput(g,'基礎照護分鐘',''),floor=crmInput(g,'樓層額外分鐘','0'),clean=crmInput(g,'清潔額外分鐘','0'),extra=crmInput(g,'其他任務分鐘','0'),recovery=crmInput(g,'案後整理分鐘','0');for(const i of [base,floor,clean,extra,recovery])i.min='0';
 const baseFields=[base,floor,clean,extra].map(i=>i.closest('label'));
 function taskEstimate(){
  const invalid=[],parts=[],quantity=(i,label,min=0)=>{const n=nonnegative(i);if(n===null||!Number.isSafeInteger(n)||n<min){invalid.push(label);return null;}return n;},add=(label,n,r)=>{if(n===null)return;if(!Number.isFinite(r)||r<0){invalid.push(label+'係數');return;}parts.push([label,n,r,n*r]);};
  for(const d of devices){const n=quantity(d.i,d.label);if(n===null)continue;const washed=depth.value==='full'?n:depth.value==='refill'?0:quantity(d.wash,d.label+'需洗數量');if(washed===null)continue;if(washed>n){invalid.push(d.label+'清洗數超過總數');continue;}if(washed)add(d.label+'清洗',washed,nonnegative(d.rFull));if(n-washed)add(d.label+'純補給',n-washed,nonnegative(d.rRefill));}
  const l=quantity(litter,'貓砂盆'),f=quantity(floors,'照護樓層',1),z=quantity(zones,'獨立空間',1),d=quantity(doors,'門禁進出次數');
  add('砂盆清理與拍照',l,nonnegative(litterRate));add('額外樓層與搬運',f===null?null:f-1,nonnegative(water.value==='shared'?floorShared:floorLocal));add('額外空間切換',z===null?null:z-1,nonnegative(zoneRate));add('門禁擋貓',d,nonnegative(doorRate));
  for(const [label,i] of [['備料／收尾',setup],['地面／落屑清潔',spot],['個別照護／其他',special],['照護日誌／回報',report],['額外搬運',runs]]){const n=nonnegative(i);if(n===null)invalid.push(label);else parts.push([label,1,n,n]);}
  const raw=parts.reduce((a,p)=>a+p[3],0),lo=nonnegative(bufferLow),hi=nonnegative(bufferHigh);if(lo===null||hi===null||lo>hi||hi>100)invalid.push('預留比例（0～100％，順利不得高於較慢）');
  const round=n=>Math.ceil(n/5)*5,valid=invalid.length===0,low=valid?round(raw*(1+lo/100)):null,high=valid?round(raw*(1+hi/100)):null,total=valid?round(raw*(1+(lo+hi)/200)):raw;
  return {invalid,parts,raw,total,low,high};
 }
 function taskMode(){return basis.value==='manual';}
 function displayTaskMode(){const manual=taskMode();taskPanel.hidden=!manual;partial.hidden=depth.value!=='maintenance';for(const x of baseFields)x.hidden=manual;}

 const loads=section('主觀難度與承接意願',true),lg=crmEl('div','','crm-fields');loads.body.append(lg);
 const loadExplanation=crmEl('p','沿用上方照護負荷參考，不另設星數。','muted');lg.append(loadExplanation);
 const willingness=crmEl('select');for(const [v,t] of [['unknown','尚待評估'],['yes','願意承接'],['price','報酬合理即可'],['conditional','須先調整合作條件'],['no','目前不考慮承接']]){const o=crmEl('option',t);o.value=v;willingness.append(o);}loads.body.append(willingness,crmEl('p','負荷參考是價格區間，不是自動加價；承接意願獨立評估。','muted'));
 const rates=section('內部勞務時薪與交通',true),rg=crmEl('div','','crm-fields');rates.body.append(rg);
 const baseRate=crmInput(rg,'基礎時薪',''),suggestRate=crmInput(rg,'建議時薪',''),wishRate=crmInput(rg,'意願時薪',''),travelInput=crmInput(rg,'車程費用（選填）',''),premium=crmInput(rg,'獨立額外費用','0');for(const i of [baseRate,suggestRate,wishRate,travelInput,premium])i.min='0';
 const rateNote=crmEl('p','','muted');rates.body.append(rateNote);
 function standardWage(){const c=conditions(),n=Number(c.c),d=Number(c.d);if(d!==0||!Number.isSafeInteger(n)||n<1)return null;const count=Math.min(n,6),r=currentRates(),x=rate(count,0,'生活照顧',r),y=rate(count,0,'陪伴專案',r);return x&&y?{base:Math.round(x.fee*60/x.min),suggest:Math.round(y.fee*60/y.min),count}:null;}
 const wageButton=button('帶入常態價目換算時薪',()=>{const r=standardWage();if(!r)return;baseRate.value=String(r.base);suggestRate.value=String(r.suggest);wishRate.value=String(r.suggest);render();});rates.body.append(wageButton);
 let seededWage=false;
 function taskWages(){const r=standardWage();wageButton.hidden=!taskMode()||!r;rateNote.textContent=taskMode()&&r?'內部時薪參考：現行 '+(r.count<=2?'1～2':'3～6')+' 貓方案換算 '+money(r.base)+'／'+money(r.suggest)+'，不代表多貓適用正式價目；意願價預設同建議價，可自行調整。':'';if(taskMode()&&!root.hidden&&!seededWage&&r&&[baseRate,suggestRate,wishRate].every(i=>i.value==='')){baseRate.value=String(r.base);suggestRate.value=String(r.suggest);wishRate.value=String(r.suggest);seededWage=true;}}

 const result=crmEl('div','','crm-result'),anchorSection=section('定價錨點庫（本機）',false),ag=crmEl('div','','crm-fields');anchorSection.body.append(crmEl('p','僅存此瀏覽器，不會寫進公開網站、Google Drive 或家庭檔案。建議使用匿名代稱。','muted'),ag);
 const file=crmEl('input');file.type='file';file.accept='.json,application/json';file.hidden=true;anchorSection.body.prepend(button('匯入歷史錨點 JSON',()=>file.click(),'primary'),file);
 const name=crmInput(ag,'錨點名稱','','text'),memo=crmEl('textarea');memo.placeholder='任務、執行人數、歷史報酬、實際工時、再次承接意願等';anchorSection.body.append(memo);
 const saved=crmEl('div'),persist=()=>{try{localStorage.setItem(key,JSON.stringify(anchors));return true;}catch{toast('本機儲存失敗，錨點未保存');return false;}};
 const positive=i=>i.value.trim()!==''&&Number.isFinite(Number(i.value))&&Number(i.value)>0?Number(i.value):null;
 const nonnegative=i=>i.value.trim()!==''&&Number.isFinite(Number(i.value))&&Number(i.value)>=0?Number(i.value):null;
 let refs=[],lastQ=null,lastRefKey='',manualChoice=false,autoValues=null,autoRef='';
 const recommended=()=>refs.find(x=>x.match===true);
 function applyReference(){const i=refs.find(x=>x.id===basis.value);if(!i||i.min===null||i.hourly===null)return;base.value=String(i.min);baseRate.value=String(i.hourly);suggestRate.value=String(i.hourly);wishRate.value=String(i.hourly);autoValues=[base,baseRate,suggestRate,wishRate].map(x=>x.value);autoRef=i.id;render();}
 function normalizeAnchor(a){if(!a||typeof a.id!=='string'||!a.id.trim()||typeof a.name!=='string'||!a.name.trim())throw Error('錨點缺少名稱或識別碼');const kind=a.kind==='context'?'context':'reference';const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;const count=n=>Number.isSafeInteger(n)&&n>=0;if(kind==='reference'&&(!finite(a.min)||!finite(a.hourly)))throw Error('數值錨點需要有效工時與費率');const range=count(a.catsMin)&&count(a.catsMax)&&a.catsMin<=a.catsMax&&count(a.dogs);return {id:a.id.slice(0,120),name:a.name.slice(0,160),kind,min:kind==='reference'?a.min:null,hourly:kind==='reference'?a.hourly:null,memo:typeof a.memo==='string'?a.memo.slice(0,6000):'',...(range?{catsMin:a.catsMin,catsMax:a.catsMax,dogs:a.dogs}:{}),preferred:a.preferred===true};}
 file.onchange=async()=>{try{const selected=file.files?.[0];if(!selected)return;if(selected.size>1024*1024)throw Error('檔案過大');const parsed=JSON.parse(await selected.text());if(parsed.schema!=='lili-quote-anchors-v2'||!Array.isArray(parsed.anchors)||parsed.anchors.length>200)throw Error('不是有效的錨點備份');const incoming=parsed.anchors.map(normalizeAnchor),old=anchors;const byId=new Map(anchors.map(a=>[a.id,a]));let n=0;for(const a of incoming)if(!byId.has(a.id)){byId.set(a.id,a);n++;}anchors=[...byId.values()];if(!persist()){anchors=old;return;}refreshRefs();drawAnchors();render();toast('已匯入 '+n+' 個本機錨點');}catch(e){toast('錨點匯入失敗：'+e.message);}finally{file.value='';}};
 const save=button('將目前試算收為錨點',()=>{const n=name.value.trim(),r=positive(suggestRate),est=taskMode()?taskEstimate():null,m=est?(est.invalid.length||est.total<=0?null:Math.ceil(est.total)):positive(base);if(!n||m===null||r===null)return toast('請先輸入名稱、完整工時及建議時薪');const values=est?[m,nonnegative(recovery)]:[base,floor,clean,extra,recovery].map(nonnegative);if(values.some(v=>v===null))return toast('請確認額外工時');const total=values.reduce((a,v)=>a+v,0);const c=conditions(),cn=Number(c.c),dn=Number(c.d);const record={id:crypto.randomUUID(),name:n,kind:'reference',min:total,hourly:r,memo:memo.value+(est?'\n任務試算（暫定）：'+est.parts.map(p=>p[0]+' '+p[1]+' × '+p[2]+' 分').join('；'):''),loadBand:conditions().load||'',willingness:willingness.value,...(Number.isSafeInteger(cn)&&cn>=0&&Number.isSafeInteger(dn)&&dn>=0?{catsMin:cn,catsMax:cn,dogs:dn}:{})};anchors.push(record);if(!persist()){anchors.pop();return;}name.value='';memo.value='';refreshRefs();drawAnchors();toast('已保存本機錨點');});
 anchorSection.body.append(save,saved);
 function drawAnchors(){saved.replaceChildren();if(!anchors.length)saved.append(crmEl('p','目前沒有本機錨點，可先用任務拆解試算。','muted'));for(const a of anchors){const row=crmEl('div','','booking-visit');row.append(crmEl('strong',a.name),crmEl('p',a.kind==='context'?'僅供情境及承接條件參考':a.min+' 分鐘｜'+money(a.hourly)+'／小時'),crmEl('p',a.memo||'無補充','muted'),button('刪除錨點',async()=>{if(!await confirmAction('刪除錨點？','只刪除此瀏覽器內的參考資料。','刪除'))return;const old=anchors;anchors=anchors.filter(x=>x.id!==a.id);if(!persist()){anchors=old;return;}refreshRefs();drawAnchors();},'clear'));saved.append(row);}}
 function refreshRefs(){const old=basis.value,c=conditions(),cn=Number(c.c),dn=Number(c.d),standard=(lastQ?.options||[]).filter(o=>Number.isFinite(o.fee)&&o.min>0).map((o,i)=>({id:'standard-'+i,name:'現行價目參考｜'+o.title,min:o.min,hourly:Math.round(o.fee*60/o.min)}));const matches=anchors.filter(a=>a.kind!=='context'&&Number.isFinite(a.min)&&a.min>0&&Number.isFinite(a.hourly)&&a.hourly>0&&Number.isSafeInteger(a.catsMin)&&Number.isSafeInteger(a.catsMax)&&a.dogs===dn&&cn>0&&a.catsMax>0).map(a=>{const delta=cn<a.catsMin?a.catsMin-cn:cn>a.catsMax?cn-a.catsMax:0;return {...a,delta,match:delta<=Math.max(3,Math.ceil(a.catsMax*.25))};}).filter(a=>a.match).sort((a,b)=>a.delta-b.delta||Number(b.preferred===true)-Number(a.preferred===true));const ids=new Set(matches.map(a=>a.id));refs=[{id:'manual',name:'依任務自行試算',min:null,hourly:null},...matches,...standard,...anchors.filter(a=>a.kind!=='context'&&!ids.has(a.id))];basis.replaceChildren();for(const a of refs){const o=crmEl('option',(a.match?'相近參考｜':'')+a.name);o.value=a.id;basis.append(o);}const best=recommended()||standard[0];if(manualChoice&&refs.some(x=>x.id===old))basis.value=old;else if(best)basis.value=best.id;else basis.value='manual';applyBasis.disabled=basis.value==='manual';const chosen=refs.find(a=>a.id===basis.value);source.textContent=chosen?.match?'參考 '+chosen.catsMin+'～'+chosen.catsMax+' 喵、'+chosen.dogs+' 犬：'+chosen.min+' 分鐘／'+money(chosen.hourly)+' 每小時。'+(chosen.delta?'目前數量超出錨點範圍 '+chosen.delta+' 隻，請核對工作量；不自動線性外推。':'仍需核對任務與環境。')+' '+(chosen.memo||''):standard.length?'可採現行價目作為工時／費率參考。':anchors.length?'未找到足夠相近的數量及物種錨點，可手動參考其他案例。':'尚未匯入歷史錨點；請先從下方錨點庫匯入。';const values=[base,baseRate,suggestRate,wishRate].map(x=>x.value),untouched=autoValues&&values.every((v,i)=>v===autoValues[i]);if(!root.hidden&&!manualChoice){if(best&&(values.every(v=>v==='')||untouched&&autoRef!==best.id))applyReference();else if(!best&&untouched){for(const x of [base,baseRate,suggestRate,wishRate])x.value='';autoValues=null;autoRef='';}else if(best&&autoRef!==best.id&&values.some(v=>v!==''))source.textContent+='｜已保留你手動輸入的數值，請確認是否重新帶入。';}}
 basis.onchange=()=>{manualChoice=true;applyBasis.disabled=basis.value==='manual';const a=refs.find(x=>x.id===basis.value);source.textContent=a&&a.id!=='manual'?(a.memo||'現行價目或本機參考')+'｜'+a.min+' 分鐘／'+money(a.hourly)+' 每小時。請核對工作量，不自動外推。':'依實際設備、空間與任務估算，不沿用歷史工時。';if(taskMode()&&autoValues){for(const [j,x] of [baseRate,suggestRate,wishRate].entries())if(x.value===autoValues[j+1])x.value='';seededWage=false;}render();};
 function render(){const c=conditions(),blocked=Number(c.d)>=3;state.textContent='沿用快速詢價條件：'+(c.c||'0')+' 喵／'+(c.d||'0')+' 犬'+(c.km!==''?'｜'+c.km+' 公里':'')+(blocked?'｜超出現行承接範圍，僅內部試算':'');
 displayTaskMode();taskWages();const est=taskMode()?taskEstimate():null;
 if(est){taskInfo.textContent=[...(est.invalid.length?['已知任務小計：'+Math.round(est.raw*10)/10+' 分鐘（非完整工時）']:['建議抓 '+est.total+' 分鐘｜預估區間 '+est.low+'～'+est.high+' 分鐘（含預留）','純任務小計：'+Math.round(est.raw*10)/10+' 分鐘']),...est.parts.filter(p=>p[3]>0).map(p=>p[0]+'：'+p[1]+' × '+p[2]+' = '+Math.round(p[3]*10)/10+' 分鐘'),...(est.invalid.length?['尚缺／需修正：'+est.invalid.join('、')]:[])].join('\n');}
 const minutes=est?[est.invalid.length?null:Math.ceil(est.total),nonnegative(recovery)]:[base,floor,clean,extra,recovery].map(nonnegative),valid=minutes.every(n=>n!==null)&&minutes.reduce((a,b)=>a+b,0)>0&&(est?est.total>0:positive(base)!==null);
 const total=minutes.reduce((a,b)=>a+(b||0),0),tr=nonnegative(travelInput)??(c.km!==''?travel(Number(c.km)):null),x=nonnegative(premium);
 const band=quoteLoadBands.find(b=>b.id&&b.id===c.load);loadExplanation.textContent=band?band.label+'｜'+money(band.low)+(band.high!==band.low?'～'+money(band.high):'')+'／小時（沿用上方選擇）':'請在上方選擇照護負荷參考（選填）。';
 const lines=['預估總工時：'+(valid?total+' 分鐘':'待確認')];if(band&&valid)lines.push('依負荷推算純照護費：'+money(Math.ceil(total*band.low/60/25)*25)+(band.high!==band.low?'～'+money(Math.ceil(total*band.high/60/25)*25):'')+'／趟（未含車程及獨立額外費用）');for(const [label,i] of [['基礎價',baseRate],['建議價',suggestRate],['意願價',wishRate]]){const r=positive(i);if(!valid||r===null||x===null){lines.push(label+'：待輸入');continue;}const amount=Math.round(total*r/60+x+(tr??0));lines.push(label+'：'+money(amount)+'／趟'+(tr===null?'（未含車程）':''));if(lastQ?.trips&&!lastQ.error&&tr!==null)lines.push('　檔期及趟數合計：'+money(amount*lastQ.trips+lastQ.holidayTotal));}
 if(blocked||willingness.value==='no'||willingness.value==='conditional')lines.push('承接條件未符合，僅保留內部試算。');lines.push('不自動生成或覆蓋正式報價。');result.textContent=lines.join('\n');}
 root.append(work.e,loads.e,rates.e,result,anchorSection.e);root.addEventListener('input',render);root.addEventListener('change',render);drawAnchors();refreshRefs();
 return {update(q){lastQ=q;const c=conditions(),newKey=JSON.stringify([root.hidden,c.c,c.d,(q?.options||[]).map(o=>[o.title,o.fee,o.min])]);if(newKey!==lastRefKey){lastRefKey=newKey;refreshRefs();}render();}};
}

function currentRates(){try{return readRates(brand.rates);}catch{return structuredClone(defaultRates);}}
function collectionSettings(){try{const v=JSON.parse(localStorage.getItem('lili-collection-bank-v1')||'null');if(collectionBankValid(v?.bank,v?.account))return v;}catch{}return {bank:'',account:''};}
function collectionRecipient(f){try{return localStorage.getItem('lili-collection-recipient-v1:'+f.id)==='爸爸'?'爸爸':'媽媽';}catch{return '媽媽';}}
function openCycleQuote(f,cycle,parent=null){quoteDialog(f,cycle,()=>{if(parent?.open)parent.close();openCycleCollection(f,cycle,false);});}
function openCycleCollection(f,cycle,direct){
 if(entry?.f!==f)return toast('家庭已切換');const owner=entry,revision=owner.rev,rs=bookingSegments(f.booking),q=confirmedCycleQuote(f,rs,cycle);
 if(!q)return openCycleQuote(f,cycle);
 const initial=collectionSettings(),opts={...initial,recipient:collectionRecipient(f)},r=confirmedCollectionMessage(q,cycle,opts);
 const valid=()=>entry===owner&&owner.rev===revision;
 if(direct&&r.ready&&navigator.clipboard?.writeText){navigator.clipboard.writeText(r.message).then(()=>toast('已複製本期收款訊息，可貼到 LINE'),()=>{if(valid())openCycleCollection(f,cycle,false);});return;}
 const body=crmEl('div'),dlg=crmDialog('本期收款訊息',body);body.append(crmEl('strong',cycle.a.replace(/-/g,'/')+(cycle.a===cycle.b?'':'～'+cycle.b.replace(/-/g,'/'))+'｜'+(quotePriorCredit(q)?'應收餘額 ':'')+money(q.total)));
 const who=profileSelect(body,'家長稱呼',[['媽媽','媽媽'],['爸爸','爸爸']],opts.recipient),settings=section('收款帳號設定（本機）',!r.ready),bank=crmInput(settings.body,'銀行代碼與名稱',initial.bank,'text'),account=crmInput(settings.body,'收款帳號',initial.account,'text');account.inputMode='numeric';account.autocomplete='off';bank.autocomplete='off';let saved=initial;
 settings.body.append(crmEl('p','與快速試算共用，僅保存於此瀏覽器，不上傳 Drive。','muted'),button('儲存本機收款帳號',()=>{const next={bank:bank.value.trim(),account:account.value.trim()};if(!collectionBankValid(next.bank,next.account))return toast('請輸入銀行代碼與名稱，以及正確純數字帳號');try{localStorage.setItem('lili-collection-bank-v1',JSON.stringify(next));saved=next;settings.e.open=false;draw();toast('已儲存本機收款帳號');}catch{toast('本機儲存失敗');}},'primary'));
 const info=crmEl('p','','muted'),preview=crmEl('textarea');preview.rows=9;preview.readOnly=true;preview.setAttribute('aria-label','本期 LINE 收款訊息');
 const copy=button('複製收款訊息',async()=>{if(!valid())return toast('預約已變動，請重新開啟');if(copy.disabled||!preview.value)return;try{await navigator.clipboard.writeText(preview.value);toast('已複製本期收款訊息，可貼到 LINE');}catch{preview.focus({preventScroll:true});preview.select();try{if(document.execCommand('copy'))return toast('已複製本期收款訊息');}catch{}toast('已選取文字，請使用手機複製功能');}},'primary');
 body.append(settings.e,info,preview,navUI(copy),navUI(button('調整本期報價',()=>{if(!valid())return toast('預約已變動，請重新開啟');if(bank.value.trim()!==saved.bank||account.value.trim()!==saved.account)return toast('請先儲存或還原收款帳號修改，再調整報價。');openCycleQuote(f,cycle,dlg);})));
 function draw(){const result=confirmedCollectionMessage(q,cycle,{...saved,recipient:who.value}),changed=bank.value.trim()!==saved.bank||account.value.trim()!==saved.account;info.textContent=changed?'帳號修改尚未儲存。':result.error||'請核對日期、費用與收款帳號。';preview.value=changed?'':result.message;copy.disabled=changed||!result.ready;}
 who.onchange=()=>{try{localStorage.setItem('lili-collection-recipient-v1:'+f.id,who.value);}catch{}draw();};bank.oninput=account.oninput=draw;draw();dlg.showModal();
}
function openHistoricalQuote(f,cycle,q){
 const body=crmEl('div','','income-review'),dlg=crmDialog('歷史預約報價',body),owner=entry,rev=owner.rev;navReadOnly.add(dlg);
 body.append(crmEl('p',cycle.a.replace(/-/g,'/')+'～'+cycle.b.replace(/-/g,'/')),crmEl('strong',money(quoteServiceTotal(q)),'income-big'),crmEl('small','已認列收入｜確認日期 '+q.date.slice(0,10),'muted'));
 for(const row of q.rows)body.append(crmEl('p',displayQuoteLabel(row)+'｜'+money(row.unit)+' × '+row.n+' 趟'));
 if(!q.exclude)for(const h of q.holidays)body.append(crmEl('p',h.name+'｜'+money(h.fee)+' × '+h.n+' 趟'));
 if(q.adjust)body.append(crmEl('p',quoteAdjustmentText(q)));if(quotePriorCredit(q))body.append(crmEl('small','當期應收餘額 '+money(q.total),'muted'));
 if(q.travelWaived)body.append(crmEl('p',travelWaiverText(q,{internal:true})||'本期免車程費', 'muted'),crmEl('small',q.showTravelWaiver?'已設定對家長顯示車程費減免':'已設定不對家長顯示車程費減免','muted'));
 body.append(button('修正歷史報價',async()=>{if(entry!==owner||owner.rev!==rev)return toast('家庭資料已變動，請重新開啟');if(!await confirmAction('修正已結束週期的報價？','只在當時金額有誤時修改；修正後營運回顧會依新確認金額更新。','修正'))return;if(entry!==owner||owner.rev!==rev)return toast('家庭資料已變動');quoteDialog(f,cycle,()=>{if(dlg.open)dlg.close();const next=historicalCycleStatus(historicalBookingReview(f,bookingSegments(f.booking),taipeiDate()),cycle)?.quote;if(next)openHistoricalQuote(f,cycle,next);});}));
 dlg.showModal();
}
// Display-only dual-axis chart. Reuse monthly report figures without repricing or estimating.
function incomeComboPlot(rows){
 const root=crmEl('div','','income-combo');
 if(!rows.length){root.append(crmEl('p','此區間尚無可統計紀錄。','muted'));return root;}
 const legend=crmEl('div','','income-combo-legend');
 for(const [label,kind] of [['收入（元）','revenue'],['家庭數（戶）','families'],['照護趟次（趟）','trips']]){
  const item=crmEl('span','','combo-legend-item');item.append(crmEl('i','','combo-key '+kind),crmEl('small',label));legend.append(item);
 }
 const year=rows[0].date.slice(0,4),sameYear=rows.every(r=>r.date.slice(0,4)===year);
 const W=Math.max(338,82+rows.length*(sameYear?24:32)),H=224,L=42,R=W-34,T=23,B=183;
 const cell=(R-L)/rows.length,x=i=>L+cell*(i+.5);
 const step=(n,fallback)=>{if(!n)return fallback;const raw=n/4,p=10**Math.floor(Math.log10(raw));return Math.max(1,Math.ceil(([1,2,2.5,5,10].find(v=>v*p>=raw)||10)*p));};
 const cashStep=step(Math.max(0,...rows.map(r=>r.total)),1000),countStep=step(Math.max(0,...rows.flatMap(r=>[r.families,r.trips])),1);
 const yCash=n=>B-(B-T)*n/(cashStep*4),yCount=n=>B-(B-T)*n/(countStep*4);
 const ns='http://www.w3.org/2000/svg',svg=(tag,attrs={},value='')=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(value)e.textContent=value;return e;};
 const plot=svg('svg',{viewBox:'0 0 '+W+' '+H,role:'group','aria-label':'月收入、家庭數及照護趟次疊圖；左軸元、右軸戶／趟'});
 plot.classList.add('income-combo-svg');if(rows.length>12||!sameYear&&rows.length>8)plot.style.minWidth=W+'px';
 const moneyTick=n=>n>=10000?(n/10000).toLocaleString('zh-TW',{maximumFractionDigits:2})+'萬':n.toLocaleString('zh-TW');
 plot.append(svg('text',{x:L-4,y:12,'text-anchor':'end',class:'combo-axis-label'},'NT$'),svg('text',{x:R+4,y:12,'text-anchor':'start',class:'combo-axis-label'},'戶／趟'));
 for(let k=0;k<=4;k++){
  const y=B-(B-T)*k/4;plot.append(svg('line',{x1:L,x2:R,y1:y,y2:y,class:'combo-grid'}),svg('text',{x:L-4,y:y+3,'text-anchor':'end',class:'combo-tick'},moneyTick(k*cashStep)),svg('text',{x:R+4,y:y+3,'text-anchor':'start',class:'combo-tick'},k*countStep+''));
 }
 plot.append(svg('line',{x1:L,x2:L,y1:T,y2:B,class:'combo-axis'}),svg('line',{x1:R,x2:R,y1:T,y2:B,class:'combo-axis'}));
 const barWidth=Math.min(25,cell*.58);
 rows.forEach((m,i)=>{
  const cx=x(i),y=yCash(m.total);plot.append(svg('rect',{x:cx-barWidth/2,y,width:barWidth,height:Math.max(0,B-y),rx:2,class:'combo-revenue-bar','data-month':m.date,'data-value':m.total}));
  plot.append(svg('text',{x:cx,y:B+16,'text-anchor':'middle',class:'combo-month-label'},sameYear?Number(m.date.slice(5))+'月':m.date.slice(2).replace('-','/')));
 });
 if(sameYear)plot.append(svg('text',{x:(L+R)/2,y:H-8,'text-anchor':'middle',class:'combo-axis-label'},year+' 年'));
 for(const kind of ['families','trips']){
  const d=rows.map((m,i)=>(i?'L':'M')+x(i)+','+yCount(m[kind])).join(' ');
  plot.append(svg('path',{d,fill:'none',class:'combo-series '+kind}));
  rows.forEach((m,i)=>{const cx=x(i),cy=yCount(m[kind]);const point=kind==='families'?svg('rect',{x:cx-3,y:cy-3,width:6,height:6,rx:1}):svg('circle',{cx,cy,r:3.5});point.setAttribute('class','combo-point '+kind);point.setAttribute('data-month',m.date);point.setAttribute('data-value',m[kind]);plot.append(point);});
 }
 const readout=crmEl('div','','income-combo-readout');readout.setAttribute('aria-live','polite');const targets=[];
 const pick=i=>{
  const m=rows[i];if(!m)return;targets.forEach((t,j)=>{t.classList.toggle('selected',i===j);t.setAttribute('aria-pressed',String(i===j));});
  const title=crmEl('strong',m.date),vals=crmEl('div','','income-combo-values');
  for(const [name,val,kind] of [['收入',money(m.total),'revenue'],['家庭',m.families+' 戶','families'],['趟次',m.trips+' 趟','trips']]){const item=crmEl('span','','combo-value '+kind);item.append(crmEl('small',name),crmEl('b',val));vals.append(item);}
  readout.replaceChildren(title,vals);if(m.pendingTrips)readout.append(crmEl('small','含待確認金額 '+m.pendingTrips+' 趟','muted'));
 };
 rows.forEach((m,i)=>{
  const hit=svg('rect',{x:L+i*cell,y:T-3,width:cell,height:B-T+24,class:'combo-hit',tabindex:0,role:'button','aria-label':m.date+'，收入 '+money(m.total)+'，家庭 '+m.families+' 戶，照護 '+m.trips+' 趟','data-month':m.date});
  hit.append(svg('title',{},m.date+'｜'+money(m.total)+'｜'+m.families+' 戶｜'+m.trips+' 趟'));hit.addEventListener('click',()=>pick(i));hit.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(i);}});targets.push(hit);plot.append(hit);
 });
 const scroll=crmEl('div','','income-combo-scroll');scroll.append(plot);root.append(legend,scroll,crmEl('small','左軸為收入，右軸為家庭數與趟次；點選月份查看數字。','muted'),readout,crmEl('small','收入按週期結束日；家庭及趟次按服務日期，含待確認費用。','muted'));
 pick(Math.max(0,rows.findLastIndex(m=>m.total||m.trips||m.families)));return root;
}
function dailyRouteDialog(){
 const body=crmEl('div','','route-planner'),dlg=crmDialog('當日路線',body);dlg.classList.add('route-dialog');
 const tools=crmEl('div','','route-import-bar'),file=crmEl('input');file.type='file';file.accept='.json,application/json';file.hidden=true;file.setAttribute('aria-label','座標回填檔');
 const choose=button('匯入座標回填檔',()=>file.click(),'route-import-button');
 file.onchange=()=>{const picked=file.files?.[0];file.value='';if(picked)previewCoordinatePatch(picked,dlg);};
 tools.append(choose,file);body.append(tools);mountRoutePlanner(body,dlg,records,taipeiDate());dlg.showModal();
}
async function previewCoordinatePatch(file,parent){
 try{
  if(file.size>512*1024)throw Error('座標回填檔過大');
  const packet=JSON.parse(await file.text()),plan=await inspectCoordinatePatch(packet,records);
  const body=crmEl('div','','coordinate-preview'),dlg=crmDialog('座標回填確認',body);
  body.append(crmEl('p','只補入精準定位空欄；原圖釘、照護、預約及其他資料保持不變。原圖釘變更或已有座標的家庭會自動略過。','muted'),crmEl('strong','可補 '+plan.accepted.length+' 戶｜略過 '+plan.skipped.length+' 戶'));
  const names=crmEl('details','','coordinate-list');names.append(crmEl('summary','可回填家庭名單'));
  for(const x of plan.accepted)names.append(crmEl('p',x.name,''));
  if(plan.accepted.length)body.append(names);
  if(plan.skipped.length){const skip=crmEl('details','','coordinate-list');skip.append(crmEl('summary','略過原因'));for(const x of plan.skipped)skip.append(crmEl('p',x.name+'：'+x.reason));body.append(skip);}
  const safe=()=>ready()&&!importingLegacy&&!draining&&!syncBusy&&!connecting&&!brandSyncActive&&!photoBusy&&!brandState.dirty&&!localFailure&&records.every(r=>r.remote&&r.rev===r.syncedRev&&!failures.has(r.id)&&!pending.get(r.id));
  const warning=crmEl('p','請先確認 Google Drive 全域已同步；套用後系統會沿用原本有版本檢查及還原副本的同步。','muted');body.append(warning);
  const apply=button('確認回填 '+plan.accepted.length+' 戶',async()=>{
   apply.disabled=true;
   let locked=false;
   try{
    await localChain;if(!safe())throw Error('目前尚未全域同步，請完成同步後重新開啟座標回填檔。');
    importingLegacy=true;locked=true;status();
    const latest=await inspectCoordinatePatch(packet,records);
    const same=latest.accepted.length===plan.accepted.length&&latest.accepted.every((x,i)=>x.id===plan.accepted[i].id&&x.coordinate===plan.accepted[i].coordinate);
    if(!same)throw Error('家庭或原圖釘已變更，請重新預覽');
    const pairs=latest.accepted.map(item=>{const record=records.find(r=>r.id===item.id);return {record,previous:structuredClone(record),next:coordinateUpdate(record,item)};});
    if(!pairs.length)throw Error('沒有需要補入的座標');
    // One local transaction; none are applied if any family has changed.
    if(!await db.replaceBatchUnchanged(pairs.map(({previous,next})=>({previous,next}))))throw Error('家庭資料已被其他視窗修改，整批未寫入；請重新開啟');
    for(const pair of pairs)Object.assign(pair.record,pair.next);
    pdf=null;undo=[];if(entry)render();else list();
    dlg.close();parent.close();dailyRouteDialog();toast('已補入 '+pairs.length+' 戶的定位，請確認全域同步完成。');
   }catch(e){toast(e.message);apply.disabled=false;}
   finally{if(locked){importingLegacy=false;schedule();status();}}
  },'primary');apply.disabled=!plan.accepted.length;body.append(apply);dlg.showModal();
 }catch(e){toast(e.message||'無法讀取座標回填檔，未修改資料');}
}
let calendarMatchesMemory=null;
function calendarAuditDialog(){
 const body=crmEl('div','','calendar-audit-body'),dlg=crmDialog('預約核對',body);dlg.classList.add('calendar-audit-dialog');navReadOnly.add(dlg);
 const today=taipeiDate(),lastOf=m=>addCalendarDays(m+'-01',32).slice(0,7)+'-01',endMonth=m=>addCalendarDays(lastOf(m),-1);
 const presets=crmEl('div','','income-presets calendar-audit-presets'),dates=crmEl('div','','calendar-audit-dates');
 const makeDate=(label,value)=>{const l=labelText(crmEl('label'),label),i=crmEl('input');i.type='date';i.value=value;i.setAttribute('aria-label',label);l.append(i);dates.append(l);return i;};
 const a=makeDate('開始日期',today),b=makeDate('結束日期',addCalendarDays(today,89));
 const statusBox=crmEl('p','','calendar-audit-status');statusBox.setAttribute('role','status');
 const output=crmEl('div','','calendar-audit-results'),controls=crmEl('div','','calendar-audit-controls');
 const query=navUI(button('連接 Google 行事曆並核對',()=>run(),'primary')),disconnect=navUI(button('清除本頁授權',()=>{calendarReader.forget();reset('已清除本頁行事曆授權，不影響 Drive。');},'calendar-audit-disconnect'));
 let events=null,range=null,busy=false,controller=null,seq=0,choices=new Map(),selected='all';
 let recovering=false;const connectionViews=new Set();
 const calendarClientId=()=>window.LILI_CONFIG?.googleClientId||localStorage.getItem('liliOAuthClientId')||'';
 const hasDriveGrant=()=>!!drive.token&&Date.now()<drive.expires;
 // Keep the editor and selected dates in memory. Re-authorize only after a user press.
 // A cloud-data version mismatch is not an OAuth expiry or a new app release.
 function refreshConnections(){for(const v of connectionViews){if(v.box.isConnected)v.refresh();else if(v.mounted)connectionViews.delete(v);}}
 function connectionView({editor=false,versionPending=()=>false,versionRecovered=()=>{}}={}){
  const box=crmEl('div','','calendar-connection-state');let last='';
  const view={box,mounted:false,refresh:()=>{
   view.mounted=true;
   const online=navigator.onLine,grant=hasDriveGrant(),cal=calendarReader.connected,version=versionPending(),syncing=connecting||syncBusy||draining||brandSyncActive||records.some(r=>r.rev!==r.syncedRev||pending.get(r.id)),green=overview().tone==='green';
   const key=JSON.stringify([online,grant,cal,version,syncing,green,recovering,!!events,busy]);
   if(key===last)return;last=key;box.replaceChildren();
   box.append(crmEl('small','行事曆：'+(cal?'已授權':'需授權')+'｜Drive：'+(!online?'離線':!grant?'需連線':version?'雲端版本待核對':green?'全域已同步':syncing?'同步中／待同步':'尚未全域同步'),'muted'));
   const finish=()=>{recovering=false;refreshConnections();syncControls();};
   if(!cal&&(editor||events)){
    const reconnect=navUI(button('重新授權行事曆（保留目前內容）',async()=>{
     if(recovering||!navigator.onLine)return;recovering=true;syncControls();refreshConnections();
     try{await calendarReader.authorize(calendarClientId());toast('行事曆已重新授權，請繼續原本的核對／預覽。');}
     catch(e){toast(e.message);}finally{finish();}
    }));reconnect.disabled=!online||recovering||busy;box.append(reconnect);
   }
   if(!grant||version){
    const reconnect=navUI(button(!grant?'重新連接 Drive（保留目前內容）':'重新核對雲端版本（保留目前內容）',async()=>{
     if(recovering||!navigator.onLine||connecting||syncBusy||draining||importingLegacy||brandSyncActive)return;recovering=true;syncControls();refreshConnections();
     try{
      // Re-use only a still-valid Drive grant for a version refresh; never extend its expiry.
      if(hasDriveGrant())await connect({token:drive.token,expires:drive.expires});
      else{status();await connectDriveOneClick();}
      if(hasDriveGrant()&&!connectionError){versionRecovered();toast('Drive 已核對，請確認全域同步後繼續。原編輯內容仍在。');}
     }catch(e){toast(e.message);}finally{finish();}
    }));reconnect.disabled=!online||recovering||busy||connecting||syncBusy||draining||importingLegacy||brandSyncActive;box.append(reconnect);
   }
   if(version)box.append(crmEl('small','是雲端家庭檔版本／清單變動，不是 App 版本更新；若目標家庭變動仍須重新核對，不會覆蓋。','muted'));
  }};
  connectionViews.add(view);return box;
 }
 const header=dlg.querySelector('.dialog-close-header');
 const overviewJump=navUI(button('回總覽',()=>jumpTo(output.querySelector('.calendar-audit-summary')),'calendar-overview-jump'));overviewJump.hidden=true;
 header.insertBefore(overviewJump,header.querySelector('.dialog-close-x'));
 // These controls filter the existing in-memory audit only: no new query, navigation history or data writes.
 function jumpTo(target){
  if(!target||!dlg.open)return;
  target.tabIndex=-1;target.focus({preventScroll:true});
  // The CRM can use body zoom on narrow screens. DOM rects are scaled but scrollTop is not.
  const scale=dlg.getBoundingClientRect().height/dlg.offsetHeight||1;
  const top=header.getBoundingClientRect().bottom+8*scale;
  dlg.scrollTop+=(target.getBoundingClientRect().top-top)/scale;
 }
 function jumpCategory(kind,date=''){
  selected=kind;draw();
  // For entries that can be added, land on the actual grouped workflow first.
  const target=(['missing','count'].includes(kind)&&output.querySelector('.calendar-batch-panel'))||output.querySelector('[data-calendar-audit-target="'+kind+'"]');
  jumpTo(date&&target?.querySelector('[data-audit-date="'+date+'"]')||target);
 }
 const matchStorage=(()=>{try{return localStorage;}catch{return null;}})();let matches=calendarMatchesMemory??loadCalendarMatches(matchStorage),matchNotice='';
 function persistMatches(next){matches=next;calendarMatchesMemory=next;matchNotice=saveCalendarMatches(matchStorage,next)?'家庭辨識已儲存在本裝置，不會變更預約。':'本機儲存失敗，這次確認僅保留到重新載入 App；請勿關閉 App。';}

 function syncControls(){query.disabled=busy||recovering;query.textContent=busy?'正在唯讀核對…':calendarReader.connected?'核對預約':'連接 Google 行事曆並核對';disconnect.hidden=!calendarReader.connected||busy||recovering;presets.querySelectorAll('button').forEach(x=>x.disabled=busy);a.disabled=b.disabled=busy;}
 function reset(msg){seq++;controller?.abort();controller=null;busy=false;events=null;range=null;choices.clear();selected='all';output.replaceChildren();overviewJump.hidden=true;statusBox.textContent=msg;syncControls();}
 function choose(from,to){a.value=from;b.value=to;reset('日期已選擇，點一下「核對預約」。');}
 const thisMonth=today.slice(0,7),next=lastOf(thisMonth).slice(0,7);
 for(const [label,from,to] of [['未來30天',today,addCalendarDays(today,29)],['未來90天',today,addCalendarDays(today,89)],['未來一年',today,addCalendarDays(today,364)],['本月',thisMonth+'-01',endMonth(thisMonth)],['下月',next+'-01',endMonth(next)]])presets.append(navUI(button(label,()=>choose(from,to))));
 for(const i of [a,b])i.addEventListener('change',()=>reset('日期已變更，請重新核對。'));
 const auditConnection=connectionView();controls.append(query,disconnect,auditConnection);
 body.append(crmEl('p','只讀取 '+CALENDAR_ACCOUNT+' 的主日曆與本裝置 CRM 預約；核對本身不寫入任何預約。需要補登時可按戶選日期，預覽確認後才保存至 CRM；行事曆永遠唯讀。家庭辨識獨立保存在此裝置。','muted'),presets,dates,controls,statusBox,output);
 const labels={match:'兩邊一致',missing:'疑似 CRM 漏登',crmOnly:'CRM 有、月曆未對上',count:'每日趟次不同',recorded:'已記錄／未轉正式',review:'資料需核對'};
 const fmt=d=>d?d.replace(/-/g,'/'):'日期待確認';
 function go(id,bookings=false){if(records.some(r=>r.id===id))return navEnterPage('family',async()=>{await openRecord(id);if(bookings)requestAnimationFrame(()=>document.querySelector(bookings==='recorded'?'[data-warning-anchor=reservation-source]':'[data-warning-anchor=reservation]')?.scrollIntoView({block:'start'}));});toast('找不到家庭');}
 function stat(label,n,kind,tone=kind){
  const el=navUI(button('',()=>jumpCategory(kind),'income-stat calendar-audit-stat '+tone));
  el.dataset.auditCategory=kind;el.setAttribute('aria-label',label+' '+n+'，前往此分類');el.setAttribute('aria-pressed',String(selected===kind));
  el.append(crmEl('small',label),crmEl('strong',String(n)));return el;
 }
 function itemRow(r,batchTargets){
  const el=crmEl('article','','calendar-audit-item'),top=crmEl('div','','calendar-audit-item-top');
  top.append(crmEl('small',fmt(r.date)),navUI(button(r.name,()=>go(r.id),'income-service-family-name')));el.append(top,crmEl('strong','月曆 '+r.calendar+' 趟｜CRM 正式 '+r.formal+' 趟'+(r.recorded!==null?'｜預約來源 '+r.recorded+' 趟':'')));
  if(r.reason)el.append(crmEl('small',r.reason,'muted'));
  for(const x of r.events)el.append(crmEl('small',x.time+'｜'+x.title+(x.remembered?'（已記住家庭）':x.manual?'（本次手動辨識）':''),'calendar-audit-event'));
  if(r.visits.length)el.append(crmEl('small','CRM 時段：'+r.visits.join('、'),'muted'));
  const batch=batchTargets.get(r.id),eligible=batch?.rows.includes(r);
  if(eligible){
   el.append(navUI(button('帶入此日・新增 '+(r.calendar-r.formal)+' 趟',()=>{try{batchEditor(r.id,[r]);}catch(e){toast(e.message);}},'primary calendar-add-day')));
   if(batch.rows.length>1)el.append(navUI(button('同戶批次選日期（'+batch.rows.length+' 天）',()=>{batch.card.open=true;jumpTo(batch.card);},'calendar-batch-jump')));
  }else if(r.kind!=='match'){
   if(['missing','count'].includes(r.kind)&&r.calendar>r.formal)el.append(crmEl('small','此日尚不可帶入，請先查看家庭批次區的原因。','muted'));
   el.append(navUI(button('前往預約核對／手動修正',()=>go(r.id,r.kind))));
  }
  return el;
 }
 function batchEditor(id,rows){
  const record=records.find(r=>r.id===id);
  if(!record||!rows.length)return toast('請先選取日期');
  const previous=structuredClone(record),originalRange=[...range],originalKeys=rows.map(calendarRowKey).sort(),draft=calendarDraft(record.f,rows);
  let saving=false,versionPending=false;
  const stable=()=>records.find(r=>r.id===id)===record&&record.rev===previous.rev&&record.syncedRev===previous.syncedRev&&JSON.stringify(record.f)===JSON.stringify(previous.f)&&record.remote?.base===previous.remote?.base;
  const safe=()=>ready()&&!importingLegacy&&!draining&&!syncBusy&&!connecting&&!brandSyncActive&&!photoBusy&&!brandState.dirty&&!brandState.error&&!connectionError&&!localFailure&&records.every(r=>r.remote&&r.rev===r.syncedRev&&!failures.has(r.id)&&!pending.get(r.id)&&!blocked.has(r.id));
  const commit=async(days,modal)=>{
   if(saving)return;saving=true;
   let locked=false;
   try{
    if(!stable())throw Error('家庭已變動，請重新核對');
    const updated=planCalendarBatch(previous.f,rows,days);
    const total=rows.reduce((n,r)=>n+r.calendar-r.formal,0);
    const lines=days.map(d=>{const r=rows.find(x=>x.date===d.date);return fmt(d.date)+'｜新增 '+d.visits.slice(r.formal).map(v=>serviceName(v.service,previous.f.groups)+' '+v.minutes+' 分'+(v.arrivalAt?' 預計抵達 '+v.arrivalAt:v.start&&v.end?' '+v.start+'～'+v.end:v.period?' '+v.period:'')).join('、');});
    if(!await confirmAction('確認新增 '+total+' 趟｜'+previous.f.name,lines.join('\n')+'\n\n請確認這些是未登記的實際照護。原有趟次、報價紀錄不覆蓋；若影響已報價週期，需重新確認收款／營收。月曆不會修改。','確認寫入 CRM'))return;
    await localChain;
    // A previously saved household may still be finishing its ordinary sync. Give it
    // time to complete without asking for a new OAuth grant or dropping this draft.
    const waiting=()=>ready()&&!connectionError&&!localFailure&&!brandState.error&&blocked.size===0&&(syncBusy||draining||brandSyncActive||brandState.dirty||records.some(r=>r.rev!==r.syncedRev||pending.get(r.id)));
    if(waiting()){toast('上一筆或其他家庭正在同步，完成後繼續確認。');const until=Date.now()+12000;while(modal.open&&dlg.open&&stable()&&waiting()&&Date.now()<until){await new Promise(r=>setTimeout(r,300));}}
    if(!modal.open||!dlg.open||!stable())throw Error('家庭或畫面已變動，請重新核對；未寫入');
    if(!ready())throw Error('Google Drive 尚未連線／授權已到期，請在本視窗重新連接並完成全域同步；編輯內容保留，未寫入');
    if(!calendarReader.connected)throw Error('Google 行事曆授權已到期，請在本視窗重新授權；編輯內容保留，未寫入');
    if(!safe()||!previous.remote?.base)throw Error('尚未完成 Google Drive 全域同步，請稍候或核對同步狀態，再次預覽確認；編輯內容保留，未寫入');
    importingLegacy=true;locked=true;status();
    // Re-read calendar and authoritative family, not stale audit results.
    const auditSnapshot=records.map(r=>structuredClone(r));
    const freshEvents=await calendarReader.events(originalRange[0],originalRange[1]);
    const freshResult=reviewCalendar(auditSnapshot.map(r=>r.f),freshEvents,...originalRange,choices,matches);
    const freshRows=calendarBatchRows(freshResult,id).filter(r=>rows.some(x=>x.date===r.date));
    if(JSON.stringify(freshRows.map(calendarRowKey).sort())!==JSON.stringify(originalKeys))throw Error('月曆或辨識結果已變動，請重新查詢；未寫入');
    const remotes=await verifyCalendarCloud(auditSnapshot,id,drive);
    if(!stable()||!modal.open||!dlg.open||!ready()||!calendarReader.connected||JSON.stringify(records)!==JSON.stringify(auditSnapshot))throw Error('家庭或連線已改變；未寫入');
    const next={...structuredClone(record),remote:remotes.get(id),f:updated,rev:record.rev+1};next.f.updatedAt=new Date().toISOString();
    const replacements=[next,...auditSnapshot.filter(r=>r.id!==id&&remotes.has(r.id)&&JSON.stringify(remotes.get(r.id))!==JSON.stringify(r.remote)).map(r=>({...r,remote:remotes.get(r.id)}))];
    if(!await db.replaceCalendarUnchanged(auditSnapshot,replacements))throw Error('其他視窗已修改家庭資料，未寫入；請重新核對');
    for(const replacement of replacements)Object.assign(records.find(r=>r.id===replacement.id),replacement);
    versionPending=false;events=freshEvents;pdf=null;undo=[];if(entry)render();else list();
    modal.close();navRefresh(dlg,draw);toast('已保存 '+total+' 趟至本機 CRM，請確認 Drive 同步完成。');
   }catch(e){if(e.calendarCloudConflict)versionPending=true;if(e.status===401){forgetGrant();sessionMessage('remember',null);}toast(e.message);}
   finally{saving=false;if(locked){importingLegacy=false;schedule();status();}refreshConnections();syncControls();}
  };
  bookingEditor(record.f.booking,record.f.groups,null,{record,draft,commit,connectionPanel:()=>connectionView({editor:true,versionPending:()=>versionPending,versionRecovered:()=>{versionPending=false;}}),refreshConnections});
 }
 function batchPanel(result,show,targets){
  const ids=[...new Set(show.filter(r=>['missing','count'].includes(r.kind)&&r.calendar>r.formal).map(r=>r.id))];
  if(!ids.length)return;
  const shell=crmEl('section','','income-section calendar-audit-group calendar-batch-panel');shell.append(heading('按家庭補登預約'),crmEl('p','勾選要補的日期，再一次確認方案。已有的趟次不覆蓋；預覽後才保存。需 Drive 全域同步。','muted'));
  if(['missing','count'].includes(selected))shell.append(navUI(button('查看逐筆差異',()=>jumpTo(output.querySelector('[data-calendar-audit-target="'+selected+'"]')))));
  if(result.uncertain.length)shell.append(navUI(button('另有 '+result.uncertain.length+' 筆月曆事項待確認・查看',()=>jumpCategory('unresolved'))));
  if(result.excluded.length)shell.append(navUI(button('查看 '+result.excluded.length+' 筆未列為正式照護',()=>{selected='unresolved';draw();const box=output.querySelector('[data-calendar-audit-target="excluded"]');if(box){box.open=true;jumpTo(box);}})));
  for(const id of ids){
   const eligible=calendarBatchRows(result,id).filter(r=>show.includes(r)),name=records.find(r=>r.id===id)?.f.name||'家庭';
   const blockedRows=show.filter(r=>r.id===id&&['missing','count'].includes(r.kind)&&r.calendar>r.formal&&!eligible.includes(r));
   const card=section(name+' · '+eligible.length+' 個可補日期'+(blockedRows.length?'／'+blockedRows.length+' 日待核對':''),true);targets.set(id,{rows:eligible,card:card.e});
   for(const r of blockedRows){
    const row=crmEl('div','','calendar-audit-item');row.append(crmEl('strong',fmt(r.date)+'｜暫不可帶入'),crmEl('small',calendarBatchBlockReason(result,r),'muted'));
    for(const e of r.events)row.append(crmEl('small',e.time+'｜'+e.title,'calendar-audit-event'));
    if(result.uncertain.some(x=>x.date===r.date))row.append(navUI(button('查看當日待確認',()=>jumpCategory('unresolved',r.date))));
    card.body.append(row);
   }
   if(!eligible.length){shell.append(card.e);continue;}
   const picked=new Set(eligible.map(r=>r.date)),inputs=[];
   const open=button('',()=>{try{batchEditor(id,eligible.filter(r=>picked.has(r.date)));}catch(e){toast(e.message);}},'primary');
   const update=()=>{const n=eligible.filter(r=>picked.has(r.date)).reduce((n,r)=>n+r.calendar-r.formal,0);open.textContent='帶入 '+picked.size+' 天・新增 '+n+' 趟';open.disabled=!picked.size;};
   for(const r of eligible){
    const line=check(fmt(r.date)+'｜月曆 '+r.calendar+' 趟・原有 '+r.formal+' 趟',true,on=>{if(on)picked.add(r.date);else picked.delete(r.date);update();});inputs.push(line.querySelector('input'));card.body.append(line);
    for(const e of r.events)card.body.append(crmEl('small',e.time+'｜'+e.title,'calendar-audit-event'));
   }
   card.body.append(navUI(button('全選／取消全選',()=>{const all=picked.size!==eligible.length;picked.clear();inputs.forEach((x,i)=>{x.checked=all;if(all)picked.add(eligible[i].date);});update();})),navUI(open));update();shell.append(card.e);
  }output.append(shell);
 }
 function draw(){
  if(!events||!range)return;
  const result=reviewCalendar(records.map(r=>r.f),events,range[0],range[1],choices,matches),counts=result.totals;
  output.replaceChildren();
  const local=overview(),info=crmEl('p','比對 '+fmt(range[0])+'～'+fmt(range[1])+'｜月曆 '+events.length+' 筆事項、CRM '+records.filter(r=>!r.f.archived).length+' 戶。'+(local.tone==='green'?'本裝置顯示全域已同步。':'目前不是全域已同步，其他裝置未同步資料可能不在結果中。'),'muted');output.append(info);if(matchNotice)output.append(crmEl('p',matchNotice,'calendar-audit-status'));
  const summary=crmEl('div','','income-stats calendar-audit-summary');
  for(const k of ['missing','count','crmOnly','recorded','review','match'])summary.append(stat(labels[k]+'（戶日）',counts[k],k));
  summary.append(stat('未辨識／待確認',result.uncertain.length,'unresolved','review'));output.append(summary);overviewJump.hidden=false;
  const filters=crmEl('div','','calendar-audit-filters');
  const values=[['all','所有差異'],['missing',labels.missing],['count',labels.count],['crmOnly',labels.crmOnly],['recorded',labels.recorded],['review',labels.review],['unresolved','未辨識事項'],['match',labels.match]];
  const filter=profileSelect(filters,'查看',values,selected);filter.addEventListener('change',()=>{selected=filter.value;draw();});output.append(filters);
  const show=selected==='all'?result.rows.filter(r=>r.kind!=='match'):result.rows.filter(r=>r.kind===selected);
  const batchTargets=new Map();batchPanel(result,show,batchTargets);
  if(show.length){
   for(const k of ['missing','count','crmOnly','recorded','review','match']){
    const rows=show.filter(r=>r.kind===k);if(!rows.length)continue;
    const sectionBox=crmEl('section','','income-section calendar-audit-group');sectionBox.dataset.calendarAuditTarget=k;sectionBox.append(heading(labels[k]+' · '+rows.length+' 筆'));rows.forEach(r=>sectionBox.append(itemRow(r,batchTargets)));output.append(sectionBox);
   }
  }
  if((selected==='all'||selected==='unresolved')&&result.uncertain.length){
   const unresolved=crmEl('section','','income-section calendar-audit-group');unresolved.dataset.calendarAuditTarget='unresolved';unresolved.append(heading('未辨識／待確認 · '+result.uncertain.length+' 筆'));
   const active=records.filter(r=>!r.f.archived&&r.f.clientRisk?.status!=='blacklist').sort((x,y)=>x.f.name.localeCompare(y.f.name,'zh-Hant'));
   const bundles=new Map();
   for(const x of result.uncertain){
    const k=x.assignable&&x.choiceKey?JSON.stringify([x.choiceKey,x.candidateFingerprint]):JSON.stringify(['event',x.id]);
    if(!bundles.has(k))bundles.set(k,[]);bundles.get(k).push(x);
   }
   for(const xs of bundles.values()){
    const x=xs[0],el=crmEl('article','','calendar-audit-item');
    el.append(crmEl('strong',x.title+(xs.length>1?' · '+xs.length+' 筆相同名稱':'')),crmEl('small',x.reason,'muted'));
    for(const y of xs){const line=crmEl('small',fmt(y.date)+'｜'+y.time+'｜'+y.title,'calendar-audit-event');line.dataset.auditDate=y.date;el.append(line);}
    if(x.candidates.length)el.append(crmEl('small','可能家庭：'+x.candidates.map(c=>c.name).join('、'),'muted'));
    if(x.assignable){
     const options=[['','確認對應家庭…'],['ignore','不是照護事項（本次略過）'],...active.map(r=>[r.id,r.f.name||'未命名家庭'])];
     const s=profileSelect(el,'這 '+xs.length+' 筆對應家庭',options,'');s.addEventListener('change',()=>{
      if(!s.value)return;
      if(s.value==='ignore'){for(const y of xs)choices.set(y.id,'ignore');}
      else{const f=active.find(r=>r.id===s.value)?.f,m=rememberCalendarFamily(x,f);
       if(m)persistMatches([...matches.filter(v=>v.event||calendarMatchKey(v)!==m.key||v.candidates!==m.candidates),m]);
       else for(const y of xs)choices.set(y.id,s.value);
      }draw();
     });
     if(xs.length>1){const individual=section('有例外？逐筆辨識',false);for(const y of xs){const q=profileSelect(individual.body,fmt(y.date)+'｜'+y.title,options,'');q.addEventListener('change',()=>{if(q.value){if(q.value==='ignore')choices.set(y.id,q.value);else{const f=active.find(r=>r.id===q.value)?.f,m=rememberCalendarFamily(y,f,true);if(m)persistMatches([...matches.filter(v=>v.event!==m.event),m]);else choices.set(y.id,q.value);}draw();}});}el.append(individual.e);}
    }
    unresolved.append(el);
   }output.append(unresolved);
  }
  if(!show.length&&!(selected==='all'||selected==='unresolved'&&result.uncertain.length)){
   const empty=crmEl('section','','income-section calendar-audit-group');empty.dataset.calendarAuditTarget=selected;
   empty.append(heading(selected==='unresolved'?'未辨識／待確認':labels[selected]),crmEl('p','此分類沒有結果。','muted'));output.append(empty);
  }
  if(selected==='all'&&!show.length&&!result.uncertain.length&&!result.issues.length)output.append(crmEl('p',result.matchedTrips?'已辨識的正式趟次一致。':'此區間沒有可比對的正式趟次。','muted'));
  if(result.excluded.length&&(selected==='all'||selected==='unresolved')){
   const box=section('未列為正式照護 · '+result.excluded.length+' 筆',false);box.e.dataset.calendarAuditTarget='excluded';
   for(const x of result.excluded){const el=crmEl('div','','calendar-audit-item');el.append(crmEl('strong',x.title),crmEl('small',fmt(x.date)+'｜'+x.time+'｜'+x.reason,'muted'));if(choices.get(x.id)==='ignore')el.append(navUI(button('取消本次略過',()=>{choices.delete(x.id);draw();})));box.body.append(el);}output.append(box.e);
  }
  if(result.issues.length){const box=section('CRM 原資料待核對 · '+result.issues.length+' 戶',false);for(const x of result.issues)box.body.append(navUI(button(x.name+'｜'+x.reason,()=>go(x.id),'income-pending')));output.append(box.e);}
  if(choices.size)output.append(navUI(button('清除本次手動辨識',()=>{choices.clear();draw();})));
  if(matches.length){const mbox=section('本裝置已記住的家庭辨識 · '+matches.length+' 組',false);
   mbox.body.append(crmEl('small','只保存家庭別名，沒有新增任何預約；家庭名稱或候選變動時會要求重新確認。','muted'));
   for(const m of matches){const f=records.find(r=>r.id===m.id)?.f;const line=crmEl('div','','calendar-audit-item');line.append(crmEl('strong',m.key+(m.event?'（單筆例外）':'')+' → '+(f?.name||'家庭已不存在')),navUI(button('忘記這組辨識',()=>{persistMatches(matches.filter(v=>v!==m));draw();})));mbox.body.append(line);}
   mbox.body.append(navUI(button('清除全部已記住的家庭辨識',()=>{persistMatches([]);choices.clear();draw();})));output.append(mbox.e);}

  refreshConnections();output.append(crmEl('small','按同戶同一台北日期比對趟次；行事曆時間可能含交通／緩衝，不拿時段或長度推算正式方案。月曆僅讀保姆主日曆，其他日曆不在範圍。名稱辨識不確定、全日與跨日事項需確認；所有計數為核對線索，非自動新增或刪除指令。','muted'));
 }
 async function run(){
  if(busy)return;
  const from=a.value,to=b.value;if(!validServiceDate(from)||!validServiceDate(to)||from>to){reset('請選擇有效的查詢起訖日期。');return;}
  reset('正在取得行事曆唯讀資料…');const id=++seq;controller=new AbortController();busy=true;syncControls();
  try{
   if(!calendarReader.connected){await calendarReader.authorize(window.LILI_CONFIG?.googleClientId||localStorage.getItem('liliOAuthClientId')||'');if(id!==seq)return;}
   const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(120000)]);
   const data=await calendarReader.events(from,to,{signal});if(id!==seq||!dlg.open)return;
   events=data;range=[from,to];statusBox.textContent='核對完成 · '+new Date().toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,hour:'2-digit',minute:'2-digit'});draw();
  }catch(e){if(id===seq&&dlg.open){events=null;range=null;output.replaceChildren();statusBox.textContent=e?.name==='AbortError'||e?.name==='TimeoutError'?'行事曆讀取未完成，請重新核對。':e.message||'行事曆讀取未完成，請重試。';}}
  finally{if(id===seq){busy=false;controller=null;syncControls();refreshConnections();}}
 }
 const connectionTimer=setInterval(()=>{if(dlg.open||navSuspended.has(dlg))refreshConnections();else clearInterval(connectionTimer);},2000);
 dlg.addEventListener('close',()=>{if(!navSuspended.has(dlg)&&!dlg.open){clearInterval(connectionTimer);if(busy&&!calendarReader.connected)calendarReader.forget();reset('');}});
 dlg.addEventListener('crm-nav-resume',()=>navRefresh(dlg,draw));
 statusBox.textContent=calendarReader.connected?'選擇日期後即可唯讀核對。':'首次使用須由你授權 Google 行事曆唯讀存取。';syncControls();dlg.showModal();refreshConnections();
}

function incomeReviewDialog(){
 const body=crmEl('div','','income-review'),dlg=crmDialog('營運回顧',body);dlg.classList.add('income-dialog');
 const today=taipeiDate(),monthStart=today.slice(0,7)+'-01',yearStart=today.slice(0,4)+'-01-01',lastEnd=new Date(Date.parse(monthStart)-86400000).toISOString().slice(0,10),lastStart=lastEnd.slice(0,7)+'-01';
 const filters=crmEl('div','','income-filters'),presets=crmEl('div','','income-presets');
 let from=monthStart,to=today,anchor='',calendarMonth=monthStart,trendMode='combined',revenueMode='service';
 const trail=[];
 const backButton=navUI(button('‹ 返回上一層',()=>localBack(),'income-local-back'));
 backButton.hidden=true;navReadOnly.add(dlg);
 const state=()=>({from,to,trendMode,revenueMode,scroll:dlg.scrollTop,details:navDetails(dlg)});
 function remember(){trail.push(state());if(trail.length>40)trail.shift();}
 function updateBack(){backButton.hidden=calendar.hidden&&!trail.length;}
 function localBack(){
  if(!calendar.hidden){closeCalendar();updateBack();return true;}
  const prev=trail.pop();if(!prev)return false;
  ({from,to,trendMode,revenueMode}=prev);draw();navRestoreDetails(dlg,prev.details);dlg.scrollTop=prev.scroll;return true;
 }
 navLayer(dlg,localBack);
 dlg.addEventListener('crm-nav-resume',()=>navRefresh(dlg,draw));
 const earliest=()=>[...(records.flatMap(r=>pastIncomeRecords(r.f).map(x=>x.days[0].date))),...(records.flatMap(r=>bookingSegments(r.f.booking||{}).map(x=>x.a))),...(records.flatMap(r=>readLineReservations(r.f).filter(x=>x.state==='confirmed').flatMap(x=>x.days.map(d=>d.date)))),yearStart].sort()[0];
 const latest=()=>[today,...records.flatMap(r=>bookingSegments(r.f.booking||{}).map(x=>x.b)),...records.flatMap(r=>readLineReservations(r.f).filter(x=>x.state==='confirmed').flatMap(x=>x.days.map(d=>d.date)))].filter(validServiceDate).sort().at(-1);
 const allAction=['全部',earliest(),latest()],fullMonth=incomeMonthBounds(monthStart.slice(0,7),today,true),nextMonth=new Date(Date.parse(fullMonth.b)+86400000).toISOString().slice(0,7),nextBounds=incomeMonthBounds(nextMonth,today,true);
 const actions=[['今天',today,today],['本月',monthStart,today],['上月',lastStart,lastEnd],['今年',yearStart,today],['去年',previousYearDate(yearStart),previousYearDate(today.slice(0,4)+'-12-31')],allAction,['本月全月',fullMonth.a,fullMonth.b],['下月',nextBounds.a,nextBounds.b]];
 let oldest='',newest='';
 function monthOptions(first,last){
  const options=[['','自訂／跨月區間']];
  for(let t=new Date(last+'T00:00:00Z');t.toISOString().slice(0,10)>=first;t.setUTCMonth(t.getUTCMonth()-1)){
   const k=t.toISOString().slice(0,7);options.push([k,k.slice(0,4)+' 年 '+Number(k.slice(5))+' 月']);
   if(k===first.slice(0,7))break;
  }return options;
 }
 const firstMonth=()=>[allAction[1],previousYearDate(yearStart),from].sort()[0].slice(0,7)+'-01';
 const horizon=new Date(monthStart+'T00:00:00Z');horizon.setUTCMonth(horizon.getUTCMonth()+12);
 const lastMonth=()=>[allAction[2],horizon.toISOString().slice(0,10),to,calendarMonth].sort().at(-1).slice(0,7)+'-01';
 oldest=firstMonth();newest=lastMonth();
 const monthSelect=profileSelect(filters,'快速選月份',monthOptions(oldest,newest),'');
 function refreshRangeBounds(){
  allAction[1]=earliest();allAction[2]=latest();const first=firstMonth(),last=lastMonth();
  if(oldest===first&&newest===last)return;oldest=first;newest=last;monthSelect.replaceChildren();
  for(const [v,label] of monthOptions(oldest,newest)){const option=crmEl('option',label);option.value=v;monthSelect.append(option);}
 }
 monthSelect.className='income-month-select';
 const rangeBox=crmEl('div','','income-range-control'),rangeLabel=crmEl('small','自訂區間','muted');
 const rangeButton=button('',()=>{if(!calendar.hidden){closeCalendar();return;}anchor='';calendarMonth=to.slice(0,7)+'-01';calendar.hidden=false;rangeButton.setAttribute('aria-expanded','true');paintCalendar();updateBack();},'income-range-button');
 rangeButton.setAttribute('aria-expanded','false');rangeBox.append(rangeLabel,rangeButton);filters.append(rangeBox);
 const calendar=crmEl('section','','quick-calendar-panel income-range-calendar');calendar.hidden=true;
 function closeCalendar(){anchor='';calendar.hidden=true;rangeButton.setAttribute('aria-expanded','false');const m=incomeMonthBounds(from.slice(0,7),today,true);monthSelect.value=m&&from===m.a&&to===m.b?from.slice(0,7):'';updateBack();}
 function choose(a,b){if(a!==from||b!==to)remember();from=a;to=b;closeCalendar();draw();}
 function paintCalendar(){
  const dt=new Date(calendarMonth+'T00:00:00Z'),nav=crmEl('div','','quick-calendar-nav'),year=dt.getUTCFullYear(),month=dt.getUTCMonth();
  const move=delta=>{const t=new Date(dt);t.setUTCMonth(month+delta);calendarMonth=t.toISOString().slice(0,10);paintCalendar();};
  const prev=button('‹',()=>move(-1)),next=button('›',()=>move(1));prev.setAttribute('aria-label','上個月');next.setAttribute('aria-label','下個月');prev.disabled=calendarMonth<=oldest;next.disabled=calendarMonth==='9999-12-01';
  nav.append(prev,crmEl('strong',year+' 年 '+(month+1)+' 月'),next);
  const grid=crmEl('div','','booking-calendar');for(const d of ['日','一','二','三','四','五','六'])grid.append(crmEl('small',d));
  for(let i=0;i<dt.getUTCDay();i++)grid.append(crmEl('span'));
  const bounds=incomeMonthBounds(calendarMonth.slice(0,7),today,true);
  for(let d=1;d<=Number(bounds.b.slice(8));d++){
   const iso=calendarMonth.slice(0,8)+String(d).padStart(2,'0'),selected=anchor?iso===anchor:iso>=from&&iso<=to;
   const cell=button(String(d),()=>{if(!anchor){anchor=iso;paintCalendar();}else{const pair=[anchor,iso].sort();choose(pair[0],pair[1]);}},selected?'booking-selected':'');
   cell.setAttribute('aria-label',iso);cell.setAttribute('aria-pressed',String(selected));if(iso===today){cell.classList.add('income-calendar-today');cell.setAttribute('aria-current','date');cell.title='今天';}grid.append(cell);
  }
  const foot=crmEl('div','','quick-calendar-foot'),hint=crmEl('small',anchor?'已選 '+anchor.replace(/-/g,'/')+'，再點結束日。':'先點開始日期，再點結束日期。','muted'),single=button('單日查詢',()=>choose(anchor,anchor));
  single.disabled=!anchor;foot.append(hint,single,button('取消',closeCalendar));calendar.replaceChildren(nav,grid,foot);
 }
 monthSelect.onchange=()=>{const m=incomeMonthBounds(monthSelect.value,today,true);if(m)choose(m.a,m.b);else if(calendar.hidden)rangeButton.click();};
 for(const action of actions)presets.append(button(action[0],()=>choose(action[1],action[2])));
 const output=crmEl('div','','income-results');
 const familyData=()=>records.map(r=>({id:r.id,f:r.f,rs:bookingSegments(r.f.booking||{}),recorded:readLineReservations(r.f)}));
 const fmt=date=>date.replace(/-/g,'/'),row=(label,value)=>{const el=crmEl('div','','income-stat');el.append(crmEl('small',label),crmEl('strong',value));return el;};
 const go=id=>{if(!records.some(r=>r.id===id))return toast('找不到家庭');return navEnterPage('family',()=>openRecord(id));};
 const views=crmEl('div','','income-trend-switch income-view-switch'),viewButtons=[['服務日營收','service'],['週期認列','period']].map(([label,mode])=>button(label,()=>{if(revenueMode!==mode){remember();revenueMode=mode;draw();}},'income-trend-tab'));views.append(...viewButtons);
 body.append(backButton,button('歷史收入補登／匯入',()=>pastIncomeDialog('','',()=>navRefresh(dlg,draw)),'income-entry'),views,presets,filters,calendar,output);
 const serviceAmount=x=>x.knownEntries?money(x.total):x.pendingEntries||x.issues?.length?'待確認':money(0);
 const serviceNotice=x=>[x.estimatedEntries?'含分攤估算 '+money(x.estimatedAmount):'',x.pendingTrips?'金額待確認 '+x.pendingTrips+' 趟':'',x.unknownTrips?'另有 '+x.unknownTrips+' 筆趟次待確認':'',x.overlaps?'另有 '+x.overlaps+' 筆重疊預約未重複計入':''].filter(Boolean).join('｜');
 function serviceTable(items,isMonth=false){
  const table=crmEl('table','','income-month-table income-service-table'),thead=crmEl('thead'),tr=crmEl('tr');
  for(const label of [isMonth?'月份':'服務日','營收','家庭','趟次']){const th=crmEl('th',label);th.scope='col';tr.append(th);}thead.append(tr);table.append(thead);
  const tbody=crmEl('tbody');for(const item of items){
   const line=crmEl('tr'),date=crmEl('th');date.scope='row';
   if(isMonth)date.textContent=item.date;else{const pick=button((from.slice(0,4)!==to.slice(0,4)?item.date.slice(2):item.date.slice(5)).replace(/-/g,'/'),()=>choose(item.date,item.date),'income-service-date');pick.setAttribute('aria-label','查詢 '+item.date+' 當日營收');date.append(pick);}
   const amount=crmEl('td',serviceAmount(item));if(isMonth&&item.future.knownEntries&&item.date===today.slice(0,7)&&from<=today)amount.append(crmEl('small','含預計 '+money(item.future.total),'muted'));else if((isMonth?item.date>today.slice(0,7)||item.date===today.slice(0,7)&&from>today:item.date>today))amount.append(crmEl('small','預計','muted'));if(item.estimatedEntries)amount.append(crmEl('small','含分攤','muted'));if(item.pendingEntries&&item.knownEntries)amount.append(crmEl('small','另有待確認','muted'));
   const trips=crmEl('td',item.trips+' 趟'+(item.unknownTrips?' + ?':''));if(item.pendingTrips)trips.append(crmEl('small','待金額 '+item.pendingTrips+' 趟','muted'));
   line.append(date,amount,crmEl('td',item.families+' 戶'),trips);tbody.append(line);
  }table.append(tbody);return table;
 }
 function drawService(){
  const data=serviceRevenueReview(familyData(),from,to,today),single=from===to;
  const hero=crmEl('div','','income-hero income-service-hero');
  const label=(single?(from===today?'今日營收':from>today?'預計當日營收':'當日營收'):from>today?'區間預計營收':to>today?'區間服務日營收（含預計）':'區間服務日營收')+(data.pendingEntries||data.issues.length?'（已知小計）':'');
  hero.append(crmEl('small',label),crmEl('strong',serviceAmount(data),'income-big'),crmEl('small',single?fmt(from):fmt(from)+'～'+fmt(to)));
  const notice=serviceNotice(data);if(notice)hero.append(crmEl('small',notice,'income-service-notice'));
  if(from<=today&&to>today){
   const split=crmEl('div','','income-stats');split.append(row('截至今天的已排服務',serviceAmount(data.elapsed)),row('未來已排服務（預計）',serviceAmount(data.future)));hero.append(split);
  }
  hero.append(crmEl('small','按選取的服務日期加總已確認報價，不等週期結束。未來為已排服務的預計營收，非實際出勤或收款證明；未扣成本，不等於可支用餘額。','muted'));
  if(from<=today&&to>=today)hero.append(crmEl('small','包含今天尚未執行的已排趟次。','muted'));
  output.append(hero);
  const stats=crmEl('div','','income-stats');stats.append(row('服務家庭',data.families+' 戶'),row('已知趟次',data.trips+' 趟'+(data.unknownTrips?' + 待確認':'')));output.append(stats);
  if(single){
   const detail=crmEl('section','','income-section income-service-detail');detail.append(heading('各家庭營收'));
   if(!data.rows.length)detail.append(crmEl('p','這天沒有可辨識的服務紀錄。','muted'));
   for(const item of data.rows){
    const line=crmEl('div','','income-service-family'),left=crmEl('div'),name=button(item.name+(item.archived?'（已封存）':''),()=>go(item.id),'income-service-family-name');
    left.append(name,crmEl('small',(item.trips===null?'趟次待確認':item.trips+' 趟')+(item.source==='history'?'｜歷史補登':item.source==='recorded'?'｜已記錄預約':''),'muted'));
    if(item.reason)left.append(crmEl('small',item.reason,'muted'));if(item.overlap)left.append(crmEl('small','重疊預約未重複計入','muted'));
    const right=crmEl('div','','income-service-family-amount');right.append(crmEl('strong',item.amount===null?'待確認':money(item.amount)));if(item.estimated)right.append(crmEl('small','分攤估算','muted'));line.append(left,right);detail.append(line);
   }output.append(detail);
  }else{
   const detail=crmEl('section','','income-section income-service-detail'),long=days(from,to)>31;
   detail.append(heading(long?'每月服務日營收':'每日營收'),serviceTable(long?data.monthly:data.days,long));
   if(long){const daily=section('展開每日明細',false);daily.body.append(serviceTable(data.days));detail.append(daily.e);}
   output.append(detail);
  }
  if(data.estimatedEntries)output.append(crmEl('small','分攤估算：週期折抵／加收按各日原報價比例拆分，歷史僅有總額則按趟次拆分；總額守恆，不使用現行費率回推。','muted'));
  if(data.issues.length){
   const missing=section('待核對資料（'+data.issues.length+' 筆）',false);missing.e.className='income-section';
   missing.body.append(crmEl('p','有資料需核對，以上不代表完整收入。','muted'));
   for(const e of data.issues)missing.body.append(button(e.name+'｜'+e.reason,()=>go(e.id),'income-pending'));output.append(missing.e);
  }
 }

 function draw(){
  refreshRangeBounds();updateBack();output.replaceChildren();rangeButton.textContent=fmt(from)+'～'+fmt(to);const mb=incomeMonthBounds(from.slice(0,7),today,true);monthSelect.value=mb&&from===mb.a&&to===mb.b?from.slice(0,7):'';for(let i=0;i<actions.length;i++){const active=from===actions[i][1]&&to===actions[i][2];presets.children[i].classList.toggle('active',active);presets.children[i].setAttribute('aria-pressed',String(active));}
  viewButtons.forEach((b,i)=>{const active=(i===0?'service':'period')===revenueMode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  if(!validServiceDate(from)||!validServiceDate(to)||from>to){output.append(crmEl('p','請選擇有效的開始和結束日期。','issue'));return;}
  if(revenueMode==='service'){drawService();return;}
  output.append(crmEl('small','以已結束週期的結束日及確認報價認列收入，不另勾收款。未來服務請切換至服務日營收查詢。實際入帳仍以你的 Google 日曆紀錄為準。','muted'));
  const data=revenueReview(familyData(),from,to,today),hero=crmEl('div','','income-hero');
  hero.append(crmEl('small','區間已認列收入'),crmEl('strong',money(data.total),'income-big'),crmEl('small',fmt(from)+'～'+fmt(to)));
  const diff=data.total-data.priorTotal,comparison=crmEl('div','','income-comparison');
  comparison.append(crmEl('small','去年同期｜'+fmt(previousYearDate(from))+'～'+fmt(previousYearDate(to))),crmEl('strong',data.prior.length?money(data.priorTotal):'尚無可比紀錄'));
  if(data.prior.length)comparison.append(crmEl('small',(diff>=0?'+':'−')+money(Math.abs(diff))+(data.priorTotal>0?'（'+(diff>=0?'+':'')+(diff/data.priorTotal*100).toFixed(1)+'%）':'')));
  hero.append(comparison);output.append(hero);
  const stats=crmEl('div','','income-stats');stats.append(row('已認列家庭',data.ranking.length+' 戶'),row('已結束週期',data.cycles+' 期'),row('已認列趟次',data.trips+' 趟'),row('平均每趟',data.trips?money(Math.round(data.total/data.trips)):'—'));output.append(stats);
  const trend=crmEl('section','','income-section');trend.append(heading('營運趨勢'));
  const switcher=crmEl('div','','income-trend-switch'),incomeOnly=crmEl('div','','income-only-plot'),combo=incomeComboPlot(data.monthly);
  const tabs=[['三項疊圖','combined'],['單看收入','income']].map(([label,mode])=>button(label,()=>{if(trendMode!==mode){remember();trendMode=mode;paintTrend();updateBack();}},'income-trend-tab'));
  function paintTrend(){combo.hidden=trendMode!=='combined';incomeOnly.hidden=trendMode!=='income';tabs.forEach((b,i)=>{const active=(i===0?'combined':'income')===trendMode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}
  switcher.append(...tabs);trend.append(switcher,combo,incomeOnly);paintTrend();
  const max=Math.max(1,...data.bins.map(x=>x.total));
  for(const item of data.bins){const chartRow=crmEl('div','','income-chart-row'),track=crmEl('div','','income-chart-track'),bar=crmEl('span','','income-chart-bar');bar.style.width=(item.total/max*100)+'%';track.append(bar);let label=item.date;if(item.date.length===10){const end=Math.min(Number(item.date.slice(8))+6,new Date(Date.UTC(Number(item.date.slice(0,4)),Number(item.date.slice(5,7)),0)).getUTCDate());label=item.date.slice(5).replace('-','/')+'–'+end;}
   chartRow.append(crmEl('small',label),track,crmEl('strong',money(item.total)));incomeOnly.append(chartRow);}
  if(!data.bins.length)incomeOnly.append(crmEl('p','此區間尚無確認收入。','muted'));output.append(trend);
  const activity=crmEl('section','','income-section income-monthly');activity.append(heading('每月服務量'),crmEl('small','家庭按實際服務日期去重，趟次跨月分開計算；依已結束預約與歷史補登（含待確認金額），不等同實際出勤證明。收入仍按週期結束日認列。','muted'));
  const table=crmEl('table','','income-month-table'),thead=crmEl('thead'),tr=crmEl('tr');
  for(const label of ['月份','收入','家庭','趟次']){const th=crmEl('th',label);th.scope='col';tr.append(th);}thead.append(tr);table.append(thead);
  const tbody=crmEl('tbody');for(const m of data.monthly){const line=crmEl('tr'),date=crmEl('th',m.date);date.scope='row';line.append(date,crmEl('td',money(m.total)),crmEl('td',m.families+' 戶'));const trips=crmEl('td',m.trips+' 趟');if(m.pendingTrips)trips.append(crmEl('small','待金額 '+m.pendingTrips+' 趟','muted'));line.append(trips);tbody.append(line);}table.append(tbody);activity.append(table);
  if(!data.monthly.length)activity.append(crmEl('p','尚無可統計的服務紀錄。','muted'));output.append(activity);
  const ranking=crmEl('section','','income-section');ranking.append(heading('家庭累積消費排行'),crmEl('small','依所選區間確認金額由高至低排列，可作為回饋名單參考。','muted'));
  if(data.ranking.length){
   const top=data.ranking[0].total||1;
   for(const [i,r] of data.ranking.entries()){
    const detail=section((i+1)+'. '+r.name+(r.archived?'（已封存）':'')+'｜'+money(r.total),false);detail.e.className='income-rank';
    const track=crmEl('div','','income-chart-track'),bar=crmEl('span','','income-chart-bar');bar.style.width=(r.total/top*100)+'%';track.append(bar);
    detail.body.append(crmEl('small',r.cycles+' 期・'+r.trips+' 趟・最近 '+fmt(r.last)),...r.entries.sort((a,b)=>b.b.localeCompare(a.b)).map(e=>crmEl('p',(e.history?e.periods.map(p=>fmt(p.a)+(p.a===p.b?'':'～'+fmt(p.b))).join('、'):fmt(e.a)+(e.a===e.b?'':'～'+fmt(e.b)))+'｜'+money(e.total)+(e.cycles>1?'（合併 '+e.cycles+' 期）':'')+(e.history?'｜歷史補登・'+e.trips+' 趟':''))),button('開啟家庭檔案',()=>go(r.id)));
    ranking.append(detail.e,track);
   }
   ranking.append(button('複製回饋參考名單',async()=>{const msg=fmt(from)+'～'+fmt(to)+'｜已認列家庭消費\n'+data.ranking.map((r,i)=>(i+1)+'. '+r.name+'｜'+money(r.total)+'｜'+r.cycles+' 期').join('\n');try{await navigator.clipboard.writeText(msg);toast('已複製家庭消費排行');}catch{const copy=crmEl('textarea');copy.readOnly=true;copy.value=msg;ranking.append(copy);copy.focus();copy.select();toast('請使用手機的複製功能');}}));
  }else ranking.append(crmEl('p','此區間尚無符合條件的家庭。','muted'));
  output.append(ranking);
  if(data.pending.length||data.issues.length){
   const missing=section('待確認與資料核對（'+data.pending.length+' 期'+(data.issues.length?'・'+data.issues.length+' 戶':'')+'）',false);missing.e.className='income-section';missing.body.append(crmEl('p','未計入收入：'+data.pending.reduce((n,e)=>n+e.trips,0)+' 趟待補金額或核對；可保留已知日期與趟次，金額不自行推算。','muted'));
   for(const e of data.pending)missing.body.append(button(e.name+'｜'+fmt(e.a)+'～'+fmt(e.b)+'｜'+e.reason,()=>{if(e.history){pastIncomeDialog(e.id,e.historyId,()=>navRefresh(dlg,draw));}else go(e.id);},'income-pending'));
   for(const e of data.issues)missing.body.append(button(e.name+'｜'+e.reason,()=>go(e.id),'income-pending'));
   output.append(missing.e);
  }
  if(!data.current.length)output.append(crmEl('p','沒有可認列的確認紀錄不代表實際沒有收入；舊資料若只有 LINE 或未建立正式預約，請回到家庭補登。','muted'));
 }
 draw();dlg.showModal();
}
function pastIncomeDialog(initialId='',editId='',onReturn=null){
 const body=crmEl('div','','income-review'),dlg=crmDialog('歷史收入補登',body);dlg.classList.add('income-dialog');if(onReturn)dlg.addEventListener('close',onReturn);
 const today=taipeiDate(),options=records.filter(r=>r.f.name.trim()).sort((a,b)=>a.f.name.localeCompare(b.f.name,'zh-Hant')),family=profileSelect(body,'家庭',[['','請選家庭'],...options.map(r=>[r.id,r.f.name+(r.f.archived?'（已封存）':'')])],initialId);
 const saved=crmEl('div','','income-section'),sources=crmEl('div'),editor=crmEl('div','','income-section');
 let id='',dateRows=[],provenance='',busy=false;
 const dates=crmEl('div','','income-filters'),start=crmInput(dates,'開始日期','','date'),end=crmInput(dates,'結束日期（同日可留空）','','date');start.max=end.max=today;
 const trips=crmInput(editor,'每日趟次',1),amount=crmInput(editor,'本期成交總額（未知留空）',''),note=crmInput(editor,'備註（選填）','','text'),summary=crmEl('div','','income-history-dates'),info=crmEl('p','','muted');
 trips.min='1';trips.max='20';amount.min='0';
 editor.prepend(heading('日期與趟次'),dates);editor.insertBefore(button('加入日期／趟次',()=>{
  const a=start.value,b=end.value||a,n=Number(trips.value);if(!validServiceDate(a)||!validServiceDate(b)||a>b||b>=today||!Number.isSafeInteger(n)||n<1||n>20||days(a,b)>366)return toast('請確認過去的日期與每日趟次');
  const map=new Map(dateRows.map(d=>[d.date,d.trips]));for(let t=Date.parse(a);t<=Date.parse(b);t+=86400000)map.set(new Date(t).toISOString().slice(0,10),n);dateRows=[...map].sort(([a],[b])=>a.localeCompare(b)).map(([date,trips])=>({date,trips}));drawDates();
 },'primary'),amount.closest('label'));
 editor.insertBefore(summary,amount.closest('label'));
 const confirm=button('保存歷史紀錄',async()=>{
  if(busy)return;const r=records.find(x=>x.id===family.value);if(!r)return toast('請先選擇家庭');
  const item={id:id||crypto.randomUUID(),days:dateRows,total:amount.value.trim()===''?null:Number(amount.value),source:provenance||'主理人補登',note:note.value.trim()};
  try{const previous=structuredClone(r),f=structuredClone(r.f);savePastIncome(f,bookingSegments(f.booking),item,today);busy=true;confirm.disabled=true;await localChain;if(pending.get(r.id)||failures.has(r.id)||blocked.has(r.id)||importingLegacy||draining||syncBusy||connecting||photoBusy)throw Error('請稍候同步完成再保存');
    if(previous.rev!==r.rev||previous.f.updatedAt!==r.f.updatedAt)throw Error('家庭已變動');const next={...structuredClone(r),f,rev:r.rev+1};next.f.updatedAt=new Date().toISOString();
    if(!await db.replaceUnchanged(previous,next))throw Error('家庭已變動，請重新開啟');Object.assign(r,next);pdf=null;undo=[];render();schedule();load();toast('已保存歷史紀錄'+(item.total===null?'，金額待補':'，將計入營運回顧'));
  }catch(e){toast(e.message);}finally{busy=false;confirm.disabled=false;}
 },'primary');
 editor.append(info,confirm);
 const file=crmEl('input');file.type='file';file.accept='.json,application/json';file.hidden=true;file.onchange=async()=>{if(file.files[0]){try{const packet=JSON.parse(await file.files[0].text());pastIncomeImportDialog(packet,()=>navRefresh(dlg,()=>{const draft={id,days:structuredClone(dateRows),total:amount.value,note:note.value,source:provenance,start:start.value,end:end.value,trips:trips.value};load();id=draft.id;dateRows=draft.days;amount.value=draft.total;note.value=draft.note;provenance=draft.source;start.value=draft.start;end.value=draft.end;trips.value=draft.trips;drawDates();}));}catch(e){toast(e.message);}}};
 body.prepend(button('匯入歷史整理檔',()=>file.click(),'primary'),file);body.append(saved,sources,editor);
 function drawDates(){summary.replaceChildren();let groups=[];for(const d of dateRows){const prev=groups.at(-1);if(prev&&prev.trips===d.trips&&days(prev.b,d.date)===2)prev.b=d.date;else groups.push({a:d.date,b:d.date,trips:d.trips});}
  for(const g of groups){const r=crmEl('div','','row');r.append(crmEl('small',g.a+(g.a===g.b?'':'～'+g.b)+'｜每日 '+g.trips+' 趟'),button('移除',()=>{dateRows=dateRows.filter(d=>d.date<g.a||d.date>g.b);drawDates();},'clear'));summary.append(r);}
  summary.append(crmEl('strong','共 '+dateRows.length+' 天・'+dateRows.reduce((s,d)=>s+d.trips,0)+' 趟'));info.textContent='金額可先留空，只保存日期與趟次。來源：'+(provenance||'主理人補登');
 }
 function fill(item){id=item?.id||'';dateRows=structuredClone(item?.days||[]);amount.value=item?.total??'';note.value=item?.note||'';provenance=item?.source||'';start.value=end.value='';drawDates();editor.scrollIntoView({block:'nearest'});}
 function load(selected=''){
  const r=records.find(x=>x.id===family.value);saved.replaceChildren(heading('已補登歷史紀錄'));sources.replaceChildren();fill(null);editor.hidden=!r;
  if(!r){saved.append(crmEl('p','選擇家庭後查看歷史紀錄。','muted'));return;}
  const list=pastIncomeRecords(r.f).sort((a,b)=>b.days.at(-1).date.localeCompare(a.days.at(-1).date));
  for(const item of list){const e=pastIncomeEntry(item),row=crmEl('div','','booking-visit'),d=pastIncomeDecision(r.f,bookingSegments(r.f.booking),item,today);row.append(crmEl('strong',e.a+(e.a===e.b?'':'～'+e.b)+'｜'+e.trips+' 趟'),crmEl('small',item.total===null?'歷史金額待補':money(item.total)+(d.ok?'｜已認列':'｜'+d.reason)),button('編輯',()=>fill(item)),button('移除歷史紀錄',async()=>{const rev=r.rev;if(!await confirmAction('移除此筆歷史紀錄？','僅移除補登資料，不變動正式預約與來源紀錄。','移除'))return;await localChain;if(r.rev!==rev||pending.get(r.id)||importingLegacy||draining||syncBusy||connecting||photoBusy)return toast('家庭資料已變動或同步中，請重新開啟');const previous=structuredClone(r),next=structuredClone(r);next.f.pastIncome=next.f.pastIncome.filter(x=>x.id!==item.id);next.rev++;next.f.updatedAt=new Date().toISOString();if(!await db.replaceUnchanged(previous,next))return toast('家庭已變動');Object.assign(r,next);pdf=null;undo=[];render();schedule();load();},'clear'));saved.append(row);}
  if(!list.length)saved.append(crmEl('p','尚無歷史補登紀錄。','muted'));
  const original=section('已匯入的預約／LINE 報價來源',false);original.body.append(crmEl('p','只帶入來源明示的日期、趟次及金額；請核對是否確實完成，原文不等於成交。','muted'));
  for(const q of readLineReservations(r.f).filter(x=>x.days.at(-1).date<today&&x.days.every(d=>d.visits?.length))){const item={id:'source-'+q.id,days:q.days.map(d=>({date:d.date,trips:d.visits.length})),total:q.quotedTotal??null,source:'預約來源 '+q.id,note:''};if(q.state==='adopted'&&!bookingSegments(r.f.booking).some(s=>s.a<=item.days[0].date&&s.b>=item.days[0].date))continue;const d=pastIncomeDecision(r.f,bookingSegments(r.f.booking),item,today);if(!d.ok)continue;original.body.append(button(item.days[0].date+'～'+item.days.at(-1).date+'｜'+item.days.reduce((n,x)=>n+x.trips,0)+' 趟｜'+(item.total===null?'金額待補':money(item.total)),()=>fill(item)));}
  const hist=lineHistory(r.f);for(const x of hist){const detail=section(x.date.slice(0,10)+'｜'+x.kind,false);detail.body.append(crmEl('pre',x.text,'line-history-text'),button('帶入來源參考（日期與金額自行核對）',()=>{provenance='LINE '+x.id;drawDates();editor.scrollIntoView({block:'nearest'});}));original.body.append(detail.e);}sources.append(original.e);
  if(selected){const item=list.find(x=>x.id===selected);if(item)fill(item);}
 }
 family.onchange=()=>load();load(editId);dlg.showModal();
}
function pastIncomeImportDialog(packet,onImported=null){
 const body=crmEl('div','','income-review'),dlg=crmDialog('歷史收入增量匯入',body);dlg.classList.add('income-dialog');
 const today=taipeiDate(),data=()=>records.map(r=>({id:r.id,f:r.f,rs:bookingSegments(r.f.booking||{})}));
 let rows;try{rows=planPastIncomeImport(packet,data(),today);}catch(e){return toast(e.message);}
 const summary=crmEl('p'),choices=crmEl('div','','income-section'),checks=[];
 for(const r of rows){const e=pastIncomeEntry(r.item),l=crmEl('label'),c=crmEl('input');c.type='checkbox';c.checked=r.eligible;c.disabled=!r.eligible;l.append(c,document.createTextNode(r.name+'｜'+e.a+(e.a===e.b?'':'～'+e.b)+'｜'+e.trips+' 趟｜'+(e.total===null?'金額待補':money(e.total))+(r.eligible?'':'｜'+r.reason)));choices.append(l);checks.push([r,c]);}
 let busy=false;const apply=button('確認匯入選取的歷史紀錄',async()=>{
  if(busy)return;const picked=new Set(checks.filter(([,c])=>c.checked&&!c.disabled).map(([r])=>r.familyId+'|'+r.item.id));if(!picked.size)return;
  if(!await confirmAction('匯入 '+picked.size+' 筆歷史紀錄？','已知報價計入收入；未確認金額只保存日期、趟次。既有正式預約、報價、原文不會改動。','匯入'))return;
  if(importingLegacy||draining||syncBusy||connecting||photoBusy)return toast('請先等目前同步完成');
  busy=true;importingLegacy=true;clearTimeout(syncTimer);apply.disabled=true;status();
  try{await localChain;const subset={...packet,families:packet.families.map(p=>({...p,entries:p.entries.filter(x=>picked.has(p.id+'|'+x.id))})).filter(p=>p.entries.length)},latest=planPastIncomeImport(subset,data(),today),selected=latest.filter(x=>x.eligible);if(selected.length!==picked.size)throw Error('資料已變動，請重新開啟匯入預覽');
   const by=new Map();for(const x of selected){const a=by.get(x.familyId)||[];a.push(x);by.set(x.familyId,a);}
   const pairs=[];for(const [id,items] of by){const r=records.find(x=>x.id===id);if(!r||pending.get(id)||failures.has(id)||blocked.has(id))throw Error('家庭保存／同步需先處理');const previous=structuredClone(r),next=structuredClone(r);for(const x of items)savePastIncome(next.f,bookingSegments(next.f.booking),x.item,today);next.f.updatedAt=new Date().toISOString();next.rev++;pairs.push({previous,next,r});}
   if(!await db.replaceBatchUnchanged(pairs))throw Error('資料已在其他視窗變動；未寫入任何紀錄');
   for(const {r,next} of pairs)Object.assign(r,next);pdf=null;undo=[];dlg.close();render();onImported?.();toast('已保存 '+selected.length+' 筆歷史紀錄');
  }catch(e){toast(e.message);}finally{busy=false;importingLegacy=false;schedule();apply.disabled=false;}
 },'primary');
 const draw=()=>{const picked=checks.filter(([,c])=>c.checked&&!c.disabled).map(([r])=>r.item);summary.textContent='選取 '+picked.length+' 筆｜已知金額 '+money(picked.reduce((n,x)=>n+(x.total??0),0))+'｜'+picked.filter(x=>x.total===null).length+' 筆金額待補';apply.disabled=busy||!picked.length;};for(const [,c] of checks)c.onchange=draw;
 body.append(crmEl('p','依原始日期與趟次補登，金額不採現行費率；重複、部分重疊及既有確認報價均略過。','muted'),summary,button('全選可匯入',()=>{for(const [,c] of checks)if(!c.disabled)c.checked=true;draw();}),button('取消全選',()=>{for(const [,c] of checks)c.checked=false;draw();}),choices,apply);draw();dlg.showModal();
}
function quotePanel(f){const root=crmEl('div','','panel');const q=savedQuote(f),t=day(),today=t.year+'-'+t.month+'-'+t.day,rs=bookingSegments(f.booking),current=hasCurrentBooking(rs,today);root.append(heading('本次照護報價'),crmEl('p',q?(q.key!==quoteKey(f)?'預約或毛寶數量已變更，請重新確認報價':(quotePriorCredit(q)?money(quoteServiceTotal(q))+'｜應收餘額 '+money(q.total):money(q.total))+'｜已確認報價'):'尚未確認全期報價'),crmEl('p','分週期費用及收款請從各預約卡片查看；分期報價不覆蓋全期正式報價及其 PDF 金額。','muted'),button('依現行費率快速試算',()=>quickInquiry(f),'primary'),...(current?(rs.some(s=>s.b<today)?[crmEl('p','已有歷史預約；請從各未結束的預約卡確認報價，避免重新計算已結束週期。','muted')]:[button('本期預約正式報價',()=>quoteDialog(f))]):[crmEl('p',rs.length?'目前只有過去預約；可直接快速試算，不覆蓋歷史。':'尚未建立本期預約，仍可快速試算。','muted')]),button('加時照護費用'+(f.booking.overtime?'｜每15分 '+money(Number(f.booking.overtimeFee)):'｜未啟用'),()=>overtimeDialog(f)),button('歷史報價紀錄',()=>historyDialog(f)),button('歷史收入補登',()=>pastIncomeDialog(f.id)));return root;}

function quoteDialog(f,cycle=null,after=null){
 const owner=entry;let revision=owner?.rev;const b=f.booking,all=bookingSegments(b),scoped=cycle&&collectionCycles(all).length>1,scope=scoped?cycleFamily(f,cycle):f,rs=cycle?cycle.segments:all,r=currentRates(),key=quoteKey(scope),prior=cycle?(cycle.b<taipeiDate()?historicalCycleStatus(historicalBookingReview(f,all,taipeiDate()),cycle)?.quote:confirmedCycleQuote(f,all,cycle)):savedQuote(f),old=prior||(scoped?null:savedQuote(f)),c=f.groups.cat?.pets.length||0,d=f.groups.dog?.pets.length||0,same=!!prior&&(!!cycle||prior.key===key);
 const body=crmEl('div'),dlg=crmDialog(cycle?'本期預約正式報價':'本次照護報價',body);body.className='quote-body';
 if(cycle){body.append(crmEl('strong','本期：'+cycle.a.replace(/-/g,'/')+(cycle.a===cycle.b?'':'～'+cycle.b.replace(/-/g,'/'))));if(!prior)body.append(crmEl('p','目前沒有可直接使用的已確認本期金額。若曾與家長另約價格，請在這裡依原約定確認，不要直接套用現行費率。','muted'));if(scoped)body.append(crmEl('p','只確認此週期的費用，不覆蓋其他週期或原全期報價；全期折扣／加收／前期溢付款不會自動分攤至其他週期。','muted'));}

 body.append(crmEl('p',c+' 喵寶／'+d+' 犬寶 · 依家庭毛寶活頁統計'));if(f.importReview)body.append(crmEl('p','舊資料待複核不影響試算；未確認保存不會改動正式報價。','muted'));
 if(!d&&c>=7)body.append(crmEl('p','七喵以上需評估必要工時後自行設定本次價格；不自動套用多貓參考價。','issue'));if(!c&&!d)body.append(crmEl('p','尚未建立毛寶活頁，無法自動判定費率。請先補毛寶資料，或自行設定本次價格。','issue'));
 let special={};try{special=JSON.parse(b.familyRates||'{}')||{};}catch{}
 if(typeof special!=='object'||Array.isArray(special))special={};
 const items=new Map();for(const seg of rs)for(const v of seg.visits){const k=v.service+'|'+v.minutes;if(!items.has(k))items.set(k,{k,service:v.service,min:Number(v.minutes),n:0});items.get(k).n+=days(seg.a,seg.b);}
 const modeBox=crmEl('div','','booking-visit');modeBox.append(heading('計價方式'));body.append(modeBox);
 const mode=crmEl('select');mode.setAttribute('aria-label','計價方式');
 const options=[['standard','依現行標準費率'],['manual','自行設定本次價格'],['special','沿用家庭專屬價']];
 for(const [v,t] of options){const o=crmEl('option',t);o.value=v;mode.append(o);}modeBox.append(mode);
 const modeHint=crmEl('p','','muted');modeBox.append(modeHint);const statusBox=crmEl('div','','quote-status'),totalLabel=crmEl('small','本次報價合計'),totalValue=crmEl('strong','尚未完成'),creditValue=crmEl('small','','muted'),hourValue=crmEl('div','照護時薪：待試算'),blocker=crmEl('p','','quote-blocker');statusBox.append(totalLabel,totalValue,creditValue,hourValue,blocker);creditValue.hidden=true;body.append(statusBox);
 const form=crmEl('div','','crm-fields');body.append(form);
 const km=crmInput(form,'單程機車導航公里',old?.km??readProfile(f.profile).km,'number','0.01');km.min='0';km.placeholder='例如 5.3';
 const travelText=crmEl('p','','muted');body.append(travelText);if(!rs.length){body.append(crmEl('p','尚未建立本期預約。請先新增日期、服務方案、時間及趟數。','issue'),button('返回編輯預約',()=>{dlg.close();view='service';render();}));}
 if(c&&d)body.append(crmEl('p',mixedCare));
 const rows=[];
 for(const x of items.values()){
  const std=rate(c,d,x.service,r),box=crmEl('div','','booking-visit');
  const label=x.min+' 分鐘'+serviceName(x.service,f.groups);
  if(c&&d&&x.service===mixedPlan&&special[x.k]===undefined){const fees=Object.entries(special).filter(([k])=>k.split('|')[1]===String(x.min)&&mixedService(k.split('|')[0])).map(([,v])=>v);if(fees.length&&new Set(fees.map(Number)).size===1)special[x.k]=fees[0];}
  box.append(crmEl('strong',label+' × '+x.n+' 趟'));
  const priceText=crmEl('p');box.append(priceText);
  const override=crmInput(box,'單趟照護費（不含車程費用）','');override.min='0';
  const sub=crmEl('p','','muted'),fix=button('改為自行設定本次價格',()=>{applyMode('manual');override.focus({preventScroll:true});});box.append(sub,fix);body.append(box);
  rows.push({...x,label,std,override,priceText,sub,fix});
 }
 const adjBox=crmEl('div','','booking-visit');adjBox.append(heading('額外費用調整（本期）'));body.append(adjBox);
 const waiveTravel=crmCheck(adjBox,'每趟免收車程費',same&&old.travelWaived===true);
 const waiverDetails=crmEl('div','','quote-waiver-details'),waiverAmount=crmEl('p','','muted');
 const showWaiver=crmCheck(waiverDetails,'對家長顯示減免明細（收款訊息及 PDF）',same&&old.showTravelWaiver===true);
 waiverDetails.append(waiverAmount);adjBox.append(waiverDetails);
 const adjMode=crmEl('select');adjMode.setAttribute('aria-label','額外費用調整方式');
 for(const [v,t]of[['none','無'],['add','額外加收'],['discount','優惠折抵'],['credit','前期溢付款折抵']]){const o=crmEl('option',t);o.value=v;adjMode.append(o);}
 adjBox.append(adjMode);
 const adjForm=crmEl('div','','crm-fields');adjBox.append(adjForm);
 const oldAdj=same?Number(old.adjust)||0:0;
 if(oldAdj<0&&old.adjustKind===undefined){const legacy=crmEl('option','原有折抵（未分類）');legacy.value='legacy';adjMode.append(legacy);}
 adjMode.value=oldAdj<0?(old.adjustKind==='credit'?'credit':old.adjustKind==='discount'?'discount':old.adjustKind===undefined?'legacy':'discount'):oldAdj>0?'add':'none';
 const adjust=crmInput(adjForm,'調整金額',Math.abs(oldAdj));adjust.min='0';
 const reason=crmInput(adjForm,'調整原因（會顯示給家長）',same?old.reason||'':'','text');
 const adjHint=crmEl('small','','muted');adjBox.append(adjHint);
 const advanced=document.createElement('details');advanced.className='quote-advanced';const summary=crmEl('summary','進階報價設定');advanced.append(summary);body.append(advanced);
 const af=crmEl('div','','crm-fields');advanced.append(af);
 const travelOverride=crmInput(af,'自訂每趟車程費用（選填）',same?(old.travelWaived?old.originalTravel:old.travel)??'':'');travelOverride.min='0';travelOverride.placeholder='留空依公里自動計算';
 const diff=labelText(crmEl('label'),'照護難度（僅內部紀錄，不影響金額）'),select=crmEl('select');for(const x of ['易','中','偏難']){const o=crmEl('option',x);o.value=x;select.append(o);}select.value=old?.difficulty||'易';diff.append(select);af.append(diff);
 const individual=c&&d?crmCheck(advanced,'本次需個別報價（較長散步或特殊複雜環境）',same&&old.individual===true):null;
 const exclude=crmCheck(advanced,'本次排除特殊檔期加價',same&&old.exclude===true);
 const reference=crmEl('div','內部定價參考線（非正式費率）\nNT$800／小時：一般基礎照護\nNT$950／小時：理想勞務報酬\nNT$1,050～1,100／小時：高負荷照護\nNT$1,100～1,200／小時：低承接意願、高不確定性','crm-ref');const referenceActual=crmEl('strong','本次實際照護時薪：待試算','quote-reference-actual');reference.prepend(referenceActual);advanced.append(reference);
 const result=crmEl('div','','crm-result');body.append(result);
 const keep=crmCheck(body,'將本次單趟費率保留為家庭專屬價（不含本期優惠、加收與溢付款折抵）',false);
 const clearSpecial=button('清除家庭專屬價',async()=>{if(!await confirmAction('清除家庭專屬價？','歷史成交價不變。'))return;snapshot();b.familyRates='';special={};dirty();revision=owner.rev;if(mode.value==='special')applyMode('standard');refreshOptions();calc();toast('已清除家庭專屬價');});
 advanced.append(clearSpecial);
 const actions=crmEl('div','','crm-actions');body.append(actions);
 let calculated=null,useSavedHolidays=!!same;
 const confirm=button(cycle?'確認並保存本期報價':'確認並保存本次報價',()=>{if(!calculated)return;if(entry!==owner||owner?.f!==f||owner.rev!==revision)return toast('家庭或預約已變動，請重新開啟');snapshot();if(scoped){b.cycleQuotes=[...(b.cycleQuotes||[]),JSON.stringify(calculated)];}else{const previous=savedQuote(f);if(previous)b.quoteHistory=[...(b.quoteHistory||[]),JSON.stringify(previous)].slice(-100);b.quote=JSON.stringify(calculated);}if(keep.checked&&mode.value==='manual'){const next={...special};for(const x of calculated.rows)next[x.k]=x.fee;if(travelOverride.value.trim()!=='')next.travel=calculated.travelWaived?calculated.originalTravel:calculated.travel;b.familyRates=JSON.stringify(next);}dirty();dlg.close();render();after?.();},'primary');actions.append(confirm);
 const validFee=x=>x!==''&&x!==undefined&&x!==null&&Number.isSafeInteger(Number(x))&&Number(x)>=0;
 const hasSpecial=()=>rows.some(x=>validFee(special[x.k]))||validFee(special.travel);
 const standardFee=x=>x.std&&x.min===x.std.min&&!individual?.checked?x.std.fee:undefined;
 function refreshOptions(){mode.options[2].disabled=!hasSpecial();mode.options[2].textContent=hasSpecial()?'沿用家庭專屬價':'沿用家庭專屬價（尚無適用價格）';clearSpecial.hidden=!!cycle||!Object.keys(special).length;}
 function applyMode(v){mode.value=v;useSavedHolidays=false;if(v==='standard'||v==='special'){if(individual)individual.checked=false;if(v==='special'&&validFee(special.travel))travelOverride.value=special.travel;for(const x of rows)x.override.value=v==='special'&&validFee(special[x.k])?special[x.k]:(standardFee(x)??'');}else{for(const x of rows)if(x.override.value.trim()==='')x.override.value=x.std?.fee??'';}keep.checked=false;calc();}
 function calc(){
  calculated=null;confirm.disabled=true;totalLabel.textContent='本次報價合計';totalValue.textContent='尚未完成';creditValue.hidden=true;hourValue.textContent='照護時薪：待試算';referenceActual.textContent='本次實際照護時薪：待試算';blocker.hidden=false;const fail=msg=>{blocker.textContent=msg;result.textContent=msg;};
  adjForm.hidden=adjMode.value==='none';adjHint.hidden=adjMode.value==='none';adjHint.textContent=adjMode.value==='credit'?'使用上期實際已付的溢付款抵用本次應收，不降低本次服務營收；不自動追蹤或扣減其他週期的餘額。':adjMode.value==='legacy'?'舊折抵未自動分類；若為前期多付的款項，請切換「前期溢付款折抵」再確認，金額及原因會保留。':'原因會一併顯示在收款訊息及報價明細。';
  keep.parentElement.hidden=mode.value!=='manual';
  modeHint.textContent=mode.value==='manual'?'輸入每種服務的單趟價格；勾選保留才會成為下次專屬價。':mode.value==='special'?'已建立專屬價的項目優先使用；其他項目使用符合條件的現行標準費率。':'依毛寶數量與服務時間套用現行標準費率。';
  const k=Number(km.value),originalTravel=travelOverride.value.trim()===''?travel(k):Number(travelOverride.value),travelTerms=quoteTravelTerms(originalTravel,waiveTravel.checked,showWaiver.checked),tv=travelTerms?.travel??null,rawA=Number(adjust.value),a=adjMode.value==='none'?0:rawA*(adjMode.value==='add'?1:-1),serviceAdj=adjMode.value==='credit'?0:a;
  const validTravel=km.value!==''&&Number.isFinite(k)&&k>=0&&Math.abs(k*100-Math.round(k*100))<=1e-8&&tv!==null&&Number.isSafeInteger(tv)&&tv>=0;
  waiverDetails.hidden=!waiveTravel.checked;
  const bookedTrips=rs.reduce((n,s)=>n+days(s.a,s.b)*s.visits.length,0);
  waiverAmount.textContent=validTravel?'每趟 '+money(originalTravel)+' × '+bookedTrips+' 趟，共減免 '+money(originalTravel*bookedTrips)+'；實收車程費 NT$0。':'確認車程費後，自動計算每趟減免金額。';
  travelText.textContent=validTravel?(waiveTravel.checked?'每趟車程費用：原 '+money(originalTravel)+'，本期免收':('每趟車程費用：'+money(tv)+(travelOverride.value.trim()?'（自訂）':'（自動計算）'))):'請輸入單程公里；超過 30 公里請在進階設定填車程費用。';
  let missing='';
  const output=[];
  for(const x of rows){
   const std=standardFee(x),sp=validFee(special[x.k]),manual=mode.value==='manual',chosen=manual?(x.override.value.trim()===''?undefined:Number(x.override.value)):mode.value==='special'&&sp?Number(special[x.k]):std;
   x.override.closest('label').hidden=!manual;
   x.fix.hidden=manual||validFee(chosen);x.priceText.textContent=manual?(x.std?'現行標準參考 '+money(x.std.fee)+'／'+x.std.min+' 分鐘':'需個別報價'):chosen===undefined?(x.std?'預約 '+x.min+' 分鐘；標準為 '+x.std.min+' 分鐘／'+money(x.std.fee)+'。請改用標準時間或自行定價。':'此家庭或方案無自動標準費率，請自行定價。'):(mode.value==='special'&&sp?'家庭專屬價 ':'標準照護費 ')+money(chosen)+'／趟';
   x.sub.textContent=validTravel&&validFee(chosen)?(waiveTravel.checked?'免車程費後小計 ':'含車程費用小計 ')+money((chosen+tv)*x.n):'';
   if(!validFee(chosen)){missing ||= x.label;continue;}
   output.push({k:x.k,label:x.label,n:x.n,min:x.min,fee:Number(chosen),unit:Number(chosen)+tv,override:manual?x.override.value:mode.value==='special'&&sp?String(chosen):''});
  }
  if(!rs.length){fail('尚未建立本期預約，請先新增日期與趟數。');return;}if(km.value===''){fail('尚未填寫單程導航公里（同地點可填 0）。');return;}if(!validTravel){fail('請確認公里數及車程費用；超過 30 公里須自訂車程費用。');return;}
  if(adjMode.value!=='none'&&(!Number.isSafeInteger(rawA)||rawA<0||!reason.value.trim()&&rawA)){fail('請填寫有效的調整金額及原因。');return;}
  if(missing){fail('「'+missing+'」未有可用單趟費率。請確認毛寶數量與預約分鐘，或點該項的自行設定價格。');return;}
  const holidays=useSavedHolidays?old.holidays:holidayRows(rs,r),holidayTotal=exclude.checked?0:holidays.reduce((sum,x)=>sum+x.total,0),normal=output.reduce((sum,x)=>sum+x.unit*x.n,0),total=normal+a+holidayTotal,minutes=output.reduce((sum,x)=>sum+x.min*x.n,0),trips=output.reduce((sum,x)=>sum+x.n,0);
  if(total<0){fail(adjMode.value==='credit'?'前期溢付款折抵不可超過本次應收費用。':'本次總費用不可低於零。');return;}
  if(normal+serviceAdj<tv*trips){fail('一般服務費不可低於車程費用。');return;}
  const serviceTotal=normal+serviceAdj+holidayTotal,rateHour=Math.round((normal+serviceAdj-tv*trips)*60/minutes),actualHour=Math.round((serviceTotal-tv*trips)*60/minutes);
  const credit=adjMode.value==='credit'&&a<0;totalValue.textContent=money(total);if(credit){totalLabel.textContent='本次應收餘額';creditValue.textContent='照護費用合計 '+money(serviceTotal)+'（已付折抵前）';creditValue.hidden=false;}hourValue.textContent='扣車程費用後照護時薪 '+money(rateHour)+'／小時（不含檔期）'+(holidayTotal?'；含檔期 '+money(actualHour)+'／小時':'');referenceActual.textContent='本次 '+money(rateHour)+'／小時（不含檔期）'+(holidayTotal?'；含檔期 '+money(actualHour)+'／小時':'');blocker.hidden=true;
  result.textContent=[...output.map(x=>x.label+'：'+money(x.unit)+' × '+x.n+' = '+money(x.unit*x.n)),'每趟車程費用 '+money(tv),...(waiveTravel.checked?['本期車程費減免 '+money(originalTravel*trips)+'（已扣除）']:[]),'一般服務小計 '+money(normal),...holidays.map(h=>h.name+' '+(h.spans?.join('、')||h.a+'～'+h.b)+'｜'+h.n+' 趟 × '+money(h.fee)+' = '+money(h.total)+(exclude.checked?'（本次排除）':'')),...(a?[quoteAdjustmentText({adjust:a,adjustKind:adjMode.value,reason:reason.value})]:[]),...(credit?['本次照護費用合計 '+money(serviceTotal),'本次應收餘額 '+money(total)]:['本次合計 '+money(total)]),'扣車程費用後照護時薪（不含檔期） '+money(rateHour)+'／小時',...(holidayTotal?['含檔期加價 '+money(actualHour)+'／小時']:[])].join('\n');
  calculated={key,date:new Date().toISOString(),km:k,...travelTerms,travelOverride:travelOverride.value,reason:adjMode.value==='none'?'':reason.value.trim(),...(a&&adjMode.value==='legacy'?{}:{adjustKind:a?adjMode.value:'none'}),difficulty:select.value,adjust:a,individual:individual?.checked===true,exclude:exclude.checked,rows:output,holidays,total};confirm.disabled=false;
 }
 refreshOptions();
 if(same){mode.value='manual';for(const x of rows)x.override.value=old.rows.find(y=>y.k===x.k)?.fee??'';modeHint.textContent='已載入上次確認價格。';}
 else{mode.value=hasSpecial()?'special':'standard';for(const x of rows)x.override.value=mode.value==='special'&&validFee(special[x.k])?special[x.k]:(standardFee(x)??'');if(mode.value==='special'&&validFee(special.travel))travelOverride.value=special.travel;}
 mode.onchange=()=>applyMode(mode.value);body.addEventListener('input',e=>{if(e.target!==mode)calc();});body.addEventListener('change',e=>{if(e.target!==mode){if(e.target===individual&&individual.checked&&mode.value!=='manual')applyMode('manual');else calc();}});
 dlg.showModal();calc();
}
function overtimeDialog(f){const b=f.booking,body=crmEl('div'),dlg=crmDialog('加時照護費用',body);const enabled=crmCheck(body,'本次啟用加時照護費用',b.overtime===true);const q=savedQuote(f),x=q?.key===quoteKey(f)?q.rows[0]:null;const g=crmEl('div','','crm-fields');body.append(g);const total=crmInput(g,'單趟總費用（含車程費用）',x?.unit??''),tr=crmInput(g,'其中車程費用',x?q.travel:0),min=crmInput(g,'原服務分鐘',x?.min??60),fee=crmInput(g,'每15分鐘最終費用',b.overtimeFee||150);const info=crmEl('p');body.append(info,button('採用 NT$150',()=>{fee.value=150;}),button('採用試算（四捨五入至整元）',()=>{const n=reference();if(n!==null)fee.value=n;}),button('保存',()=>{if(enabled.checked&&(!Number.isSafeInteger(Number(fee.value))||Number(fee.value)<=0))return toast('請輸入有效加時費');snapshot();b.overtime=enabled.checked;b.overtimeFee=enabled.checked?String(Number(fee.value)):'';dirty();dlg.close();render();},'primary'));function reference(){const a=Number(total.value),t=Number(tr.value),m=Number(min.value);return total.value!==''&&a>=t&&t>=0&&m>0?Math.round((a-t)*15/m):null;}function update(){const n=reference();info.textContent=n===null?'請輸入單趟總費用、車程費用與服務分鐘。':'扣車程費用後每15分鐘參考 '+money(n);}body.addEventListener('input',update);update();dlg.showModal();}

function historyDialog(f){
 const body=crmEl('div'),dlg=crmDialog('歷史報價（內部）',body),sources=lineHistory(f);
 const all=[...(f.booking.quoteHistory||[]),...(f.booking.quote?[f.booking.quote]:[])].reverse();
 if(all.length)body.append(heading('CRM 正式報價'));
 for(const s of all){try{const q=JSON.parse(s),box=crmEl('div','','booking-visit');box.append(crmEl('strong',q.date.slice(0,10)+'｜'+money(q.total)),crmEl('p',q.rows.map(x=>displayQuoteLabel(x)+' '+money(x.unit)+' × '+x.n).join('；')),...(q.adjust?[crmEl('small',quoteAdjustmentText(q),'muted')]:[]),...(quotePriorCredit(q)?[crmEl('small','照護費用 '+money(quoteServiceTotal(q))+'｜應收餘額 '+money(q.total),'muted')]:[]),...(q.travelWaived?[crmEl('small',travelWaiverText(q,{internal:true})||'本期免車程費','muted')]:[]));body.append(box);}catch{}}
 if(sources.length){body.append(heading('LINE 歷史報價與條件'),crmEl('p','依訊息日期排列；包含當時的詢價、週期報價、修訂及例外條件。不是收款帳本，不自動套用現行價格。','muted'));for(const x of sources){const box=crmEl('details','','booking-visit');box.append(crmEl('summary',x.date.slice(0,10)+'｜'+x.kind),crmEl('p',x.note,'muted'),crmEl('pre',x.text,'line-history-text'),crmEl('small',x.source));body.append(box);}}
 const periods=cycleQuotes(f).reverse();if(periods.length){body.append(heading('分週期確認報價'));for(const q of periods){try{const dates=JSON.parse(q.key)[0].map(x=>JSON.parse(x)).map(s=>s.a+(s.a===s.b?'':'～'+s.b));const box=crmEl('div','','booking-visit');box.append(crmEl('strong',dates.join('、')+'｜'+money(q.total)),crmEl('small',q.date.slice(0,10)+' 確認'),crmEl('p',q.rows.map(x=>displayQuoteLabel(x)+' '+money(x.unit)+' × '+x.n).join('；')),...(q.adjust?[crmEl('small',quoteAdjustmentText(q),'muted')]:[]),...(quotePriorCredit(q)?[crmEl('small','照護費用 '+money(quoteServiceTotal(q))+'｜應收餘額 '+money(q.total),'muted')]:[]),...(q.travelWaived?[crmEl('small',travelWaiverText(q,{internal:true})||'本期免車程費','muted')]:[]));body.append(box);}catch{}}}if(!all.length&&!sources.length&&!periods.length)body.append(crmEl('p','尚無歷史報價'));dlg.showModal();
}
$('rateEdit').onclick=()=>{const body=crmEl('div'),dlg=crmDialog('全域費率與特殊檔期',body),r=currentRates();for(const [key,label] of [['cat','純貓｜生活費／分鐘／陪伴費／分鐘'],['dog','純犬｜生活費／分鐘／散步費／分鐘'],['mixed','犬喵同住｜單犬費／分鐘／雙犬費／分鐘']]){body.append(heading(label));r[key].forEach((row,i)=>{const g=crmEl('div','','crm-fields');body.append(crmEl('small',key==='cat'?['1～2 喵','3～6 喵','7 喵以上（內部參考，不自動報價）'][i]:key==='dog'?(i+1)+' 犬':(i+1)+' 喵'),g);row.forEach((v,j)=>{if(key==='cat'&&j===0)return;const input=crmInput(g,['費用','分鐘','費用','分鐘'][(j-(key==='cat'?1:0))],v);input.oninput=()=>row[j]=Number(input.value);});});}
body.append(heading('特寵加購'));const ag=crmEl('div','','crm-fields');body.append(ag);for(const [k,label] of [['tank','特寵／魚缸每缸起價'],['cage','鼠寶／小型特寵清整每籠起價'],['refill','鼠寶／小型特寵日常補給與基本維護每次']]){const i=crmInput(ag,label,r.addons[k]);i.min='1';i.oninput=()=>r.addons[k]=Number(i.value);}body.append(crmEl('p','加購不含另需延長工時，時間及費用個別評估。','muted'));body.append(heading('緊急就醫協助'));const eg=crmEl('div','','crm-fields');body.append(eg);const ef=crmInput(eg,'每15分鐘費用',r.emergency.fee),ei=crmEl('p','','muted');body.append(ei);function drawEmergency(){r.emergency.fee=Number(ef.value);ei.textContent='臨時出勤最低30分鐘：'+money(r.emergency.fee*2)+'；原預約內不另收陪同費，超時同費率。PDF使用此費率，不自動計入日常報價。';}ef.oninput=drawEmergency;drawEmergency();
const holidayBox=crmEl('div');body.append(heading('特殊檔期費率'),holidayBox);function drawH(){const top=dlg.scrollTop,left=dlg.scrollLeft;holidayBox.replaceChildren();r.holiday.forEach((h,i)=>{const g=crmEl('div','','booking-visit');const n=crmInput(g,'檔期名稱',h.name,'text'),a=crmInput(g,'開始日期',h.a,'date'),b=crmInput(g,'結束日期',h.b,'date'),fee=crmInput(g,'每趟加價',h.fee),active=crmCheck(g,'啟用',h.active);for(const [input,key]of [[n,'name'],[a,'a'],[b,'b'],[fee,'fee'],[active,'active']])input.onchange=()=>h[key]=key==='fee'?Number(input.value):key==='active'?input.checked:input.value;g.append(button('移除此區間',()=>{r.holiday.splice(i,1);drawH();}));holidayBox.append(g);});holidayBox.append(button('＋ 新增區間',()=>{r.holiday.push({name:'',a:'',b:'',fee:0,active:true});drawH();}));if(dlg.open){dlg.scrollTop=top;dlg.scrollLeft=left;}}drawH();
body.append(button('保存全域費率',async()=>{try{const raw=JSON.stringify(r);readRates(raw);const next={...brand,rates:raw};brandState.dirty=true;await db.put('settings',brandState,'brandSync');await db.put('settings',next,'brand');brand=next;pdf=null;dlg.close();render();schedule();toast('費率已保存，連線後同步 Drive');}catch(e){toast(e.message);}},'primary'));dlg.showModal();};
