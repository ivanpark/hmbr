import { convertPhrase } from './engine.js?v=aus-trial';
import { lookup,loadJSON } from './dict.js?v=20261212-rp-unsweetened';
import { convertLexicalLookup, lexicalSlots } from './lexical-conversion.js?v=aus-trial';
import { pilotPhrase } from './pilot-lexicon.js?v=20261211-coda';
import { proportionalDisplayBlocks } from './display.js?v=20261211-coda';
import { prepareOpticalRenderer } from './optical.js';
import { englishSlot } from './reading-mode.js?v=2';
import { connectedController } from './connected-ui.js?v=reading-2';
import { pilotAudio } from './audio/pilot-audio.js?v=20261212-cached-audio';
import { prosodyController } from './prosody/overlay.js?v=reading-2';
const connected=connectedController();
const prosody=prosodyController();
const audio=pilotAudio();

const form = document.getElementById('pilot-form');
const area = document.getElementById('phrase');
const results = document.getElementById('results');
let request=0;
const library=loadJSON('../data/pilot-tourist-en-20261211.json?v=20261211');
const element = (name,text,className) => {
  const e=document.createElement(name);
  if(text!==undefined)e.textContent=text;
  if(className)e.className=className;
  return e;
};
function radio(name) {return form.querySelector('input[name="'+name+'"]:checked')?.value;}
function updateInputGuide(){
  const ipa=radio('mode')==='ipa';
  document.getElementById('phrase-label').textContent=ipa?'넓은 IPA(국제음성기호)를 입력하세요.':'영어 단어, 표현 또는 문장을 입력하세요.';
  area.placeholder=ipa?'예: /kæt/':'예: Where is the hotel?';
}
form.addEventListener('change',event=>{if(event.target.name==='mode')updateInputGuide();});
function message(text,cls='') {results.replaceChildren(element('p',text,cls));}
async function convert(event, pilotId=null) {
  event?.preventDefault();
  updateInputGuide();
  const id=++request;
  connected.clear();
  prosody.clear();
  audio.clear();
  // Keep the reusable panel outside the result subtree while it is replaced.
  document.querySelector('main').insertBefore(document.getElementById('audio-panel'),results);
  const text=area.value.trim(),accent=radio('accent'),mode=radio('mode');
  if(!text&&!pilotId) {message('변환할 표현이나 IPA를 입력해 주세요.','problem');return;}
  message('변환 및 글꼴 측정 중…');
  try {
    let records, tokenResults, curated=null, tokens=[];
    if(pilotId){curated=pilotPhrase(await library,pilotId);if(!curated)throw Error('알 수 없는 예시');form.querySelector('[name=accent][value=ga]').checked=true;records=curated.records;tokens=curated.inputTokens;}
    else if(mode==='ipa')records=convertPhrase(text,{accent}).records;
    else {
      const found=await lookup(text,accent);
      ({records,token_results:tokenResults,input_tokens:tokens}=convertLexicalLookup(found,accent));
    }
    const renderRun=records.some(r=>r.availability?.visual_display==='available')
      ?await prepareOpticalRenderer():null;
    if(id!==request)return;
    const content=document.createDocumentFragment();
    const slots=lexicalSlots(records,tokenResults);
    const incomplete=!!tokenResults?.some(t=>t.status!=='converted');
    if(curated){content.append(element('h2',curated.phrase.english),element('p',curated.phrase.korean),element('p',curated.phrase.usage_ko,'meta'));}
    if(!slots.length){content.append(element('p','변환할 수 있는 낱말이 없습니다.'));results.replaceChildren(content);return;}
    for(const {record:r,token} of slots){
      const card=element('article',undefined,'word-card');
      if(token)card.dataset.tokenIndex=String(token.token_index);
      if(!r){
        card.append(element('p',token.spelling,'word-title'),element('p',token.error.message,'problem'));
        if(typeof token.source?.ipa==='string')card.append(element('p','사전 원문: '+token.source.ipa,'ipa'));
        content.append(card);continue;
      }
      card.append(element('p',r.source.spelling||'IPA 직접 입력','word-title'));
      if(r.source.spelling&&mode!=='ipa'&&!incomplete)card.append(audio.wordButton(r.source.spelling));
      card.append(element('p','/'+r.source.ipa.replace(/^[/]|[/]$/g,'')+'/','ipa'));
      if(renderRun&&r.availability?.visual_display==='available'){
        const surface=element('div',undefined,'hmbr');
        surface.setAttribute('aria-label',r.source.ipa+' 발음 표기');
        const blocks=proportionalDisplayBlocks(r.display.blocks);
        for(const [i,block] of blocks.entries()){
          const b=element('span',undefined,'block');
          b.append(element('span','〔','bracket'));
          for(const run of block.runs)b.append(renderRun(run));
          b.append(element('span','〕','bracket'));
          surface.append(englishSlot(b,blocks,i));
        }
        card.append(surface);
      } else card.append(element('p','해당 IPA의 시각적 변환은 완결되지 않았습니다.','problem'));
      const status=r.serialization.status==='available'?'NFD 정본 사용 가능':'NFD 정본 평문 unavailable';
      card.append(element('p',status,'meta'));
      const source=r.source.provenance||{};
      const provenance=source.review_status==='cmudict-lexical-source-checked'?'CMU 사전 대조 · 어휘 IPA':source.review_status==='document-example'?'제2·3본 예시값':source.review_status==='unreviewed'?'사전 · 검수 전':'직접 입력 · 발음 확인 별도';
      card.append(element('p',provenance,'meta'));
      if(r.issues.length||r.warnings.length)
        card.append(element('p',[...r.issues,...r.warnings].map(x=>x.message).join(' '),'footnote'));
      content.append(card);
    }
    if(!curated&&accent==='aus')content.prepend(element('p','AUS HCE 실험판 · 44개 예시 사전 및 IPA 직접 입력 · 연음 미지원','meta'));
    results.replaceChildren(content);
    // Do not connect across missing dictionary words or present partial input as a whole phrase.
    if((curated||accent!=='aus')&&records.length && slots.length>1){
      document.getElementById('pilot-connected-expression').textContent=curated?.phrase.english||text;
      document.getElementById('pilot-connected-meaning').textContent=curated?.phrase.korean||'';
      connected.start(records,{accent:curated?'ga':accent,tokens,tokenResults},renderRun,{recommend:true});
      if(mode!=='ipa'&&!incomplete&&records.every(r=>r.availability?.visual_display==='available'))prosody.start(curated?.phrase.english||text);
    }
    if(mode!=='ipa'&&!incomplete&&records.length){
      const host=(curated||accent!=='aus')&&records.length>1?document.getElementById('connected-audio-host'):results;
      audio.setTarget(curated?.phrase.english||text,curated?'ga':accent,host);
    }
  }catch(error){if(id===request)message('변환 실패: '+error.message,'problem');}
}
form.addEventListener('submit',convert);
const shared=new URLSearchParams(location.hash.slice(1));
const fromIpa=shared.get('ipa');
const fromText=shared.get('text');
const sharedAccent=shared.get('accent');
const sharedPilot=shared.get('pilot');
library.then(pack=>{
  if(sharedPilot){const p=pack.phrases.find(p=>p.id===sharedPilot);if(p){area.value=p.english;convert(null,p.id);}else message('알 수 없는 여행 예시','problem');}
}).catch(()=>{if(sharedPilot)message('예시 자료를 불러오지 못했습니다.','problem');});
if(!sharedPilot&&(fromIpa||fromText)){
  const choose=fromIpa?'ipa':'english';
  form.querySelector('input[name="mode"][value="'+choose+'"]').checked=true;
  if(['rp','ga','aus'].includes(sharedAccent))
    form.querySelector('input[name="accent"][value="'+sharedAccent+'"]').checked=true;
  area.value=(fromIpa||fromText).slice(0,500);
  convert();
}
