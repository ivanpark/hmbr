import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {vietnameseSyllable as one, vietnameseLine as line} from '../js/vietnamese-display.js';
import {syllables, toneOf, TONES} from '../js/vietnamese-tone-v01.js';

const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
const {cards} = JSON.parse(read('data/phuquoc-lesson-v01.json'));
const show = word => one(word).runs.map(run => run.text).join('');
const question = 'Dạ còn mấy phút nữa vậy chị?';

test('the seven syllables own their spelling, tone and HMBR runs',()=>{
  const parts = line(question);
  assert.deepEqual(parts.map(p=>p.tone),['nang','huyen','sac','checkedSac','nga','nang','nang']);
  assert.notEqual(TONES[parts[2].tone].path,TONES[parts[3].tone].path);
  assert.deepEqual(parts.map(p=>p.segments),['jaː','kɔŋ','mɤj','fuk','nɯə','jɤj','ci']);
  assert.equal(show('phút'),'\u114b\u116e\u11bf');
  assert.deepEqual(one('nữa').runs,[
    {text:'느',role:'core',scale:1},
    {text:'ᄋᆞ',role:'nucleus',scale:.5},
  ]);
  assert.deepEqual(line('Em ơi, tư vấn giúp chị nhé.').map(p=>p.tone),
    ['ngang','ngang','ngang','sac','checkedSac','nang','sac']);
  assert.equal(show('giúp'),'\u1159\u116e\u11c1');
  assert.equal(show('nhé'),'\u1114\u1162');
});

test('all 117 lesson cards convert directly from Vietnamese, including NFD',()=>{
  assert.equal(cards.length,117);
  for(const {id,vi} of cards){
    const parts=line(vi);
    assert.equal(parts.length,syllables(vi).length,id);
    assert.ok(parts.length,id);
    for(const p of parts){
      const label=id+' '+p.word;
      assert.equal(p.unresolved,false,label);
      assert.equal(p.tone,toneOf(p.word),label);
      assert.equal(p.runs.filter(r=>r.role==='core').length,1,label);
      assert.ok(p.runs.every(r=>/^[가-힣ㄱ-ㆎᄀ-ᇿꥠ-꥿]+$/u.test(r.text)),label);
      const again=one(p.word.toUpperCase().normalize('NFD'));
      assert.equal(again.tone,p.tone,label);
      assert.deepEqual(again.runs,p.runs,label);
    }
  }
});

test('each retroflex is one leading jamo, and x is separate',()=>{
  assert.equal(show('sao').codePointAt(0),0xa96c);
  assert.equal(show('rẻ').codePointAt(0),0x1130);
  assert.equal(show('xin'),'신');
  assert.equal(one('sao').runs[0].text.length,2);
  assert.equal(one('rẻ').runs[0].text.length,2);
});

test('syllable parsing respects vowel letters, length, glides and contextual codas',()=>{
  for(const [word,expected] of Object.entries({
    'ma':'maː','mẹ':'mɛ','mũ':'mu','mắt':'mak','mát':'maːk','mệt':'met',
    'nghỉ':'ŋi','nhà':'ɲaː','thẻ':'tʰɛ','chợ':'cɤː','trả':'ʈaː','khách':'xat',
    'quán':'kwaːŋ','quốc':'kwok','khoảng':'xwaːŋ','giá':'jaː','gì':'ji','giếng':'jiəŋ',
    'giữa':'jɯə','người':'ŋɯəj','nước':'nɯək','mua':'muə','nhiều':'ɲiəw',
    'tuổi':'tuəj','muốn':'muəŋ','đi':'ɗi','bạn':'ɓaːŋ','tính':'tin','tiền':'tiəŋ',
    'chào':'caːw','hôm':'hom','bơi':'ɓɤːj','đây':'ɗɤj','về':'je','tuyệt':'twiək',
  })) assert.equal(one(word).segments,expected,word);
  assert.deepEqual(one('mấy').runs.at(-1),{text:'ᅙ',role:'coda',scale:.75});
  assert.deepEqual(one('chào').runs.at(-1),{text:'ᅇ',role:'coda',scale:.75});
  assert.equal(show('ma'),'마아');
  assert.equal(show('mẹ'),'매');
  assert.equal(show('mũ'),'무');
});

test('unknown tokens stay in their positions without invented readings or tones',()=>{
  const parts=line('Phở, XYZ! mát');
  assert.equal(parts.length,3);
  assert.deepEqual(parts[1],{word:'XYZ',tone:null,runs:[],unresolved:true});
  assert.equal(parts[2].tone,'checkedSac');
  for(const word of ['abc','th','phut','a\u0303\u0301','hello','외국어','aoi','www']){
    assert.equal(one(word).unresolved,true,word);
  }
});

test('the card and both guides use the same provisional mappings and no legacy labels',()=>{
  for(const page of ['phuquoc-travel.html','phuquoc.html','vietnamese-mapping-lab.html']){
    const html=read(page);
    assert.doesNotMatch(html,/회화 카드에는 적용하지|한글 근사 표기|쉬운 근사 표기/);
    for(const [sound,jamo] of [['ʂ','ꥬ'],['ʐ','ᄰ'],['f','ᅋ'],['ɯə','ᅳᆞ'],['ɲ','ᄔ'],['j','ᅙ']]){
      assert.ok(html.includes('class="mapping-ipa">'+sound+'</th><td><span class="mapping-glyph" data-jamo="'+jamo+'"'),page+' '+sound);
    }
  }
});
