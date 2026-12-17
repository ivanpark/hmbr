// Reading aids for the English line in the Chiang Mai learner deck only.
// Nothing here is written back to the English dictionaries or sent to TTS.
import {thaiSyllables} from './thai-display.js?v=4';
import {convertWord} from './engine.js?v=20261211-coda';
import {proportionalDisplayBlocks} from './display.js?v=20261211-coda';
import {modernEnglish,modernTravel} from './modern-hangul.js';

// Romanised phrase, Thai anchor, existing lesson source, first syllable and
// count. Never infer Thai tones from a Roman spelling. Longest phrase wins.
const localNames=[
 ['Wat Phra That Doi Suthep','วัดพระธาตุดอยสุเทพ','cm-doi-suthep-temple',0,6],
 ['Wat Phra That Doi Kham','วัดพระธาตุดอยคำ','cm-doi-kham-temple',0,5],
 ['Doi Suthep','ดอยสุเทพ','E01',1,3],
 ['Suthep','สุเทพ','E01',2,2],
 ['Doi Kham','ดอยคำ','cm-doi-kham-temple',3,2],
 ['Doi Inthanon','ดอยอินทนนท์','cm-doi-inthanon',0,4],
 ['Wat Chedi Luang','วัดเจดีย์หลวง','E07',0,4],
 ['Chedi Luang','เจดีย์หลวง','cm-wat-chedi-luang',1,3],
 ['Wat Phra Singh','วัดพระสิงห์','cm-wat-phra-singh',0,3],
 ['Wat Umong','วัดอุโมงค์','cm-wat-umong',0,3],
 ['Wat Ket','วัดเกต','cm-wat-ket',2,2],
 ['Tha Phae','ท่าแพ','E12',3,2],
 ['Chiang Mai','เชียงใหม่','cm-city',0,2],
 ['Chiang Rai','เชียงราย','cm-chiang-rai-route',3,2],
 ['Chang Phueak','ช้างเผือก','cm-chang-phueak',0,2],
 ['Chang Khlan','ช้างคลาน','cm-chang-khlan',0,2],
 ['Nimman','นิมมาน','cm-one-nimman',1,2],
 ['Ratchadamnoen','ราชดำเนิน','cm-ratchadamnoen',2,4],
 ['Warorot','วโรรส','cm-warorot',2,3],
 ['Jing Jai','จริงใจ','cm-jing-jai',2,2],
 ['Rajapruek','ราชพฤกษ์','cm-royal-park',4,3],
 ['Nong Buak Haad','หนองบวกหาด','cm-buak-haad',1,3],
 ['Mae Kha','แม่ข่า','cm-mae-kha',1,2],
 ['Baan Kang Wat','บ้านข้างวัด','cm-baan-kang-wat',0,3],
 ['Wua Lai','วัวลาย','cm-wua-lai',4,2],
 ['Khao Soi Mae Sai','ข้าวซอยแม่สาย','cm-khao-soi-mae-sai',0,4],
 ['Khao Soi','ข้าวซอย','khao-soi',0,2],
 ['Sai Ua','ไส้อั่ว','sai-ua',0,2],
 ['Akha Ama Phrasingh','อาข่า อ่ามา พระสิงห์','cm-akha-ama-phrasingh',0,6],
];
const compact=s=>String(s||'').normalize('NFC').replace(/\s+/gu,'');
export function nameIndex(lesson){
 const refs=new Map([...lesson.essential,...lesson.vocab].map(c=>[c.id,c]));
 const index=new Map();
 for(const [roman,th,id,start,count] of localNames){
  const ref=refs.get(id);
  if(!ref || !compact(ref.th).includes(compact(th)))continue;
  const parts=thaiSyllables(ref.ipa).slice(start,start+count);
  if(parts.length!==count||!parts.every(p=>modernTravel(p)))continue;
  const keys=roman.toLowerCase().split(' ');
  if(!index.has(keys[0]))index.set(keys[0],[]);
  index.get(keys[0]).push({keys,th,id,parts});
 }
 for(const choices of index.values())choices.sort((a,b)=>b.keys.length-a.keys.length);
 return index;
}
function findName(index,card,items,i){
 const choices=index.get(items[i].spelling.toLowerCase());
 return choices?.find(n=>(
  (compact(card.th).includes(compact(n.th)) ||
    (card.id==='cm-arcade'&&n.id==='cm-city')) &&
  n.keys.every((k,j)=>items[i+j]?.spelling.toLowerCase()===k &&
   (j===n.keys.length-1||items[i+j].input_token===items[i+j].spelling))
 ));
}
// The slash in e.g. "(food/water)" is a separator, not a speech token.
export const lookupText=text=>text.replaceAll('/',' ').replace(/\s+/gu,' ').trim();

