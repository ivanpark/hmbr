import test from 'node:test';
import assert from 'node:assert/strict';
import {thaiSyllables,lexicalTone} from '../js/thai-display.js';
const one=x=>thaiSyllables(x)[0];
test('Thai tone metadata and explicit boundaries',()=>{
 assert.deepEqual(thaiSyllables('/kʰaʔ˦˥ kʰaʔ˥˩/').map(x=>x.tone),['high','falling']);
 assert.equal(lexicalTone('sùʔ'),'low');
 assert.equal(lexicalTone('paj'),null);
 assert.equal(lexicalTone('pàj˥˩'),null);
 assert.equal(thaiSyllables('sùʔ.tʰêːp | paj').length,3);
});
test('Thai experimental distinctions preserve aspiration and vowel quality',()=>{
 for(const [a,b] of [['pa','pʰa'],['pa','ba'],['ta','tʰa'],['ka','kʰa'],['tɕa','tɕʰa'],['pe','pɛ'],['poː','pɔː'],['pa','paː'],['ra','la']]){
  assert.equal(one(a).unresolved,false,a);
  assert.equal(one(b).unresolved,false,b);
  assert.notDeepEqual(one(a).runs,one(b).runs);
 }
 assert.ok(one('ʔaʔ').runs[0].text.startsWith('ᅘ'));
 for(const [ipa,glyph] of [['paj','ᅙ'],['paw','ᅇ'],['paʔ','ᅘ']]){
  assert.equal(one(ipa).unresolved,false);
  assert.deepEqual(one(ipa).runs.at(-1),{text:glyph,role:'coda',scale:.75});
 }
 assert.notDeepEqual(one('ʔa').runs,one('a').runs);
 assert.equal(one('zzz').unresolved,true);
});
