import {cancelReply,replyPanel} from './vi-reply.js?v=2';
import {createInterpreter} from './vi-reply-translation.js?v=2';
import {thaiReplies} from './th-replies.js?v=1';
import {installReplyNotice} from './travel-reply-notice.js?v=1';
import {lookupText,nameIndex,resolveReadings} from './chiangmai-readings.js?v=1';
import {lookup} from './dict.js?v=20261212-rp-coverage';
import {thaiSyllables} from './thai-display.js?v=4';
import {modernTravel} from './modern-hangul.js';
import {readingSlot,readingLabel,englishSlot,readingButton} from './reading-mode.js?v=3';
import {convertWord} from './engine.js?v=20261211-coda';
import {proportionalDisplayBlocks} from './display.js?v=20261211-coda';
import {sharedEndpoint} from './shared-config.js?v=20261212-live';
import {createCachedAudio} from './audio/cached.js?v=1';
'use strict';
const simple=document.body.classList.contains('travel-simple');
const DATA=await fetch(new URL('../data/chiangmai-lesson.json?v=20261214-basics',import.meta.url)).then(r=>{if(!r.ok)throw Error('lesson data');return r.json();}).catch(()=>{document.getElementById('shared-status').textContent='학습 자료 연결 실패 · 새로고침해 주세요.';return {essential:[],cheeky:[],vocab:[]};});
const $=id=>document.getElementById(id);
const elt=(n,t,c)=>{const e=document.createElement(n);if(t!=null)e.textContent=t;if(c)e.className=c;return e;};
const text=(type,value,lang)=>{const p=elt('p',null,'translation');p.append(elt('span',type,'label'));const s=elt('span',value);if(lang)s.lang=lang;p.append(s);return p;};
const fmt=(x)=>x?'/'+String(x).trim().replace(/^[/]|[/]$/g,'')+'/':'미수록 · 검증 대기';
const safeHref=url=>{try{const u=new URL(url);return u.protocol==='https:'||u.protocol==='http:'?u.href:null;}catch{return null;}};
let tab='essential',single=null,voices=[],sharedAudio=null,sharedPosting=false;
const mobileView=window.matchMedia('(max-width: 700px)');
let deckMode=simple&&mobileView.matches,viewOverride=false,deckId=null,accordionId=null;
const deckReady=()=>simple&&!!$('deck-controls');
let activeListen=null,playbackSerial=0;
function resetListen(){
 if(!activeListen)return;
 activeListen.textContent=activeListen.dataset.listenLabel;
 activeListen.setAttribute('aria-pressed','false');
 activeListen=null;
}
function stopPlayback(){cancelReply();playbackSerial++;resetListen();stopShared();cached.stop();window.speechSynthesis?.cancel();}
function beginListen(button){
 const same=simple&&activeListen===button;stopPlayback();
 if(same){$('audioState').textContent='재생을 멈췄습니다.';return false;}
 if(simple&&button){activeListen=button;button.textContent='■ 중지';button.setAttribute('aria-pressed','true');}
 return true;
}
function finishListen(serial){if(serial===playbackSerial)resetListen();}
function listenButton(label,action){
 const b=btn(label,()=>{if(beginListen(b))try{action(playbackSerial);}catch{resetListen();$('audioState').textContent='음성 재생 실패';}});
 if(simple){b.dataset.listenLabel=label;b.setAttribute('aria-pressed','false');}return b;
}
function moveDeck(delta){const list=filtered();const at=list.findIndex(x=>x.id===deckId),next=list[at+delta];if(!next)return;stopPlayback();deckId=next.id;render();$('cards').scrollIntoView({block:'start',behavior:'auto'});}
DATA.shared=[];
const sharedBase=/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/.test(sharedEndpoint)?sharedEndpoint:null;
function stopShared(){if(sharedAudio){sharedAudio.pause();sharedAudio=null;}}
const selectFor=l=>$(l==='th'?'thVoice':'enVoice');
const localeFor=l=>l==='th'?'th-TH':$('enAccent').value;
const cached=createCachedAudio({onReady:()=>initAudio(),onStatus:s=>{if(['ended','error','unavailable'].includes(s))resetListen();$('audioState').textContent=({'starting':'저장 음성 재생 준비 중','playing':'Google Cloud 저장 음성 재생 중','ended':'재생 완료','error':'저장 음성 재생 실패','unavailable':'저장 음성 없음'})[s]||'';}});
const canPlay=(lang,txt)=>!!cached.lookup(localeFor(lang),txt)||!!window.SpeechSynthesisUtterance&&options(lang).length>0;
function options(lang){return voices.filter(v=>lang==='th'?/^th(?:-|_|$)/i.test(v.lang):String(v.lang).replaceAll('_','-').toLowerCase()===$('enAccent').value.toLowerCase());}
function refreshPlaybackButtons(){
 for(const b of document.querySelectorAll('[data-speech-lang]')){
  const lang=b.dataset.speechLang;const available=canPlay(lang,b.dataset.speechText);
  b.disabled=!available&&b!==activeListen;b.title=available?'':(lang==='th'?'태국어':$('enAccent').value)+' 음성이 기기/브라우저에 없습니다.';
 }
}
function initAudio(){
 voices=window.speechSynthesis?.getVoices()??[];
 for(const l of ['th','en']){
  const s=selectFor(l),old=s.value,match=options(l);
  s.replaceChildren();
  for(const v of match){const o=elt('option',v.name+(v.localService?' · 기기':' · 브라우저'));o.value=v.voiceURI;s.append(o);}
  if(match.length===0){const o=elt('option','사용 가능한 음성 없음');o.value='';s.append(o);}
  if(match.some(v=>v.voiceURI===old))s.value=old;s.disabled=!match.length;
 }
 $('audioState').textContent=!window.speechSynthesis?'이 브라우저에서는 합성 듣기를 지원하지 않습니다.':[
   cached.hasLocale('th-TH')?'태국어: Google 저장 음성 (일부/전체 항목)':options('th').length?'태국어: 재생 가능':'태국어: 음성 없음',
   cached.hasLocale(localeFor('en'))?localeFor('en')+': Google 저장 음성 (일부/전체 항목)':options('en').length?$('enAccent').value+': 재생 가능':$('enAccent').value+': 음성 없음'
 ].join(' · ');
 refreshPlaybackButtons();
}
function speak(txt,lang,serial){
 if(cached.lookup(localeFor(lang),txt)){if(!cached.play(localeFor(lang),txt,Number($('rate').value)))finishListen(serial);return;}
 const list=options(lang),chosen=list.find(v=>v.voiceURI===selectFor(lang).value);
 if(!chosen||!window.SpeechSynthesisUtterance){finishListen(serial);$('audioState').textContent=(lang==='th'?'태국어':$('enAccent').value)+' 합성 음성이 없습니다. 기기의 음성 설정에서 설치할 수 있습니다.';return;}
 const u=new SpeechSynthesisUtterance(txt);u.lang=chosen.lang;u.voice=chosen;u.rate=Number($('rate').value);
 u.onstart=()=>{if(serial===playbackSerial)$('audioState').textContent='기기/브라우저 합성 음성 재생 중';};
 u.onend=()=>{if(serial===playbackSerial){finishListen(serial);$('audioState').textContent='합성 음성 재생 완료';}};
 u.onerror=()=>{if(serial===playbackSerial){finishListen(serial);$('audioState').textContent='이 음성을 재생하지 못했습니다. 기기 설정이나 다른 같은 언어 음성을 확인하세요.';}};
 window.speechSynthesis.speak(u);
}
function btn(t,action){const b=elt('button',t,'small');b.type='button';b.addEventListener('click',action);return b;}
function audioButton(label,txt,lang){const b=listenButton(label,serial=>speak(txt,lang,serial));b.dataset.speechLang=lang;b.dataset.speechText=txt;b.disabled=!canPlay(lang,txt);return b;}
function sharedButton(label,id,lang,kind='phrase'){
 return listenButton(label,serial=>{
  if(!sharedBase||!/^S-[a-f0-9]{32}$/.test(id)){finishListen(serial);return;}
  const a=new Audio(sharedBase+'/audio/'+id+'/'+localeFor(lang)+'-'+kind+'.mp3');sharedAudio=a;a.playbackRate=Number($('rate').value);
  a.onplaying=()=>{if(sharedAudio===a)$('audioState').textContent='공동 회화 · Google 저장 음성 재생 중';};
  a.onended=()=>{if(sharedAudio===a){sharedAudio=null;finishListen(serial);$('audioState').textContent='재생 완료';}};
  const fail=()=>{if(sharedAudio===a){sharedAudio=null;finishListen(serial);$('audioState').textContent='공동 회화 음성 재생 실패';}};
  a.onerror=fail;
  a.play().catch(fail);
 });
}
function cardAudio(x,label,value,lang,kind='phrase'){return tab==='shared'?sharedButton(label,x.id,lang,kind):audioButton(label,value,lang);}
function links(sources){const u=elt('ul',null,'small');for(const s of (sources??[])){const href=safeHref(s.url);if(!href)continue;const li=elt('li'),a=elt('a',s.label??href);a.href=href;a.target='_blank';a.rel='noopener noreferrer';li.append(a);u.append(li);}return u;}

