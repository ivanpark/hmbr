import test from 'node:test';
import assert from 'node:assert/strict';
import {oneReply} from '../js/vi-reply-mic.js';
import {quickMeaning,checkMeaning} from '../js/vi-quick-meaning.js';
import {interpret} from '../js/vi-reply-translation.js';

function listen(){
  const seen=[];
  let mic;
  class Recognition {
    constructor(){mic=this;}
    start(){this.onstart();}
    stop(){this.stops=(this.stops||0)+1;}
    abort(){this.aborted=true;}
  }
  const turn=oneReply(Recognition,{
    onStart:()=>seen.push('started'),onStopping:()=>seen.push('stopping'),
    onText:t=>seen.push(t),onError:e=>seen.push('error '+e)
  });
  return {turn,mic,seen};
}
const chunk=(transcript,isFinal=true)=>Object.assign([{transcript}],{isFinal});
test('Vietnamese listening is a single explicit utterance, never partial subtitles',()=>{
  const {mic,seen}=listen();
  assert.deepEqual([mic.lang,mic.interimResults,mic.continuous,mic.maxAlternatives],['vi-VN',false,false,1]);
  const late=mic.onresult;
  mic.onresult({results:[chunk('năm',false)]});
  assert.deepEqual(seen,['started']);
  mic.onresult({results:[chunk(' Còn năm '),chunk('phút nữa.')]});
  late({results:[chunk('Duplicate')]});
  assert.deepEqual(seen,['started','Còn năm phút nữa.']);
  assert.ok(mic.aborted);
});
test('manual stop accepts the final result, cancellation discards even a late result',()=>{
  const {turn,mic,seen}=listen();
  turn.stop();turn.stop();
  assert.equal(mic.stops,1);
  mic.onresult({results:[chunk('Cảm ơn.')]});
  assert.deepEqual(seen,['started','stopping','Cảm ơn.']);
  const other=listen(),late=other.mic.onresult;
  other.turn.abort();
  late({results:[chunk('Cảm ơn.')]});
  assert.ok(other.mic.aborted);
  assert.deepEqual(other.seen,['started']);
});
test('permission failure, silence and unsupported recognition finish without a translation',()=>{
  const a=listen(), b=listen();
  a.mic.onerror({error:'not-allowed'});
  b.mic.onend();
  assert.match(a.seen[1],/허용/);
  assert.match(b.seen[1],/들리지/);
  let error;
  oneReply(undefined,{onError:e=>{error=e;}});
  assert.match(error,/브라우저/);
});
test('short replies cover prices, durations, directions and group size without a model',async()=>{
  const cases=[
    ['Còn năm phút nữa.','5분 남았어요.'],
    ['Dạ còn mười lăm phút nữa chị ơi.','15분 남았어요.'],
    ['Dạ khoảng năm phút nữa là tới rồi chị ơi.','약 5분 뒤에 도착해요.'],
    ['Chờ 20 phút nữa ạ.','20분 더 기다려 주세요.'],
    ['Một trăm năm mươi nghìn đồng.','150,000동입니다.'],
    ['Dạ, 150.000 đồng một người.','1인당 150,000동입니다.'],
    ['Hai triệu ba trăm ngàn đồng','2,300,000동입니다.'],
    ['150 nghìn','150,000 (단위 확인 필요)'],
    ['Có, chúng tôi còn bàn cho tám người.','8명 자리 있어요.'],
    ['8 người.','8명이에요.'],
    ['Dạ, đây là thực đơn đồ uống chào mừng của chúng tôi ạ.','여기 웰컴 드링크 메뉴입니다.'],
    ['Không nhận thẻ.','카드는 받지 않아요.'],
    ['Chị đi thẳng rồi rẽ trái ở ngã tư.','직진한 다음 사거리에서 왼쪽으로 도세요.']
  ];
  for(const [text,ko] of cases){
    assert.equal(quickMeaning(text.normalize('NFD')),ko,text);
    assert.equal((await interpret(text,new AbortController().signal)).ko,ko);
  }
});
test('do not guess missing units, invert negatives or pass a changed amount',async()=>{
  for(const s of ['Không còn bàn cho tám người.','Không phải năm phút nữa.','15 phút?','Quý khách trả bằng thẻ hay tiền mặt?','năm'])
    assert.equal(quickMeaning(s),null,s);
  assert.equal(checkMeaning('Giá 150.000 đồng','15,000동입니다.'),'');
  assert.equal(checkMeaning('Giá 150.000 đồng','150,000원입니다.'),'');
  assert.equal(checkMeaning('5 phút nữa','50분 남음'),'');
  assert.equal(checkMeaning('5 phút nữa','5시간 남음'),'');
  assert.equal(checkMeaning('150.000 đồng','150,000동입니다.'),'150,000동입니다.');
  assert.deepEqual(await interpret('Anh ấy đang làm gì?',new AbortController().signal),{needsPack:true});
});
