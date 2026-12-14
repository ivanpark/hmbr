import {isolatedJamoDisplay,linearDisplayRuns} from './display.js';
import {TONES} from './vietnamese-tone-v01.js';
for(const node of document.querySelectorAll('[data-jamo]')){
 node.replaceChildren(...Array.from(node.dataset.jamo,ch=>{
  const span=document.createElement('span');span.className='mapping-char';span.textContent=isolatedJamoDisplay(ch);return span;
 }));
}
const ns='http://www.w3.org/2000/svg';
for(const root of document.querySelectorAll('[data-vi-guide-tones]'))for(const [key,label] of [['ngang','ngang · 평평하게'],['huyen','huyền · 내리기'],['sac','sắc · 올리기'],['hoi','hỏi · 내렸다 올리기'],['nga','ngã · 내렸다 올리기'],['nang','nặng · 낮게 내렸다 올리기'],['checkedSac','sắc · 닫힌 음절'],['checkedNang','nặng · 닫힌 음절']]){
 const cell=document.createElement('div'),svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path'),text=document.createElement('span');
 cell.className='mapping-tone';svg.setAttribute('viewBox','0 0 60 40');svg.setAttribute('aria-hidden','true');p.setAttribute('d',TONES[key].path);svg.append(p);text.textContent=label;cell.append(svg,text);root.append(cell);
}

for(const root of document.querySelectorAll('[data-vi-examples]')){
 for(const [word,ipa,meaning,onset,nucleus,coda] of [
  ['ma','maː','귀신',['ᄆ'],['ᅡ','ᅡ'],[]],
  ['mẹ','mɛ','어머니',['ᄆ'],['ᅢ'],[]],
  ['mũ','mu','모자',['ᄆ'],['ᅮ'],[]]
 ]){
  const card=document.createElement('div');card.className='vi-example';
  const original=document.createElement('strong');original.lang='vi';original.textContent=word;
  const sounds=document.createElement('div');sounds.className='mapping-glyph vi-example-runs';
  for(const r of linearDisplayRuns({onset,nucleus,coda})){const s=document.createElement('span');s.className='vi-run-'+r.role;s.textContent=r.text;sounds.append(s);}
  const description=document.createElement('small');description.textContent='/'+ipa+'/ · '+meaning;card.append(original,sounds,description);root.append(card);
 }
}
