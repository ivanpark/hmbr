import { convertPhrase, convertWord } from './engine.js';
import { lookup } from './dict.js';
import { proportionalDisplayBlocks } from './display.js';
import { prepareOpticalRenderer } from './optical.js';

const form = document.getElementById('pilot-form');
const area = document.getElementById('phrase');
const results = document.getElementById('results');
const element = (name,text,className) => {
  const e=document.createElement(name);
  if(text!==undefined)e.textContent=text;
  if(className)e.className=className;
  return e;
};
function radio(name) {return form.querySelector('input[name="'+name+'"]:checked')?.value;}
function message(text,cls='') {results.replaceChildren(element('p',text,cls));}
async function convert(event) {
  event?.preventDefault();
  const text=area.value.trim(),accent=radio('accent'),mode=radio('mode');
  if(!text) {message('변환할 표현이나 IPA를 입력해 주세요.','problem');return;}
  message('변환 및 글꼴 측정 중…');
  try {
    let records, missing=[];
    if(mode==='ipa')records=convertPhrase(text,{accent}).records;
    else {
      const found=await lookup(text,accent);
      missing=found.missing;
      records=found.entries.map(e=>convertWord(e.ipa,{accent,spelling:e.spelling,provenance:e.provenance}));
    }
    const renderRun=records.some(r=>r.availability?.visual_display==='available')
      ?await prepareOpticalRenderer():null;
    const content=document.createDocumentFragment();
    if(missing.length)content.append(element('p','사전에 없는 낱말: '+missing.join(', ')+' — IPA를 직접 입력해 주세요.','problem'));
    if(!records.length){content.append(element('p','변환할 수 있는 낱말이 없습니다.'));results.replaceChildren(content);return;}
    for(const r of records){
      const card=element('article',undefined,'word-card');
      card.append(element('p',r.source.spelling||'IPA 직접 입력','word-title'));
      card.append(element('p','/'+r.source.ipa.replace(/^\\/|\\/\\$/g,'')+'/','ipa'));
      if(renderRun&&r.availability?.visual_display==='available'){
        const surface=element('div',undefined,'hmbr');
        surface.setAttribute('aria-label',r.source.ipa+' 훈민바름 시각화');
        for(const block of proportionalDisplayBlocks(r.display.blocks)){
          const b=element('span',undefined,'block');
          b.append(element('span','〔','bracket'));
          for(const run of block.runs)b.append(renderRun(run));
          b.append(element('span','〕','bracket'));
          surface.append(b);
        }
        card.append(surface);
      } else card.append(element('p','해당 IPA의 시각적 변환은 완결되지 않았습니다.','problem'));
      const status=r.serialization.status==='available'?'NFD 정본 사용 가능':'NFD 정본 평문 unavailable';
      card.append(element('p',status,'meta'));
      const source=r.source.provenance||{};
      const provenance=source.review_status==='document-example'?'제2·3본 예시값':source.review_status==='unreviewed'?'사전 · 검수 전':'직접 입력 · 발음 확인 별도';
      card.append(element('p',provenance,'meta'));
      if(r.issues.length||r.warnings.length)
        card.append(element('p',[...r.issues,...r.warnings].map(x=>x.message).join(' '),'footnote'));
      content.append(card);
    }
    results.replaceChildren(content);
  }catch(error){message('변환 실패: '+error.message,'problem');}
}
form.addEventListener('submit',convert);
const shared=new URLSearchParams(location.hash.slice(1));
const fromIpa=shared.get('ipa');
const fromText=shared.get('text');
const sharedAccent=shared.get('accent');
if(fromIpa||fromText){
  const choose=fromIpa?'ipa':'english';
  form.querySelector('input[name="mode"][value="'+choose+'"]').checked=true;
  if(['rp','ga'].includes(sharedAccent))
    form.querySelector('input[name="accent"][value="'+sharedAccent+'"]').checked=true;
  area.value=(fromIpa||fromText).slice(0,500);
  convert();
}
