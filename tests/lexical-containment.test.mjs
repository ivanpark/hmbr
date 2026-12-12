import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import { createHmbrServer } from '../api/server.mjs';
import { lookupLocal } from '../api/lexicon.mjs';
import { collectLookup, ownEntry, needsDictionary, parseLookupInput } from '../js/lookup-core.js';
import { convertLexicalLookup } from '../js/lexical-conversion.js';
import { createConnectedModel, evaluateConnected } from '../js/connected.js';
import { composeConnectedDisplay } from '../js/connected-composition.js';

const synthetic=(phrase,dict,examples={},corrections={})=>collectLookup(phrase,'rp',parseLookupInput(phrase,'rp'),examples,corrections,dict);
const slots=items=>items.map(t=>[t.token_index,t.spelling,t.status,t.record_index]);

test('lexicon matches own exact key, then lower, then upper; malformed winner never falls through',()=>{
  const data=Object.assign(Object.create({inherited:'ɪt'}),{
    I:'aɪ',i:'iː',CD:'siːdiː',cd:'kæd',August:'ɔːɡəst',august:'ɔːɡʌst',
    force:'fɔːs',FORCE:'fɔːɹs',BAD:'bæd',bad:null
  });
  assert.equal(ownEntry(data,'Force').key,'force');
  assert.equal(ownEntry(data,'Force').value,'fɔːs');
  assert.equal(ownEntry(data,'FORCE').value,'fɔːɹs');
  const r=synthetic('I i CD cd August august Force FORCE bad BAD inherited constructor toString',data);
  assert.deepEqual(r.entries.map(x=>[x.spelling,x.ipa]),[
    ['I','aɪ'],['i','iː'],['CD','siːdiː'],['cd','kæd'],['August','ɔːɡəst'],['august','ɔːɡʌst'],
    ['Force','fɔːs'],['FORCE','fɔːɹs'],['BAD','bæd']
  ]);
  assert.deepEqual(r.missing,['inherited','constructor','toString']);
  assert.equal(r.items[8].status,'malformed');
  assert.equal(r.items[8].source.provenance.matched_key,'bad');
  assert.equal(r.items[8].source.ipa,null);
  const realOwnConstructor=JSON.parse('{"constructor":"kənˈstɹʌktə"}');
  assert.equal(synthetic('constructor',realOwnConstructor).items[0].status,'found');
  const curated={i:{ipa:'iː',kind:'document-example'}};
  assert.equal(needsDictionary(parseLookupInput('I','rp'),curated,{}),false);
  assert.equal(synthetic('I',data,curated).entries[0].provenance.kind,'document-example');
});

test('invalid dictionary value shapes leave adjacent records and their positions visible',()=>{
  const found=synthetic('pick empty nope mult pad it', {
    pick:'pɪk',empty:'  ',nope:{},mult:'æd hɒk',pad:' '.repeat(1000)+'pɪk',it:'ɪt'
  });
  const result=convertLexicalLookup(found,'rp');
  assert.deepEqual(slots(result.token_results),[
    [0,'pick','converted',0],[1,'empty','malformed',null],[2,'nope','malformed',null],
    [3,'mult','malformed',null],[4,'pad','malformed',null],[5,'it','converted',1]
  ]);
  assert.deepEqual(result.records.map(r=>r.source.ipa),['pɪk','ɪt']);
  assert.equal(result.token_results[3].source.ipa,'æd hɒk');
  assert.equal(result.token_results[4].error.code,'E-LEXICON-IPA');
  const unresolved=convertLexicalLookup(synthetic('pick weird it',{pick:'pɪk',weird:'pɪkʰ',it:'ɪt'}),'rp');
  assert.deepEqual(slots(unresolved.token_results),[[0,'pick','converted',0],[1,'weird','unresolved',1],[2,'it','converted',2]]);
  assert.equal(unresolved.records[1].source.ipa,'pɪkʰ');
});

test('an unexpected word conversion throw is isolated, not called OOV',()=>{
  const found=synthetic('pick faulty it',{pick:'pɪk',faulty:'fɔːlti',it:'ɪt'});
  found.items[1].entry.ipa=' '.repeat(1000)+'pɪk'; // Force the converter guard after lookup.
  const r=convertLexicalLookup(found,'rp');
  assert.deepEqual(slots(r.token_results),[[0,'pick','converted',0],[1,'faulty','conversion-error',null],[2,'it','converted',1]]);
  assert.equal(r.token_results[1].error.code,'E-LEXICON-CONVERSION');
  assert.equal(r.records.length,2);
});

