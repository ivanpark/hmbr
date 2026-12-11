import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmbrServer } from '../api/server.mjs';

const token = 'a-test-token-with-more-than-24-characters';
async function fixture(t, options={}) {
  const server = createHmbrServer({token,...options});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve())));
  const url = 'http://127.0.0.1:' + server.address().port;
  const call = (path, data, auth=token, headers={}) => fetch(url+path,{
    method: data === undefined ? 'GET' : 'POST',
    headers: {...(data === undefined ? {} : {'content-type':'application/json'}),
      ...(auth ? {authorization:'Bearer '+auth} : {}),...headers},
    ...(data === undefined ? {} : {body:JSON.stringify(data)})
  }).then(async r=>({status:r.status,body:await r.json()}));
  return {call};
}
test('internal API requires token, reports engine and refuses cross-origin browser requests',async t=>{
  const {call}=await fixture(t);
  assert.equal((await call('/health',undefined,null)).body.status,'ok');
  assert.equal((await call('/v1/capabilities',undefined,null)).status,401);
  assert.deepEqual((await call('/v1/capabilities')).body.accents,['rp','ga']);
  assert.equal((await call('/v1/convert',{text:'kætʃ',mode:'ipa' },token,{origin:'https://evil.invalid'})).body.error.code,'E-ORIGIN');
});
test('coda structure and display are available without inventing canonical T codepoints',async t=>{
  const {call}=await fixture(t);
  const r=await call('/v1/render',{text:'kætʃ',mode:'ipa'});
  assert.equal(r.status,200);
  const word=r.body.records[0];
  assert.equal(word.serialization.text,null);
  assert.equal(word.canonicalModel.status,'complete');
  assert.equal(word.availability.visual_display,'available');
  assert.equal(word.visual.plain_display_preview,'캐ᅉ');
  assert.equal(word.visual.blocks[0].runs.at(-1).scale,.75);
  assert.equal(r.body.rendering.startsWith('display-runs-only'),true);
});
test('connected speech detects affricate boundary despite unavailable serialisation',async t=>{
  const {call}=await fixture(t);
  const r=await call('/v1/connected',{text:'kætʃ ɪt',mode:'ipa',selection:['link:0']});
  assert.equal(r.status,200);
  assert.ok(r.body.suggested.includes('link:0'));
  assert.equal(r.body.connected.connected_ipa,'kætʃ‿ɪt');
});
test('unsupported language, excessive input, unknown dictionary words and rate limits fail',async t=>{
  const {call}=await fixture(t,{maxRequestsPerMinute:4});
  assert.equal((await call('/v1/convert',{text:'hi',language:'th'})).body.error.code,'E-LANGUAGE');
  assert.equal((await call('/v1/convert',{text:'a'.repeat(501),mode:'ipa'})).body.error.code,'E-TEXT');
  assert.equal((await call('/v1/convert',{text:'impossible_nonce_word_zzyzzz',mode:'english'})).body.error.code,'E-LOOKUP');
  assert.equal((await call('/v1/convert',{text:'pɪk',mode:'ipa'})).status,200);
  assert.equal((await call('/v1/convert',{text:'pɪk',mode:'ipa'})).status,429);
});

test('curated phrase IDs yield source provenance, exact viewer fragment and validated options',async t=>{
  const {call}=await fixture(t);
  const list=await call('/v1/capabilities');
  assert.equal(list.body.pilot_phrases.length,10);
  for(const p of list.body.pilot_phrases){
    const r=await call('/v1/convert',{text:p.id,mode:'pilot',accent:'ga'});
    assert.equal(r.status,200,p.id);
    assert.equal(r.body.viewer_fragment,'#pilot='+p.id);
    assert.equal(r.body.review.all_lexical_source_checked,true);
    assert.equal(r.body.review.sentence_prosody_verified,false);
    assert.ok(r.body.records.every(w=>w.availability.visual_display==='available'));
  }
  assert.equal((await call('/v1/convert',{text:'nonexistent',mode:'pilot'})).body.error.code,'E-PILOT-ID');
  assert.equal((await call('/v1/connected',{text:'kætʃ ɪt',mode:'ipa',options:{pauses:'bad'}})).body.error.code,'E-OPTIONS');
  assert.equal((await call('/v1/convert',{text:'???',mode:'english'})).body.error.code,'E-TEXT');
});
