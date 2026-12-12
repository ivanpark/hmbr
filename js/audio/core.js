// Barumi shared Audio Core. English orthographic practice only; not IPA/HMBR synthesis.
export const AUDIO_PROFILE='barumi-browser-audio-practice-20261212-aus';
export const accentLocale=accent=>accent==='ga'?'en-US':accent==='rp'?'en-GB':accent==='aus'?'en-AU':null;
export function matchingVoices(voices,accent){
  const locale=accentLocale(accent);
  return locale?voices.filter(v=>String(v.lang).replaceAll('_','-').toLowerCase()===locale.toLowerCase()).sort((a,b)=>Number(b.localService)-Number(a.localService)||Number(b.default)-Number(a.default)):[];
}
export function createBrowserAudio({synth=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,onStatus=()=>{}}={}){
  let generation=0,current=null;
  const available=!!(synth&&Utterance);
  const voices=accent=>available?matchingVoices(synth.getVoices(),accent):[];
  function stop(){generation++;if(available)synth.cancel();current=null;onStatus('idle');}
  function play({text,accent,voiceURI,rate=1}){
    const value=typeof text==='string'?text.trim():'';
    const voice=voices(accent).find(v=>v.voiceURI===voiceURI);
    if(!value||value.length>500||!voice||![.75,1,1.15].includes(rate)){onStatus('unavailable');return false;}
    stop();const id=generation;
    const utterance=new Utterance(value);current=utterance;
    utterance.lang=accentLocale(accent);utterance.voice=voice;utterance.rate=rate;
    utterance.onstart=()=>{if(id===generation)onStatus('playing');};
    utterance.onend=()=>{if(id===generation){current=null;onStatus('ended');}};
    utterance.onerror=()=>{if(id===generation){current=null;onStatus('error');}};
    onStatus('starting');
    try{synth.speak(utterance);return true;}catch{current=null;onStatus('error');return false;}
  }
  return {available,voices,play,stop,subscribe(fn){if(!available)return()=>{};synth.addEventListener('voiceschanged',fn);return()=>synth.removeEventListener('voiceschanged',fn);}};
}
