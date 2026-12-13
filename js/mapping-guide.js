import {easyInstruction} from './thai-sound-help.js';
import {CONSONANTS,VOWELS} from './registry.js';
import {HAERYE,ARTICULATION_SOURCE} from './articulation-data.js';
import {isolatedJamoDisplay} from './display.js';
import {THAI_ONSETS,THAI_VOWELS,THAI_CODAS,THAI_INDEPENDENT_CODAS} from './thai-display.js?v=3';
const chr=c=>String.fromCodePoint(parseInt(c,16));
const shape=c=>isolatedJamoDisplay(c);
const code=c=>shape(chr(c));
// Thai orthography reference: https://en.wikipedia.org/wiki/Thai_script
// Common vowel patterns: https://thaihabit.com/learn/thai-vowels-chart
const THAI_ONSET_SCRIPT={p:'ป','pʰ':'ผ พ ภ',b:'บ',t:'ฏ ต','tʰ':'ฐ ฑ ฒ ถ ท ธ',d:'ฎ ด',k:'ก','kʰ':'ข ค ฆ (ฃ ฅ)', 'tɕ':'จ','tɕʰ':'ฉ ช ฌ',f:'ฝ ฟ',s:'ซ ศ ษ ส',h:'ห ฮ',m:'ม',n:'ณ น','ŋ':'ง',l:'ล ฬ',r:'ร',j:'ญ ย',w:'ว','ʔ':'อ (모음 받침자)'};
const THAI_CODA_SCRIPT={p:'บ ป พ ฟ ภ',t:'จ ช ซ ฌ ฎ ฏ ฐ ฑ ฒ ด ต ถ ท ธ ศ ษ ส',k:'ก ข ค ฆ',m:'ม',n:'ณ น ญ ร ล ฬ','ŋ':'ง',j:'ย',w:'ว','ʔ':'독립 문자 없음 (짧은 열린 음절)'};
const THAI_VOWEL_SCRIPT={i:'◌ิ','iː':'◌ี',e:'เ◌ะ','eː':'เ◌','ɛ':'แ◌ะ','ɛː':'แ◌','ɯ':'◌ึ','ɯː':'◌ือ','ɤ':'เ◌อะ','ɤː':'เ◌อ',a:'◌ะ','aː':'◌า',u:'◌ุ','uː':'◌ู',o:'โ◌ะ','oː':'โ◌','ɔ':'เ◌าะ','ɔː':'◌อ','ə':'독립 표기 없음 (약화음)'};

