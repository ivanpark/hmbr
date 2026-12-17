import {PATTERNS,NAMES,recommendedPattern,pitchAt} from './patterns.js?v=20261212';
const NS='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
export function prosodyController(){
 const stage=$('prosody-stage'),target=$('connected-hmbr'),svg=$('prosody-overlay'),controls=$('prosody-controls');
 const enabled=$('prosody-enabled'),pattern=$('prosody-pattern'),opacity=$('prosody-opacity'),label=$('prosody-label');
 let text='',active=false,frame=0;
 function hide(){svg.setAttribute('hidden','');svg.replaceChildren();}
 function draw(){
  frame=0;hide();
  if(!active)return;
  $('prosody-opacity-value').textContent=opacity.value+'%';
  const choice=pattern.value==='auto'?recommendedPattern(text):pattern.value;
  label.textContent=!enabled.checked?'억양 표시 꺼짐':!choice?'권장 예시를 정하기 어려운 문장입니다. 억양을 직접 선택해 주세요.':NAMES[choice]+' · '+(pattern.value==='auto'?'문장 유형에 따른 예시':'직접 선택한 예시');
  if(!enabled.checked||!PATTERNS[choice])return;
  const bounds=stage.getBoundingClientRect();
  if(bounds.width<=0||bounds.height<=0)return;
  // Measure ink rather than guessing text width. Group vertical overlaps into rows.
  // The optional lower reading represents the same speech, not another pitch row.
  const rects=Array.from(target.querySelectorAll('svg.ink-glyph'),g=>g.getBoundingClientRect())
   .filter(r=>r.width>0&&r.height>0).sort((a,b)=>a.top-b.top||a.left-b.left);
  const rows=[];
  for(const r of rects){
   const row=rows.find(q=>Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>=Math.min(q.bottom-q.top,r.height)*.45);
   if(row){row.top=Math.min(row.top,r.top);row.bottom=Math.max(row.bottom,r.bottom);row.left=Math.min(row.left,r.left);row.right=Math.max(row.right,r.right);}
   else rows.push({top:r.top,bottom:r.bottom,left:r.left,right:r.right});
  }
  rows.sort((a,b)=>a.top-b.top);
  const widths=rows.map(r=>Math.max(1,r.right-r.left)),total=widths.reduce((a,b)=>a+b,0);
  if(!total)return;
  svg.setAttribute('viewBox','0 0 '+bounds.width+' '+bounds.height);
  let offset=0;
  rows.forEach((r,i)=>{
   const w=widths[i],h=r.bottom-r.top,steps=Math.max(12,Math.ceil(w/5));
   const points=Array.from({length:steps+1},(_,j)=>{
    const f=j/steps,t=(offset+w*f)/total;
    return [r.left-bounds.left+w*f,r.top-bounds.top+h*(.94-.88*pitchAt(choice,t))];
   });
   const path=document.createElementNS(NS,'path');
   path.setAttribute('d',points.map(([x,y],j)=>(j?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' '));
   path.setAttribute('fill','none');path.setAttribute('stroke','#279ac2');path.setAttribute('stroke-width','3.5');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');path.setAttribute('opacity',String(Number(opacity.value)/100));
   svg.append(path);offset+=w;
  });
  svg.removeAttribute('hidden');
 }
 function schedule(){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);}
 for(const control of [enabled,pattern,opacity])control.addEventListener('input',schedule);
 new MutationObserver(schedule).observe(target,{childList:true,subtree:true});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(schedule).observe(stage);
 window.addEventListener('resize',schedule);
 return {clear(){active=false;text='';controls.hidden=true;hide();if(frame)cancelAnimationFrame(frame);frame=0;},start(value){text=value;active=true;pattern.value='auto';controls.hidden=false;schedule();}};
}
