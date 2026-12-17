import {replyPanel,cancelReply} from './vi-reply.js?v=1';
import {speechAPI} from './vi-reply-mic.js?v=1';
import {createCachedAudio} from './audio/cached.js?v=2';
import {sharedEndpoint} from './shared-config.js?v=20261212-live';
import {TONES} from './vietnamese-tone-v01.js';
import {vietnameseLine} from './vietnamese-display.js?v=2';
import {modernTravel} from './modern-hangul.js';
import {readingSlot,readingLabel,readingButton} from './reading-mode.js?v=3';
const $=id=>document.getElementById(id),research=document.body.classList.contains('research');
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn,cls)=>{const b=make('button',text,cls);b.type='button';b.onclick=fn;return b;};
const NS='http://www.w3.org/2000/svg';
function toneCurve(key) {
 const t=TONES[key],svg=document.createElementNS(NS,'svg');
 svg.setAttribute('viewBox','0 0 60 40');
 svg.setAttribute('role','img');
 svg.setAttribute('aria-label',t.name);
 const base=document.createElementNS(NS,'path');
 base.setAttribute('d','M3 21 H57');
 base.setAttribute('class','base');
 const path=document.createElementNS(NS,'path');
 path.setAttribute('d',t.path);
 svg.append(base,path);
 return svg;
}
function tone(word,key) {
 const b=make('span',null,'tone');
 b.append(make('span',word),toneCurve(key));
 return b;
}

