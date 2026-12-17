import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {modernEnglish,modernTravel,thaiLetter} from '../js/modern-hangul.js';
import {vietnameseLine} from '../js/vietnamese-display.js';
import {thaiSyllables,THAI_ONSETS,THAI_CODAS,THAI_INDEPENDENT_CODAS} from '../js/thai-display.js';
import {convertWord} from '../js/engine.js';
import {createConnectedModel,evaluateConnected} from '../js/connected.js';
import {composeConnectedDisplay} from '../js/connected-composition.js';

const data=path=>JSON.parse(readFileSync(new URL('../data/'+path+'.json',import.meta.url),'utf8'));
const modern=/^[가-힣]+$/u;
const asWord=blocks=>blocks.map((b,i)=>modernEnglish(b,blocks[i+1])).join('');
const eng=(ipa,accent='rp')=>asWord(convertWord(ipa,{accent}).display.blocks);
const checkPart=p=>{
  const before=JSON.stringify(p);
  assert.match(modernTravel(p),modern,p.word||p.ipa);
  assert.equal(JSON.stringify(p),before);
};

test('Vietnamese display keeps each tone attached to one source syllable',()=>{
  const question='Dạ còn mấy phút nữa vậy chị?';
  const parts=vietnameseLine(question);
  assert.deepEqual(parts.map(modernTravel),['야','꽁','머이','푹','느어','여이','찌']);
  assert.deepEqual(parts.map(p=>p.tone),['nang','huyen','sac','checkedSac','nga','nang','nang']);
  assert.deepEqual(vietnameseLine(question.normalize('NFD')).map(modernTravel),parts.map(modernTravel));
  assert.deepEqual(vietnameseLine('Xin chào').map(modernTravel),['신','짜오']);
  assert.deepEqual(vietnameseLine('phút XYZ nữa').map(modernTravel),['푹','','느어']);
  assert.equal(vietnameseLine('sản rồi')[0].runs[0].text.codePointAt(0),0xa96c);
  assert.equal(vietnameseLine('sản rồi')[1].runs[0].text.codePointAt(0),0x1130);
  const {cards}=data('phuquoc-lesson-v01');
  for(const {vi} of cards)vietnameseLine(vi).forEach(checkPart);
});
test('Thai questions, responses, follow-ups, vocabulary and reading lessons use only modern Hangul',()=>{
  const {essential,cheeky,vocab}=data('chiangmai-lesson');
  assert.deepEqual(thaiSyllables(essential[0].ipa).map(modernTravel),['빠이','도이','수','텝','마이','카']);
  for(const x of [...essential,...cheeky,...vocab]){
    for(const k of ['ipa','response_ipa','follow_ipa'])thaiSyllables(x[k]).forEach(checkPart);
  }
  for(const stage of data('thai-composition-lab-v010').stages)
    for(const {examples} of stage.lessons)for(const e of examples)thaiSyllables(e.ipa).forEach(checkPart);
  const unmarked=thaiSyllables('kaː')[0];
  assert.equal(modernTravel(unmarked),'까');
  assert.equal(unmarked.tone,null);
  assert.equal(modernTravel(thaiSyllables('abc')[0]),'');
});
test('Thai initial and final hints use modern jamo or a readable Korean clue',()=>{
  for(const [table,final] of [[THAI_ONSETS,false],[THAI_CODAS,true],[THAI_INDEPENDENT_CODAS,true]])
    for(const phone of Object.keys(table))assert.match(thaiLetter(phone,final),/^[ㄱ-ㅎ가-힣]+$/u,phone);
});
test('English uses original IPA blocks and leaves every source record intact',()=>{
  for(const [ipa,reading] of Object.entries({
    'buːst':'부스트','kleɪm':'클레임','pleɪ':'플레이','pɹeɪ':'프레이','pliːz':'플리즈',
    'kæts':'캣츠','hɛˈləʊ':'헬로우','fɪʃ':'피시','kætʃ':'캐치','pɪk':'픽','aʊt':'아웃'
  }))assert.equal(eng(ipa),reading,ipa);
  assert.equal(eng('wɛɹ','ga'),'웨어');
  assert.match(eng('sjwiː','rp'),modern);
  assert.equal(modernEnglish({ipa:'???'}),'');
  const check=(ipa,accent)=>{
    const r=convertWord(ipa,{accent}),before=JSON.stringify(r);
    assert.equal(r.availability.visual_display,'available',ipa);
    r.display.blocks.forEach(b=>assert.match(modernEnglish(b),modern,b.ipa));
    assert.equal(JSON.stringify(r),before);
  };
  for(const phrase of data('pilot-tourist-en-20261211').phrases)for(const {ipa} of phrase.words)check(ipa,'ga');
  for(const ipa of Object.values(data('dict-aus')))check(ipa,'aus');
  for(const [accent,items] of Object.entries(data('examples')))for(const {ipa} of Object.values(items))check(ipa,accent);
});
test('the selected weak form and actual transferred coda drive the modern connected reading',()=>{
  const words=[['can','kæn'],['I','aɪ']];
  const records=words.map(([spelling,ipa])=>convertWord(ipa,{spelling,accent:'ga'}));
  const before=JSON.stringify(records);
  const model=createConnectedModel(records,{accent:'ga'});
  const read=choices=>composeConnectedDisplay(evaluateConnected(model,{},choices)).words.map(w=>asWord(w.blocks));
  assert.deepEqual(read([]),['캔','아이']);
  assert.deepEqual(read(['link:0']),['캐','나이']);
  assert.deepEqual(read(['link:0','weak:0']),['커','나이']);
  assert.equal(JSON.stringify(records),before);
});
