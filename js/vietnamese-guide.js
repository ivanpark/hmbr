import {isolatedJamoDisplay} from './display.js';
import {TONES} from './vietnamese-tone-v01.js';
for(const node of document.querySelectorAll('[data-jamo]')){
 node.replaceChildren(...Array.from(node.dataset.jamo,ch=>{
  const span=document.createElement('span');span.className='mapping-char';span.textContent=isolatedJamoDisplay(ch);return span;
 }));
}
const root=document.getElementById('vi-guide-tones'),ns='http://www.w3.org/2000/svg';
for(const [key,label] of [['ngang','ngang'],['huyen','huyền'],['sac','sắc'],['hoi','hỏi'],['nga','ngã'],['nang','nặng'],['checkedSac','sắc · 닫힌 음절'],['checkedNang','nặng · 닫힌 음절']]){
 const cell=document.createElement('div'),svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path'),text=document.createElement('span');
 cell.className='mapping-tone';svg.setAttribute('viewBox','0 0 60 40');svg.setAttribute('aria-hidden','true');p.setAttribute('d',TONES[key].path);svg.append(p);text.textContent=label;cell.append(svg,text);root.append(cell);
}