// Category contours, not observed pitch; unknown never defaults to mid.
const tones={mid:['중평','M3 16 L47 17'],low:['저','M3 23 Q25 26 47 28'],falling:['하강','M3 12 Q21 3 29 16 T47 29'],high:['고','M3 15 Q30 15 47 5'],rising:['상승','M3 24 Q20 33 30 19 T47 5']};
function glyphRuns(runs){
 const block=elt('span',null,'travel-glyph');
 for(const run of runs){const p=elt('span',run.text,'travel-run role-'+run.role);p.style.fontSize=run.scale+'em';if(run.role==='unassigned')p.title='훈민바름 자소 미배당 · 원 IPA';block.append(p);}
 return block;
}
function englishGlyphs(blocks){
 return blocks.map((b,i)=>englishSlot(glyphRuns(b.runs),blocks,i));
}
function tonePreview(ipa){
 const wrap=elt('div',null,'tone-preview thai-hmbr');
 if(!ipa){wrap.append(elt('p',simple?'발음 표기 준비 중 · 듣기로 연습하세요.':'태국어 발음 · IPA 자료 미수록 또는 교정 대기','tone-help'));return wrap;}
 if(!simple)wrap.append(readingLabel(elt('p',null,'hmbr-heading'),'훈민바름 태국어 시범 표기','훈민바름 태국어 시범 표기 · 아래 줄은 현용한글'));
 const row=elt('div',null,'tone-row'),ns='http://www.w3.org/2000/svg';let missingTone=false,missingGlyph=false;
 for(const syllable of thaiSyllables(ipa)){
  const {ipa:token,tone:cat,runs,unresolved}=syllable,cell=elt('div',null,'tone-cell'),svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 50 34');svg.setAttribute('aria-hidden','true');svg.classList.add('lexical-curve');svg.hidden=!$('showTones').checked;
  if(!$('showTones').checked)svg.setAttribute('display','none');
  const baseline=document.createElementNS(ns,'path');baseline.setAttribute('d','M2 17 H48');baseline.setAttribute('class','baseline');if(cat||!simple)svg.append(baseline);
  if(cat){const p=document.createElementNS(ns,'path');p.setAttribute('d',tones[cat][1]);svg.append(p);}
  else{missingTone=true;if(!simple){const q=document.createElementNS(ns,'text');q.setAttribute('x','25');q.setAttribute('y','15');q.setAttribute('text-anchor','middle');q.setAttribute('class','unknown');q.textContent='?';svg.append(q);}}
  const toneLabel=elt('small',cat?tones[cat][0]:'성조 미결','lexical-label');toneLabel.hidden=!$('showTones').checked;
  if(unresolved||runs.some(r=>r.role==='unassigned'))missingGlyph=true;cell.append(svg,unresolved?elt('span','미결','hmbr-unresolved'):readingSlot(glyphRuns(runs),modernTravel(syllable)));if(!simple)cell.append(elt('b',token),toneLabel);else cell.setAttribute('aria-label',cat?tones[cat][0]+' 성조':'성조 미결');row.append(cell);
 }
 wrap.append(row);if(simple&&missingTone)wrap.append(elt('p','일부 성조 미확인 · 듣기로 연습하세요.','tone-help'));if(simple&&missingGlyph){const d=elt('details',null,'tone-help');d.append(elt('summary','시범 표기 · 일부 소리 미배당'),elt('p',fmt(ipa),'ipa-source'));wrap.append(d);}if(!simple)wrap.append(elt('p','연구용 자소 대응 · 미배당 자음은 IPA 유지 · 성조는 표지 기반 도식이며 실측 음높이가 아닙니다.','tone-help'));return wrap;
}
function englishHmbr(ipa){
 const wrap=elt('div',null,'english-hmbr');
 wrap.append(readingLabel(elt('p',null,'hmbr-heading'),'훈민바름 영어 · GA 기준','훈민바름 영어 · GA 기준 · 아래 줄은 현용한글'));
 if(!ipa){wrap.append(elt('p','IPA 교정 대기','tone-help'));return wrap;}
 const row=elt('div',null,'english-hmbr-row');
 const input=ipa.trim().replace(/^[/]|[/]$/g,'').split(/[\s|]+/u).filter(Boolean);
 for(const token of input){
  const word=elt('span',null,'english-hmbr-word');
  try{
   const r=convertWord(token,{accent:'ga'});
   if(r.availability.visual_display!=='available')throw Error('unresolved');
   word.append(...englishGlyphs(proportionalDisplayBlocks(r.display.blocks)));
  }catch{word.append(elt('span',token,'hmbr-unresolved'));word.title='훈민바름 대응 미결 · 원 IPA 유지';}
  row.append(word);
 }
 wrap.append(row);return wrap;
}

