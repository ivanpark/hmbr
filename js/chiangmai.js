import {sharedEndpoint} from './shared-config.js?v=20261212-live';
import {createCachedAudio} from './audio/cached.js?v=1';
'use strict';
const DATA=JSON.parse(document.querySelector('#lessonData').textContent);
const $=id=>document.getElementById(id);
const elt=(n,t,c)=>{const e=document.createElement(n);if(t!=null)e.textContent=t;if(c)e.className=c;return e;};
const text=(type,value,lang)=>{const p=elt('p',null,'translation');p.append(elt('span',type,'label'));const s=elt('span',value);if(lang)s.lang=lang;p.append(s);return p;};
const fmt=(x)=>x?'/'+String(x).trim().replace(/^[/]|[/]$/g,'')+'/':'미수록 · 검증 대기';
const safeHref=url=>{try{const u=new URL(url);return u.protocol==='https:'||u.protocol==='http:'?u.href:null;}catch{return null;}};
let tab='essential',single=null,voices=[],sharedAudio=null,sharedPosting=false;
DATA.shared=[];
const sharedBase=/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/.test(sharedEndpoint)?sharedEndpoint:null;
function stopShared(){if(sharedAudio){sharedAudio.pause();sharedAudio=null;}}
const selectFor=l=>$(l==='th'?'thVoice':'enVoice');
const localeFor=l=>l==='th'?'th-TH':$('enAccent').value;
const cached=createCachedAudio({onReady:()=>initAudio(),onStatus:s=>{$('audioState').textContent=({'starting':'저장 음성 재생 준비 중','playing':'Google Cloud 저장 음성 재생 중','ended':'재생 완료','error':'저장 음성 재생 실패','unavailable':'저장 음성 없음'})[s]||'';}});
const canPlay=(lang,txt)=>!!cached.lookup(localeFor(lang),txt)||!!window.SpeechSynthesisUtterance&&options(lang).length>0;
function options(lang){return voices.filter(v=>lang==='th'?/^th(?:-|_|$)/i.test(v.lang):String(v.lang).replaceAll('_','-').toLowerCase()===$('enAccent').value.toLowerCase());}
function refreshPlaybackButtons(){
 for(const b of document.querySelectorAll('[data-speech-lang]')){
  const lang=b.dataset.speechLang;const available=canPlay(lang,b.dataset.speechText);
  b.disabled=!available;b.title=available?'':(lang==='th'?'태국어':$('enAccent').value)+' 음성이 기기/브라우저에 없습니다.';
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
function speak(txt,lang){
 stopShared();cached.stop();window.speechSynthesis?.cancel();
 if(cached.lookup(localeFor(lang),txt)){cached.play(localeFor(lang),txt,Number($('rate').value));return;}
 const list=options(lang),chosen=list.find(v=>v.voiceURI===selectFor(lang).value);
 if(!chosen||!window.SpeechSynthesisUtterance){$('audioState').textContent=(lang==='th'?'태국어':$('enAccent').value)+' 합성 음성이 없습니다. 기기의 음성 설정에서 설치할 수 있습니다.';return;}
 window.speechSynthesis.cancel();
 const u=new SpeechSynthesisUtterance(txt);u.lang=chosen.lang;u.voice=chosen;u.rate=Number($('rate').value);
 u.onstart=()=>{$('audioState').textContent='기기/브라우저 합성 음성 재생 중';};
 u.onend=()=>{$('audioState').textContent='합성 음성 재생 완료';};
 u.onerror=()=>{$('audioState').textContent='이 음성을 재생하지 못했습니다. 기기 설정이나 다른 같은 언어 음성을 확인하세요.';};
 window.speechSynthesis.speak(u);
}
function btn(t,action){const b=elt('button',t,'small');b.type='button';b.addEventListener('click',action);return b;}
function audioButton(label,txt,lang){const b=btn(label,()=>speak(txt,lang));b.dataset.speechLang=lang;b.dataset.speechText=txt;b.disabled=!canPlay(lang,txt);return b;}
function sharedButton(label,id,lang,kind='phrase'){
 return btn(label,()=>{
  stopShared();cached.stop();window.speechSynthesis?.cancel();
  if(!sharedBase||!/^S-[a-f0-9]{32}$/.test(id))return;
  const a=new Audio(sharedBase+'/audio/'+id+'/'+localeFor(lang)+'-'+kind+'.mp3');sharedAudio=a;a.playbackRate=Number($('rate').value);
  a.onplaying=()=>{if(sharedAudio===a)$('audioState').textContent='공동 회화 · Google 저장 음성 재생 중';};
  a.onended=()=>{if(sharedAudio===a){sharedAudio=null;$('audioState').textContent='재생 완료';}};
  a.onerror=()=>{if(sharedAudio===a)$('audioState').textContent='공동 회화 음성 재생 실패';};
  a.play().catch(()=>{if(sharedAudio===a)$('audioState').textContent='공동 회화 음성 재생 실패';});
 });
}
function cardAudio(x,label,value,lang,kind='phrase'){return tab==='shared'?sharedButton(label,x.id,lang,kind):audioButton(label,value,lang);}
function links(sources){const u=elt('ul',null,'small');for(const s of (sources??[])){const href=safeHref(s.url);if(!href)continue;const li=elt('li'),a=elt('a',s.label??href);a.href=href;a.target='_blank';a.rel='noopener noreferrer';li.append(a);u.append(li);}return u;}

// Category contours, not observed pitch; unknown never defaults to mid.
const tones={mid:['중평','M3 16 L47 17'],low:['저','M3 23 Q25 26 47 28'],falling:['하강','M3 12 Q21 3 29 16 T47 29'],high:['고','M3 15 Q30 15 47 5'],rising:['상승','M3 24 Q20 33 30 19 T47 5']};
function toneCategory(s){
 const marks=[...new Set([...s.normalize('NFD')].filter(c=>['\u0300','\u0301','\u0302','\u030c'].includes(c)))];
 const pitch=s.match(/[˥˦˧˨˩]+/g)||[];
 if(marks.length+pitch.length!==1)return null;
 if(marks.length)return {'\u0300':'low','\u0301':'high','\u0302':'falling','\u030c':'rising'}[marks[0]]||null;
 return {'˧':'mid','˨˩':'low','˩':'low','˥˩':'falling','˦˥':'high','˥':'high','˩˩˦':'rising','˩˦':'rising'}[pitch[0]]||null;
}
function tonePreview(ipa){
 const wrap=elt('div',null,'tone-preview');wrap.hidden=!$('showTones').checked;
 if(!ipa){wrap.append(elt('p','성조 자료 미수록','tone-help'));return wrap;}
 const row=elt('div',null,'tone-row'),ns='http://www.w3.org/2000/svg';
 for(const token of ipa.trim().replace(/^[/]|[/]$/g,'').split(/[\s.|]+/u).filter(Boolean)){
  const cat=toneCategory(token),cell=elt('div',null,'tone-cell'),svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 50 34');svg.setAttribute('aria-hidden','true');
  const baseline=document.createElementNS(ns,'path');baseline.setAttribute('d','M2 17 H48');baseline.setAttribute('class','baseline');svg.append(baseline);
  if(cat){const p=document.createElementNS(ns,'path');p.setAttribute('d',tones[cat][1]);svg.append(p);}
  else{const q=document.createElementNS(ns,'text');q.setAttribute('x','25');q.setAttribute('y','15');q.setAttribute('text-anchor','middle');q.setAttribute('class','unknown');q.textContent='?';svg.append(q);}
  cell.append(svg,elt('b',token),elt('small',cat?tones[cat][0]:'미결'));row.append(cell);
 }
 wrap.append(row,elt('p','IPA 표지 기반 성조 도식 · 미표기/불확실 = ? · 음향 측정 및 훈민바름 전사 아님','tone-help'));return wrap;
}


// Personal drafts are local to this browser; no publishing, cloud calls, or canonical claims.
const PERSONAL_KEY='barumi.chiangmai.personal.v1',MAX_PERSONAL=200;
const personalFields=['ko','en','th','note'];
function loadPersonal(){
 try{
  const raw=JSON.parse(localStorage.getItem(PERSONAL_KEY)||'[]');
  if(!Array.isArray(raw))throw Error('bad data');
  const ids=new Set();
  return raw.slice(0,MAX_PERSONAL).filter(x=>x&&typeof x.id==='string'&&/^P-[a-zA-Z0-9-]+$/.test(x.id)&&!ids.has(x.id)&&personalFields.every(k=>typeof x[k]==='string'&&x[k].length<=500)&&x.ko.trim()&&ids.add(x.id)).map(x=>({id:x.id,...Object.fromEntries(personalFields.map(k=>[k,x[k]])),verification:'learner-draft'}));
 }catch{$('personal-status').textContent='저장된 회화를 읽을 수 없습니다. 브라우저 저장 설정을 확인해 주세요.';return [];}
}
DATA.personal=loadPersonal();
let editing=null;
function savePersonal(next){
 try{localStorage.setItem(PERSONAL_KEY,JSON.stringify(next));}catch{$('personal-status').textContent='저장 실패: 브라우저 저장 공간이나 설정을 확인해 주세요.';return false;}
 DATA.personal=next;return true;
}
function openEditor(x=null){
 editing=x?.id??null;$('editor-title').textContent=x?'표현 수정':'새 표현 추가';
 for(const k of personalFields)$('entry-'+k).value=x?.[k]??'';
 $('personal-form').hidden=false;$('entry-ko').focus();
}
function closeEditor(){editing=null;$('personal-form').reset();$('personal-form').hidden=true;}
function personalTab(){tab='personal';single=null;$('find').value='';render();}
$('add-entry').addEventListener('click',()=>openEditor());
$('cancel-entry').addEventListener('click',closeEditor);
$('personal-form').addEventListener('submit',event=>{
 event.preventDefault();
 const values=Object.fromEntries(personalFields.map(k=>[k,$('entry-'+k).value.trim()]));
 if(!values.ko||personalFields.some(k=>values[k].length>500)){$('personal-status').textContent='한국어 표현을 입력해 주세요 (항목당 500자 이내).';return;}
 if(!editing&&DATA.personal.length>=MAX_PERSONAL){$('personal-status').textContent='최대 200개까지 저장할 수 있습니다.';return;}
 const id=editing??('P-'+(globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2)));
 const item={id,...values,verification:'learner-draft'};
 const next=editing?DATA.personal.map(x=>x.id===editing?item:x):[item,...DATA.personal];
 if(!savePersonal(next))return;
 closeEditor();personalTab();$('personal-status').textContent='나만의 회화에 저장했습니다.';
});
$('export-personal').addEventListener('click',()=>{
 const blob=new Blob([JSON.stringify({schema:'barumi.personal/1',entries:DATA.personal},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=elt('a');a.href=url;a.download='barumi-my-phrases.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
function personalCard(x){
 const p=elt('article',null,'card personal-card');p.id='entry-'+x.id;p.dataset.entry=x.id;
 p.append(elt('span','내 표현 · 검수 전','meta'),elt('h2',x.ko));
 const body=elt('div',null,'solution');body.hidden=$('practice').checked;
 if(body.hidden){const b=btn('표현 보기',()=>{body.hidden=!body.hidden;b.textContent=body.hidden?'표현 보기':'다시 가리기';});b.classList.add('reveal');p.append(b);}
 body.append(x.th?text('태국어',x.th,'th'):elt('p','태국어 번역 미입력','notice'),x.en?text('English',x.en,'en'):elt('p','영어 번역 미입력','notice'));
 if(x.note)body.append(text('메모',x.note));
 const play=elt('div',null,'listen');if(x.th)play.append(audioButton('태국어 듣기',x.th,'th'));if(x.en)play.append(audioButton('영어 듣기',x.en,'en'));body.append(play);
 body.append(elt('p','사용자 입력 · 번역, IPA 및 발음 미검수','notice'));p.append(body);
 const actions=elt('div',null,'listen');const edit=btn('수정',()=>openEditor(x));edit.dataset.action='edit';const del=btn('삭제',()=>{if(!window.confirm('이 표현을 삭제할까요?'))return;if(savePersonal(DATA.personal.filter(i=>i.id!==x.id))){if(editing===x.id)closeEditor();single=null;render();$('personal-status').textContent='표현을 삭제했습니다.';}});del.dataset.action='delete';actions.append(edit,del);p.append(actions);return p;
}

function card(x){
 if(tab==='personal')return personalCard(x);
 const isV=tab==='vocab',p=elt('article',null,'card '+(tab==='cheeky'?'fun':'focus'));
 const id=String(x.id),name=x.title??x.ko;
 p.id='entry-'+id;p.dataset.entry=id;
 const tg=elt('span',isV?(x.category??'현지 낱말'):id,'meta');
 p.append(tg,elt('h2',name));if(tab==='shared')p.append(elt('p','공동 사용자 사전 · AI 생성 / 언어 검수 전 · 영어 IPA는 GA 기준','notice'));
 if(!isV)p.append(text('한국어',x.ko));
 const body=elt('div',null,'solution'),practice=$('practice').checked&&!isV;
 body.hidden=practice;
 if(practice){const reveal=btn('태국어·대답 보기',()=>{body.hidden=!body.hidden;reveal.setAttribute('aria-expanded',String(!body.hidden));reveal.textContent=body.hidden?'태국어·대답 보기':'다시 가리기';});reveal.classList.add('reveal');reveal.setAttribute('aria-expanded','false');body.id='answer-'+id;reveal.setAttribute('aria-controls',body.id);p.append(reveal);}
 const h=elt('p',x.th,'thai');h.lang='th';body.append(h,elt('p',fmt(x.ipa),'ipa'),text('English',x.en,'en'),elt('p',fmt(x.ga),'ipa'));
 if(!String(x.variety??'').match(/คำเมือง|Northern Thai|북부 태국어/i))body.append(tonePreview(x.ipa));
 const play=elt('div',null,'listen');if(x.th&&!String(x.variety??'').match(/คำเมือง|Northern Thai|북부 태국어/i))play.append(cardAudio(x,'태국어 합성음',x.th,'th'));if(x.en)play.append(cardAudio(x,'영어 합성음',x.en,'en'));body.append(play);
 const d=elt('details');d.append(elt('summary',isV?'쓰임과 출처':'돌아오는 말 · 한마디 더 · 출처'));
 if(!isV){const t=elt('div',null,'turns');t.append(text('대답 예',x.response_th,'th'),text('뜻',x.response_ko),text('한마디 더',x.follow_th,'th'),text('뜻',x.follow_ko));const dialogAudio=elt('div',null,'listen');if(x.response_th)dialogAudio.append(cardAudio(x,'대답 듣기',x.response_th,'th','response'));if(x.follow_th)dialogAudio.append(cardAudio(x,'한마디 더 듣기',x.follow_th,'th','follow'));t.append(dialogAudio);d.append(t);
 if(x.register)d.append(text('말투',x.register));if(x.connected)d.append(text('이어 말하기',x.connected));}
 if(x.context||x.note)d.append(text('현지 맥락',x.context??x.note));if(x.variety)d.append(text('언어권',x.variety));d.append(links(x.sources));body.append(d);p.append(body);
 return p;
}
function filtered(){const q=$('find').value.trim().normalize('NFC').toLocaleLowerCase();return DATA[tab].filter(x=>!q||Object.values(x).filter(v=>typeof v==='string').join(' ').normalize('NFC').toLocaleLowerCase().includes(q));}
function render(){
 const list=filtered(), now=single?list.filter(x=>x.id===single):list;
 const f=document.createDocumentFragment();for(const item of now)f.append(card(item));
 if(!now.length)f.append(elt('p',tab==='personal'&&!DATA.personal.length?'아직 나만의 회화가 없습니다. 새 표현 추가를 눌러 시작하세요.':tab==='shared'&&!DATA.shared.length?'아직 불러온 공동 회화가 없습니다. 연결 상태를 확인하거나 첫 표현을 추가하세요.':'일치하는 카드가 없습니다. 다른 낱말을 검색해 보세요.'));
 $('cards').replaceChildren(f);refreshPlaybackButtons();$('personalCount').textContent=String(DATA.personal.length);$('sharedCount').textContent=String(DATA.shared.length);$('personal-tools').hidden=tab!=='personal'||!DATA.personal.length;
 $('resultCount').textContent=single?'한 장 연습 · 검색 결과 '+list.length+'개':now.length+'개 카드';
 $('pick').textContent=single?'모두 보기':'한 장 뽑기';$('pick').disabled=!list.length;
 for(const a of document.querySelectorAll('[data-mode]'))a.setAttribute('aria-pressed',String(a.dataset.mode===tab));
}
for(const a of document.querySelectorAll('[data-mode]'))a.addEventListener('click',()=>{tab=a.dataset.mode;single=null;render();});
$('find').addEventListener('input',()=>{single=null;render();});$('practice').addEventListener('change',render);$('showTones').addEventListener('change',()=>{for(const p of document.querySelectorAll('.tone-preview'))p.hidden=!$('showTones').checked;});$('enAccent').addEventListener('change',()=>{stopShared();cached.stop();window.speechSynthesis?.cancel();initAudio();});
$('pick').addEventListener('click',()=>{const l=filtered();single=single?null:l[Math.floor(Math.random()*l.length)]?.id;render();});
$('stop').addEventListener('click',()=>{stopShared();cached.stop();window.speechSynthesis?.cancel();$('audioState').textContent='재생을 멈췄습니다.';});
window.speechSynthesis?.addEventListener('voiceschanged',initAudio);initAudio();render();cached.load();

const sharedFields=['ko','en','th','ipa','ga','response_th','response_ko','follow_th','follow_ko','register','context'];
function validShared(x){return x&&/^S-[a-f0-9]{32}$/.test(x.id)&&sharedFields.every(k=>typeof x[k]==='string'&&x[k].length>0&&x[k].length<=500);}
function sharedStatus(msg){$('shared-status').textContent=msg;}
async function refreshShared(){
 if(!sharedBase){sharedStatus('공동 회화장 준비 중 · 아직 서버가 연결되지 않았습니다.');$('shared-submit').disabled=true;return;}
 try{
  const res=await fetch(sharedBase+'/entries',{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('read');
  const data=await res.json();if(!Array.isArray(data.entries))throw Error('format');
  DATA.shared=data.entries.filter(validShared).slice(0,200).map(x=>({id:x.id,...Object.fromEntries(sharedFields.map(k=>[k,x[k]])),variety:'Central Thai',sources:[]}));
  $('sharedCount').textContent=String(DATA.shared.length);if(tab==='shared')render();
  sharedStatus('공동 회화 '+DATA.shared.length+'개 · 새로고침으로 다른 사용자의 표현도 불러옵니다.');
  $('shared-submit').disabled=sharedPosting;
 }catch{sharedStatus('공동 회화장에 연결하지 못했습니다. 기존 학습 카드는 계속 사용할 수 있습니다.');}
}
$('shared-refresh').addEventListener('click',refreshShared);
document.querySelector('[data-mode=shared]').addEventListener('click',refreshShared);
$('shared-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!sharedBase||sharedPosting)return;
 const ko=$('shared-ko').value.trim(),code=$('shared-code').value;
 if(!ko||!code)return;
 sharedPosting=true;$('shared-submit').disabled=true;sharedStatus('번역과 6개 음성을 생성 중입니다…');
 try{
  const res=await fetch(sharedBase+'/entries',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+code},body:JSON.stringify({ko}),signal:AbortSignal.timeout(180000)});
  const data=await res.json();if(!res.ok)throw Error(typeof data.error==='string'?data.error:'생성 실패');
  if(!validShared(data.entry))throw Error('생성 결과 형식 오류');
  $('shared-ko').value='';tab='shared';single=null;$('find').value='';await refreshShared();render();
 }catch(err){sharedStatus('생성 실패: '+err.message);}
 finally{sharedPosting=false;$('shared-submit').disabled=false;}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&tab==='shared')refreshShared();});
refreshShared();
