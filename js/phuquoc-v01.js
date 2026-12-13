import {TONES,syllables,toneOf} from './vietnamese-tone-v01.js';
const $=id=>document.getElementById(id),research=document.body.classList.contains('research');
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn,cls)=>{const b=make('button',text,cls);b.type='button';b.onclick=fn;return b;};
const NS='http://www.w3.org/2000/svg';
function tone(word,key=toneOf(word)){const b=make('span',null,'tone');b.append(make('span',word));if(!key||!TONES[key]){b.append(make('small','확인 중'));return b;}const t=TONES[key],s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 60 40');s.setAttribute('role','img');s.setAttribute('aria-label',t.name);const line=document.createElementNS(NS,'path');line.setAttribute('d','M3 21 H57');line.setAttribute('class','base');s.append(line);const p=document.createElementNS(NS,'path');p.setAttribute('d',t.path);s.append(p);b.append(s);return b;}
for(const [word,key] of [['ma','ngang'],['mà','huyen'],['má','sac'],['mả','hoi'],['mã','nga'],['mạ','nang'],['mát','checkedSac'],['mạt','checkedNang']]){const b=make('div',null,'tone-example');b.append(tone(word,key),make('span',TONES[key].name));$('tones').append(b);}
let data=[];try{const res=await fetch(new URL('../data/phuquoc-lesson-v01.json?v=20261214-basics',import.meta.url));if(!res.ok)throw Error('data');data=(await res.json()).cards;}catch{$('status').textContent='회화 자료를 불러오지 못했어요. 새로고침해 주세요.';}
const synth=window.speechSynthesis,key='hmbr.phuquoc.personal.v1';let personal=[];try{personal=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(personal))personal=[];personal=personal.filter(x=>x&&typeof x.ko==='string'&&typeof x.vi==='string');}catch{}
let mode='essential',index=0,deck=!research&&matchMedia('(max-width: 719px)').matches,active=null,serial=0;
function voices(){return (synth?.getVoices()||[]).filter(v=>/^vi(?:[-_]|$)/i.test(v.lang));}
function stop(){serial++;synth?.cancel();if(active){active.textContent='▶ 베트남어 듣기';active.setAttribute('aria-pressed','false');active=null;}}
function audio(b,txt){const same=active===b;stop();if(same)return;const v=voices()[0];if(!v||!window.SpeechSynthesisUtterance){$('status').textContent='이 기기에 베트남어 음성이 없어요. 베트남어 원문을 보여 주세요.';return;}const n=serial,u=new SpeechSynthesisUtterance(txt);u.voice=v;u.lang=v.lang;u.rate=.82;b.textContent='■ 듣기 중지';b.setAttribute('aria-pressed','true');active=b;$('status').textContent='기기 음성 재생 중 · 남부 발음 보장 안 됨';u.onend=()=>{if(n===serial){stop();$('status').textContent='재생 완료';}};u.onerror=()=>{if(n===serial){stop();$('status').textContent='음성을 재생하지 못했어요.';}};synth.speak(u);}
function audioState(){for(const b of document.querySelectorAll('.listen'))b.disabled=!voices().length;$('status').textContent=voices().length?'베트남어 기기 음성 사용 가능 · 지역 발음 미확인':'베트남어 기기 음성 없음 · 원문을 보여 주세요.';}
function filtered(){const q=$('find').value.trim().toLowerCase();return (mode==='personal'?personal:data.filter(c=>c.mode===mode)).filter(c=>[c.ko,c.vi,c.hangul,c.topic].some(x=>String(x||'').toLowerCase().includes(q)));}
function researchCard(c){const a=make('article',null,'card');a.append(make('p',c.topic||'내 회화','muted'),make('h2',c.ko));if(c.hangul)a.append(make('p',c.hangul,'hangul'),make('p','한글로 읽기 · 근사 표기','muted'));else a.append(make('p','한글 소리표기 미등록','muted'));const v=make('p',c.vi,'vi');v.lang='vi';a.append(v);const b=button('▶ 베트남어 듣기',()=>audio(b,c.vi),'listen primary');b.setAttribute('aria-pressed','false');b.disabled=!voices().length;a.append(b);const d=make('details');if(research)d.open=true;d.append(make('summary','소리 높낮이 보기'));const row=make('div',null,'tone-row');for(const w of syllables(c.vi))row.append(tone(w));d.append(row,make('p','남부 성조 모식도 · 실제 녹음의 측정값이 아니에요.','muted'));a.append(d);if(mode==='personal'){a.append(button('삭제',()=>{personal=personal.filter(x=>x!==c);try{localStorage.setItem(key,JSON.stringify(personal));}catch{}render();}));}return a;}
let openCard=null;
function learnerCard(c,inAccordion=false){
 const a=make('article',null,'card '+(mode==='cheeky'?'fun':'focus'));
 if(c.topic)a.append(make('span',c.topic,'meta'));
 if(!inAccordion)a.append(make('h2',c.ko));
 const body=make('div',null,'solution'),v=make('p',c.vi,'vn-original');v.lang='vi';body.append(v);
 const words=syllables(c.vi),parts=(c.hangul||'').trim().split(/\s+/).filter(Boolean);
 const row=make('div',null,'tone-row hangul');
 if(parts.length===words.length&&parts.length){
  words.forEach((w,i)=>{const cell=make('div',null,'tone-cell'),curve=tone(w).querySelector('svg');if(curve){curve.classList.add('lexical-curve');cell.append(curve);}cell.append(make('span',parts[i],'vn-sound'));row.append(cell);});
  body.append(row,make('p','한글 소리표기 · 근사 표기','vn-sound-label'));
 }else{
  if(c.hangul)body.append(make('p',c.hangul,'vn-sound'));
  body.append(make('p',c.hangul?'음절별 높낮이 연결 확인 중':'한글 소리표기 미등록','vn-sound-label'));
 }
 const b=button('▶ 베트남어 듣기',()=>audio(b,c.vi),'listen small');b.setAttribute('aria-pressed','false');b.disabled=!voices().length;body.append(b);
 if(mode==='personal')body.append(button('삭제',()=>{personal=personal.filter(x=>x!==c);try{localStorage.setItem(key,JSON.stringify(personal));}catch{}render();}));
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
 $('view').textContent=deck?'전체 목록':'한 장 보기';$('view').setAttribute('aria-pressed',String(deck));$('pick').textContent='무작위 카드';$('form-panel').hidden=mode!=='personal';
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;index=0;$('find').value='';render();};
$('find').oninput=()=>{index=0;render();};$('prev').onclick=()=>{index--;render();};$('next').onclick=()=>{index++;render();};$('view').onclick=()=>{deck=!deck;render();};$('pick').onclick=()=>{const list=filtered();if(list.length){index=Math.floor(Math.random()*list.length);deck=true;render();}};
$('personal-form').onsubmit=e=>{e.preventDefault();const ko=$('personal-ko').value.trim(),vi=$('personal-vi').value.trim();if(!ko||!vi)return;personal.push({ko,vi,hangul:$('personal-hangul').value.trim()});try{localStorage.setItem(key,JSON.stringify(personal));}catch{$('status').textContent='기기에 저장하지 못했어요.';}e.target.reset();index=personal.length-1;render();};
synth?.addEventListener('voiceschanged',audioState);window.addEventListener('pagehide',stop);render();if(data.length)audioState();
