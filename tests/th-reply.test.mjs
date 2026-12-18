import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {oneReply} from '../js/vi-reply-mic.js';
import {createInterpreter} from '../js/vi-reply-translation.js';
import {thaiReplies,checkMeaning,quickMeaning} from '../js/th-replies.js';
import {thaiSyllables} from '../js/thai-display.js';
import {modernTravel} from '../js/modern-hangul.js';

const lesson=JSON.parse(readFileSync(new URL('../data/chiangmai-lesson.json',import.meta.url)));
const answers=thaiReplies(lesson);
const translator=createInterpreter('th',answers);

test('Thai microphone uses one confirmed th-TH utterance and Thai-specific errors',()=>{
  let mic;
  class Recognition {
    start(){mic=this;this.onstart();}
    abort(){this.aborted=true;}
  }
  const results=[];
  const listen=()=>oneReply(Recognition,{locale:'th-TH',onStart(){},onStopping(){},
    onError:e=>results.push(e),onText:t=>results.push(t)});
  listen();
  assert.deepEqual([mic.lang,mic.continuous,mic.interimResults,mic.maxAlternatives],['th-TH',false,false,1]);
  const callback=mic.onresult;
  callback({results:[{isFinal:false,0:{transcript:'ไป'}}]});
  assert.deepEqual(results,[]);
  callback({results:[{isFinal:true,0:{transcript:'ไม่ไปค่ะ'}}]});
  callback({results:[{isFinal:true,0:{transcript:'ไปค่ะ'}}]});
  assert.deepEqual(results,['ไม่ไปค่ะ']);
  assert.ok(mic.aborted);
  listen();
  mic.onerror({error:'language-not-supported'});
  assert.match(results[1],/태국어/);
});

test('Thai reference answers keep the lesson wording and pronunciation',()=>{
  for(const item of [...lesson.essential,...lesson.cheeky]){
    assert.equal(answers.quickMeaning(item.response_th),item.response_ko,item.id);
    assert.equal(answers.pronunciation(item.response_th),item.response_ipa,item.id);
  }
  const example=thaiSyllables(answers.pronunciation('ไปค่ะ ขึ้นได้เลยค่ะ'));
  assert.deepEqual(example.map(s=>s.tone),['mid','falling','falling','falling','mid','falling']);
  assert.ok(example.every(s=>!s.unresolved && modernTravel(s)));
  assert.equal(answers.pronunciation('ไม่ทราบชื่อโรงแรม'),null);
});

test('Thai prices, times, group size and directions work before preparing translation',async()=>{
  for(const [text,ko] of [
    ['คนละร้อยห้าสิบบาทค่ะ','1인당 150바트입니다.'],
    ['๑๕๐ บาทต่อคน','1인당 150바트입니다.'],
    ['ทั้งหมด 1,200 บาทครับ','총 1,200바트입니다.'],
    ['ยี่สิบเอ็ดบาทค่ะ','21바트입니다.'],
    ['อีก ๕ นาทีครับ','5분 남았어요.'],
    ['รออีกห้านาทีค่ะ','5분 더 기다려 주세요.'],
    ['อีกสิบนาทีก็ถึงค่ะ','10분 뒤에 도착해요.'],
    ['มีโต๊ะสำหรับแปดคนค่ะ','8명 자리 있어요.'],
    ['ทั้งหมด 8 คนค่ะ','8명이에요.'],
    ['เลี้ยวซ้ายครับ','왼쪽으로 도세요.'],
    ['ไม่ได้ครับ','안 돼요.']
  ]){
    assert.equal(quickMeaning(text),ko,text);
    assert.equal((await translator.interpret(text,new AbortController().signal)).ko,ko,text);
    const sounds=thaiSyllables(answers.pronunciation(text));
    assert.ok(sounds.length && sounds.every(s=>!s.unresolved&&s.tone&&modernTravel(s)),text);
  }
});

test('Do not guess Thai units, questions or negatives, or display changed quantities',async()=>{
  for(const s of ['ไม่ใช่ร้อยบาท','ไม่มีโต๊ะสำหรับแปดคนค่ะ','สิบห้า','150','5 นาที?','100 200 บาท','12,34 บาท'])
    assert.equal(quickMeaning(s),null,s);
  assert.equal(checkMeaning('ค่ารถ ๑๕๐ บาท','요금은 150바트입니다.'),'요금은 150바트입니다.');
  assert.equal(checkMeaning('ค่ารถ 150 บาท','15바트입니다.'),'');
  assert.equal(checkMeaning('ค่ารถ 150 บาท','150원입니다.'),'');
  assert.equal(checkMeaning('อีก ๕ นาที','5시간 남았어요.'),'');
  assert.deepEqual(await translator.interpret('ห้องพักอยู่ชั้นสองค่ะ',new AbortController().signal),{needsPack:true});
});
