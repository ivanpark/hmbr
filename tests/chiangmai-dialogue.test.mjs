import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {thaiSyllables} from '../js/thai-display.js';
const d=JSON.parse(readFileSync(new URL('../data/chiangmai-lesson.json',import.meta.url)));
test('all 45 travel dialogues include 90 editorial IPA strings',()=>{
 const cards=[...d.essential,...d.cheeky];
 assert.equal(cards.length,45);
 for(const c of cards)for(const field of ['response_ipa','follow_ipa']){
  assert.ok(c[field],c.id+' '+field);
  const s=thaiSyllables(c[field]);
  assert.ok(s.length>0&&s.some(x=>!x.unresolved),c.id+' '+field);
 }
});