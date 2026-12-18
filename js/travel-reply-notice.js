import {speechAPI} from './vi-reply-mic.js?v=2';
const $=id=>document.getElementById(id);

// The announcement only opens the controls. Listening always needs a separate tap.
export function installReplyNotice(lang,openDefault){
 const language=lang==='th'?'태국어':'베트남어';
 const jump=$(lang+'-reply-jump'),welcome=$(lang+'-reply-welcome');
 const seenKey='hmbr.'+lang+'.reply-welcome.v1';
 function acknowledged(save=false){
   for(const store of ['localStorage','sessionStorage']){
     try{
       if(save)window[store].setItem(seenKey,'1');
       if(window[store].getItem(seenKey)==='1')return true;
     }catch{ /* Browsers can restrict storage. The lesson must still work. */ }
   }
   return false;
 }
 function showReply(shortcut=false){
   if(welcome?.open)welcome.close();
   acknowledged(true);
   // On the ordinary page keep the current search and selected conversation.
   if(!shortcut && !$('cards').querySelector('.vi-dialogue')){
     $('cards').querySelector('.travel-accordion-trigger')?.click();
   }
   if(shortcut || !$('cards').querySelector('.vi-dialogue')){
     openDefault();
   }
   const panel=$('cards').querySelector('.vi-dialogue');
   if(!panel)return;
   panel.open=true;
   requestAnimationFrame(()=>{
     panel.querySelector('summary').focus({preventScroll:true});
     panel.scrollIntoView({block:'start'});
   });
 }
 if(jump){
   jump.hidden=false;
   jump.onclick=()=>showReply();
 }
 window.addEventListener('hashchange',()=>{if(location.hash==='#reply')showReply(true);});
 if(location.hash==='#reply')showReply(true);
 else if(!location.hash && welcome?.showModal && !acknowledged()){
   if(!speechAPI()){
     $(lang+'-welcome-how').textContent='여기서는 '+language+'를 직접 입력해 주세요. 음성으로 들으려면 Safari나 Chrome에서 열어 보세요.';
     // Let Chromium lay out the visible textarea before the modal makes the page inert.
     $('cards').querySelector('.reply-field textarea')?.getBoundingClientRect();
   }
   $(lang+'-welcome-start').onclick=()=>showReply();
   $(lang+'-welcome-close').onclick=()=>welcome.close();
   welcome.addEventListener('close',()=>acknowledged(true));
   welcome.showModal();
 }
}
