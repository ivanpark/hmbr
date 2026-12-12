import { convertWord } from './engine.js?v=20261211-coda';

// Records keep their original schema and contain only actual engine records.
// token_results preserves every spelling token and indexes back into records.
export function convertLexicalLookup(found,accent) {
  const records=[];
  const token_results=found.items.map(item=>{
    if (item.status!=='found') return {...item,record_index:null};
    const {entry,...token}=item;
    let record;
    try {
      record=convertWord(entry.ipa,{accent,spelling:entry.spelling,provenance:entry.provenance});
    } catch {
      // A lexical conversion exception is isolated to this record; do not
      // misreport an engine failure as an unknown word or fabricate output.
      return {...token,status:'conversion-error',record_index:null,source:{ipa:entry.ipa,provenance:entry.provenance},
        error:{code:'E-LEXICON-CONVERSION',message:'이 낱말의 사전 IPA를 변환하지 못했습니다. 다른 낱말의 결과는 유지됩니다.'}};
    }
    const record_index=records.push(record)-1;
    if (record.issues.length) return {...token,status:'unresolved',record_index,
      error:{code:record.issues[0].code,message:record.issues[0].message}};
    return {...token,status:'converted',record_index};
  });
  return {records,token_results,input_tokens:token_results.map(t=>t.input_token),
    ...(found.missing.length?{missing:found.missing}:{})};
}

export function lexicalSlots(records, tokenResults) {
  return tokenResults?.length
    ? tokenResults.map(token=>({token,record:token.record_index===null?null:records[token.record_index]}))
    : records.map(record=>({token:null,record}));
}