function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function table(title,rows,thai=false){
 const box=el('section',null,'mapping-block');box.append(el('h3',title));
 const t=el('table',null,thai?'mapping-table mapping-table-thai':'mapping-table');t.setAttribute('aria-label',title);
 const h=el('thead'),hr=el('tr');for(const label of (thai?['태국 문자','IPA','훈민바름 시안']:['IPA','정본'])){const th=el('th',label);th.scope='col';hr.append(th);}h.append(hr);t.append(h);
 const body=el('tbody');
 for(const [ipa,glyphs,script] of rows){const row=el('tr'),p=el('th',ipa,'mapping-ipa');p.scope='row';const g=el('td',null,'mapping-glyph');
  for(const item of glyphs){g.append(el('span',item,'mapping-char'));}if(thai){const th=el('td',script,'mapping-thai-script');th.lang='th';row.append(th);}row.append(p,g);body.append(row);}
 t.append(body);box.append(t);return box;
}
function notes(title,rows){
 const box=el('section',null,'mapping-notes');box.append(el('h3',title));
 for(const [ipa,glyph,description,extra,script] of rows){const d=el('details',null,'mapping-note'),s=el('summary');if(script){const th=el('span',script,'mapping-thai-script');s.append(th);}s.append(el('span',ipa,'mapping-ipa'),el('span',glyph,'mapping-glyph'));d.append(s,el('p',description));if(extra)d.append(el('p',extra,'mapping-practice'));box.append(d);}return box;
}
const commonOrder=['p','b','t','d','k','ɡ','tʃ','dʒ','f','v','θ','ð','s','z','ʃ','ʒ','h','m','n','ŋ','l','ɹ','j','w'];
const consonants=commonOrder.map(p=>[p,[p==='s'?'ㅅ · ㅆ':code(CONSONANTS[p].onset??CONSONANTS[p].coda)]]);
consonants.splice(1,0,['[p]',['ㅃ']]);consonants.splice(4,0,['[t]',['ㄸ']]);consonants.splice(7,0,['[k]',['ㄲ']]);consonants.push(['t+s',['ㅊ']]);
const rp=['ɪ','iː','ɛ','æ','ʊ','uː','ə','ʌ','ɒ','ɔː','ɑː','ɜː','ɛː','eɪ','aɪ','ɔɪ','aʊ','əʊ','ɪə','ʊə'];
const ga=['ɪ','i','iː','ɛ','æ','ʊ','u','uː','ə','ʌ','ɑ','ɔ','eɪ','aɪ','ɔɪ','aʊ','oʊ'];
const vowelRows=keys=>keys.map(p=>[p,VOWELS[p].codes.map(code)]);
const englishNotes=Object.entries(HAERYE).map(([p,n])=>{
 let glyph=consonants.find(r=>r[0]===p)?.[1].join(' ')??(VOWELS[p]?.codes.map(code).join(' ')??'');
 return [n.source_ipa,glyph,n.haerye,n.practice];
});
const thNotes={
 p:'두 입술을 맞대어 숨길을 막았다가 거센 숨을 더하지 않고 여는 소리라. 목청을 울리지 아니한다.',
 'pʰ':'두 입술을 맞대었다가 열며 거센 숨을 내보내는 소리라.',
 b:'두 입술을 맞대었다가 열되 목청을 울리는 소리라. 무성 파열음과 울림으로 구별한다.',
 t:'혀끝이나 혀날로 윗잇몸 부근을 막았다가 거센 숨을 더하지 않고 여는 소리라.',
 'tʰ':'혀끝이나 혀날로 윗잇몸 부근을 막았다가 거센 숨과 함께 여는 소리라.',
 d:'혀끝이나 혀날로 윗잇몸 부근을 막았다가 열되 목청을 울리는 소리라.',
 k:'혀 뒤를 여린입천장에 붙였다가 거센 숨을 더하지 않고 떼는 소리라.',
 'kʰ':'혀 뒤를 여린입천장에 붙였다가 거센 숨과 함께 떼는 소리라.',
 'tɕ':'혀날과 혀 앞을 윗잇몸 뒤와 센입천장 앞에 가까이 두어 막았다가 마찰로 풀되 거센 숨을 더하지 아니하는 소리라.',
 'tɕʰ':'막음과 마찰의 자리는 앞 소리와 같되 거센 숨을 더하여 내는 소리라.',
 f:HAERYE.f.haerye,s:HAERYE.s.haerye.split(' 하나의')[0],h:HAERYE.h.haerye,m:HAERYE.m.haerye,n:HAERYE.n.haerye,ŋ:HAERYE.ŋ.haerye,l:HAERYE.l.haerye,
 r:'혀끝을 윗잇몸 가까이에 두고 숨길을 지나는 혀끝을 떨거나 짧게 튕겨 내는 소리라.',
 j:'혀 앞을 센입천장 가까이 올려 좁은 길로 울림을 내며 모음과 이어지는 소리라. 종성에서는 그 자리로 움직여 마친다.',
 w:'입술을 둥글리고 혀 뒤를 올려 울림을 내며 모음과 이어지는 소리라. 종성에서는 그 자리로 움직여 마친다.',
 'ʔ':'목청을 잠시 닫아 숨길을 막는 소리라. 초성에서는 닫힘을 풀어 모음을 내고 종성에서는 모음의 끝을 끊는다.'
};
const tvNotes={i:'혀 앞을 높이 올리고 입술을 펴서 내는 소리라.',e:'혀 앞을 중간보다 높게 두고 입술을 펴서 내는 소리라.',ɛ:'혀 앞을 중간보다 낮게 두고 입술을 펴서 내는 소리라.',ɯ:'혀 뒤쪽을 높이 올리되 입술을 둥글리지 않는 소리라.',ɤ:'혀 뒤쪽을 중간 높이에 두되 입술을 둥글리지 않는 소리라.',a:'혀를 낮추고 입을 넓게 열어 내는 소리라.',u:'혀 뒤를 높이 올리고 입술을 둥글려 내는 소리라.',o:'혀 뒤를 중간보다 높게 두고 입술을 둥글려 내는 소리라.',ɔ:'혀 뒤를 중간보다 낮게 두고 입술을 둥글려 내는 소리라.',ə:'혀를 입 가운데에 두고 입술에 힘을 빼어 내는 소리라.'};
function thaiMap(root){
 const learner=document.body.classList.contains('travel-simple');
 const grid=el('div',null,'mapping-grid');
 grid.append(table('자음 · 초성',Object.entries(THAI_ONSETS).map(([p,c])=>[p,[shape(c)],THAI_ONSET_SCRIPT[p]]),true),table('자음 · 종성',Object.entries({...THAI_CODAS,...THAI_INDEPENDENT_CODAS}).map(([p,c])=>[p,[shape(c)],THAI_CODA_SCRIPT[p]]),true),table('모음 · 단음과 장음',Object.entries(THAI_VOWELS).flatMap(([p,c])=>[[p,[shape(c)],THAI_VOWEL_SCRIPT[p]],...(p==='ə'?[]:[[p+'ː',[shape(c),shape(c)],THAI_VOWEL_SCRIPT[p+'ː']]])]),true));root.append(grid);
 root.append(el('p','태국 문자 열은 대표적인 철자 대응을 보여 준다. ◌는 자음이 들어갈 자리이며, 모음은 종성이 없는 대표 표기형이다. 종성이 붙으면 철자가 달라질 수 있다. 괄호 속 ฃ, ฅ는 현재 거의 쓰이지 않는 글자이다. 초성 อ는 모음의 자리글자이며 종성 성문폐쇄음은 독립 자음자로 적지 않는다. 성조는 자음 등급·음절 구조·성조 부호에 따라 결정된다.','mapping-caption'));
 root.append(el('p','장모음은 같은 모음 요소를 거듭 적고, 복모음은 소리의 이동 순서대로 잇는다. /j/, /w/, /ʔ/의 종성은 독립 표시형(75%)이며 /ʔ/는 태국어 실험용 신규 배당이다. 태국어 표기는 정본이 아니다.','mapping-caption'));
 const tones=el('div',null,'mapping-tones');const ns='http://www.w3.org/2000/svg';
 for(const [label,d] of [['중평','M3 16 L47 17'],['저','M3 23 Q25 26 47 28'],['하강','M3 12 Q21 3 29 16 T47 29'],['고','M3 15 Q30 15 47 5'],['상승','M3 24 Q20 33 30 19 T47 5']]){const cell=el('div',null,'mapping-tone'),svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 50 34');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);cell.append(svg,el('span',label));tones.append(cell);}root.append(el('h3','다섯 성조'),tones,el('p','성조 곡선은 어휘 성조의 범주를 나타낸 도식이며 실측 음높이가 아니다.','mapping-caption'));
 root.append(notes(learner?'자음 소리내기':'자음 조음법 · 훈민정음식 해설',Object.entries(THAI_ONSETS).map(([p,c])=>['/'+p+'/',shape(c),learner?easyInstruction(p,'첫소리'):thNotes[p],null,THAI_ONSET_SCRIPT[p]])),notes(learner?'모음 소리내기':'모음 조음법 · 훈민정음식 해설',Object.entries(THAI_VOWELS).map(([p,c])=>['/'+p+'/',shape(c),learner?easyInstruction(p,'모음'):tvNotes[p],null,[THAI_VOWEL_SCRIPT[p],THAI_VOWEL_SCRIPT[p+'ː']].filter(Boolean).join(' · ')])));
 root.append(el('p','태국어 해설: 2026.12.12 신규 실험안. 파열 종성은 일반적으로 터뜨리지 않고 마친다. 표준 태국어 조음 자료: Tingsabadh & Abramson (1993).','mapping-caption'));
 const a=el('a','음성학 참고 자료');a.href='https://doi.org/10.1017/S0025100300004746';root.append(a);
 const orth=el('p',null,'mapping-caption'),con=el('a','태국 문자 · 자음 대응'),vow=el('a','태국 문자 · 모음 표기');con.href='https://en.wikipedia.org/wiki/Thai_script';vow.href='https://thaihabit.com/learn/thai-vowels-chart';orth.append('철자 참고: ',con,' · ',vow);root.append(orth);
}
function englishMap(root){
 const grid=el('div',null,'mapping-grid');grid.append(table('영어 자음 · RP / GA 공통',consonants),table('영국 영어 · RP 모음',vowelRows(rp)),table('미국 영어 · GA 모음',[...vowelRows(ga),['ɚ',[code('119E'),code(CONSONANTS['ɹ'].coda)]]]));root.append(grid);
 root.append(el('p','대조표는 제2본의 표기와 현재 영어 registry를 바탕으로 구성했다. 자음의 초성·종성 위치형 및 크기 규칙은 별도로 적용한다. [p], [t], [k]는 무기 파열음의 좁은 표기이다. GA /ɚ/는 현재 엔진에서 /ə/와 /ɹ/의 연쇄로 처리한다. 강세 있는 /ɝ/ 및 일부 좁은 발음의 직접 대응은 미결이므로 정본 표에 임의로 배당하지 않았다.','mapping-caption'));
 root.append(notes('조음방법의 훈민정음식 해설',englishNotes.filter(r=>r[0]&&!r[0].includes('ɫ')&&!r[0].includes('ɾ'))),notes('주요 좁은 발음 · 조음 해설',englishNotes.filter(r=>r[0].includes('ɫ')||r[0].includes('ɾ'))));
 const p=el('p',null,'mapping-caption'),a=el('a',ARTICULATION_SOURCE.title);a.href=ARTICULATION_SOURCE.path;p.append('조음 해례 출처: ',a,' · 39–53쪽.');root.append(p);
}
for(const root of document.querySelectorAll('[data-mapping-guide]')){if(root.dataset.mappingGuide==='thai')thaiMap(root);else englishMap(root);}
if(location.hash==='#thai-mapping'){const target=document.getElementById('thai-mapping');if(target)target.open=true;}
