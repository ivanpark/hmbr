import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseLookupInput,collectLookup} from '../js/lookup-core.js';
import {lookupText,nameIndex,resolveReadings} from '../js/chiangmai-readings.js';
import {modernEnglish,modernTravel} from '../js/modern-hangul.js';
const data=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
const d=data('chiangmai-lesson'),cards=[...d.essential,...d.cheeky,...d.vocab];
const examples=data('examples').rp,corrections=data('ipa-corrections').rp,dict=data('dict-rp');
const index=nameIndex(d);
const tokens=en=>{
 const text=lookupText(en);
 return collectLookup(text,'rp',parseLookupInput(text,'rp'),examples,corrections,dict).items;
};
const read=card=>resolveReadings(card,tokens(card.en),index);
const byId=id=>read(cards.find(c=>c.id===id));
const modern=w=>w.parts ? w.parts.map(modernTravel).join('') :
 w.blocks.map((b,i,a)=>modernEnglish(b,a[i+1])).join('');

test('Doi Suthep uses the full Thai name, keeps tone and coda and leaves RP untouched',()=>{
 const c=cards.find(c=>c.id==='E01'),base=tokens(c.en),original=JSON.stringify(base);
 assert.equal(base.at(-1).status,'missing');
 const found=resolveReadings(c,base,index);
 assert.deepEqual(found.map(w=>w.source),['rp','rp','rp','rp','thai']);
 const name=found.at(-1);
 assert.equal(name.text,'Doi Suthep');
 assert.equal(modern(name),'도이수텝');
 assert.deepEqual(name.parts.map(p=>p.tone),['mid','low','falling']);
 assert.equal(name.parts.at(-1).phones.coda,'p');
 assert.equal(JSON.stringify(base),original);
});
test('The longest matching bilingual name wins over English lookalikes',()=>{
 assert.deepEqual(byId('cm-doi-suthep-temple').map(modern),['왓프라탓도이수텝']);
 assert.equal(modern(byId('E15').at(-1)),'치앙마이');
 assert.deepEqual(byId('cm-chiang-rai-route').map(modern),['치앙마이','투','치앙라이']);
 assert.equal(read({en:'That is it.',th:'นั่น'})[0].source,'rp');
 assert.equal(read({en:'Suthep',th:'สุเทพ'})[0].source,'thai');
 assert.notEqual(read({en:'Suthep',th:'คน'})[0].source,'thai');
 assert.ok(read({en:'Doi, Suthepville',th:'ดอยสุเทพ'}).every(w=>w.source!=='thai'));
});
test('Sources remain distinct for local names, editorial GA and estimated readings',()=>{
 assert.ok(byId('cm-huen-muan-jai').every(w=>w.source==='ga'&&!w.parts));
 assert.equal(byId('cm-nimman')[0].source,'ga');
 assert.equal(byId('basic-011').at(-1).source,'estimate');
 assert.equal(modern(byId('basic-011').at(-1)),'언더스탠드');
 assert.deepEqual(byId('basic-015').map(w=>w.text),['Hot','food','water']);
 assert.equal(byId('cm-khao-soi-mae-sai').length,1);
 assert.equal(modern(byId('cm-arcade').at(-1)),'스리');
});
test('New shared names use aligned IPA or a labelled trial spelling, leaving neighbours intact',()=>{
 const c={en:'go Mueang now',th:'',ga:'ɡoʊ mɪn naʊ'};
 assert.deepEqual(read(c).map(w=>w.source),['rp','ga','rp']);
 const trial=read({...c,ga:'mɪn'});
 assert.deepEqual(trial.map(w=>w.source),['rp','estimate','rp']);
 assert.match(modern(trial[1]),/^[가-힣]+$/u);
 assert.equal(read({en:'ZQX',th:''})[0].source,'letters');
 assert.equal(read({en:'☀',th:''})[0].source,'unresolved');
});
test('All 158 supplied English lines produce HMBR and modern reading blocks without rewriting data',()=>{
 const before=JSON.stringify(d);
 assert.equal(cards.length,158);
 assert.equal([...index.values()].flat().length,29);
 for(const c of cards){
  const results=read(c);
  assert.ok(results.length,c.id);
  assert.deepEqual(results.flatMap(w=>w.text.split(' ')),tokens(c.en).map(t=>t.spelling),c.id);
  for(const w of results){
   assert.ok((w.parts||w.blocks)?.every(b=>b.runs?.length),c.id+' '+w.text);
   assert.match(modern(w),/^[가-힣]+$/u,c.id+' '+w.text);
  }
 }
 assert.equal(JSON.stringify(d),before);
});
