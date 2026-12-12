import { convertWord } from './engine.js?v=20261211-coda';
import { CONSONANTS } from './registry.js';
import { proportionalDisplayBlocks } from './display.js?v=20261211-coda';

export const CONNECTED_COMPOSITION_PROFILE='connected-display-resyllabification-trial-20261212';

// A reversible pedagogical display layer, not a claim of obligatory phonetic
// resyllabification and not a replacement for the lexical NFD records.
// Each original vowel nucleus retains its word's stress and proportional sizes.
export function composeConnectedDisplay(snapshot) {
  const words=snapshot.records.map(r=>r ? ({
    available:r.availability?.visual_display==='available',
    blocks:r.canonicalModel.blocks.map((b,i)=>({...r.display.blocks[i],ipa:b.ipa,stress:b.stress})),
  }) : {available:false,blocks:[]});
  const transfers=[];
  const parse=ipa=>convertWord(ipa,{accent:snapshot.accent});
  const phonemes=r=>r.canonicalModel.phonemeTokens.map(t=>t.ipa);
  const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
  for(const c of snapshot.candidates){
    if(!c.active||c.kind!=='link'||c.boundary===null||!snapshot.joins.includes(c.boundary)||snapshot.pauses.includes(c.boundary))continue;
    const i=c.boundary,left=words[i],right=words[i+1];
    if(!left?.available||!right?.available||snapshot.words[i].display_notes.length||snapshot.words[i+1].display_notes.length)continue;
    const a=left.blocks.at(-1),b=right.blocks[0];
    if(!a||!b)continue;
    const ar=parse(a.ipa),br=parse(b.ipa);
    const at=ar.canonicalModel.phonemeTokens,bt=br.canonicalModel.phonemeTokens;
    const last=at.at(-1);
    if(last?.kind!=='consonant'||bt[0]?.kind!=='nucleus'||!CONSONANTS[last.ipa]?.onset)continue;
    const a2=parse(a.ipa.slice(0,-last.ipa.length)),b2=parse(last.ipa+b.ipa);
    if(![a2,b2].every(r=>r.availability.visual_display==='available'&&r.display.blocks.length===1))continue;
    if(!same(phonemes(a2),at.slice(0,-1).map(t=>t.ipa))||!same(phonemes(b2),[last.ipa,...bt.map(t=>t.ipa)]))continue;
    const oldSource=snapshot.records[i].canonicalModel;
    const sourceToken=oldSource.phonemeTokens.at(-1);
    if(sourceToken?.ipa!==last.ipa)continue;
    const fromUnit=oldSource.mappingUnits.find(u=>u.token_ids.includes(sourceToken.id));
    const toUnit=b2.canonicalModel.mappingUnits.find(u=>u.token_ids.includes(b2.canonicalModel.phonemeTokens[0].id));
    // Composite coda t+s has a different graphemic identity; do not silently split it.
    if(fromUnit?.jamo_values.length!==1||fromUnit.token_ids.length!==1||fromUnit.jamo_values[0]!==toUnit?.jamo_values[0])continue;
    left.blocks[left.blocks.length-1]={...a2.display.blocks[0],stress:a.stress};
    right.blocks[0]={...b2.display.blocks[0],stress:b.stress};
    transfers.push({boundary:i,candidate_id:c.id,ipa:last.ipa,jamo_value:toUnit.jamo_values[0],
      source_word_index:i,source_token_id:sourceToken.id,target_word_index:i+1,from:'coda',to:'onset'});
  }
  return {profile:CONNECTED_COMPOSITION_PROFILE,transfers,words:words.map(w=>({...w,blocks:proportionalDisplayBlocks(w.blocks)}))};
}
