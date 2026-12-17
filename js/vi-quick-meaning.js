// Common short answers work before the optional translation pack is installed.
// Only match a whole utterance. Keep tone marks and never infer a missing unit.
const phrases=new Map([
  ['dạ','네.'],['vâng','네.'],['được','됩니다.'],['được rồi','됐어요.'],['được chứ','그럼요.'],
  ['có','있어요.'],['có chứ','그럼요.'],['không','아니요.'],['không có','없습니다.'],
  ['không được','안 됩니다.'],['chưa','아직이요.'],['rồi','이미 됐어요.'],
  ['được ạ','네, 됩니다.'],['có ạ','네, 있어요.'],['dạ được','네, 됩니다.'],
  ['vui lòng đợi','기다려 주세요.'],['đợi chút','잠시 기다려 주세요.'],['chờ chút','잠시 기다려 주세요.'],
  ['không sao','괜찮아요.'],['không có gì','천만에요.'],['hết rồi','다 떨어졌어요.'],
  ['hết phòng rồi','빈방이 없어요.'],['hết bàn rồi','빈자리가 없어요.'],['còn bàn','자리가 있어요.'],
  ['còn phòng','빈방이 있어요.'],['hết giờ rồi','시간이 다 됐어요.'],['sắp xong rồi','거의 다 됐어요.'],
  ['sắp tới rồi','거의 다 왔어요.'],['sắp đến rồi','거의 다 왔어요.'],
  ['đợi một chút','잠시 기다려 주세요.'],['chờ một chút','잠시 기다려 주세요.'],
  ['vui lòng đợi một chút','잠시 기다려 주세요.'],['vui lòng chờ một chút','잠시 기다려 주세요.'],
  ['mời chị','여기요.'],['đây','여기요.'],['đây là thực đơn','여기 메뉴입니다.'],
  ['đây là thực đơn đồ uống chào mừng của chúng tôi','여기 웰컴 드링크 메뉴입니다.'],
  ['chị muốn ăn hải sản hay đi chơi','해산물을 드실 건가요, 아니면 놀러 가실 건가요?'],
  ['bên em hết nước ép xoài rồi','망고 주스는 다 떨어졌어요.'],
  ['miễn phí','무료입니다.'],['không miễn phí','무료가 아닙니다.'],
  ['chỉ nhận tiền mặt','현금만 받아요.'],['chỉ nhận tiền mặt thôi','현금만 받아요.'],
  ['thanh toán bằng thẻ được','카드 결제 돼요.'],['không nhận thẻ','카드는 받지 않아요.'],
  ['bên em chỉ nhận tiền mặt','저희는 현금만 받아요.'],['bên em có nhận thẻ','저희는 카드도 받아요.'],
  ['giảm được','깎아 드릴 수 있어요.'],['không giảm được','깎아 드릴 수 없어요.'],
  ['không cay','맵지 않아요.'],['hơi cay','조금 매워요.'],['cay lắm','아주 매워요.'],
  ['ở tầng một','1층에 있어요.'],['ở tầng hai','2층에 있어요.'],
  ['bên trái','왼쪽이에요.'],['bên phải','오른쪽이에요.'],['ở đây','여기예요.'],
  ['ở kia','저기예요.'],['đi thẳng','쭉 가세요.'],['rẽ phải','오른쪽으로 도세요.'],['rẽ trái','왼쪽으로 도세요.'],
  ['chị đi thẳng rồi rẽ trái ở ngã tư','직진한 다음 사거리에서 왼쪽으로 도세요.'],
  ['chị đi thẳng rồi rẽ phải ở ngã tư','직진한 다음 사거리에서 오른쪽으로 도세요.'],
  ['xin chào','안녕하세요.'],['cảm ơn','감사합니다.'],['xin lỗi','죄송합니다.'],
  ['chị muốn uống gì','뭘 드시겠어요?'],['chị muốn dùng gì','무엇을 주문하시겠어요?'],
  ['có đá không','얼음 넣을까요?'],['mấy người','몇 분이세요?'],['bao nhiêu người','몇 분이세요?']
]);
const digits=['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín'];
function small(s) {
  if (/^\d{1,9}$/.test(s)) return Number(s);
  if (/^\d{1,3}([.,])\d{3}(?:\1\d{3})?$/.test(s)) return Number(s.replace(/[.,]/g,''));
  const w=s.split(' ');
  let n=0;
  if (w[1]==='trăm') {
    if (digits.indexOf(w[0])<1) return null;
    n=100*digits.indexOf(w[0]); w.splice(0,2);
    if(!w.length) return n;
    if (['lẻ','linh'].includes(w[0]) && w.length===2) w.shift();
    else if(w.length===1 && w[0]!=='mười') return null;
  }
  if(w[0]==='mười'){ n+=10; w.shift(); }
  else if(w[1]==='mươi' && digits.indexOf(w[0])>=2) {n+=digits.indexOf(w[0])*10;w.splice(0,2);}
  if(!w.length) return n;
  if(w.length!==1) return null;
  if(n%100>=20 && w[0]==='mốt')return n+1;
  if(n%100>=20 && w[0]==='tư')return n+4;
  if(n%100 && w[0]==='lăm')return n+5;
  const u=digits.indexOf(w[0]);
  return u<0?null:n+u;
}
function number(s) {
  let total=0;
  for(const [unit,scale] of [[/^(.*?) triệu(?: (.+))?$/,1000000],[/^(.*?) (?:nghìn|ngàn)(?: (.+))?$/,1000]]) {
    const m=unit.exec(s);
    if(!m)continue;
    const part=small(m[1]);
    if(part==null || part>999)return null;
    total+=part*scale;
    if(!m[2])return total;
    s=m[2];
  }
  const rest=small(s);
  return rest===null || (total && rest>999)?null:total+rest;
}
const normalize=s=>s.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
export function quickMeaning(text){
  const raw=normalize(text);
  let s=raw.replace(/[.!?…]+$/,'').trim();
  if(phrases.has(s))return phrases.get(s);
  s=s.replace(/^(?:dạ|vâng)[, ]+/, '').replace(/(?:[, ]+(?:(?:anh|chị|bạn|em)(?: ơi)?|ạ|nhé|nha))+$|[, ]+$/,'').trim();
  if(phrases.has(s))return phrases.get(s);
  if(raw.includes('?'))return null;
  const duration=/^(còn |chờ |đợi |mất )?(khoảng |tầm )?(.+?) (phút|tiếng)( nữa)?( là (?:tới|đến|xong)(?: rồi)?)?$/.exec(s);
  if(duration){
    const [,lead,about,words,unit,more,dest]=duration, n=number(words);
    if(n==null||n>999)return null;
    const time=(about?'약 ':'')+n+(unit==='phút'?'분':'시간');
    if(dest)return time+' 뒤에 '+(dest.includes('xong')?'끝나요.':'도착해요.');
    if(lead==='đợi '||lead==='chờ ')return time+(more?' 더':'')+' 기다려 주세요.';
    return time+(lead==='còn '||more?' 남았어요.':lead==='mất '?' 걸려요.':'이에요.');
  }
  const price=/^(?:giá là |tổng cộng (?:là )?|tất cả (?:là )?|hết |là )?(khoảng )?(.+?)(?: ?(?:đồng|₫|đ|vnd))(?: (một người|mỗi người|một ly|một phần|một đêm))?$/.exec(s);
  if(price){
    const n=number(price[2]);
    if(n==null)return null;
    const each={'một người':'1인당 ','mỗi người':'1인당 ','một ly':'한 잔에 ','một phần':'한 개에 ','một đêm':'1박에 '};
    return (each[price[3]]||'')+(price[1]?'약 ':'')+n.toLocaleString('en-US')+'동입니다.';
  }
  if(/(?:nghìn|ngàn|triệu)$/.test(s)){
    const n=number(s);
    if(n!=null)return n.toLocaleString('en-US')+' (단위 확인 필요)';
  }
  const tables=/^(?:có,? )?(?:chúng tôi |bên em )?còn bàn cho (.+) người$/.exec(s);
  if(tables){
    const n=small(tables[1]);
    if(n>0 && n<100)return n+'명 자리 있어요.';
  }
  const headcount=/^(.+) người$/.exec(s);
  if(headcount){
    const n=small(headcount[1]);
    if(n>0 && n<100)return n+'명이에요.';
  }
  return null;
}

// Avoid silently approving an invented or altered price, duration or headcount.
export function checkMeaning(text,ko) {
  if(!/[가-힣]/.test(ko)) return '';
  const s=normalize(text);
  const values=t=>t.replace(/(\d)[.,](?=\d{3}(?!\d))/g,'$1').match(/\d+/g)||[];
  const original=values(s),converted=values(ko);
  if(original.length && original.join(' ')!==converted.join(' '))return '';
  if (/(?:^|[\s\d])(?:đồng|₫|vnd|nghìn|ngàn|triệu|tỷ|đ)(?=[\s.,?!]|$)/u.test(s)){
    if(!original.length || !/\d\s*동/.test(ko) || /\d\s*(?:만|천|억|명|원)/.test(ko)) return '';
  }
  if(s.includes(' phút') && !ko.includes('분'))return '';
  return ko;
}
