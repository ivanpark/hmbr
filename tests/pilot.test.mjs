import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { convertWord } from '../js/engine.js';
import { linearDisplayRuns, proportionalDisplayBlocks } from '../js/display.js';
const data=JSON.parse(await readFile(new URL('../data/pilot-tourist-en-20261211.json',import.meta.url),'utf8'));
test('tourist English pack is provisional, ten separate English/Korean learning candidates',()=>{
  assert.equal(data.phrases.length,10);
  assert.equal(new Set(data.phrases.map(p=>p.id)).size,10);
  for(const p of data.phrases){
    assert.ok(p.english && p.korean && p.usage_ko && p.scenario_ko);
    assert.equal(p.pronunciation_review,'pending-independent-review');
    assert.equal(p.authoring_status,'AI-proposed pilot phrase');
  }
});
test('five positional-unassigned codas preserve immutable graphemic identity',()=>{
  for(const [ipa,jv,glyph] of [['θ','JV-TH','ᅅ'],['ð','JV-DH','ᅂ'],['ʒ','JV-ZH','ᅆ'],['tʃ','JV-CH','ᅉ'],['dʒ','JV-JH','ᅈ']]){
    const r=convertWord('æ'+ipa);
    const unit=r.canonicalModel.mappingUnits.find(u=>u.jamo_values.includes(jv));
    assert.ok(unit);
    assert.equal(unit.positional_status,'unassigned');
    assert.equal(unit.display_fallback.codepoint,glyph.codePointAt(0).toString(16).toUpperCase());
    assert.equal(r.serialization.status,'unavailable');
    assert.equal(r.availability.structural,'complete');
    const visual=proportionalDisplayBlocks(r.display.blocks).flatMap(b=>b.runs);
    assert.equal(visual.at(-1).scale,.75);
    assert.equal(visual.at(-1).text,glyph);
  }
});