test('real lookup preserves punctuation on failure and after a curly apostrophe',async()=>{
  const r=convertLexicalLookup(await lookupLocal('pick it?’ nevereverwordxyz , up','rp'),'rp');
  assert.deepEqual(r.input_tokens,['pick','it?’','nevereverwordxyz,','up']);
  const model=createConnectedModel(r.records,{tokens:r.input_tokens,tokenResults:r.token_results});
  assert.equal(model.words[1].pause,true);
  assert.equal(model.words[2].pause,true);
  assert.equal(model.words[2].gap,true);
  assert.equal(model.words[3].label,'up');
  const cs=evaluateConnected(model,{pauses:[1,2]},['link:0','link:1','link:2']);
  assert.deepEqual(cs.applied,['link:0']);
  assert.deepEqual(cs.joins,[0]);
  assert.equal(cs.surface_records[2].display_status,'unavailable');
  const display=composeConnectedDisplay(cs);
  assert.deepEqual(display.transfers.map(t=>t.boundary),[0]);
  assert.deepEqual(display.words[2],{available:false,blocks:[]});
});

test('GA narrow boundary variants do not turn the following lexical gap into an adjacent word',async()=>{
  const r=convertLexicalLookup(await lookupLocal('it totallynonwordzzz up pick it','ga'),'ga');
  const model=createConnectedModel(r.records,{accent:'ga',tokens:r.input_tokens,tokenResults:r.token_results});
  const cs=evaluateConnected(model,{pauses:[0]},['link:0','link:1','link:3','unreleased:0:t2','glottal:0:t2']);
  assert.ok(cs.candidates.every(c=>c.boundary!==0&&c.boundary!==1));
  assert.deepEqual(cs.applied,['link:3']);
  assert.deepEqual(cs.joins,[3]);
  assert.equal(cs.words[1].ipa,'…');
});

async function api(t) {
  const token=randomBytes(28).toString('hex');
  const server=createHmbrServer({token});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  t.after(()=>new Promise(ok=>server.close(ok)));
  return async (path,input) => {
    const r=await fetch('http://127.0.0.1:'+server.address().port+path,{
      method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(input)
    });
    return [r.status,await r.json()];
  };
}

test('loopback /v1/convert and /v1/render contain RP alpha AD-HOC beta without changing the data',async t=>{
  const call=await api(t);
  for(const path of ['/v1/convert','/v1/render']){
    const [status,body]=await call(path,{text:'alpha AD-HOC beta',mode:'english',accent:'rp'});
    assert.equal(status,200);
    assert.equal(body.partial,true);
    assert.equal(body.review.all_source_examples,false);
    assert.equal(body.review.all_lexical_source_checked,false);
    assert.equal(body.review.any_unreviewed,true);
    assert.deepEqual(slots(body.token_results),[[0,'alpha','converted',0],[1,'AD-HOC','malformed',null],[2,'beta','converted',1]]);
    assert.deepEqual(body.records.map(r=>r.source.spelling),['alpha','beta']);
    assert.ok(body.records.every(r=>r.availability.visual_display==='available'));
    assert.equal(body.token_results[1].source.ipa,'æd hɒk');
    assert.equal(body.token_results[1].source.provenance.matched_key,'AD-HOC');
  }
  const [status,body]=await call('/v1/convert',{text:'alpha AD-HOC beta',mode:'english',accent:'ga'});
  assert.equal(status,200);
  assert.deepEqual(slots(body.token_results),[[0,'alpha','converted',0],[1,'AD-HOC','unresolved',1],[2,'beta','converted',2]]);
  assert.equal(body.records[1].source.ipa,'ˈædˈhɑːk');
  assert.equal(body.token_results[1].error.code,'E-VOWEL');
});

test('loopback mixed missing, all missing and no engine record lexical failures are distinct',async t=>{
  const call=await api(t);
  const [mixed,body]=await call('/v1/connected',{text:'pick zzlexicalnonwordxxx up pick it',options:{emphasis:[4]},selection:['link:0','link:1','link:3']});
  assert.equal(mixed,200);
  assert.equal(body.connected.records[1],null);
  assert.equal(body.connected.words[1].gap,true);
  assert.ok(body.connected.candidates.every(x=>x.boundary!==0&&x.boundary!==1));
  assert.deepEqual(body.connected.joins,[3]);
  const [none,oov]=await call('/v1/convert',{text:'zzlexicalnonwordxxx'});
  assert.equal(none,422);
  assert.equal(oov.error.code,'E-LOOKUP');
  assert.deepEqual(oov.error.missing,['zzlexicalnonwordxxx']);
  assert.deepEqual(slots(oov.error.token_results),[[0,'zzlexicalnonwordxxx','missing',null]]);
  const [malformed,lex]=await call('/v1/convert',{text:'ad-hoc'});
  assert.equal(malformed,422);
  assert.equal(lex.error.code,'E-LEXICON-IPA');
  assert.deepEqual(slots(lex.error.token_results),[[0,'ad-hoc','malformed',null]]);
});

test('corrected ordinary GA phrases have complete optical results through API',async t=>{
 const call=await api(t);
 for(const text of ['where is the hotel?','I am, therefore I think.']){
  const [status,body]=await call('/v1/convert',{text,mode:'english',accent:'ga'});
  assert.equal(status,200);assert.equal(body.partial,false);assert.ok(body.records.every(r=>r.availability.visual_display==='available'),text);
 }
});
