import {createCachedAudio} from './cached.js?v=1';
import {createBrowserAudio,accentLocale} from './core.js?v=20261212-aus-audio';
const $=id=>document.getElementById(id);
export function pilotAudio(){
  const panel=$('audio-panel'),voiceSelect=$('audio-voice'),rate=$('audio-rate'),play=$('audio-play'),stop=$('audio-stop'),status=$('audio-status');
  const accentSelect=$('audio-accent');
  let accent='ga',text='',wordButtons=[];
  const audioAccent=()=>accentSelect.value==='match'?accent:accentSelect.value;
  const preferred=new Map();
  const messages={idle:'',starting:'재생 준비 중…',playing:'재생 중…',ended:'재생 완료',unavailable:'사용 가능한 음성이 없습니다.',error:'음성 재생에 실패했습니다. 기기의 영어 음성 설정을 확인해 주세요.'};
  const core=createBrowserAudio({onStatus:s=>{status.textContent=messages[s]||'';}});
  const cached=createCachedAudio({onReady:()=>refresh(),onStatus:s=>{status.textContent=messages[s]||'';}});
  const cachedFor=value=>cached.lookup(accentLocale(audioAccent()),value);
  function stopAll(){core.stop();cached.stop();}
  function refresh(){
    const selectedAccent=audioAccent(),previous=preferred.get(selectedAccent),voices=core.voices(selectedAccent);
    $('audio-locale').textContent=(selectedAccent==='ga'?'미국 영어 (en-US)':selectedAccent==='aus'?'호주 영어 (en-AU)':'영국 영어 (en-GB)')+(selectedAccent!==accent?' · 훈민바름과 다른 발음 기준의 비교 음성입니다.':' · 훈민바름 발음 기준 참고 음성');
    voiceSelect.replaceChildren();
    for(const v of voices){const o=document.createElement('option');o.value=v.voiceURI;o.textContent=v.name+(v.localService?' · 기기 음성':' · 외부 음성');voiceSelect.append(o);}
    if(voices.some(v=>v.voiceURI===previous))voiceSelect.value=previous;
    const cloud=!!cachedFor(text)||wordButtons.some(b=>cachedFor(b.dataset.audioText));
    if(cloud){const o=document.createElement('option');o.value='google-cache';o.textContent='Google Cloud · 저장 참고 음성';voiceSelect.append(o);if(previous==='google-cache'||!voices.length)voiceSelect.value='google-cache';}
    if(!voices.length&&!cloud){const o=document.createElement('option');o.textContent='사용 가능한 음성 없음';o.value='';voiceSelect.append(o);}
    play.disabled=!text||(voiceSelect.value==='google-cache'?!cachedFor(text):!voices.length);voiceSelect.disabled=!voices.length&&!cloud;
    wordButtons.forEach(b=>b.disabled=voiceSelect.value==='google-cache'?!cachedFor(b.dataset.audioText):!voices.length);
    status.textContent=cloud&&voiceSelect.value==='google-cache'?'Google Cloud 저장 음성 · 저장된 표현만 재생':!core.available?'이 브라우저는 음성 합성을 지원하지 않습니다.':!voices.length?'기기에 '+accentLocale(selectedAccent)+' 음성이 없습니다. 다른 발음 기준을 자동으로 대신 사용하지 않습니다.':'';
  }
  const speak=value=>{stopAll();return voiceSelect.value==='google-cache'?cached.play(accentLocale(audioAccent()),value,Number(rate.value)):core.play({text:value,accent:audioAccent(),voiceURI:voiceSelect.value,rate:Number(rate.value)});};
  play.addEventListener('click',()=>speak(text));stop.addEventListener('click',()=>stopAll());
  voiceSelect.addEventListener('change',()=>{preferred.set(audioAccent(),voiceSelect.value);stopAll();refresh();});accentSelect.addEventListener('change',()=>{stopAll();refresh();});rate.addEventListener('change',()=>stopAll());
  core.subscribe(refresh);window.addEventListener('pagehide',()=>stopAll());cached.load();
  return {
    clear(){stopAll();text='';wordButtons=[];panel.hidden=true;},
    setTarget(value,newAccent,host){text=value;accent=newAccent;host.append(panel);panel.hidden=false;refresh();},
    wordButton(word){const b=document.createElement('button');b.type='button';b.className='audio-word';b.textContent='낱말 듣기';b.setAttribute('aria-label',word+' 낱말 듣기');b.dataset.audioText=word;b.disabled=!core.voices(audioAccent()).length&&!cachedFor(word);b.addEventListener('click',()=>speak(word));wordButtons.push(b);return b;}
  };
}
