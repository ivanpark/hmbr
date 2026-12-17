// TH experimental optical-display profile; NOT a canonical registry or serializer.
// Dot Thai inventory v0.1.0 informs distinctions. All new choices are display-only proposals.
import {linearDisplayRuns,SCALE} from './display.js';
import {CONSONANTS} from './registry.js';
export const THAI_DISPLAY_PROFILE='th-hmbr-trial-20261212b';
export const THAI_ONSETS={p:'ᄈ','pʰ':'ᄑ',b:'ᄇ',t:'ᄄ','tʰ':'ᄐ',d:'ᄃ',k:'ᄁ','kʰ':'ᄏ','tɕ':'ᄍ','tɕʰ':'ᄎ',f:'ᅋ',s:'ᄉ',h:'ᄒ',m:'ᄆ',n:'ᄂ','ŋ':'ᅌ',l:'ᄅ',r:'ᄙ',j:String.fromCodePoint(parseInt(CONSONANTS.j.onset,16)),w:String.fromCodePoint(parseInt(CONSONANTS.w.onset,16)),'ʔ':'ᅘ'};
export const THAI_VOWELS={i:'ᅵ',e:'ᅦ','ɛ':'ᅢ','ɯ':'ᅳ','ɤ':'ᅥ',a:'ᅡ',u:'ᅮ',o:'ᅩ','ɔ':'ᆂ','ə':'ᆞ'};
// Thai-only display trial: reuse the established glide identities as independent codas.
// U+1158 ssanghieuh is a provisional distinct sign for /ʔ/, not a historical sound claim.
const onset=THAI_ONSETS, vowel=THAI_VOWELS;
export const THAI_INDEPENDENT_CODAS={j:onset.j,w:onset.w,'ʔ':onset['ʔ']};
const independentCoda=THAI_INDEPENDENT_CODAS;
export const THAI_CODAS={p:'ᇁ',t:'ᇀ',k:'ᆿ',m:'ᆷ',n:'ᆫ','ŋ':'ᆼ'};
const coda=THAI_CODAS;
const toneMarks={'\u0300':'low','\u0301':'high','\u0302':'falling','\u030c':'rising'};
const pitchMarks={'˧':'mid','˨˩':'low','˩':'low','˥˩':'falling','˦˥':'high','˥':'high','˩˩˦':'rising','˩˦':'rising'};
export function lexicalTone(source){
 const marks=[...new Set([...source.normalize('NFD')].filter(c=>Object.hasOwn(toneMarks,c)))];
 const pitch=source.match(/[˥˦˧˨˩]+/g)||[];
 if(marks.length+pitch.length!==1)return null;
 return marks.length?toneMarks[marks[0]]:pitchMarks[pitch[0]]??null;
}
export function thaiSyllables(source){
 if(typeof source!=='string')return [];
 return source.trim().replace(/^\/|\/$/g,'').split(/[\s.|]+/u).filter(Boolean).map(ipa=>{
  const tone=lexicalTone(ipa);
  const clean=ipa.normalize('NFD').replace(/[\u0300\u0301\u0302\u030c˥˦˧˨˩̯̚͡]/gu,'');
  const match=clean.match(/^(.*?)([ieɛɯɤauoɔəː]+)([^ieɛɯɤauoɔəː]*)$/u);
  const unresolved=()=>({ipa,tone,runs:[],unresolved:true});
  if(!match)return unresolved();
  const [,head,nucleus,tail]=match;
  const heads=head.match(/tɕʰ|tɕ|[ptk]ʰ|./gu)||[];
  if(heads.some(x=>x!=='ʔ'&&!Object.hasOwn(onset,x))||heads.length>2||heads.includes('ʔ')&&heads.length>1)return unresolved();
  const ns=[];
  for(const ch of nucleus){
   if(ch==='ː'){if(!ns.length)return unresolved();ns.push(ns.at(-1));}
   else if(Object.hasOwn(vowel,ch))ns.push(vowel[ch]);else return unresolved();
  }
  if(!ns.length||ns.length>4)return unresolved();
  if(tail&&!Object.hasOwn(coda,tail)&&!['j','w','ʔ'].includes(tail))return unresolved();
  const runs=linearDisplayRuns({onset:heads.length?heads.map(x=>onset[x]):['ᄋ'],nucleus:ns,coda:Object.hasOwn(coda,tail)?[coda[tail]]:[]});
  if(Object.hasOwn(independentCoda,tail))runs.push({text:independentCoda[tail],role:'coda',scale:SCALE.coda});
  return {ipa,tone,runs,unresolved:false,phones:{onset:heads,nucleus,coda:tail}};
 });
}
