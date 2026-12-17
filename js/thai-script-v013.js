import {soundParts,easyInstruction} from './thai-sound-help.js';
import {THAI_ONSETS,THAI_CODAS,THAI_INDEPENDENT_CODAS,thaiSyllables} from './thai-display.js?v=4';
import {modernTravel,thaiLetter} from './modern-hangul.js';
import {readingSlot,onReading} from './reading-mode.js?v=2';
const $=id=>document.getElementById(id);
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n;};
const th=(tag,value,cls)=>{const n=el(tag,value,cls);n.lang='th';return n;};
const classes={mid:'중자음',high:'고자음',low:'저자음'};
const toneNames={mid:'중평',low:'저',falling:'하강',high:'고',rising:'상승'};
const toneIPA={mid:'˧',low:'˩',falling:'˥˩',high:'˦˥',rising:'˩˦'};
const curves={mid:'M3 16 L47 17',low:'M3 23 Q25 26 47 28',falling:'M3 12 Q21 3 29 16 T47 29',high:'M3 15 Q30 15 47 5',rising:'M3 24 Q20 33 30 19 T47 5'};
// Standard consonant names and basic syllable roles; not a context-sensitive Thai spelling parser.
const letters=`ก|ไก่|닭|mid|k|k
ข|ไข่|달걀|high|kʰ|k
ฃ|ขวด|병|high|kʰ|
ค|ควาย|물소|low|kʰ|k
ฅ|คน|사람|low|kʰ|
ฆ|ระฆัง|종|low|kʰ|k
ง|งู|뱀|low|ŋ|ŋ
จ|จาน|접시|mid|tɕ|t
ฉ|ฉิ่ง|작은 심벌즈|high|tɕʰ|
ช|ช้าง|코끼리|low|tɕʰ|t
ซ|โซ่|사슬|low|s|t
ฌ|เฌอ|나무|low|tɕʰ|t
ญ|หญิง|여성|low|j|n
ฎ|ชฎา|전통 머리 장식|mid|d|t
ฏ|ปฏัก|소몰이 막대|mid|t|t
ฐ|ฐาน|받침대|high|tʰ|t
ฑ|มณโฑ|몬토 왕비|low|tʰ|t
ฒ|ผู้เฒ่า|노인|low|tʰ|t
ณ|เณร|어린 승려|low|n|n
ด|เด็ก|아이|mid|d|t
ต|เต่า|거북|mid|t|t
ถ|ถุง|주머니|high|tʰ|t
ท|ทหาร|군인|low|tʰ|t
ธ|ธง|깃발|low|tʰ|t
น|หนู|쥐|low|n|n
บ|ใบไม้|나뭇잎|mid|b|p
ป|ปลา|물고기|mid|p|p
ผ|ผึ้ง|벌|high|pʰ|
ฝ|ฝา|뚜껑|high|f|
พ|พาน|받침이 있는 쟁반|low|pʰ|p
ฟ|ฟัน|이|low|f|p
ภ|สำเภา|범선|low|pʰ|p
ม|ม้า|말|low|m|m
ย|ยักษ์|거인|low|j|j
ร|เรือ|배|low|r|n
ล|ลิง|원숭이|low|l|n
ว|แหวน|반지|low|w|w
ศ|ศาลา|정자|high|s|t
ษ|ฤๅษี|수행자|high|s|t
ส|เสือ|호랑이|high|s|t
ห|หีบ|상자|high|h|
ฬ|จุฬา|별 모양 연|low|l|n
อ|อ่าง|대야|mid|ʔ|
ฮ|นกฮูก|올빼미|low|h|`.split('\n').map(line=>{const [char,word,ko,group,onset,final]=line.split('|');return {char,word,ko,group,onset,final};});
const vowels=[
 ['◌ะ','กะ','a','뒤',false],['◌า','กา','aː','뒤',true],
 ['◌ิ','กิ','i','위',false],['◌ี','กี','iː','위',true],
 ['◌ึ','กึ','ɯ','위',false],['◌ือ','กือ','ɯː','위·뒤',true],
 ['◌ุ','กุ','u','아래',false],['◌ู','กู','uː','아래',true],
 ['เ◌ะ','เกะ','e','앞·뒤',false],['เ◌','เก','eː','앞',true],
 ['แ◌ะ','แกะ','ɛ','앞·뒤',false],['แ◌','แก','ɛː','앞',true],
 ['โ◌ะ','โกะ','o','앞·뒤',false],['โ◌','โก','oː','앞',true],
 ['เ◌าะ','เกาะ','ɔ','앞·뒤',false],['◌อ','กอ','ɔː','뒤',true],
 ['เ◌อะ','เกอะ','ɤ','앞·뒤',false],['เ◌อ','เกอ','ɤː','앞·뒤',true]
];
const words=[['กา','까마귀','kaː˧'],['ตา','눈 / 외할아버지','taː˧'],['ปู','게','puː˧'],['ดี','좋다','diː˧'],['มา','오다','maː˧'],['ขา','다리','kʰaː˩˦'],['ปลา','물고기','plaː˧'],['น้ำ','물','naːm˦˥'],['กิน','먹다','kin˧'],['ข้าว','쌀 / 밥','kʰaːw˥˩']];
const key='hmbr.thai-script.known.v1',labKey='hmbr.thai-script.lab.known.v1',migrationKey='hmbr.thai-script.promoted.v012';let known=new Set();
function readKnown(k){try{const saved=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(saved)?saved.filter(c=>letters.some(l=>l.char===c)):[];}catch{return [];}}
known=new Set(readKnown(key));
try{if(localStorage.getItem(migrationKey)!=='1'){known=new Set([...known,...readKnown(labKey)]);localStorage.setItem(key,JSON.stringify([...known]));localStorage.setItem(migrationKey,'1');}}catch{}
let selected=letters[0],vowelIndex=1,toneWord='',guideVisible=true;
const save=()=>{try{localStorage.setItem(key,JSON.stringify([...known]));}catch{}};
const helpDialog=$('sound-help'),helpBody=$('sound-help-body');
let helpTrigger=null;
function openSoundHelp(parts,trigger){
 stopAudio();helpTrigger=trigger;helpBody.replaceChildren();
 for(const {p,role,symbol} of parts){
  const block=el('section',null,'sound-help-part'),heading=el('h3');
  if(!trigger.classList.contains('modern-glyph'))heading.append(el('span',symbol,'sound-help-symbol'));
  heading.append(el('span',role+' · 소리값 /'+p+'/'));
  block.append(heading,el('p',easyInstruction(p,role)));
  if(p==='ʔ'&&!trigger.classList.contains('modern-glyph'))block.append(el('p','이 글자는 현재 태국어용 훈민바름 시범 표기입니다.','notice'));
  helpBody.append(block);
 }
 if(!helpDialog.open)helpDialog.showModal();
}
helpDialog.addEventListener('close',()=>{helpTrigger?.focus({preventScroll:true});helpTrigger=null;});
$('sound-help-close').addEventListener('click',()=>helpDialog.close());
function glyph(runs,help=false){const b=el('span',null,'travel-glyph');for(const r of runs){const parts=help?soundParts(r):[];const x=el(parts.length?'button':'span',r.text,'travel-run role-'+r.role);x.style.fontSize=r.scale+'em';if(parts.length){x.type='button';x.classList.add('sound-help-trigger');x.setAttribute('aria-label',r.text+' 소리내기');x.setAttribute('aria-haspopup','dialog');x.addEventListener('click',()=>openSoundHelp(parts,x));}b.append(x);}return b;}
function schoolReading(runs,text,help=true){
 const node=glyph(runs,help);
 const parts=help ? runs.flatMap(soundParts) : [];
 return readingSlot(node,text,1,parts.length?trigger=>openSoundHelp(parts,trigger):null);
}
function schoolLetter(phone,final=false){
 const text=final ? THAI_CODAS[phone]||THAI_INDEPENDENT_CODAS[phone] : THAI_ONSETS[phone];
 return schoolReading([{text,role:final?'coda':'onset',scale:1}],thaiLetter(phone,final));
}
function showSound(host,ipa){const row=el('div',null,'tone-row');for(const s of thaiSyllables(ipa)){const c=el('div',null,'tone-cell');if(!s.unresolved)c.append(schoolReading(s.runs,modernTravel(s)));row.append(c);}host.append(el('p','/'+ipa+'/','ipa'),row);}
function toneCurve(t){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('script-tone');svg.setAttribute('viewBox','0 0 50 34');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(ns,'path');p.setAttribute('d',curves[t]);svg.append(p);return svg;}
let activeAudio=null,audioSerial=0;
function stopAudio(){audioSerial++;if(activeAudio){activeAudio.textContent=activeAudio.dataset.label;activeAudio.setAttribute('aria-pressed','false');activeAudio=null;}window.speechSynthesis?.cancel();}
function speak(button,text){const was=activeAudio===button;stopAudio();if(was)return;const synth=window.speechSynthesis;const voice=synth?.getVoices().find(v=>/^th(?:[-_]|$)/i.test(v.lang));if(!text||!voice||!window.SpeechSynthesisUtterance){$('script-audio-status').textContent='이 기기에서는 태국어를 읽어 주는 음성을 사용할 수 없어요. 기기 음성 설정을 확인하세요.';return;}const serial=audioSerial;button.dataset.label=button.textContent;button.textContent='■ 중지';button.setAttribute('aria-pressed','true');activeAudio=button;const u=new SpeechSynthesisUtterance(text);u.lang='th-TH';u.voice=voice;u.rate=.8;const end=()=>{if(serial===audioSerial)stopAudio();};u.onend=end;u.onerror=()=>{if(serial===audioSerial){end();$('script-audio-status').textContent='음성 재생 실패';}};try{synth.speak(u);$('script-audio-status').textContent='기기가 읽어 주는 태국어 음성';}catch{end();}}
function renderLetters(){const grid=$('letter-grid'),filter=$('class-filter').value;grid.replaceChildren();for(const l of letters.filter(l=>filter==='all'||l.group===filter)){const b=el('button');b.type='button';b.dataset.class=l.group;b.dataset.onset=l.onset;b.setAttribute('aria-pressed',String(l===selected));onReading(b,modern=>b.setAttribute('aria-label',l.char+' '+l.word+' '+classes[l.group]+' · 첫소리 '+THAI_ONSETS[l.onset]+(modern?' · 현용한글 '+thaiLetter(l.onset):'')+(known.has(l.char)?' · 익힘 완료':'')));const letter=th('span',l.char,'letter-original');const hmbr=el('span',THAI_ONSETS[l.onset],'letter-hmbr');hmbr.lang='ko';hmbr.title='첫소리';readingSlot(hmbr,thaiLetter(l.onset));b.append(letter,hmbr,el('small',classes[l.group]+(known.has(l.char)?' ✓':'')));b.addEventListener('click',()=>{stopAudio();selected=l;renderLetters();showLetter();clearTrace();});grid.append(b);} $('progress').textContent='익힌 문자 '+known.size+' / 44';}
function showLetter(){const l=selected,d=$('letter-detail');d.replaceChildren(th('p',l.char+' '+l.word,'script-big'),el('p',classes[l.group]+' · '+l.ko));const initial=el('p','첫소리 /'+l.onset+'/  →  ');initial.append(schoolLetter(l.onset));d.append(initial);const final=el('p',l.final?'끝소리 /'+l.final+'/  →  ':'보통 끝소리로 쓰이지 않아요');if(l.final)final.append(schoolLetter(l.final,true));d.append(final);if('ฃฅ'.includes(l.char))d.append(el('p','오늘날에는 보통 쓰지 않는 글자예요.','notice'));if(l.char==='ฑ')d.append(el('p','일부 낱말에서는 /d/로 읽습니다.','notice'));if(l.char==='อ')d.append(el('p','모음을 붙이는 자리로 쓰이거나 모음 글자의 일부가 되기도 해요.','notice'));if(l.char==='ห')d.append(el('p','다른 자음과 함께 쓰일 때 소리는 내지 않고 뒤 자음의 성조 등급을 바꾸기도 해요.','notice'));$('letter-known').setAttribute('aria-pressed',String(known.has(l.char)));$('letter-known').textContent=known.has(l.char)?'익힘 완료 ✓':'익혔어요';$('trace-guide').textContent=l.char;for(const label of document.querySelectorAll('.writing-char'))label.textContent=l.char;$('writing-hmbr').replaceChildren(readingSlot(el('span',THAI_ONSETS[l.onset],'letter-hmbr'),thaiLetter(l.onset)));renderStrokeGuide();}
let combinedWord='';
function soundGlyph(ipa){const x=thaiSyllables(ipa);if(x.length!==1||x[0].unresolved)return el('span','발음 표기 확인 중');return schoolReading(x[0].runs,modernTravel(x[0]));}
function attachLabPad(pad,guide,clearButton,hideButton){
 const ctx=pad.getContext('2d');let pen=null;
 function clear(){ctx.clearRect(0,0,pad.width,pad.height);pen=null;}
 function point(e){const r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height];}
 pad.addEventListener('pointerdown',e=>{if(pen||e.button!==0)return;e.preventDefault();const p=point(e);pen={id:e.pointerId,p};pad.setPointerCapture(e.pointerId);ctx.strokeStyle=ctx.fillStyle='#193f33';ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=8;ctx.beginPath();ctx.arc(...p,4,0,2*Math.PI);ctx.fill();});
 pad.addEventListener('pointermove',e=>{if(pen?.id!==e.pointerId)return;const p=point(e);ctx.beginPath();ctx.moveTo(...pen.p);ctx.lineTo(...p);ctx.stroke();pen.p=p;});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(t,e=>{if(pen?.id===e.pointerId)pen=null;});
 clearButton.addEventListener('click',clear);
 hideButton.addEventListener('click',()=>{guide.hidden=!guide.hidden;hideButton.setAttribute('aria-pressed',String(guide.hidden));hideButton.textContent=guide.hidden?'본보기 보기':'본보기 가리기';});
 return clear;
}
function renderVowels(){const grid=$('vowel-grid');grid.replaceChildren();vowels.forEach((v,i)=>{const b=el('button');b.type='button';b.setAttribute('aria-pressed',String(i===vowelIndex));const sound=thaiSyllables(v[2]+'˧')[0];const hmbr=schoolReading(sound.runs,modernTravel(sound),false);hmbr.classList.add('vowel-hmbr');hmbr.lang='ko';hmbr.title='모음 (ㅇ은 모음 자리)';b.append(th('span',v[0],'vowel-original'),hmbr,el('small',v[4]?'긴 모음':'짧은 모음'));b.addEventListener('click',()=>{stopAudio();vowelIndex=i;renderVowels();});grid.append(b);});renderCombination();}
function renderCombination(){
 const v=vowels[vowelIndex],l=letters.find(x=>x.char===$('combo-consonant').value)||letters[0];
 combinedWord=v[1].replace('ก',l.char);
 const tone=v[4]?(l.group==='high'?'rising':'mid'):(l.group==='low'?'high':'low');
 const ipa=l.onset+v[2]+(v[4]?'':'ʔ')+toneIPA[tone];
 const d=$('vowel-detail');d.replaceChildren();
 const equation=el('div',null,'lab-equation');
 function term(original,hmbr){const col=el('div',null,'lab-term');col.append(th('span',original,'lab-thai'),hmbr);return col;}
 equation.append(term(l.char,schoolLetter(l.onset)),el('span','+','lab-operator'),term(v[0],soundGlyph(v[2]+'˧')),el('span','=','lab-operator'),term(combinedWord,soundGlyph(ipa)));
 d.append(equation,el('p',classes[l.group]+' · '+v[3]+' · '+(v[4]?'긴 모음':'짧은 모음')),el('p','/'+ipa+'/','ipa'));
 const t=el('div',null,'lab-tone');t.append(toneCurve(tone),el('span',toneNames[tone]+' 성조'));d.append(t);
 $('combo-guide').textContent=combinedWord;$('combo-hmbr').replaceChildren(soundGlyph(ipa));clearCombo();
}
const comboSelect=$('combo-consonant');
for(const l of letters.filter(x=>!'ฃฅ'.includes(x.char))){const o=th('option',l.char+' · '+l.word+' · '+classes[l.group]);o.value=l.char;comboSelect.append(o);}
const clearCombo=attachLabPad($('combo-pad'),$('combo-guide'),$('combo-clear'),$('combo-hide'));
comboSelect.addEventListener('change',()=>{stopAudio();renderCombination();});
function renderTone(){const group=$('tone-class').value,type=$('tone-type').value,mark=Number($('tone-mark').value),d=$('tone-detail');toneWord='';d.replaceChildren();let t;const example={mid:['กา','ก่า','ก้า','ก๊า','ก๋า'],high:['ขา','ข่า','ข้า'],low:['คา','ค่า','ค้า']};if(type==='live'){t=({mid:['mid','low','falling','high','rising'],high:['rising','low','falling'],low:['mid','falling','high']})[group][mark];toneWord=example[group][mark]||'';}else if(mark===0){t=group==='low'?(type==='short'?'high':'falling'):'low';toneWord=({mid:{short:'จะ',long:'จีบ'},high:{short:'สะ',long:'ขาด'},low:{short:'คะ',long:'มาก'}})[group][type];}
if(!t){d.append(el('p','이 조합은 첫걸음 규칙표에서 다루지 않습니다. 성조 표시가 붙은 끊기는 소리와 특별한 글자 조합은 나중에 배워요.'));$('tone-audio').disabled=true;return;}d.append(th('p',toneWord,'script-big'),el('p',classes[group]+' → '+toneNames[t]+' 성조'),toneCurve(t),el('p','성조 그림은 소리의 높낮이 변화를 보여 주는 예시입니다. 실제 목소리를 측정한 것은 아니에요.','notice'));$('tone-audio').disabled=false;}
// Local school-letter geometry, CC BY 4.0. No third-party runtime dependency.
const strokeNS='http://www.w3.org/2000/svg';
let strokeData=null,strokeFrame=0,strokePlaying=false,strokeLetter=null,strokeParts=[];
const strokeSVG=$('stroke-guide'),strokeButton=$('stroke-play'),strokeStatus=$('stroke-status');
function svgNode(tag,attrs){const e=document.createElementNS(strokeNS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;}
function stopStrokeDemo(){
 cancelAnimationFrame(strokeFrame);strokeFrame=0;strokePlaying=false;
 for(const p of strokeParts)p.ink.setAttribute('stroke-dashoffset','1');
 strokeButton.textContent='▶ 쓰는 순서 보기';strokeButton.setAttribute('aria-pressed','false');
}
function renderStrokeGuide(){
 if(strokeLetter===selected.char&&strokeData)return;
 stopStrokeDemo();strokeLetter=selected.char;strokeParts=[];
 strokeSVG.replaceChildren();const g=strokeData?.glyphs?.[selected.char];
 strokeButton.disabled=!g;
 strokeSVG.closest('.trace-box').classList.toggle('has-strokes',!!g);
 if(!g){strokeSVG.setAttribute('hidden','');return;}
 const {minX,minY,maxX,maxY}=g.bbox;
 const side=Math.max(maxX-minX,maxY-minY)+.9;
 strokeSVG.setAttribute('viewBox',[(minX+maxX-side)/2,(minY+maxY-side)/2,side,side].join(' '));
 const base=svgNode('g',{class:'stroke-base'}),ink=svgNode('g',{class:'stroke-ink'});
 const lifts=new Set(g.penStrokes.map(p=>p[0]-1));
 g.paths.forEach((d,i)=>{
  base.append(svgNode('path',{d}));
  const p=svgNode('path',{d,pathLength:1,'stroke-dasharray':'1','stroke-dashoffset':'1'});
  ink.append(p);strokeParts.push({ink:p,lift:lifts.has(i)});
 });
 strokeSVG.append(base,ink);strokeSVG.toggleAttribute('hidden',!guideVisible);
 strokeStatus.textContent='쓰는 순서 본보기 · '+g.penStrokes.length+'회 펜을 대어 쓰기';
}
async function loadStrokeGuide(){
 try{
  const r=await fetch('data/thai-stroke-reference.json');if(!r.ok)throw Error('data unavailable');
  const data=await r.json();
  if(data.format!=='hmbr.thai-stroke-reference.v1'||!letters.every(l=>Array.isArray(data.glyphs?.[l.char]?.paths)&&data.glyphs[l.char].paths.length))throw Error('incomplete');
  strokeData=data;strokeLetter=null;renderStrokeGuide();
 }catch{strokeStatus.textContent='쓰는 순서 자료를 불러오지 못했습니다. 글꼴 본보기로 연습할 수 있습니다.';}
}
function playStrokeDemo(){
 if(strokePlaying){stopStrokeDemo();return;}
 if(!strokeParts.length)return;
 if(!guideVisible)$('trace-toggle').click();
 stopStrokeDemo();strokePlaying=true;strokeButton.textContent='■ 쓰는 순서 중지';strokeButton.setAttribute('aria-pressed','true');
 let total=0;
 const schedule=strokeParts.map((p,i)=>{if(i&&p.lift)total+=300;const start=total;const duration=Math.max(100,p.ink.getTotalLength()*190);total+=duration;return {...p,start,duration};});
 let startTime=null;
 function tick(now){
  if(!strokePlaying)return;
  if(startTime===null)startTime=now;const elapsed=now-startTime;
  for(const p of schedule)p.ink.setAttribute('stroke-dashoffset',String(1-Math.max(0,Math.min(1,(elapsed-p.start)/p.duration))));
  if(elapsed<total){strokeFrame=requestAnimationFrame(tick);return;}
  strokePlaying=false;strokeFrame=0;strokeButton.textContent='▶ 쓰는 순서 다시 보기';strokeButton.setAttribute('aria-pressed','false');
 }
 strokeFrame=requestAnimationFrame(tick);
}
strokeButton.addEventListener('click',playStrokeDemo);
window.addEventListener('pagehide',stopStrokeDemo);

const canvas=$('trace-pad'),ctx=canvas.getContext('2d');let pointer=null;
function clearTrace(){ctx.clearRect(0,0,canvas.width,canvas.height);pointer=null;}
function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];}
canvas.addEventListener('pointerdown',e=>{if(pointer!==null||e.button!==0)return;e.preventDefault();pointer=e.pointerId;canvas.setPointerCapture(pointer);ctx.strokeStyle='#193f33';ctx.fillStyle='#193f33';ctx.lineWidth=8;ctx.lineCap='round';ctx.lineJoin='round';const [x,y]=point(e);ctx.beginPath();ctx.arc(x,y,4,0,2*Math.PI);ctx.fill();ctx.beginPath();ctx.moveTo(x,y);});
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;ctx.lineTo(...point(e));ctx.stroke();});for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(e.pointerId===pointer)pointer=null;});
$('trace-clear').addEventListener('click',clearTrace);$('trace-toggle').addEventListener('click',()=>{guideVisible=!guideVisible;$('trace-guide').hidden=!guideVisible;strokeSVG.toggleAttribute('hidden',!guideVisible||!strokeData);stopStrokeDemo();$('trace-toggle').setAttribute('aria-pressed',String(guideVisible));$('trace-toggle').textContent=guideVisible?'본보기 가리기':'본보기 보기';});
$('class-filter').addEventListener('change',()=>{stopAudio();const f=$('class-filter').value;if(f!=='all'&&selected.group!==f){selected=letters.find(l=>l.group===f);showLetter();clearTrace();}renderLetters();});
$('letter-known').addEventListener('click',()=>{known.has(selected.char)?known.delete(selected.char):known.add(selected.char);save();renderLetters();showLetter();});
$('letter-audio').addEventListener('click',()=>speak($('letter-audio'),selected.char+' '+selected.word));
$('vowel-audio').addEventListener('click',()=>speak($('vowel-audio'),combinedWord));
$('tone-audio').addEventListener('click',()=>speak($('tone-audio'),toneWord));
for(const id of ['tone-class','tone-type','tone-mark'])$(id).addEventListener('change',()=>{stopAudio();renderTone();});
for(const [word,ko,ipa] of words){
 const d=el('details',null,'reading-card');
 const summary=el('summary'),original=th('span',word,'reading-word'),meaning=el('span',ko,'reading-meaning');
 summary.append(original,meaning);
 const body=el('div',null,'reading-body'),sound=el('div',null,'reading-sound');
 showSound(sound,ipa);
 const phonetic=sound.querySelector('.ipa'),hmbr=sound.querySelector('.tone-row');
 const pronunciation=el('div',null,'reading-ipa');
 pronunciation.append(phonetic);
 const action=el('div',null,'reading-action');action.append(hmbr);
 const b=el('button','▶ 듣기');b.type='button';b.addEventListener('click',()=>speak(b,word));action.append(b);
 body.append(pronunciation,action);d.append(summary,body);
 d.addEventListener('toggle',()=>{
  if(!d.open&&activeAudio&&d.contains(activeAudio))stopAudio();
 });
 $('reading-cards').append(d);
}
window.addEventListener('pagehide',stopAudio);renderLetters();showLetter();renderVowels();renderTone();loadStrokeGuide();
// CSS determines the layout; this button only controls narrow-screen disclosure.
const writingToggle=$('writing-toggle');
function setWritingOpen(open){writingToggle.setAttribute('aria-expanded',String(open));}
function openWritingFromLink(){setWritingOpen(true);}
writingToggle.addEventListener('click',()=>setWritingOpen(writingToggle.getAttribute('aria-expanded')!=='true'));
document.querySelector('.script-nav a[href="#writing"]').addEventListener('click',openWritingFromLink);
window.addEventListener('hashchange',()=>{if(location.hash==='#writing')openWritingFromLink();});
if(location.hash==='#writing'){openWritingFromLink();requestAnimationFrame(()=>$('writing').scrollIntoView());}

