import { englishSlot } from './reading-mode.js?v=2';
import { connectedController } from './connected-ui.js?v=reading-2';
import { convertPhrase } from './engine.js?v=aus-trial';
import { proportionalDisplayBlocks } from './display.js?v=20261211-coda';
import { prepareOpticalRenderer } from './optical.js?v=20260917-vowel-carrier';
import { lookup } from './dict.js?v=20261212-rp-unsweetened';
import { VERSION } from './registry.js';
import { convertLexicalLookup, lexicalSlots } from './lexical-conversion.js?v=aus-trial';
import { articulationCards, ARTICULATION_SOURCE } from './articulation.js?v=20261211-coda';
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
import { pilotAudio } from './audio/pilot-audio.js?v=20261212-cached-audio';
const connected = connectedController();
const audio = pilotAudio();
let request = 0, bundle = null;
const mode = () => document.querySelector('[name="mode"]:checked').value;
const accent = () => document.querySelector('[name="accent"]:checked').value;
function status(text = '', type = '') { $('status').textContent = text; $('status').className = `status ${type}`; }
function busy(value) { $('btn-convert').disabled = value; $('btn-connect').disabled = value; $('out-panel').setAttribute('aria-busy', String(value)); }
function invalidate() {
  request++; bundle = null; busy(false); status();
  $('btn-copy').disabled = true; $('btn-json').disabled = true;
  $('manual-copy').hidden = true; $('result-notes').hidden = true;
  clearArticulation(); connected.clear(); audio.clear();
  $('word-results').replaceChildren(el('p', '입력을 바꿨습니다. 변환하면 새 결과가 나타납니다.', 'empty-message'));
  $('record-inspector').replaceChildren(el('p', '변환 후 대응 정보를 확인할 수 있습니다.'));
  $('result-state').textContent = '입력 대기'; $('result-state').className = 'state';
}
function addNote(text) { $('result-notes').append(el('p', text)); $('result-notes').hidden = false; }
function render(result, renderRun, speech = false, audioText = '') {
  bundle = result;
  const records = result.records;
  const slots = lexicalSlots(records,result.token_results);
  const incomplete = !!result.token_results?.some(t=>t.status!=='converted');
  const ready = !incomplete && records.length > 0 && records.every(r => r.serialization.status === 'available');
  const displayReady = !incomplete && records.length > 0 && records.every(r => r.availability?.visual_display === 'available' || r.serialization.status === 'available');
  const review = records.some(r => r.analysis.status !== 'mapped' || r.source.provenance.review_status === 'unreviewed');
  $('word-results').replaceChildren(); $('record-inspector').replaceChildren(); $('result-notes').replaceChildren(); $('result-notes').hidden = true;
  $('manual-copy').hidden = true;
  $('result-state').textContent = !displayReady ? '미결 항목 있음' : !ready ? '표시 가능 · 평문 직렬화 제한' : review ? '검토 필요 · 시범 변환' : '시범 변환';
  $('result-state').className = `state${!ready || review ? ' warning' : ''}`;
  const notes = new Set();
  for (const {record:r,token} of slots) {
    const article = el('article', undefined, 'word-result');
    if (token) article.dataset.tokenIndex=String(token.token_index);
    if (!r) {
      article.append(el('p',token.spelling,'word-label'),el('p',token.error.message,'unavailable'));
      if (typeof token.source?.ipa==='string') article.append(el('p','사전 원문: '+token.source.ipa,'word-ipa'));
      $('word-results').append(article);
      continue;
    }
    const label = el('p', undefined, 'word-label'); label.append(el('span', r.source.spelling || 'IPA 직접 입력'));
    const provenance = r.source.provenance;
    label.append(el('span', provenance.kind === 'document-example' ? '문서 예시' : provenance.kind === 'dictionary-correction' ? '사전 · 개별 교정' : provenance.kind === 'supplied-dictionary' ? '사전 · 검수 전' : '직접 입력', 'source-chip'));
    article.append(label);
    if(audioText && !incomplete && r.source.spelling)article.append(audio.wordButton(r.source.spelling));
    if (r.availability?.visual_display === 'available' || r.serialization.status === 'available') {
      const display = el('div', undefined, 'hmbr');
      display.setAttribute('aria-label', `${r.source.spelling || r.source.ipa}, ${r.canonicalModel.blocks.length}개 음절블록`);
      const blocks=proportionalDisplayBlocks(r.display.blocks);
      for (const [i,b] of blocks.entries()) {
        const block = el('span', undefined, 'block');
        block.title = `/${b.ipa}/ · ${{primary:'제1강세',secondary:'제2강세',none:'무강세',unknown:'강세 미지정'}[b.stress]}`;
        block.append(el('span', '〔', 'bracket'));
        // 제2본 선형 조합을 따르며 실제 획의 외곽으로 크기를 맞춘다 (js/optical.js).
        // 모든 비율은 기본 글자 크기 기준. 블록에 강세 배율을 중첩하지 않는다.
        // 표시 전용 규칙이며 복사·저장은 NFD 직렬화를 그대로 쓴다.
        for (const run of b.runs) {
          block.append(renderRun(run));
        }
        block.append(el('span', '〕', 'bracket')); display.append(englishSlot(block,blocks,i));
      }
      article.append(display);
    } else {
      const unavailable = el('p', '직렬화 미결', 'unavailable');
      unavailable.append(el('small', '원문과 음소 구조는 전체 기록에 보존됩니다.'));
      article.append(unavailable);
    }
    article.append(el('p', `/${r.source.ipa.replace(/^\/|\/$/g,'')}/`, 'word-ipa'));
    $('word-results').append(article);
    for (const msg of [...r.issues, ...r.warnings]) notes.add(`${r.source.spelling || r.source.ipa}: ${msg.message}`);
    if (provenance.review_status === 'unreviewed') notes.add((provenance.note || '출처 미검수').replace(/[.。]$/u,'') + '. 사전의 IPA가 올바른지는 별도로 확인해 주세요.');
  }
  if ($('record-details').open) renderInspectors();
  if(accent()!=='aus')renderArticulation(records);else {clearArticulation();addNote('AUS HCE 실험판 · 44개 예시 사전 및 IPA 직접 입력 · 연음과 정본 복사는 미지원.');}
  if(accent()!=='aus'&&records.length && (speech || slots.length>1))connected.start(records,{accent:accent(),tokens:result.input_tokens || [],tokenResults:result.token_results},renderRun,{recommend:!speech});
  if(audioText && !incomplete)audio.setTarget(audioText,accent(),$('connected-panel').hidden?$('lab-audio-host'):$('connected-audio-host'));
  for (const note of notes) addNote(note);
  if (!ready) addNote('NFD 정본 평문을 만들 수 없는 단어가 포함되어 전체 자모열 복사를 제공하지 않습니다. 화면 표시와 구조형의 상태는 전체 기록에서 따로 확인할 수 있습니다.');
  $('btn-copy').disabled = !ready; $('btn-json').disabled = false;
  status(!displayReady ? '변환 가능한 항목과 미결 사유를 확인해 주세요.' : !ready ? '화면 표시 완료 · NFD 평문 제한은 전체 기록을 확인해 주세요.' : '변환했습니다.', displayReady ? 'ok' : '');
}
function clearArticulation() {
  $('articulation-panel').hidden = true;
  $('articulation-results').replaceChildren();
}
function renderArticulation(records) {
  clearArticulation();
  records.forEach((record, index) => {
    const cards = articulationCards(record);
    if (!cards.length) return;
    const word = el('details', undefined, 'articulation-word');
    const summary = el('summary');
    summary.append(el('strong', record.source.spelling || 'IPA 직접 입력'),
      el('span', `/${record.source.ipa.replace(/^\/|\/$/g, '')}/`, 'artic-ipa'),
      el('span', `${cards.length}개 조음 설명`, 'artic-count'));
    word.append(summary);
    const list = el('ol', undefined, 'articulation-cards');
    let populated = false;
    const populate = () => {
      if (populated) return;
      populated = true;
      for (const card of cards) {
        const item = el('li', undefined, 'artic-card');
        const heading = el('div', undefined, 'artic-head');
        const symbol = el('span', undefined, 'artic-symbol'); symbol.lang = 'ko';
        if (card.glyphs.length) card.glyphs.forEach((glyph, i) => {
          if (i) symbol.append(el('span', ' + ', 'artic-plus'));
          symbol.append(el('span', glyph));
        });
        else symbol.append(el('span', '미배당', 'artic-unresolved'));
        const sound = el('strong', card.sounds.map(s => `/${s}/`).join(' + '), 'artic-ipa');
        heading.append(symbol, sound);
        item.append(heading, el('p', `${card.syllable}번째 음절 · ${{onset:'초성',nucleus:'음절핵',coda:'종성'}[card.position]}${card.note ? ' · '+card.note.role : ''}`, 'artic-position'));
        if (card.note) {
          item.append(el('p', card.note.haerye, 'artic-haerye'));
          if (card.note.practice) item.append(el('p', '입으로 익히기. '+card.note.practice, 'artic-practice'));
          if (card.note.adapted) item.append(el('p', card.note.sourceNote, 'artic-source-note'));
          const source = el('a', `제2본 ${card.note.page}쪽`, 'artic-source');
          source.href = `${ARTICULATION_SOURCE.path}#page=${card.note.page}`; item.append(source);
        } else item.append(el('p', '현재 해례본에 독립 조음 설명이 없는 입력입니다. 원문을 보존하며 미결 대응을 임의로 채우지 않습니다.', 'artic-source-note'));
        if (card.positional_unassigned) item.append(el('p', 'Unicode 종성 위치형은 미배당이나 기존 초성형 자모를 독립 종성 자형으로 표시합니다.', 'artic-source-note'));
        else if (card.unresolved) item.append(el('p', '현재 입력의 자리별 자형은 미배당·미결입니다.', 'artic-source-note'));
        list.append(item);
      }
      word.append(list);
    };
    word.addEventListener('toggle', () => { if (word.open) populate(); });
    // The first word is immediately readable; long phrases build other cards
    // only when opened, while retaining an explanation for every result.
    if (index === 0) { word.open = true; populate(); }
    $('articulation-results').append(word);
  });
  $('articulation-panel').hidden = !$('articulation-results').children.length;
}
function renderInspectors() {
  $('record-inspector').replaceChildren();
  for (const record of bundle?.records || []) renderInspector(record);
}
$('record-details').addEventListener('toggle', () => {
  if ($('record-details').open && !$('record-inspector').querySelector('.record-inspect')) renderInspectors();
});
function renderInspector(r) {
  const section = el('section', undefined, 'record-inspect'); section.append(el('h3', r.source.spelling || r.source.ipa));
  const dl = el('dl');
  const pairs = [['원문 IPA',r.source.ipa],['분석 IPA',r.normalized_ipa || '미결 · 원문 참조'],['발음 기준',r.module_id],['음절 경계',r.analysis.syllabification.startsWith('inferred') ? '자동 추정 · 확인 필요' : r.analysis.syllabification === 'source-boundaries' ? '입력 경계·강세 표지' : '단일 모음핵'],['출처',r.source.provenance.ref || r.source.provenance.note || '사용자 직접 입력']];
  for (const [k,v] of pairs) dl.append(el('dt',k),el('dd',v,k.endsWith('IPA') ? 'ipa' : undefined)); section.append(dl);
  section.append(el('p', r.serialization.text === null ? '평문 unavailable · 미배당값을 대신 채우지 않았습니다.' : r.serialization.codepoints.join(' '), 'code'));
  const scroll = el('div',undefined,'table-scroll'), table = el('table');
  const caption = el('caption','음소와 자모 요소의 대응');caption.className='sr-only'; table.append(caption);
  const head = el('tr');for (const title of ['입력 음소','자모값','자리별 코드']) { const th = el('th',title); th.scope='col';head.append(th); }
  const thead=el('thead');thead.append(head);table.append(thead);const body=el('tbody');
  const tokens = new Map(r.canonicalModel.phonemeTokens.map(t => [t.id, t.ipa]));
  for (const m of r.canonicalModel.mappingUnits) {
    const row=el('tr');const sounds=m.token_ids.map(id=>tokens.get(id)).join(' + ') || '무음 초성';
    row.append(el('td',sounds,'ipa'),el('td',m.jamo_values.join(' + ') || '미결'),el('td',m.codepoints.map(c=>c ? `U+${c}`:'미배당').join(' ') || '미결'));body.append(row);
  }
  table.append(body);scroll.append(table);section.append(scroll);
  if (r.normalization_rules.length) section.append(el('p','기호 정규화: '+r.normalization_rules.map(x=>`${x.before} → ${x.after}`).join(', ')));
  $('record-inspector').append(section);
}
async function doConvert(event, speech = false) {
  event?.preventDefault(); const id=++request; const selectedMode=mode(), selectedAccent=accent();
  const input=(selectedMode==='english' ? $('in-english'):$('in-ipa')).value.trim();
  connected.clear(); audio.clear();
  bundle=null;$('btn-copy').disabled=true;$('btn-json').disabled=true;busy(true);status('소리를 살펴보는 중…');
  try {
    if (!input) throw new Error('영어 단어나 IPA를 입력해 주세요.');
    let result;
    if (selectedMode==='english') {
      const found=await lookup(input,selectedAccent);if(id!==request)return;
      if(!found.items.length)throw new Error('영어 단어를 입력해 주세요.');
      result={schema_version:VERSION,source_input:input,...convertLexicalLookup(found,selectedAccent)};
    } else result=convertPhrase(input,{accent:selectedAccent});
    if(id!==request)return;
    const renderRun=result.records.some(r=>r.availability?.visual_display==='available' || r.serialization.status==='available')
      ? await prepareOpticalRenderer() : null;
    if(id===request){
      render(result,renderRun,speech,selectedMode==='english'&&input.length<=500?input:'');
      if(selectedMode==='english'&&input.length>500)addNote('참고 음성은 500자 이하의 영어 표현에 제공됩니다.');
      if(speech&&selectedAccent==='aus')status('AUS 실험판은 아직 연음 변환을 지원하지 않습니다.');
      else if(speech){
        const panel=$('connected-panel');
        if(panel.hidden && !result.token_results?.some(t=>t.status!=='converted'))status('이 입력에서 제안할 연결 발음이 없습니다. 구·문장이나 GA button·winter로 연습해 보세요.');
        else if(!panel.hidden) {status('연결 후보를 준비했습니다. 추천을 살펴보고 원하는 부분을 켜세요.','ok');$('connected-title').focus({preventScroll:true});panel.scrollIntoView({behavior:'smooth',block:'start'});}
      }
    }
  }catch(error){if(id===request){clearArticulation();connected.clear();audio.clear();$('word-results').replaceChildren(el('p','결과를 만들지 못했습니다. 입력을 확인해 주세요.','empty-message'));$('record-inspector').replaceChildren();$('result-notes').hidden=true;$('manual-copy').hidden=true;$('result-state').textContent='입력 확인';status(error.message,'error');}}
  finally{if(id===request)busy(false);}
}
$('convert-form').addEventListener('submit',doConvert);
$('btn-connect').addEventListener('click',event=>doConvert(event,true));
for(const input of [$('in-english'),$('in-ipa')]){
  input.addEventListener('input',()=>{invalidate();document.querySelectorAll('[data-example]').forEach(b=>b.classList.remove('selected'));});
  input.addEventListener('keydown',e=>{if(e.key==='Enter' && (e.ctrlKey||e.metaKey))doConvert(e);});
}
for(const input of document.querySelectorAll('[name="mode"]'))input.addEventListener('change',()=>{invalidate();$('english-field').hidden=mode()!=='english';$('ipa-field').hidden=mode()!=='ipa';(mode()==='english'?$('in-english'):$('in-ipa')).focus();});
for(const input of document.querySelectorAll('[name="accent"]'))input.addEventListener('change',()=>{invalidate();doConvert();});
for(const button of document.querySelectorAll('[data-example]'))button.addEventListener('click',()=>{
  invalidate();document.querySelectorAll('[data-example]').forEach(b=>b.classList.toggle('selected',b===button));
  const word=button.dataset.example;
  if(button.dataset.accent)document.querySelector('[name="accent"][value="'+button.dataset.accent+'"]').checked=true;
  if(word==='catch') {document.querySelector('[name="mode"][value="ipa"]').checked=true;$('in-ipa').value='/kætʃ/';}
  else {document.querySelector('[name="mode"][value="english"]').checked=true;$('in-english').value=word;}
  $('english-field').hidden=mode()!=='english';$('ipa-field').hidden=mode()!=='ipa';doConvert();
});
$('font-size').addEventListener('input',e=>{$('word-results').style.setProperty('--output-size',`${e.target.value}px`);$('size-value').value=e.target.value;});
$('btn-copy').addEventListener('click',async()=>{
  if(!bundle || !bundle.records.length || bundle.token_results?.some(t=>t.status!=='converted') || bundle.records.some(r=>r.serialization.text===null))return;
  const text=bundle.records.map(r=>r.serialization.text).join(' ');const id=request;
  try{if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(text);if(id===request)status('자모열을 복사했습니다. 강세·출처도 보존하려면 전체 기록을 저장하세요.','ok');}
  catch{if(id!==request)return;$('copy-value').value=text;$('manual-copy').hidden=false;$('copy-value').focus();$('copy-value').select();status('아래 자모열을 선택해 직접 복사해 주세요.');}
});
$('btn-json').addEventListener('click',()=>{
  if(!bundle)return;const blob=new Blob([JSON.stringify({...bundle,...(connected.export()?{connected_speech:connected.export()}:{})},null,2)+'\n'],{type:'application/json;charset=utf-8'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='hmbr-records.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('기록 다운로드를 요청했습니다. 브라우저의 다운로드 목록을 확인해 주세요.','ok');
});
doConvert();
