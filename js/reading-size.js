/* Device-local reading size shared by the current public pages. */
(()=>{
 const key='hmbr.reading-size.v1',levels=['100','125','150'],root=document.documentElement;
 function read(){try{const v=localStorage.getItem(key);return levels.includes(v)?v:'100';}catch{return '100';}}
 let value=read();root.dataset.hmbrText=value;
 function init(){
  const bar=document.createElement('div');bar.className='hmbr-reading-size';bar.setAttribute('role','group');bar.setAttribute('aria-label','페이지 글자 크기');
  const label=document.createElement('span');label.textContent='글자 크기';bar.append(label);
  const buttons=[];
  function apply(next,save){value=next;root.dataset.hmbrText=next;for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.size===next));if(save)try{localStorage.setItem(key,next);}catch{}}
  for(const [size,title] of [['100','기본'],['125','크게'],['150','더 크게']]){
   const b=document.createElement('button');b.type='button';b.dataset.size=size;b.textContent=title;b.setAttribute('aria-label',title+' '+size+'%');b.addEventListener('click',()=>apply(size,true));buttons.push(b);bar.append(b);
  }
  const header=document.querySelector('header');if(header)header.before(bar);else document.body.prepend(bar);
  apply(value,false);
  window.addEventListener('storage',e=>{if(e.key===key)apply(read(),false);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
