// One explicit, bounded utterance. Never listen continuously, even on Android.
export function speechAPI(){
  return globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
}
const messages={
  'not-allowed':'브라우저에서 마이크와 음성 인식을 허용해 주세요. 아이폰은 Safari에서 Siri 설정도 확인해 주세요.',
  'service-not-allowed':'이 브라우저에서 음성 인식을 쓸 수 없어요. Safari나 Chrome에서 열어 주세요.',
  'audio-capture':'마이크를 쓸 수 없어요. 통화 중인지, 마이크가 허용됐는지 확인해 주세요.',
  'language-not-supported':'기기에서 베트남어 음성 인식을 지원하지 않아요. 직접 입력해 주세요.',
  network:'음성 인식 서비스에 연결하지 못했어요. 인터넷 연결을 확인하거나 직접 입력해 주세요.',
  'no-speech':'대답이 들리지 않았어요. 조금 더 가까이에서 다시 시도해 주세요.',
  aborted:'듣기를 멈췄어요.'
};
export function oneReply(Recognizer,{onStart,onStopping,onText,onError,locale='vi-VN'}){
  const language=locale==='th-TH'?'태국어':'베트남어';
  let recognizer,ended=false,stopping=false,timer;
  function close(abort){
    if(ended)return;
    ended=true;clearTimeout(timer);
    if(!recognizer)return;
    recognizer.onresult=recognizer.onerror=recognizer.onend=recognizer.onstart=recognizer.onnomatch=null;
    try{ if(abort)recognizer.abort(); }catch{ /* already ended */ }
  }
  function fail(key){
    if(ended)return;
    close(true);
    onError((messages[key]||'베트남어를 인식하지 못했어요. 다시 듣거나 직접 입력해 주세요.').replace('베트남어',language));
  }
  function stop(){
    if(ended||stopping)return;
    stopping=true;onStopping();clearTimeout(timer);
    timer=setTimeout(()=>fail('no-speech'),5000);
    try{recognizer.stop();}catch{fail('aborted');}
  }
  try{
    recognizer=new Recognizer();
    recognizer.lang=locale;
    recognizer.continuous=false;
    recognizer.interimResults=false;
    recognizer.maxAlternatives=1;
    recognizer.onstart=()=>{
      if(ended||stopping)return;
      clearTimeout(timer);timer=setTimeout(stop,15000);onStart();
    };
    recognizer.onresult=event=>{
      if(ended)return;
      const text=Array.from(event.results||[]).filter(x=>x.isFinal)
        .map(x=>x[0]?.transcript?.trim()).filter(Boolean).join(' ');
      if(!text)return;
      close(true);onText(text);
    };
    recognizer.onerror=e=>fail(e.error);
    recognizer.onnomatch=()=>fail('no-speech');
    recognizer.onend=()=>fail('no-speech');
    timer=setTimeout(()=>fail('not-allowed'),30000);
    recognizer.start();
  }catch(e){fail(e.name==='NotAllowedError'?'not-allowed':'service-not-allowed');}
  return {stop,abort:()=>close(true)};
}