// Shared by both views and all three turns. Never align an AI Hangul string
// with a separate list of tone curves. One source word owns the entire cell.
function pronunciation(vi) {
 const line=vietnameseLine(vi);
 const group=make('div',null,'vi-reading');
 const row=make('div',null,'tone-row hangul');
 for(const part of line){
  const cell=make('div',null,'tone-cell');
  cell.dataset.word=part.word;
  if(part.unresolved){
   const original=make('span',part.word,'vi-unresolved');
   original.lang='vi';
   cell.append(original);
  }else{
   const curve=toneCurve(part.tone);
   curve.classList.add('lexical-curve');
   const sound=make('span',null,'vn-sound');
   for(const run of part.runs) sound.append(make('span',run.text,'vi-run-'+run.role));
   cell.dataset.tone=part.tone;
   cell.append(curve,readingSlot(sound,modernTravel(part)));
  }
  row.append(cell);
 }
 group.append(row);
 if(!line.length || line.some(part=>part.unresolved)){
  const message=line.some(part=>!part.unresolved)
    ? '밑줄 친 부분은 표기 미확인 · 원문으로 표시' : '발음 표기 미확인';
  group.append(make('p',message,'vn-sound-label'));
 }else{
  group.append(readingLabel(make('p',null,'vn-sound-label'),'훈민바름 · 남부 발음 시안','훈민바름 · 남부 발음 시안 / 아래 줄은 현용한글 근사 표기'));
 }
 return group;
}
for(const [word,key] of [['ma','ngang'],['mà','huyen'],['má','sac'],['mả','hoi'],['mã','nga'],['mạ','nang'],['mát','checkedSac'],['mạt','checkedNang']]){const b=make('div',null,'tone-example');b.append(tone(word,key),make('span',TONES[key].name));$('tones').append(b);}
let data=[];try{const res=await fetch(new URL('../data/phuquoc-lesson-v01.json?v=20261214-basics',import.meta.url));if(!res.ok)throw Error('data');data=(await res.json()).cards;}catch{$('status').textContent='회화 자료를 불러오지 못했어요. 새로고침해 주세요.';}
const synth=window.speechSynthesis,key='hmbr.phuquoc.personal.v1';let personal=[];try{personal=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(personal))personal=[];personal=personal.filter(x=>x&&typeof x.ko==='string'&&typeof x.vi==='string');}catch{}
let shared=[],sharedReady=false,posting=false,remoteAudio=null,sharedRequest=0;
const base=sharedEndpoint+'/vi';
let mode='essential',index=0,deck=!research&&matchMedia('(max-width: 719px)').matches,active=null,serial=0;
function voices(){return (synth?.getVoices()||[]).filter(v=>/^vi(?:[-_]|$)/i.test(v.lang));}
function stop(){cancelReply();serial++;cached.stop();synth?.cancel();if(remoteAudio){remoteAudio.pause();remoteAudio=null;}if(active){active.textContent=active.dataset.label||'▶ 베트남어 듣기';active.setAttribute('aria-pressed','false');active=null;}}
function audio(b,txt){const same=active===b;stop();if(same)return;const v=voices()[0];if(!v||!window.SpeechSynthesisUtterance){$('status').textContent='이 기기에 베트남어 음성이 없어요. 베트남어 원문을 보여 주세요.';return;}const n=serial,u=new SpeechSynthesisUtterance(txt);u.voice=v;u.lang=v.lang;u.rate=.82;b.textContent='■ 듣기 중지';b.setAttribute('aria-pressed','true');active=b;$('status').textContent='기기 음성 재생 중 · 남부 발음 보장 안 됨';u.onend=()=>{if(n===serial){stop();$('status').textContent='재생 완료';}};u.onerror=()=>{if(n===serial){stop();$('status').textContent='음성을 재생하지 못했어요.';}};synth.speak(u);}
function audioState(){for(const b of document.querySelectorAll('.listen'))b.disabled=b.dataset.remote!=='1'&&!cached.lookup('vi-VN',b.dataset.speech||'')&&!voices().length;if(!active)$('status').textContent=cached.hasLocale('vi-VN')?'Google 저장 음성 사용 가능 · 지역 발음 미확인':voices().length?'베트남어 기기 음성 사용 가능 · 지역 발음 미확인':'베트남어 음성 준비 전 · 원문을 보여 주세요.';}
const cached=createCachedAudio({onReady:audioState,onStatus:s=>{if(s==='playing')$('status').textContent='Google 저장 음성 재생 중';if(['ended','error','unavailable'].includes(s)){stop();$('status').textContent=s==='ended'?'재생 완료':'저장 음성을 재생하지 못했어요.';}}});
function filtered(){
 const q=$('find').value.trim().normalize('NFC').toLowerCase();
 const cards=mode==='shared'?shared:data.filter(c=>c.mode===mode);
 if(!q)return cards;
 return cards.filter(c=>{
  const parts=vietnameseLine(c.vi);
  const reading=parts.map(p=>p.runs.map(r=>r.text).join('')).join(' ');
  const modern=parts.map(p=>modernTravel(p)||p.word).join(' ');
  return [c.ko,c.vi,reading,modern,modern.replaceAll(' ',''),c.topic,c.en].some(x=>String(x||'').normalize('NFC').toLowerCase().includes(q));
 });
}
// Keep each control next to its Vietnamese recording, including dialogue turns.
// The wrapper leaves the audio button as the primary action in the learner card.
function entrySwitch(){
 const bar=make('div');
 bar.dataset.readingSwitch='entry';
 bar.append(readingButton());
 return bar;
}
function vietnameseTurn(c,kind,vi){
 return [pronunciation(vi),entrySwitch(),listen(c,'vi-VN',kind,vi)];
}
function researchCard(c){
 const a=make('article',null,'card');
 const v=make('p',c.vi,'vi');v.lang='vi';
 a.append(make('p',c.topic||'회화','muted'),make('h2',c.ko),v,...vietnameseTurn(c,'phrase',c.vi));
 const d=make('details');d.open=true;
 d.append(make('summary','소리 높낮이 보기'));
 const row=make('div',null,'tone-row');
 for(const part of vietnameseLine(c.vi)){
  row.append(part.unresolved?make('span',part.word,'vi-unresolved'):tone(part.word,part.tone));
 }
 d.append(row,make('p','남부 성조 모식도 · 실제 녹음의 측정값이 아니에요.','muted'));
 a.append(d);
 if(validShared(c))a.append(sharedExtras(c));
 return a;
}
let openCard=null;
function learnerCard(c,inAccordion=false){
 const a=make('article',null,'card '+(mode==='cheeky'?'fun':'focus'));
 if(c.topic)a.append(make('span',c.topic,'meta'));
 if(!inAccordion)a.append(make('h2',c.ko));
 const body=make('div',null,'solution'),v=make('p',c.vi,'vn-original');v.lang='vi';body.append(v);
 body.append(...vietnameseTurn(c,'phrase',c.vi));
 if(validShared(c))body.append(sharedExtras(c));
 else body.append(dialogue(c));
 a.append(body);return a;
}
function accordion(c,i){
 const row=make('div',null,'travel-accordion-row'),panel=make('div',null,'travel-accordion-panel'),b=button('',()=>{stop();openCard=openCard===c?null:c;for(const x of $('cards').children)x.updateAccordion?.();},'travel-accordion-trigger');
 panel.id='vn-accordion-'+i;b.setAttribute('aria-controls',panel.id);
 b.append(make('span',c.ko,'travel-accordion-label'),make('span','›','travel-accordion-arrow'));
 row.updateAccordion=()=>{const open=openCard===c;b.setAttribute('aria-expanded',String(open));panel.hidden=!open;if(open&&!panel.firstChild)panel.append(learnerCard(c,true));else if(!open)panel.replaceChildren();};
 row.append(b,panel);row.updateAccordion();return row;
}
function render(){
 stop();const list=filtered();index=Math.max(0,Math.min(index,list.length-1));if(!list.includes(openCard))openCard=null;
 $('cards').replaceChildren(...(deck?list.slice(index,index+1):list).map((c,i)=>research?researchCard(c):deck?learnerCard(c):accordion(c,i)));
 if(!list.length)$('cards').append(make('p','찾는 표현이 없어요.'));
 $('cards').classList.toggle('deck',deck);$('cards').classList.toggle('deck-active',deck&&!research);$('cards').classList.toggle('accordion-active',!deck&&!research);
 $('prev').disabled=index<=0;$('next').disabled=index>=list.length-1;$('pos').textContent=deck?(list.length?index+1:0)+' / '+list.length:list.length+'개';
 if(!research)$('deck-controls').hidden=!deck;else $('prev').hidden=$('next').hidden=!deck;
 $('view').textContent=deck?'전체 목록':'한 장 보기';$('view').setAttribute('aria-pressed',String(deck));$('pick').textContent='무작위 카드';$('pick').disabled=!list.length;
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;index=0;openCard=null;$('find').value='';render();if(mode==='shared')refreshShared();};
$('find').oninput=()=>{index=0;render();};$('prev').onclick=()=>{index--;render();};$('next').onclick=()=>{index++;render();};$('view').onclick=()=>{deck=!deck;render();};$('pick').onclick=()=>{const list=filtered();if(list.length){index=Math.floor(Math.random()*list.length);deck=true;render();}};

