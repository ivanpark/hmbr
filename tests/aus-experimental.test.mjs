import test from 'node:test';
import assert from 'node:assert/strict';
import {convertWord} from '../js/engine.js';
import {AUS_VOWELS} from '../js/aus-hce.js';
test('AUS HCE: 20 atomic vowel categories render, without canonical export',()=>{
 const signatures=new Set();
 for(const [ipa,v] of Object.entries(AUS_VOWELS)){
  const r=convertWord('b'+ipa,{accent:'aus'});
  assert.equal(r.module_id,'en-AUS');assert.equal(r.source.ipa,'b'+ipa);
  assert.equal(r.availability.visual_display,'available',ipa);
  assert.equal(r.availability.connected_speech,'unavailable');
  assert.equal(r.serialization.status,'unavailable');
  assert.equal(r.canonicalModel.phonemeTokens.filter(t=>t.kind==='nucleus').length,1,ipa);
  assert.ok(r.warnings.some(w=>w.code==='W-AUS-EXPERIMENTAL'));
  if(v.approximation)assert.ok(r.warnings.some(w=>w.code==='W-AUS-APPROXIMATION'));
  signatures.add(v.codes.join('+'));
 }
 assert.equal(signatures.size,20);
});
test('AUS extension does not enable HCE-only vowels in RP or GA',()=>{
 for(const accent of ['rp','ga']) assert.notEqual(convertWord('kɐt',{accent}).availability.visual_display,'available');
});

import {lookupLocal} from '../api/lexicon.mjs';
import {convertLexicalLookup} from '../js/lexical-conversion.js';
test('AUS spelling subset has no RP fallback and isolates unknown words',async()=>{const found=await lookupLocal('high zznotaword how','aus');const out=convertLexicalLookup(found,'aus');assert.deepEqual(out.records.map(r=>r.source.ipa),['hɑe','hæɔ']);assert.equal(out.token_results[1].status,'missing');assert.ok(out.records.every(r=>r.module_id==='en-AUS'&&r.availability.visual_display==='available'));});