// Keep legacy drafts private and untouched; offer export only when present.
try{
 const raw=localStorage.getItem('barumi.chiangmai.personal.v1');
 if(raw&&Array.isArray(JSON.parse(raw))&&JSON.parse(raw).length){
  $('legacy-drafts').hidden=false;
  $('export-legacy').addEventListener('click',()=>{
   const blob=new Blob([JSON.stringify({schema:'barumi.personal/1',entries:JSON.parse(raw)},null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob),a=elt('a');a.href=url;a.download='barumi-my-phrases.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
 }
}catch{/* Unreadable legacy data is not altered. */}


// Cache only RP lookup results. A translation or an editorial IPA correction
// can differ across cards with the same English line.
const rpCache=new Map(),names=nameIndex(DATA);
async function rpWords(card){
 const key=lookupText(card.en);
 if(!rpCache.has(key)){
  const pending=lookup(key,'rp').then(found=>found.items)
   .catch(err=>{rpCache.delete(key);throw err;});
  rpCache.set(key,pending);
 }
 return resolveReadings(card,await rpCache.get(key),names);
}
const readingSources={thai:'태국어식 발음',ga:'영어식 근사 발음',estimate:'추정 발음',letters:'철자 읽기',unresolved:'발음 미확인'};
function englishRp(card){
 const wrap=elt('div',null,'english-hmbr');wrap.dataset.accent='rp';
 const row=elt('div',null,'english-hmbr-row');row.append(elt('span','발음 불러오는 중…','tone-help'));wrap.append(row);
 rpWords(card).then(words=>{
  row.replaceChildren();
  const notes=new Map();
  for(const w of words){
   const word=elt('span',null,'english-hmbr-word');
   word.dataset.readingSource=w.source;
   if(w.parts){
    for(const part of w.parts)word.append(readingSlot(glyphRuns(part.runs),modernTravel(part)));
   }else if(w.blocks)word.append(...englishGlyphs(w.blocks));
   else word.append(elt('span',w.text,'hmbr-unresolved'));
   if(w.source!=='rp'){
    if(!notes.has(w.source))notes.set(w.source,new Set());
    notes.get(w.source).add(w.text);
    word.title=w.text+' · '+readingSources[w.source];
   }
   row.append(word);
  }
  for(const [kind,terms] of notes){
   wrap.append(elt('p',[...terms].join(' ')+' · '+readingSources[kind],'tone-help'));
  }
  wrap.dataset.ready='true';
 }).catch(()=>{row.replaceChildren(elt('span','영국식 발음 표기 준비 중','tone-help'));wrap.dataset.ready='error';});
 return wrap;
}
function completeThaiDisplay(ipa){const syllables=thaiSyllables(ipa);return syllables.length>0&&syllables.every(s=>s.tone&&!s.unresolved&&s.runs.length>0&&!s.runs.some(r=>r.role==='unassigned'));}
function needsThaiGeneration(x){return x.content_version<3||!x.ga||!['ipa','response_ipa','follow_ipa'].every(k=>completeThaiDisplay(x[k]));}
function manageButtons(x){
 const row=elt('div',null,'card-manage');
 const status=elt('p',null,'notice');status.setAttribute('role','status');
 const perform=async(action,ko)=>{
  if(sharedPosting||!sharedBase)return;
  sharedPosting=true;$('shared-submit').disabled=true;
  for(const b of row.querySelectorAll('button'))b.disabled=true;
  status.textContent=action==='delete'?'삭제 중…':action==='upgrade'?'발음 표기를 생성하고 있어요…':'회화를 갱신하고 있어요…';
  try{
   const res=await fetch(sharedBase+'/entries/'+x.id+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ko===undefined?{}:{ko}),signal:AbortSignal.timeout(180000)});
   const data=await res.json();if(!res.ok)throw Error(data.error||'변경 실패');
   stopPlayback();single=null;if(data.entry?.id){deckId=data.entry.id;accordionId=data.entry.id;}else accordionId=null;await refreshShared();sharedStatus(action==='delete'?'삭제했어요.':action==='upgrade'?'발음 표기를 갱신했어요.':'회화를 수정했어요.');
  }catch(e){status.textContent=e.message;sharedStatus(e.message);}
  finally{sharedPosting=false;$('shared-submit').disabled=false;for(const b of row.querySelectorAll('button'))b.disabled=false;}
 };
 const edit=btn('수정',()=>{
  const ko=window.prompt('한국어를 수정하면 번역과 음성도 새로 만들어집니다.',x.ko);
  if(ko===null||!ko.trim()||ko.trim()===x.ko)return;
  if(window.confirm('모두의 회화장에 수정 내용을 반영할까요?'))perform('edit',ko.trim());
 });
 const del=btn('삭제',()=>{if(window.confirm('이 회화를 모두의 회화장에서 삭제할까요?'))perform('delete');});
 row.append(edit,del);
 if(needsThaiGeneration(x))row.append(btn('훈민바름 생성',()=>perform('upgrade')));
 row.append(status);return row;
}
function entrySwitch(){
 const bar=elt('div');
 bar.dataset.readingSwitch='entry';
 bar.append(readingButton());
 return bar;
}
function dialoguePronunciation(x,key){
 const ipa=x[key+'_ipa'];
 const block=elt('div',null,'dialogue-pronunciation');
 if(!simple&&ipa)block.append(elt('p',fmt(ipa),'ipa'));
 block.append(tonePreview(ipa));return block;
}
const thaiAnswers=simple?thaiReplies(DATA):null;
const thaiProfile=simple?{
 lang:'th',locale:'th-TH',language:'태국어',sample:'ไปค่ะ ขึ้นได้เลยค่ะ',size:94,
 interpreter:createInterpreter('th',thaiAnswers)
}:null;
function thaiDialogue(x,legacy){
 const d=elt('details',null,'vi-dialogue');
 const label=elt('summary','대답 듣고 한마디 더');
 label.append(elt('span','업데이트','vi-update'));
 const live=replyPanel({stopAudio:stopPlayback,entrySwitch,profile:thaiProfile,
  pronunciation:value=>{
   const ipa=thaiAnswers.pronunciation(value);
   return ipa?tonePreview(ipa):null;
  }
 });
 d.append(label,live);d.open=true;
 d.addEventListener('toggle',()=>{
  if(d.open)live.refreshReply();
  else {
   live.clearReply();
   if(activeListen&&d.contains(activeListen))stopPlayback();
  }
 });
 if(x.response_th||x.follow_th){
  d.append(elt('p',tab==='shared'?'연습용 예시 · AI 생성':'연습용 예시','vi-sample-label'));
  if(x.response_th)d.append(elt('p',x.response_ko,'dialog-ko'),text('현지인',x.response_th,'th'),dialoguePronunciation(x,'response'),entrySwitch(),cardAudio(x,'▶ 대답 듣기',x.response_th,'th','response'));
  if(x.follow_th)d.append(elt('p',x.follow_ko,'dialog-ko'),text(legacy?'후속 표현':'나',x.follow_th,'th'),dialoguePronunciation(x,'follow'),entrySwitch(),cardAudio(x,'▶ 한마디 더 듣기',x.follow_th,'th','follow'));
 }
 return d;
}
function simpleCard(x,inAccordion=false){
 const p=elt('article',null,'card '+(tab==='cheeky'?'fun':'focus'));
 p.id='entry-'+x.id;p.dataset.entry=x.id;
 if(x.title&&x.title!==x.ko)p.append(elt('span',x.title,'meta'));
 if(!inAccordion)p.append(elt('h2',x.ko||x.title));
 const body=elt('div',null,'solution');
 const legacy=tab==='shared'&&x.content_version<2;
 const north=/คำเมือง|Northern Thai|북부 태국어/i.test(String(x.variety??''));
 const th=elt('p',x.th,'thai');th.lang='th';body.append(th);
 if(!north){body.append(tonePreview(legacy?null:x.ipa));if(x.th)body.append(entrySwitch(),cardAudio(x,'▶ 태국어 듣기',x.th,'th'));}
 else body.append(elt('p','북부 태국어 · 발음 준비 중','tone-help'),entrySwitch());
 if(x.en){const en=elt('p',x.en,'travel-english');en.lang='en-GB';body.append(en,englishRp(x),cardAudio(x,'▶ 영어 듣기',x.en,'en'));}
 body.append(thaiDialogue(x,legacy));
 p.append(body);if(tab==='shared')p.append(manageButtons(x));return p;
}

function card(x){
 if(simple)return simpleCard(x);
 const isV=tab==='vocab',p=elt('article',null,'card '+(tab==='cheeky'?'fun':'focus'));
 const id=String(x.id),name=x.title??x.ko;
 p.id='entry-'+id;p.dataset.entry=id;
 const tg=elt('span',tab==='shared'?'우리의 회화장':isV?(x.category??'현지 낱말'):id,'meta');
 p.append(tg,elt('h2',name));if(tab==='shared')p.append(elt('p','공동 사용자 사전 · AI 생성 / 언어 검수 전 · 영어 IPA는 GA 기준','notice'));
 if(!isV&&tab!=='shared')p.append(text('한국어',x.ko));
 const body=elt('div',null,'solution'),practice=$('practice').checked&&!isV;
 body.hidden=practice;
 if(practice){const reveal=btn('태국어·대답 보기',()=>{body.hidden=!body.hidden;reveal.setAttribute('aria-expanded',String(!body.hidden));reveal.textContent=body.hidden?'태국어·대답 보기':'다시 가리기';});reveal.classList.add('reveal');reveal.setAttribute('aria-expanded','false');body.id='answer-'+id;reveal.setAttribute('aria-controls',body.id);p.append(reveal);}
 const legacy=tab==='shared'&&x.content_version<2;const h=elt('p',x.th,'thai');h.lang='th';body.append(h,elt('p',legacy||!x.ipa?'태국어 IPA · 교정 대기':fmt(x.ipa),'ipa'));
 if(!String(x.variety??'').match(/คำเมือง|Northern Thai|북부 태국어/i))body.append(tonePreview(legacy?null:x.ipa));else body.append(elt('p','북부 태국어 · 표준 태국어 성조/전사 미적용','tone-help'));
 body.append(text('English',x.en,'en'),elt('p',legacy||!x.ga?'영어 IPA · 교정 대기':fmt(x.ga),'ipa'),englishHmbr(legacy?null:x.ga));if(legacy)body.append(elt('p','초기 생성 자료 · IPA와 설명 재검토 필요','notice'));
 const play=elt('div',null,'listen');if(x.th&&!String(x.variety??'').match(/คำเมือง|Northern Thai|북부 태국어/i))play.append(cardAudio(x,'태국어 합성음',x.th,'th'));if(x.en)play.append(cardAudio(x,'영어 합성음',x.en,'en'));body.append(entrySwitch(),play);
 const d=elt('details');d.append(elt('summary',isV?'쓰임':'돌아오는 말 · 한마디 더'));
 if(!isV){const t=elt('div',null,'turns');t.append(text(tab==='shared'?'현지인 대답':'대답 예',x.response_th,'th'),text('뜻',x.response_ko),dialoguePronunciation(x,'response'),text(tab==='shared'?(x.content_version>=2?'내가 한마디 더':'초기 후속 표현 · 화자 검토 필요'):'한마디 더',x.follow_th,'th'),text('뜻',x.follow_ko),dialoguePronunciation(x,'follow'));const dialogAudio=elt('div',null,'listen');if(x.response_th)dialogAudio.append(cardAudio(x,'대답 듣기',x.response_th,'th','response'));if(x.follow_th)dialogAudio.append(cardAudio(x,'한마디 더 듣기',x.follow_th,'th','follow'));if(dialogAudio.childElementCount)t.append(entrySwitch(),dialogAudio);d.append(t);
 if(x.register)d.append(text('말투',x.register));if(x.connected)d.append(text('이어 말하기',x.connected));}
 if(x.context||x.note)d.append(text('현지 맥락',x.context??x.note));if(x.variety)d.append(text('언어권',x.variety));if(x.sources?.length){const refs=elt('details');refs.append(elt('summary','연구 자료'),links(x.sources));body.append(refs);}body.append(d);p.append(body);if(tab==='shared')p.append(manageButtons(x));
 return p;
}
function filtered(){const q=$('find').value.trim().normalize('NFC').toLocaleLowerCase();return DATA[tab].filter(x=>{
 if (!q||Object.values(x).filter(v=>typeof v==='string').join(' ').normalize('NFC').toLocaleLowerCase().includes(q))return true;
 if (!/[가-힣]/.test(q)||/คำเมือง|Northern Thai|북부 태국어/i.test(x.variety||''))return false;
 return ['ipa','response_ipa','follow_ipa'].some(k=>thaiSyllables(x[k]).map(modernTravel).join('').includes(q.replace(/\s+/g,'')));
});}
// Compact traveler list: create detailed cards only for the selected row.
function accordionRow(item){
 const row=elt('div',null,'travel-accordion-row');
 const button=elt('button',null,'travel-accordion-trigger');button.type='button';
 button.append(elt('span',item.ko||item.title,'travel-accordion-label'));
 const arrow=elt('span','›','travel-accordion-arrow');arrow.setAttribute('aria-hidden','true');button.append(arrow);
 const panel=elt('div',null,'travel-accordion-panel');panel.id='accordion-'+item.id;panel.hidden=true;
 button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
 const update=()=>{
  const open=accordionId===item.id;
  button.setAttribute('aria-expanded',String(open));panel.hidden=!open;
  if(open&&!panel.firstChild)panel.append(simpleCard(item,true));
  if(!open)panel.replaceChildren();
 };
 button.addEventListener('click',()=>{
  stopPlayback();const previous=accordionId;accordionId=previous===item.id?null:item.id;
  for(const other of $('cards').querySelectorAll('.travel-accordion-row')){
   if(other===row||other.dataset.entry===previous)other.updateAccordion();
  }
  refreshPlaybackButtons();
  if(accordionId===item.id)button.scrollIntoView({block:'nearest',behavior:'auto'});
 });
 row.dataset.entry=item.id;row.updateAccordion=update;row.append(button,panel);update();return row;
}
function render(){
 if(simple&&activeListen)stopPlayback();
 else if(simple)cancelReply();
 const list=filtered();
 const deck=deckReady()&&deckMode;
 if(deck&&!list.some(x=>x.id===deckId))deckId=list[0]?.id??null;
 const now=deck?list.filter(x=>x.id===deckId):single?list.filter(x=>x.id===single):list;
 const accordion=deckReady()&&!deck;
 if(accordion&&!now.some(x=>x.id===accordionId))accordionId=null;
 const f=document.createDocumentFragment();for(const item of now)f.append(accordion?accordionRow(item):card(item));
 if(!now.length)f.append(elt('p',tab==='shared'&&!DATA.shared.length?'아직 불러온 공동 회화가 없습니다. 연결 상태를 확인하거나 첫 표현을 추가하세요.':'일치하는 카드가 없습니다. 다른 낱말을 검색해 보세요.'));
 $('cards').replaceChildren(f);refreshPlaybackButtons();$('sharedCount').textContent=String(DATA.shared.length);
 $('resultCount').textContent=single?'한 장 연습 · 검색 결과 '+list.length+'개':now.length+'개 카드';
 $('pick').textContent=deck?'무작위 카드':single?'모두 보기':'한 장 뽑기';$('pick').disabled=!list.length;
 if(deckReady()){const index=list.findIndex(x=>x.id===deckId);$('deck-controls').hidden=!deck;$('deck-prev').disabled=index<=0;$('deck-next').disabled=index<0||index>=list.length-1;$('deck-position').textContent=list.length?(index+1)+' / '+list.length:'0 / 0';$('deck-toggle').textContent=deck?'전체 목록':'한 장 보기';$('deck-toggle').setAttribute('aria-pressed',String(deck));$('cards').classList.toggle('deck-active',deck);$('cards').classList.toggle('accordion-active',accordion);$('resultCount').textContent='검색 결과 '+list.length+'개';$('pick').textContent='무작위 카드';}
 for(const a of document.querySelectorAll('[data-mode]'))a.setAttribute('aria-pressed',String(a.dataset.mode===tab));
}
for(const a of document.querySelectorAll('[data-mode]'))a.addEventListener('click',()=>{if(deckReady())stopPlayback();tab=a.dataset.mode;single=null;deckId=null;accordionId=null;render();});
$('find').addEventListener('input',()=>{if(deckReady())stopPlayback();single=null;deckId=null;accordionId=null;render();});$('practice')?.addEventListener('change',render);$('showTones').addEventListener('change',()=>{const on=$('showTones').checked;for(const p of document.querySelectorAll('.lexical-curve')){if(on)p.removeAttribute('display');else p.setAttribute('display','none');}for(const p of document.querySelectorAll('.lexical-label'))p.hidden=!on;});$('enAccent').addEventListener('change',()=>{stopPlayback();initAudio();});
$('pick').addEventListener('click',()=>{const l=filtered();if(deckReady()){stopPlayback();const current=deckMode?deckId:accordionId;const other=l.filter(x=>x.id!==current);deckId=(other.length?other[Math.floor(Math.random()*other.length)]:l[0])?.id??null;viewOverride=true;deckMode=true;accordionId=null;single=null;}else single=single?null:l[Math.floor(Math.random()*l.length)]?.id;render();});
if(deckReady()){
 $('deck-prev').addEventListener('click',()=>moveDeck(-1));$('deck-next').addEventListener('click',()=>moveDeck(1));
 document.addEventListener('keydown',e=>{
  if(!deckMode||$('th-reply-welcome')?.open||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target?.closest?.('input,textarea,select,button,a,summary,[contenteditable]'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){const button=$(e.key==='ArrowLeft'?'deck-prev':'deck-next');if(!button.disabled){e.preventDefault();moveDeck(e.key==='ArrowLeft'?-1:1);}}
 });

 $('deck-toggle').addEventListener('click',()=>{viewOverride=true;stopPlayback();if(!deckMode&&accordionId)deckId=accordionId;accordionId=null;single=null;deckMode=!deckMode;render();});
 mobileView.addEventListener('change',e=>{if(!viewOverride){stopPlayback();single=null;accordionId=null;deckMode=e.matches;render();}});
 if(mobileView.matches)$('travel-add-panel')?.removeAttribute('open');
}
$('stop')?.addEventListener('click',()=>{stopPlayback();$('audioState').textContent='재생을 멈췄습니다.';});
window.speechSynthesis?.addEventListener('voiceschanged',initAudio);initAudio();render();cached.load();

if(simple)installReplyNotice('th',()=>{
 stopPlayback();tab='essential';single=accordionId=null;
 deckMode=viewOverride=true;deckId='E01';$('find').value='';render();
});

const sharedFields=['ko','en','th','ipa','ga','response_th','response_ko','follow_th','follow_ko','register','context'];
function validShared(x){return x&&/^S-[a-f0-9]{32}$/.test(x.id)&&sharedFields.every(k=>typeof x[k]==='string'&&(x[k].length>0||['ipa','ga'].includes(k))&&x[k].length<=500);}
function sharedStatus(msg){$('shared-status').textContent=msg;}
async function refreshShared(){
 if(!sharedBase){sharedStatus('공동 회화장 준비 중 · 아직 서버가 연결되지 않았습니다.');$('shared-submit').disabled=true;return;}
 try{
  const res=await fetch(sharedBase+'/entries',{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('read');
  const data=await res.json();if(!Array.isArray(data.entries))throw Error('format');
  DATA.shared=data.entries.filter(validShared).slice(0,200).map(x=>({id:x.id,...Object.fromEntries(sharedFields.map(k=>[k,x[k]])),variety:'Central Thai',sources:[],content_version:[2,3].includes(x.content_version)?x.content_version:1,response_ipa:typeof x.response_ipa==='string'?x.response_ipa:'',follow_ipa:typeof x.follow_ipa==='string'?x.follow_ipa:''}));
  $('sharedCount').textContent=String(DATA.shared.length);if(tab==='shared')render();
  sharedStatus(simple?'우리의 회화 '+DATA.shared.length+'개':'공동 회화 '+DATA.shared.length+'개 · 새로고침으로 다른 사용자의 표현도 불러옵니다.');
  $('shared-submit').disabled=sharedPosting;
 }catch{sharedStatus('공동 회화장에 연결하지 못했습니다. 기존 학습 카드는 계속 사용할 수 있습니다.');}
}
$('shared-refresh').addEventListener('click',refreshShared);
document.querySelector('[data-mode=shared]').addEventListener('click',refreshShared);
$('shared-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!sharedBase||sharedPosting)return;
 const ko=$('shared-ko').value.trim();
 if(!ko)return;
 sharedPosting=true;$('shared-submit').disabled=true;sharedStatus(simple?'번역·훈민바름·음성을 함께 만들고 있어요…':'번역·IPA 검증·6개 음성을 생성 중입니다…');
 try{
  const res=await fetch(sharedBase+'/entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ko}),signal:AbortSignal.timeout(180000)});
  const data=await res.json();if(!res.ok)throw Error(typeof data.error==='string'?data.error:'생성 실패');
  if(!validShared(data.entry))throw Error('생성 결과 형식 오류');
  $('shared-ko').value='';tab='shared';single=null;deckId=data.entry.id;accordionId=data.entry.id;$('find').value='';await refreshShared();render();if(deckReady()&&DATA.shared.some(x=>x.id===data.entry.id))$('cards').scrollIntoView({block:'start',behavior:'auto'});if(simple)sharedStatus(needsThaiGeneration(data.entry)?'기존 또는 미완성 표현 · 훈민바름 생성 버튼으로 다시 시도할 수 있어요.':'새 표현과 훈민바름이 저장됐어요!');else if(!data.entry.ipa||!data.entry.ga)sharedStatus('저장 완료 · 일부 IPA는 형식 검증 보류 (번역 및 음성은 이용 가능)');
 }catch(err){sharedStatus('생성 실패: '+err.message);}
 finally{sharedPosting=false;$('shared-submit').disabled=false;}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&tab==='shared')refreshShared();});
refreshShared();
