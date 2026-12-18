import {speechAPI,oneReply} from './vi-reply-mic.js?v=2';
import {vietnamese} from './vi-reply-translation.js?v=2';

const defaultProfile={
  lang:'vi',locale:'vi-VN',language:'베트남어',sample:'Còn năm phút nữa.',size:79,interpreter:vietnamese
};
const interpreters=new Set();

let current;
export function cancelReply(){current?.cancel();}
function hide(){
  cancelReply();
  for(const translator of interpreters)translator.releaseTranslation();
  document.querySelectorAll('.vi-reply').forEach(el=>el.clearReply());
}
window.addEventListener('pagehide',hide);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();});

const el=(name,cls,text)=>{
  const n=document.createElement(name);
  if(cls)n.className=cls;
  if(text)n.textContent=text;
  return n;
};
function button(cls,label){
  const b=el('button',cls,label);b.type='button';return b;
}

export function replyPanel({stopAudio,pronunciation,entrySwitch,profile=defaultProfile}){
  const {lang,locale,language,sample,size,interpreter}=profile;
  const {interpret,releaseTranslation,setupTranslation,translationReady}=interpreter;
  interpreters.add(interpreter);
  const box=el('div','vi-reply');
  const info=el('p','reply-note','상대방이 동의하면 버튼을 누르고 한 문장만 들어 보세요. 음성은 브라우저의 인식 서비스로 전송될 수 있어요. 바르미에는 저장하지 않아요.');
  const mic=button('reply-mic','현지인 대답 듣기');
  const status=el('p','reply-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const result=el('div','reply-result');
  const meaning=el('strong','reply-ko');meaning.setAttribute('aria-live','polite');
  const source=el('p','reply-note');
  const original=el('p','reply-vi');original.lang=lang;original.translate=false;
  const sounds=el('details','reply-sounds');
  sounds.append(el('summary','','훈민바름으로 읽기'));
  const erase=button('reply-clear','지우기');
  result.append(meaning,source,original,sounds,erase);result.hidden=true;
  const actions=el('div','reply-actions');
  const edit=button('reply-edit','직접 입력');
  const prepare=button('reply-pack','일반 문장 번역 준비');
  actions.append(edit,prepare);
  const hint=el('p','reply-note');
  const field=el('div','reply-field');
  const input=el('textarea');input.lang=lang;input.rows=2;input.maxLength=360;
  input.autocomplete='off';input.spellcheck=false;input.placeholder=sample;
  input.setAttribute('aria-label',language+' 대답 입력');
  const go=button('reply-go','한국어로 해석');
  field.append(input,go);field.hidden=true;
  box.append(info,mic,status,result,actions,field,hint);
  let capture,ctrl,preparing=false;
  function availability(){
    mic.hidden=!speechAPI();
    if(mic.hidden){
      info.textContent='이 브라우저에서는 마이크를 쓸 수 없어요. Safari나 Chrome으로 열거나 '+language+'를 직접 입력해 주세요.';
      if(result.hidden)field.hidden=false;
    }
    const ok=translationReady();
    prepare.hidden=ok;
    hint.textContent=ok?'일반 문장 번역 준비 완료 · 숫자와 금액은 원문도 확인하세요.':
      '시간·가격 등 짧은 답은 바로 해석해요. 일반 문장은 처음에 약 '+size+'MB를 받아요. Wi-Fi에서 준비해 주세요.';
    edit.hidden=mic.hidden && result.hidden;
    edit.textContent=field.hidden?(result.hidden?'직접 입력':'원문 수정'):'입력 닫기';
    edit.setAttribute('aria-expanded',String(!field.hidden));
  }
  function idle(){
    mic.textContent='현지인 대답 듣기';mic.disabled=false;mic.removeAttribute('data-live');
    prepare.disabled=edit.disabled=go.disabled=input.disabled=false;
    capture=null;preparing=false;box.removeAttribute('aria-busy');
    availability();
  }
  function cancel(){
    ctrl?.abort();ctrl=null;
    capture?.abort();
    if(preparing)releaseTranslation();
    if(current?.box===box)current=null;
    idle();status.textContent='';
  }
  function clear(){
    cancel();
    meaning.textContent=original.textContent=source.textContent=input.value='';
    result.hidden=field.hidden=true;
    sounds.open=false;
    while(sounds.children.length>1)sounds.lastElementChild.remove();
    availability();
  }
  function begin(){
    stopAudio();
    cancelReply();
    ctrl=new AbortController();current={box,cancel};
    return ctrl.signal;
  }
  function done(signal,message=''){
    if(signal.aborted)return;
    if(current?.box===box)current=null;
    idle();status.textContent=message;
  }
  async function render(text,signal){
    if(signal.aborted)return;
    idle();
    const sentence=text.normalize('NFC').trim();
    if(!sentence || sentence.length>360){
      done(signal,'한 번에 짧은 문장 하나만 말해 주세요.');return;
    }
    input.value=original.textContent=sentence;
    field.hidden=true;result.hidden=false;meaning.textContent=source.textContent='';
    sounds.open=false;
    while(sounds.children.length>1)sounds.lastElementChild.remove();
    sounds.hidden=!/\p{L}/u.test(sentence);
    availability();
    status.textContent='한국어로 해석하고 있어요…';box.setAttribute('aria-busy','true');
    prepare.disabled=go.disabled=true;
    try{
      const response=await interpret(sentence,signal);
      if(signal.aborted)return;
      if(response.needsPack){
        done(signal,'아래 ‘일반 문장 번역 준비’를 누르면 이 답도 해석해요.');return;
      }
      if(!response.ko){done(signal,'번역이 불확실해요. 숫자나 금액은 상대방에게 직접 확인해 주세요.');return;}
      meaning.textContent=response.ko;
      source.textContent=response.source+' · 인식과 번역에 오류가 있을 수 있어요.';
      done(signal);
    }catch{done(signal,'번역을 마치지 못했어요. 다시 준비하거나 더 짧게 말씀해 주세요.');}
  }
  sounds.addEventListener('toggle',()=>{
    if(sounds.open && original.textContent && sounds.children.length===1){
      if(/\d/.test(original.textContent))sounds.append(el('p','reply-note','숫자는 위 원문을 확인해 주세요.'));
      const reading=pronunciation(original.textContent);
      if(reading)sounds.append(reading,entrySwitch());
      else sounds.append(el('p','reply-note','이 표현의 발음은 아직 준비 중이에요. 위 원문을 확인해 주세요.'));
    }
  });
  erase.onclick=()=>{clear();(mic.hidden?input:mic).focus();};
  edit.onclick=()=>{
    cancel();
    field.hidden=!field.hidden;
    availability();
    if(!field.hidden)input.focus();
  };
  go.onclick=()=>{
    const value=input.value.trim();
    if(!value){status.textContent=language+' 대답을 입력해 주세요.';input.focus();return;}
    input.blur();render(value,begin());
  };
  mic.onclick=()=>{
    if(capture){capture.stop();return;}
    clear();
    const signal=begin();
    status.textContent='마이크를 준비하고 있어요…';
    mic.textContent='준비 중…';mic.disabled=true;prepare.disabled=true;
    const turn=oneReply(speechAPI(),{locale,
      onStart(){
        if(signal.aborted)return;
        mic.disabled=false;mic.textContent='여기까지 듣기';mic.dataset.live='true';
        status.textContent='듣고 있어요. 말이 끝나면 자동으로 멈춰요.';
      },
      onStopping(){if(!signal.aborted){mic.disabled=true;mic.textContent='인식 중…';}},
      onText:value=>render(value,signal),
      onError:msg=>done(signal,msg)
    });
    if(current?.box===box && !signal.aborted && result.hidden)capture=turn;
  };
  prepare.onclick=async()=>{
    if(preparing)return;
    const signal=begin();
    preparing=true;mic.disabled=prepare.disabled=go.disabled=input.disabled=edit.disabled=true;
    box.setAttribute('aria-busy','true');
    status.textContent='번역 파일을 준비하고 있어요…';
    try{
      const ok=await setupTranslation(n=>{if(!signal.aborted)status.textContent='번역 준비 중 · '+n+'%';});
      if(signal.aborted)return;
      if(!ok)throw Error('unsupported');
      if(original.textContent && field.hidden)await render(original.textContent,signal);
      else done(signal,'이제 대답을 들어 보세요.');
    }catch{done(signal,'번역 파일을 준비하지 못했어요. Wi-Fi에서 다시 시도해 주세요. 짧은 답은 계속 쓸 수 있어요.');}
  };
  box.clearReply=clear;box.refreshReply=availability;
  availability();
  return box;
}
