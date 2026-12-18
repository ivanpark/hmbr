// Thai short answers are matched as complete utterances. Keep tone marks,
// questions and negation. Do not infer baht, time or people from a bare number.
const digits=['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'];
const units=['','สิบ','ร้อย','พัน','หมื่น','แสน','ล้าน'];
const ascii=s=>s.replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-0xe50));
// Do not join separate numbers into a new price or duration.
const compact=s=>ascii(s.normalize('NFC')).replace(/(\d)[\s\u200b]+(?=\d)/g,'$1|').replace(/[\s\u200b]+/g,'').replace(/[.!…ฯ]+$/u,'');
const polite=s=>s.replace(/(?:นะคะ|นะครับ|ครับผม|ค่ะ|ครับ|จ้ะ|จ้า|นะ)$/u,'');
function spoken(n){
  const ds=String(n);
  if(n===0)return digits[0];
  return [...ds].map((d,i)=>{
    if(d==='0')return '';
    const place=ds.length-1-i;
    let word=digits[Number(d)];
    if(place===1 && d==='1')word='';
    if(place===1 && d==='2')word='ยี่';
    if(place===0 && d==='1' && i>0)word='เอ็ด';
    return word+units[place];
  }).join('');
}
function amount(s){
  if(/^\d{1,9}$|^\d{1,3}(,\d{3}){1,2}$/.test(s))return Number(s.replaceAll(',',''));
  if(s==='ศูนย์')return 0;
  let total=0;
  for(let p=6;p>0;p--){
    const cut=s.indexOf(units[p]);
    if(cut<0)continue;
    const digit=s.slice(0,cut);
    const n=!digit?1:p===1&&digit==='ยี่'?2:digits.indexOf(digit);
    if(n<1 || (p===1 && digit==='สอง'))return null;
    total+=n*10**p;
    s=s.slice(cut+units[p].length);
  }
  if(!s)return total||null;
  const tail=s==='เอ็ด'&&total?1:digits.indexOf(s);
  return tail>0?total+tail:null;
}
const fixed=new Map([
  ['ค่ะ','네.'],['ครับ','네.'],['สวัสดี','안녕하세요.'],['ขอบคุณ','감사합니다.'],
  ['ขอโทษ','죄송합니다.'],['ใช่','맞아요.'],['ไม่ใช่','아니에요.'],
  ['ได้','돼요.'],['ได้เลย','그럼요.'],['ไม่ได้','안 돼요.'],['ไม่เป็นไร','괜찮아요.'],
  ['มี','있어요.'],['ไม่มี','없어요.'],['มีอยู่','있어요.'],['หมดแล้ว','다 떨어졌어요.'],
  ['ไป','가요.'],['ไม่ไป','안 가요.'],['ขึ้นได้เลย','바로 타세요.'],
  ['ถึงแล้ว','도착했어요.'],['ใกล้ถึงแล้ว','거의 다 왔어요.'],
  ['รอสักครู่','잠시 기다려 주세요.'],['รอแป๊บนึง','잠시 기다려 주세요.'],
  ['รอแป๊บหนึ่ง','잠시 기다려 주세요.'],['รออีกหน่อย','조금 더 기다려 주세요.'],
  ['ตรงไป','직진하세요.'],['เลี้ยวซ้าย','왼쪽으로 도세요.'],['เลี้ยวขวา','오른쪽으로 도세요.'],
  ['อยู่ทางซ้าย','왼쪽에 있어요.'],['อยู่ทางขวา','오른쪽에 있어요.'],
  ['ตรงนี้','여기예요.'],['ตรงนั้น','저기예요.'],['อยู่ที่นี่','여기 있어요.'],
  ['ฟรี','무료예요.'],['ไม่ฟรี','무료가 아니에요.'],['ลดได้','깎아 드릴 수 있어요.'],
  ['ลดไม่ได้','깎아 드릴 수 없어요.'],['รับบัตร','카드 받아요.'],['ไม่รับบัตร','카드는 안 받아요.'],
  ['รับเฉพาะเงินสด','현금만 받아요.'],['เงินสดเท่านั้น','현금만 받아요.'],
  ['จ่ายด้วยบัตรได้','카드 결제 돼요.'],['จ่ายด้วยบัตรไม่ได้','카드 결제 안 돼요.'],
  ['มีโต๊ะว่าง','빈자리가 있어요.'],['โต๊ะเต็ม','자리가 다 찼어요.'],
  ['ห้องเต็ม','빈방이 없어요.'],['มีห้องว่าง','빈방이 있어요.'],['เต็มแล้ว','다 찼어요.'],
  ['ไม่เผ็ด','맵지 않아요.'],['เผ็ดนิดหน่อย','조금 매워요.'],['เผ็ดมาก','아주 매워요.'],
  ['เปิดแล้ว','열었어요.'],['ปิดแล้ว','닫았어요.'],['ยังไม่เปิด','아직 열지 않았어요.'],
  ['กี่คนคะ','몇 분이세요?'],['กี่คนครับ','몇 분이세요?'],['ไปกี่คนคะ','몇 분이 가세요?'],
  ['ครึ่งชั่วโมง','30분이에요.'],['อีกครึ่งชั่วโมง','30분 더요.'],['รอครึ่งชั่วโมง','30분 기다려 주세요.']
]);
export function quickMeaning(text){
  const raw=compact(text);
  if(fixed.has(raw))return fixed.get(raw);
  const s=polite(raw);
  if(fixed.has(s))return fixed.get(s);
  if(!s || /[?？]/.test(s))return null;

  const price=/^(คนละ|ท่านละ|ห้องละ|คืนละ|คันละ|แก้วละ|จานละ|ทั้งหมด|รวมทั้งหมด|ราคา)?(ประมาณ)?(?:฿(.+)|(.+?)(?:บาท|฿|THB))(ต่อคน|ต่อท่าน|ต่อคืน|ต่อคัน)?$/i.exec(s);
  if(price){
    const [,start,about,before,regular,end]=price;
    if(start && end)return null;
    const n=amount(before||regular);
    if(n===null)return null;
    const unit={คนละ:'1인당 ',ท่านละ:'1인당 ',ต่อท่าน:'1인당 ',ต่อคน:'1인당 ',ห้องละ:'방 하나에 ',
      คืนละ:'1박에 ',ต่อคืน:'1박에 ',คันละ:'한 대에 ',ต่อคัน:'한 대에 ',แก้วละ:'한 잔에 ',
      จานละ:'한 접시에 ',ทั้งหมด:'총 ',รวมทั้งหมด:'총 ',ราคา:'가격은 '};
    return (unit[start||end]||'')+(about?'약 ':'')+n.toLocaleString('en-US')+'바트입니다.';
  }
  const time=/^(กรุณารอ|ต้องรอ|รอ|เหลือเวลา|เหลือ|ใช้เวลา)?(อีก)?(ประมาณ)?(.+?)(นาที|ชั่วโมง)(ก็ถึง|ถึง|จะถึง|ก็เสร็จ|จะเสร็จ|ที่เหลือ)?$/.exec(s);
  if(time){
    const [,lead,more,about,words,unit,ending]=time;
    const n=amount(words);
    if(n===null || n>999)return null;
    const value=(about?'약 ':'')+n+(unit==='นาที'?'분':'시간');
    if(ending && ending!=='ที่เหลือ')return value+' 뒤에 '+(ending.endsWith('ถึง')?'도착해요.':'끝나요.');
    if(lead==='ต้องรอ')return value+(more?' 더':'')+' 기다려야 해요.';
    if(lead?.endsWith('รอ'))return value+(more?' 더':'')+' 기다려 주세요.';
    if(lead==='ใช้เวลา')return value+' 걸려요.';
    if(lead?.startsWith('เหลือ') || ending || more)return value+' 남았어요.';
    return value+'이에요.';
  }
  const people=/^(มีโต๊ะสำหรับ|มีที่สำหรับ|ทั้งหมด|มา)?(.+?)(คน|ท่าน)$/.exec(s);
  if(people){
    const n=amount(people[2]);
    if(n>0 && n<=999)return n+(people[1]?.startsWith('มี')?'명 자리 있어요.':'명이에요.');
  }
  return null;
}
export function checkMeaning(text,ko){
  if(!/[가-힣]/u.test(ko))return '';
  const s=compact(text);
  const values=x=>(x.replace(/(\d),(?=\d{3}(?!\d))/g,'$1').match(/\d+/g)||[]).join(' ');
  const original=values(s);
  if(original && original!==values(ko))return '';
  if(/บาท|฿|THB/i.test(s) && (!original || !/\d\s*바트/.test(ko) || /\d\s*(?:원|만|천|달러)/.test(ko)))return '';
  if((s.includes('นาที') && !ko.includes('분')) || (s.includes('ชั่วโมง') && !ko.includes('시간')))return '';
  return ko;
}