function english(ipa,accent,spelling,source,provenance){
 if(!ipa)return null;
 try{
  const r=convertWord(ipa,{accent,spelling,provenance});
  if(r.availability.visual_display!=='available')return null;
  const blocks=proportionalDisplayBlocks(r.display.blocks);
  if(!blocks.length||!blocks.every((b,i)=>modernEnglish(b,blocks[i+1])))return null;
  return {text:spelling,blocks,source,ipa};
 }catch{return null;}
}
// When no sourced reading exists, keep estimates local and explicitly marked.
// Letter names are the last resort for acronyms or unpronounceable clusters.
const letters={
 a:'eɪ',b:'biː',c:'siː',d:'diː',e:'iː',f:'ɛf',g:'dʒiː',h:'eɪtʃ',i:'aɪ',j:'dʒeɪ',
 k:'keɪ',l:'ɛl',m:'ɛm',n:'ɛn',o:'əʊ',p:'piː',q:'kjuː',r:'ɑː',s:'ɛs',t:'tiː',
 u:'juː',v:'viː',w:'ˈdʌbəljuː',x:'ɛks',y:'waɪ',z:'zɛd',
 0:'ˈzɪərəʊ',1:'wʌn',2:'tuː',3:'θɹiː',4:'fɔː',5:'faɪv',6:'sɪks',7:'ˈsɛvən',8:'eɪt',9:'naɪn',
};
const sounds={
 ch:'tʃ',sh:'ʃ',ph:'p',kh:'k',th:'t',ng:'ŋ',ee:'iː',oo:'uː',ai:'aɪ',oi:'ɔɪ',ay:'eɪ',ow:'aʊ',
 a:'ɑ',e:'ɛ',i:'i',o:'ɒ',u:'u',b:'b',c:'k',d:'d',f:'f',g:'ɡ',h:'h',j:'dʒ',k:'k',l:'l',m:'m',
 n:'n',p:'p',q:'k',r:'ɹ',s:'s',t:'t',v:'v',w:'w',x:'ks',y:'j',z:'z',
};
function estimate(text){
 const clean=text.toLowerCase().normalize('NFD').replace(/\p{M}|['’.-]/gu,'');
 if(!/^[a-z0-9]{1,64}$/.test(clean))return null;
 if(/^[a-z]+$/.test(clean)&&/[aeiou]/.test(clean)&&!(/^[A-Z]{1,4}$/.test(text))){
  const ipa=clean.replace(/([aeiou])h$/u,'$1').match(/ch|sh|ph|kh|th|ng|ee|oo|ai|oi|ay|ow|./gu).map(c=>sounds[c]).join('');
  const trial=english(ipa,'rp',text,'estimate');
  if(trial)return trial;
 }
 const pieces=[...clean].map(c=>english(letters[c],'rp',c,'letters'));
 if(pieces.some(p=>!p))return null;
 return {text,blocks:pieces.flatMap(p=>p.blocks),source:'letters'};
}
export function resolveReadings(card,items,index){
 const ga=(card.ga||'').trim().replace(/^\/|\/$/gu,'').split(/[\s|]+/u).filter(Boolean);
 const rows=[];
 for(let i=0;i<items.length;i++){
  const item=items[i],text=item.spelling;
  const match=findName(index,card,items,i);
  if(match){
   rows.push({text:items.slice(i,i+match.keys.length).map(t=>t.spelling).join(' '),
     source:'thai',ref:match.id,th:match.th,parts:match.parts});
   i+=match.keys.length-1;
   continue;
  }
  const term=item.entry;
  const aligned=ga.length===items.length ? ga[i] : null;
  // This Northern Thai shop has only an English approximation in the lesson.
  // Keep the entire name together in that source, including "Jai".
  const shop=card.id==='cm-huen-muan-jai'&&card.en==='Huen Muan Jai';
  let reading=shop?null:english(term?.ipa,'rp',text,'rp',term?.provenance);
  if(!reading && term?.ipa){
   const repaired=term.ipa.replace(/-/gu,'').replaceAll('oʊ','əʊ');
   if(repaired!==term.ipa)reading=english(repaired,'rp',text,'estimate');
  }
  if(!reading&&aligned){
   const ipa=shop&&aligned==='hʊən'?'hʊ.ən':aligned;
   reading=english(ipa,'ga',text,'ga');
  }
  rows.push(reading||estimate(text)||{source:'unresolved',text});
 }
 return rows;
}