function validShared(c){return c&&/^V-[a-f0-9]{32}$/.test(c.id)&&['ko','vi','en','response_vi','response_ko','follow_vi','follow_ko'].every(k=>typeof c[k]==='string'&&c[k].length);}
function sharedStatus(msg){$('shared-status').textContent=msg;$('shared-submit').disabled=!sharedReady||posting;}
function listen(c,locale,kind,txt){
 const remote=validShared(c),label=locale==='en-GB'?'▶ 영어 듣기':'▶ 베트남어 듣기';
 const b=button(label,()=>{
  if(!remote){if(cached.lookup(locale,txt)){const same=active===b;stop();if(same)return;active=b;b.textContent='■ 듣기 중지';b.setAttribute('aria-pressed','true');$('status').textContent='저장 음성 재생 준비 중';cached.play(locale,txt,.83);return;}audio(b,txt);return;}
  const same=active===b;stop();if(same)return;
  const n=serial,a=new Audio(base+'/audio/'+c.id+'/'+locale+'-'+kind+'.mp3');
  remoteAudio=a;active=b;a.playbackRate=.82;b.textContent='■ 듣기 중지';b.setAttribute('aria-pressed','true');
  $('status').textContent='서버 음성 재생 중 · 지역 발음 미확인';
  a.onended=()=>{if(n===serial){stop();$('status').textContent='재생 완료';}};
  const failed=()=>{if(n===serial){stop();$('status').textContent='서버 음성을 재생하지 못했어요.';}};
  a.onerror=failed;a.play().catch(failed);
 },'listen small');
 b.dataset.label=label;b.dataset.remote=remote?'1':'0';b.dataset.speech=txt;b.disabled=!remote&&!cached.lookup(locale,txt)&&!voices().length;b.setAttribute('aria-pressed','false');return b;
}
function sharedExtras(c){
 const box=make('div');box.append(make('p','AI 생성 · 원어민 검수 전','muted'),make('p',c.en),listen(c,'en-GB','phrase',c.en));
 box.append(dialogue(c));
 box.append(button('수정',()=>{const ko=window.prompt('한국어 표현을 수정하세요.',c.ko);if(ko?.trim()&&ko.trim()!==c.ko)mutate(c,'edit',ko.trim());}),button('삭제',()=>{if(window.confirm('모두의 회화장에서 이 표현을 삭제할까요?'))mutate(c,'delete');}));
 return box;
}
function dialogue(c){
 const d=make('details',null,'vi-dialogue');d.append(make('summary','대답 듣고 한마디 더'));
 const live=research?null:replyPanel({stopAudio:stop,entrySwitch,pronunciation});
 if(live){
   d.firstElementChild.append(make('span','업데이트','vi-update'));
   d.append(live);
   d.open=true;
 }
 d.addEventListener('toggle',()=>{
   if(!d.open){live?.clearReply();if(active&&d.contains(active))stop();}
   else live?.refreshReply();
 });
 if(!validShared(c))return d;
 d.append(make('p','연습용 예시 · AI 생성','vi-sample-label'));
 for(const [kind,who] of [['response','현지인'],['follow','나']]){
  const vi=c[kind+'_vi'],original=make('p',vi,'vn-original');
  original.lang='vi';
  d.append(make('p',who+' · '+c[kind+'_ko']),original,...vietnameseTurn(c,kind,vi));
 }
 return d;
}
async function refreshShared(){
 const n=++sharedRequest;
 try{
  const res=await fetch(base+'/entries',{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('서버 연결 오류');
  const out=await res.json();
  if(!Array.isArray(out.entries)||!out.entries.every(validShared))throw Error('자료 형식 오류');
  if(n!==sharedRequest)return false;
  shared=out.entries;sharedReady=true;$('sharedCount').textContent=String(shared.length);
  sharedStatus('공동 회화장 연결 완료');if(mode==='shared')render();return true;
 }catch(e){if(n!==sharedRequest)return false;sharedReady=false;sharedStatus('공동 회화장 연결 실패 · 서버 배포 또는 연결 확인 후 새로고침해 주세요.');return false;}
}
async function mutate(c,action,ko){
 if(posting||!sharedReady)return;
 posting=true;sharedStatus(action==='delete'?'삭제 중…':'번역과 음성을 생성하고 있어요…');
 try{
  const res=await fetch(base+'/entries/'+c.id+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ko}),signal:AbortSignal.timeout(180000)});
  const out=await res.json();if(!res.ok)throw Error(out.error||'변경 실패');
  await refreshShared();
 }catch(e){sharedStatus('변경 실패: '+e.message);}
 finally{posting=false;$('shared-submit').disabled=!sharedReady;}
}
$('shared-form').onsubmit=async e=>{
 e.preventDefault();if(posting||!sharedReady)return;
 const ko=$('shared-ko').value.trim();if(!ko)return;
 posting=true;sharedStatus('번역과 음성을 생성하고 있어요…');
 try{
  const res=await fetch(base+'/entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ko}),signal:AbortSignal.timeout(180000)});
  const out=await res.json();if(!res.ok||!validShared(out.entry))throw Error(out.error||'생성 결과 형식 오류');
  $('shared-ko').value='';mode='shared';$('find').value='';openCard=null;
  shared=[out.entry,...shared.filter(x=>x.id!==out.entry.id)];index=0;render();
  if(await refreshShared()){index=Math.max(0,shared.findIndex(x=>x.id===out.entry.id));render();sharedStatus('우리의 회화장에 저장했어요!');}
 }catch(e){sharedStatus('생성 실패: '+e.message);}
 finally{posting=false;$('shared-submit').disabled=!sharedReady;}
};
$('shared-refresh').onclick=refreshShared;
if(personal.length){
 $('legacy-personal').hidden=false;
 for(const c of personal)$('legacy-list').append(make('p',c.ko+' · '+c.vi),pronunciation(c.vi),entrySwitch());
 $('legacy-export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(personal,null,2)],{type:'application/json'})),a=make('a');a.href=url;a.download='phuquoc-personal.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
}
document.querySelector('a[href="#vietnamese-tones"]')?.addEventListener('click',()=>{$('vietnamese-tones').open=true;});
if(['hmbr.co.kr','www.hmbr.co.kr'].includes(location.hostname))refreshShared();else sharedStatus('공동 회화장 · 공식 사이트에서 연결할 수 있어요.');

synth?.addEventListener('voiceschanged',audioState);window.addEventListener('pagehide',stop);render();if(data.length)audioState();cached.load();

// The announcement only opens the controls. Listening always needs a separate tap.
if(!research && data.length){
 const jump=$('vi-reply-jump'),welcome=$('vi-reply-welcome');
 const seenKey='hmbr.vi.reply-welcome.v1';
 function acknowledged(save=false){
   for(const store of ['localStorage','sessionStorage']){
     try{
       if(save)window[store].setItem(seenKey,'1');
       if(window[store].getItem(seenKey)==='1')return true;
     }catch{ /* Browsers can restrict storage. The lesson must still work. */ }
   }
   return false;
 }
 function showReply(shortcut=false){
   if(welcome?.open)welcome.close();
   acknowledged(true);
   // On the ordinary page keep the current search and selected conversation.
   if(!shortcut && !$('cards').querySelector('.vi-dialogue')){
     $('cards').querySelector('.travel-accordion-trigger')?.click();
   }
   if(shortcut || !$('cards').querySelector('.vi-dialogue')){
     mode='essential';deck=true;openCard=null;$('find').value='';
     index=Math.max(0,filtered().findIndex(c=>c.id==='V007'));
     render();
   }
   const panel=$('cards').querySelector('.vi-dialogue');
   if(!panel)return;
   panel.open=true;
   requestAnimationFrame(()=>{
     panel.querySelector('summary').focus({preventScroll:true});
     panel.scrollIntoView({block:'start'});
   });
 }
 if(jump){
   jump.hidden=false;
   jump.onclick=()=>showReply();
 }
 window.addEventListener('hashchange',()=>{if(location.hash==='#reply')showReply(true);});
 if(location.hash==='#reply')showReply(true);
 else if(!location.hash && welcome?.showModal && !acknowledged()){
   if(!speechAPI()){
     $('vi-welcome-how').textContent='여기서는 베트남어를 직접 입력해 주세요. 음성으로 들으려면 Safari나 Chrome에서 열어 보세요.';
     // Let Chromium lay out the visible textarea before the modal makes the page inert.
     $('cards').querySelector('.reply-field textarea')?.getBoundingClientRect();
   }
   $('vi-welcome-start').onclick=()=>showReply();
   $('vi-welcome-close').onclick=()=>welcome.close();
   welcome.addEventListener('close',()=>acknowledged(true));
   welcome.showModal();
 }
}