// Dot v0.1.0: curated examples only. Keep encoded spelling and source notes intact.
async function initCurated(){
 const host=$('thai-writing-lab'),q=k=>host.querySelector('[data-tw="'+k+'"]');
 const status=q('status');
 try{
  const res=await fetch('data/thai-composition-lab-v010.json');if(!res.ok)throw Error('data');
  const data=await res.json();const rows=data.stages.flatMap(s=>s.lessons);
  if(data.schema!=='barumi.thai-composition.v0.1'||rows.length!==31||rows.reduce((n,l)=>n+l.examples.length,0)!==44)throw Error('inventory');
  const pattern=q('pattern'),example=q('example');
  for(const stage of data.stages){const group=el('optgroup');group.label=stage.title;for(const l of stage.lessons){const o=th('option',l.pattern+' · '+l.title);o.value=l.id;group.append(o);}pattern.append(group);}
  const clear=attachLabPad(q('pad'),q('guide'),q('clear'),q('hide'));
  const positions={before:'앞',base:'가운데 자음',above:'위',below:'아래',after:'뒤','stacked-mark':'성조 표시',coda:'끝소리'};
  const order=['before','base','below','above','stacked-mark','after','coda'];
  let lesson=rows[0];
  function options(){example.replaceChildren(...lesson.examples.map((e,i)=>{const o=th('option',e.text);o.value=String(i);return o;}));example.value='0';}
  function render(){
   const e=lesson.examples[Number(example.value)];if(!e)return;
   for(const k of ['form','guide','looped','loopless'])q(k).textContent=e.text;
   q('gloss').textContent=e.gloss||e.meaning||'';q('mapping').textContent=e.note||lesson.note;
   q('codepoints').textContent=e.codepoints.join(' ');
   q('parts').replaceChildren(...[...e.parts].sort((a,b)=>order.indexOf(a.position)-order.indexOf(b.position)).map(p=>{const li=el('li');li.append(th('b',p.displayText||p.text),el('span',positions[p.position]||p.position));return li;}));
   const sounds=thaiSyllables(e.ipa);const hmbr=q('hmbr');hmbr.replaceChildren();
   for(const x of sounds){if(x.unresolved){hmbr.append(el('span','발음 표기 확인 중'));continue;}hmbr.append(schoolReading(x.runs,modernTravel(x)));const tone=x.tone||'mid';const t=el('div',null,'lab-tone');t.append(toneCurve(tone),el('span',toneNames[tone]+' 성조'));hmbr.append(t);}
   q('ipa').textContent=e.ipa;
   q('sources').replaceChildren(...lesson.sources.map(src=>{const a=el('a',src.title);a.href=src.url;const li=el('li');li.append(a);return li;}));clear();
  }
  pattern.addEventListener('change',()=>{stopAudio();lesson=rows.find(x=>x.id===pattern.value);options();render();});
  example.addEventListener('change',()=>{stopAudio();render();});
  q('audio').addEventListener('click',()=>speak(q('audio'),lesson.examples[Number(example.value)].text));
  options();render();status.textContent='31개 패턴 · 예시 낱말 44개';
 }catch(e){status.textContent='예시 자료를 불러오지 못했습니다.';console.error(e);}
}
initCurated();

// Overview: render the same segmental HMBR values using the existing engine.
for(const host of document.querySelectorAll('[data-overview-ipa]'))host.replaceChildren(soundGlyph(host.dataset.overviewIpa));
