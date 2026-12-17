// One reading at a time. Do not re-run a conversion, rebuild a card,
// interrupt audio or reset a learner's selections when switching.
import {modernEnglish} from './modern-hangul.js';
const key='hmbr.reading-mode.v1';
const bindings=new WeakMap();
const root=document.documentElement;
function stored() {
  try { return localStorage.getItem(key)==='modern' ? 'modern' : 'hmbr'; }
  catch { return 'hmbr'; }
}
let mode=stored();
root.dataset.reading=mode;
function change(next, persist) {
  if (next===mode) return;
  mode=next;
  root.dataset.reading=next;
  if (persist) {
    try { localStorage.setItem(key,mode); } catch { /* Still works in this tab. */ }
  }
  document.querySelectorAll('[data-reading-bound]').forEach(node=>bindings.get(node)?.(mode==='modern'));
}
export function onReading(node, update) {
  node.dataset.readingBound='';
  bindings.set(node,update);
  update(mode==='modern');
  return node;
}
export function readingLabel(node, hmbr, modern) {
  return onReading(node,isModern=>{ node.textContent=isModern ? modern : hmbr; });
}
export function readingSlot(host, text, scale=1, help=null) {
  // Hold original optical nodes off the page, including their listeners.
  const original=[...host.childNodes];
  let modern;
  return onReading(host,active=>{
    if (!active) {
      if (modern) host.replaceChildren(...original);
      return;
    }
    if (!modern) {
      modern=document.createElement(help && text ? 'button' : 'span');
      modern.className=text ? 'modern-glyph' : 'reading-unresolved';
      modern.lang='ko';
      modern.textContent=text || '표기 미확인';
      modern.style.fontSize=scale+'em';
      if (help && text) {
        modern.type='button';
        modern.classList.add('sound-help-trigger');
        modern.setAttribute('aria-label',text+' 소리내기');
        modern.setAttribute('aria-haspopup','dialog');
        modern.addEventListener('click',()=>help(modern));
      }
    }
    host.replaceChildren(modern);
  });
}
export function englishSlot(host, blocks, index) {
  const b=blocks[index];
  return readingSlot(host,modernEnglish(b,blocks[index+1]),b.runs.find(r=>r.role==='core')?.scale);
}
for (const bar of document.querySelectorAll('[data-reading-switch]')) {
  const group=document.createElement('div');
  group.className='reading-options';
  group.setAttribute('role','group');
  group.setAttribute('aria-label','발음 표기');
  for (const [value,title] of [['hmbr','훈민바름'],['modern','현용한글']]) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.readingMode=value;
    button.textContent=title;
    button.addEventListener('click',()=>change(value,true));
    onReading(button,()=>button.setAttribute('aria-pressed',String(value===mode)));
    group.append(button);
  }
  const label=document.createElement('span');
  label.className='reading-caption';
  readingLabel(label,'발음 표기','근사 표기');
  bar.append(label,group);
}
for (const node of document.querySelectorAll('[data-modern-label]')) {
  readingLabel(node,node.textContent,node.dataset.modernLabel);
}
window.addEventListener('storage',e=>{
  if (e.key===key || e.key===null) change(e.newValue==='modern'?'modern':'hmbr',false);
});
window.addEventListener('pageshow',e=>{if (e.persisted) change(stored(),false);});