// Use the approved card syllables as a unit. Only assemble other readings
// when every word has an entry. A partial reading can obscure a negative.
const soundWords={
  ศูนย์:'sǔːn',หนึ่ง:'nɯ̀ŋ',เอ็ด:'ʔèt',สอง:'sɔ̌ːŋ',ยี่:'jîː',สาม:'sǎːm',สี่:'sìː',ห้า:'hâː',
  หก:'hòk',เจ็ด:'tɕèt',แปด:'pɛ̀ːt',เก้า:'kâːw',สิบ:'sìp',ร้อย:'rɔ́ːj',พัน:'pʰan˧',
  หมื่น:'mɯ̀ːn',แสน:'sɛ̌ːn',ล้าน:'láːn',บาท:'bàːt',อีก:'ʔìːk',นาที:'naː˧ tʰiː˧',
  ชั่วโมง:'tɕʰûa moːŋ˧',ประมาณ:'prà maːn˧',คน:'kʰon˧',ท่าน:'tʰân',ละ:'láʔ',ต่อ:'tɔ̀ː',
  รอ:'rɔː˧',เหลือ:'lɯ̌a',ต้อง:'tɔ̂ːŋ',เวลา:'weː˧ laː˧',ใช้:'tɕʰáj',ถึง:'tʰɯ̌ŋ',จะ:'tɕàʔ',
  สวัสดี:'sà wàt diː˧',ขอบคุณ:'kʰɔ̀ːp kʰun˧',ไป:'paj˧',มี:'miː˧',ไม่:'mâj',ได้:'dâːj',ใช่:'tɕʰâj',
  ขึ้น:'kʰɯ̂n',เลย:'lɤːj˧',ค่ะ:'kʰâʔ',คะ:'kʰáʔ',ครับ:'kʰráp',นะ:'náʔ',ทั้งหมด:'tʰáŋ mòt',
  ซ้าย:'sáːj',ขวา:'kʰwǎː',เลี้ยว:'líaw',ทาง:'tʰaːŋ˧',อยู่:'jùː',ตรง:'troŋ˧',ที่:'tʰîː',
  โต๊ะ:'tóʔ',สำหรับ:'sǎm ràp',ว่าง:'wâːŋ',มา:'maː˧',รวม:'ruam˧',ก็:'kɔ̂ː',เสร็จ:'sèt',
  ราคา:'raː˧ kʰaː˧',ห้อง:'hɔ̂ːŋ',คืน:'kʰɯːn˧',คัน:'kʰan˧',แก้ว:'kɛ̂ːw',จาน:'tɕaːn˧'
};
export function thaiReplies(lesson){
  const answers=new Map(),readings=new Map(),parts=new Map(Object.entries(soundWords));
  for(const item of [...lesson.essential,...lesson.cheeky,...lesson.vocab]){
    if(/คำเมือง|Northern Thai|북부 태국어/i.test(item.variety||''))continue;
    for(const prefix of ['','response_','follow_']){
      const th=item[prefix+'th'],ipa=item[prefix+'ipa'];
      if(!th)continue;
      const key=compact(th);
      if(ipa)readings.set(key,ipa);
      if(prefix==='response_' && item.response_ko){
        answers.set(key,item.response_ko);
        answers.set(key.replaceAll('ค่ะ','ครับ'),item.response_ko);
      }
    }
  }
  function pronunciation(text){
    const s=compact(text).replace(/[?？]$/u,'');
    if(readings.has(s))return readings.get(s);
    const words=s.replace(/\d{1,3}(?:,\d{3})+|\d+/g,v=>{
      const value=amount(v);
      return value!==null && value<10000000?spoken(value):v;
    });
    const match=Array(words.length+1);match[words.length]='';
    for(let i=words.length-1;i>=0;i--){
      for(const [word,ipa] of parts){
        if(words.startsWith(word,i) && match[i+word.length]!==undefined){
          match[i]=ipa+' '+match[i+word.length];break;
        }
      }
    }
    return match[0]?.trim()||null;
  }
  return {quickMeaning:text=>answers.get(compact(text))??quickMeaning(text),checkMeaning,pronunciation};
}
