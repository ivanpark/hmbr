// Shared browser/API spelling policy. Own properties only; the winning row is
// authoritative even when malformed (do not silently fall through).
export const cleanWord = word => word.replace(/^[“”"‘’()\[\]]+|[.,!?;:“”"‘’()\[\]]+$/g, '');

export function parseLookupInput(phrase, accent) {
  if (!['rp','ga','aus'].includes(accent)) throw new Error('지원하지 않는 사전');
  if (phrase.length > 5000) throw new Error('입력은 5,000자 이내로 줄여 주세요.');
  const words=phrase.trim().split(/\s+/u).filter(Boolean);
  if (words.length > 100) throw new Error('한 번에 100단어까지 찾을 수 있습니다.');
  const tokens=[];
  for (const raw of words) {
    const spelling=cleanWord(raw);
    if (!spelling || /^[,;:.!?…—–]+$/u.test(spelling)) {
      if (tokens.length) tokens.at(-1).input_token+=raw;
      continue;
    }
    tokens.push({token_index:tokens.length,spelling,input_token:raw});
  }
  return tokens;
}

export function ownEntry(table, spelling) {
  // Non-exact mixed/title case favours the ordinary lower-case word.
  for (const key of new Set([spelling,spelling.toLowerCase(),spelling.toUpperCase()]))
    if (table && Object.hasOwn(table,key)) return {key,value:table[key]};
  return null;
}
export function needsDictionary(tokens, examples, corrections) {
  return tokens.some(({spelling})=>!ownEntry(examples,spelling)&&!ownEntry(corrections,spelling));
}

export function collectLookup(phrase, accent, tokens, examples, corrections, dict) {
  const entries=[], missing=[];
  const items=tokens.map(token=>{
    const {spelling}=token;
    const example=ownEntry(examples,spelling);
    const correction=example ? null : ownEntry(corrections,spelling);
    const match=example||correction||ownEntry(dict,spelling);
    if (!match) {
      missing.push(spelling);
      return {...token,status:'missing',error:{code:'E-LOOKUP',message:'사전에 없는 낱말입니다. IPA를 직접 입력해 주세요.'}};
    }
    const ipa=example||correction ? match.value?.ipa : match.value;
    const provenance=example ? {
      kind:match.value?.kind||'document-example',ref:match.value?.ref,review_status:'document-example',matched_key:match.key
    } : correction ? {
      kind:'dictionary-correction',file:'ipa-corrections.json',source_archive:'hmbr-web-v2.0(2).zip',
      accent,original_ipa:match.value?.original_ipa,reference_ipa:match.value?.reference_ipa,
      ref:match.value?.ref,checked_on:match.value?.checked_on,review_scope:match.value?.review_scope,
      review_status:'unreviewed',note:match.value?.note,matched_key:match.key
    } : accent==='aus' ? {
      kind:'supplied-dictionary',file:'dict-aus.json',accent,ref:"https://www.mq.edu.au/faculty-of-medicine-health-and-human-sciences/departments-and-schools/department-of-linguistics/our-research/phonetics-and-phonology/speech/phonetics-and-phonology/transcription/phonemic-broad-transcription-of-australian-english",review_status:'unreviewed',matched_key:match.key,note:'Macquarie HCE 예시 기반 소규모 실험 사전 · 개별 전사 검수 전'
    } : {
      kind:'supplied-dictionary',file:'dict-'+accent+'.json',source_archive:'hmbr-web-v2.0(2).zip',
      accent,review_status:'unreviewed',matched_key:match.key,
      note:accent==='rp'?'기존 자료 설명: 2023년 일부 기계 생성, 검수 전':'기존 자료 설명: CMU 계열. 개별 IPA와 변이 미검수'
    };
    const core=typeof ipa==='string' ? ipa.trim() : '';
    if (!core || ipa.length>1000 || /\s/u.test(core)) {
      return {...token,status:'malformed',source:{ipa:ipa??null,provenance},
        error:{code:'E-LEXICON-IPA',message:'사전의 IPA가 한 낱말의 유효한 입력 형식이 아닙니다. 원자료를 확인해 주세요.'}};
    }
    const entry={...token,ipa,provenance};
    entries.push(entry);
    return {...token,status:'found',entry};
  });
  return {entries,missing,items,source_input:phrase};
}
