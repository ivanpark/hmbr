// Optional modern Hangul under the original HMBR. Restore the setting across pages.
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
  // One source syllable owns the two lines. Keep the original glyphs, audio
  // bindings, sizing and help buttons; restore the exact original DOM on close.
  host.dataset.readingPair='';
  const original=[...host.childNodes];
  let top,modern;
  return onReading(host,active=>{
    if (!active) {
      if (top) host.replaceChildren(...original);
      return;
    }
    if (!modern) {
      top=document.createElement('span');
      top.className='reading-main';
      top.lang='ko';
      modern=document.createElement(help && text ? 'button' : 'span');
      modern.className=text ? 'modern-glyph' : 'reading-unresolved';
      modern.lang='ko';
      modern.textContent=text || '표기 미확인';
      modern.style.fontSize=(scale*.86)+'em';
      if (help && text) {
        modern.type='button';
        modern.classList.add('sound-help-trigger');
        modern.setAttribute('aria-label',text+' 소리내기');
        modern.setAttribute('aria-haspopup','dialog');
        modern.addEventListener('click',()=>help(modern));
      }
    }
    top.append(...original);
    host.replaceChildren(top,modern);
  });
}
export function englishSlot(host, blocks, index) {
  const b=blocks[index];
  return readingSlot(host,modernEnglish(b,blocks[index+1]),b.runs.find(r=>r.role==='core')?.scale);
}
export function readingButton() {
  const button=document.createElement('button');
  button.type='button';
  button.dataset.readingMode='modern';
  button.className='reading-toggle';
  button.textContent='현용한글 보기';
  button.addEventListener('click',()=>change(mode==='modern' ? 'hmbr' : 'modern',true));
  return onReading(button,show=>button.setAttribute('aria-pressed',String(show)));
}
for (const bar of document.querySelectorAll('[data-reading-switch]')) {
  const caption=document.createElement('span');
  caption.className='reading-caption';
  caption.textContent='훈민바름 아래에 근사 표기';
  bar.append(readingButton(),caption);
}
for (const node of document.querySelectorAll('[data-modern-label]')) {
  readingLabel(node,node.textContent,node.dataset.modernLabel);
}
window.addEventListener('storage',e=>{
  if (e.key===key || e.key===null) change(e.newValue==='modern'?'modern':'hmbr',false);
});
window.addEventListener('pageshow',e=>{if (e.persisted) change(stored(),false);});
