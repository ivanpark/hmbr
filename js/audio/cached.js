// Shared, same-origin cached reference audio; no API credentials in the browser.
export function createCachedAudio({onStatus=()=>{},onReady=()=>{},fetcher=globalThis.fetch,AudioClass=globalThis.Audio}={}){
 let data=new Map(),player=null,generation=0;
 const key=(locale,text)=>JSON.stringify([locale,String(text).trim()]);
 const root=new URL('../../assets/tts/',import.meta.url);
 const lookup=(locale,text)=>data.get(key(locale,text));
 async function load(){
  try{
   const r=await fetcher(new URL('manifest.json',root),{cache:'no-cache'});
   if(!r.ok)throw Error('manifest unavailable');
   const doc=await r.json();if(doc.schema!=='barumi-tts-cache/1'||!Array.isArray(doc.entries))throw Error('bad manifest');
   data=new Map(doc.entries.filter(e=>['en-US','en-GB','en-AU','th-TH','vi-VN'].includes(e.locale)&&typeof e.text==='string'&&/^[a-f0-9]{64}\.mp3$/.test(e.file)&&typeof e.voice==='string'&&e.voice.startsWith(e.locale+'-')).map(e=>[key(e.locale,e.text),e]));
  }catch{data=new Map();}
  onReady();
 }
 function stop(){generation++;if(player){player.pause();player=null;}}
 function play(locale,text,rate=1){
  const item=lookup(locale,text);
  if(!item||!AudioClass||![.75,.83,1,1.15].includes(rate)){onStatus('unavailable');return false;}
  stop();const id=generation;const a=new AudioClass(new URL(item.file,root).href);player=a;a.playbackRate=rate;
  a.onplaying=()=>{if(id===generation)onStatus('playing');};a.onended=()=>{if(id===generation){player=null;onStatus('ended');}};a.onerror=()=>{if(id===generation){player=null;onStatus('error');}};
  onStatus('starting');try{Promise.resolve(a.play()).catch(()=>{if(id===generation)onStatus('error');});return true;}catch{onStatus('error');return false;}
 }
 return {load,lookup,hasLocale:locale=>Array.from(data.values()).some(e=>e.locale===locale),stop,play};
}
