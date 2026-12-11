import { convertWord } from './engine.js?v=20261211-coda';

// Explicit curated mode; does not alter general dictionary precedence.
export function pilotPhrase(pack,id) {
  const phrase=pack.phrases.find(p=>p.id===id);
  if(!phrase)return null;
  const records=phrase.words.map(w=>convertWord(w.ipa,{accent:'ga',spelling:w.spelling,provenance:{
    kind:'pilot-cmudict-reference',review_status:'cmudict-lexical-source-checked',
    ref:pack.source.source_ref,source_blob:pack.source.blob_sha,
    cmu_entry:w.cmu_entry,arpabet:w.arpabet,
    note:'문자 사전의 어휘 발음 대조 · 문장 억양/실제 발화 검증 아님',method:pack.source.method
  }}));
  return {phrase,records,inputTokens:phrase.words.map(w=>w.input_token)};
}
