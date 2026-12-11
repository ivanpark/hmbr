import test from 'node:test';
import assert from 'node:assert/strict';
import {convertWord} from '../js/engine.js';
import {createConnectedModel,evaluateConnected} from '../js/connected.js';
import {composeConnectedDisplay} from '../js/connected-composition.js';
const model=(entries,accent='ga')=>createConnectedModel(entries.map(([spelling,ipa])=>convertWord(ipa,{spelling,accent})),{accent});
const compose=(m,selection,options={})=>composeConnectedDisplay(evaluateConnected(m,options,selection));
const ipas=c=>c.words.map(w=>w.blocks.map(b=>b.ipa).join('.'));
test('Can I: actual coda-to-onset composition, optional weak form, reversible source',()=>{
 const m=model([['can','kæn'],['I','aɪ']]),before=JSON.stringify(m);
 const a=compose(m,['link:0']);assert.deepEqual(ipas(a),['kæ','naɪ']);assert.equal(a.words[0].blocks[0].runs[0].text,'캐');assert.equal(a.words[1].blocks[0].runs[0].text,'나');
 assert.deepEqual(ipas(compose(m,['weak:0','link:0'])),['kə','naɪ']);assert.deepEqual(ipas(compose(m,[])),['kæn','aɪ']);assert.equal(JSON.stringify(m),before);
 assert.deepEqual(ipas(compose(m,['link:0'],{pauses:[0]})),['kæn','aɪ']);
});
test('Where is: actual JV-R onset, not Korean L or an extra r',()=>{
 const a=compose(model([['where','wɛɹ'],['is','ɪz']]),['link:0']);assert.deepEqual(ipas(a),['wɛ','ɹɪz']);assert.equal(a.transfers[0].jamo_value,'JV-R');assert.equal(a.words[1].blocks[0].onset[0],'ꥶ');
});
test('five position-unassigned codas keep identity when moved; no change to source NFD',()=>{
 for(const [ipa,id] of [['θ','JV-TH'],['ð','JV-DH'],['ʒ','JV-ZH'],['tʃ','JV-CH'],['dʒ','JV-JH']]){
 const m=model([['','kæ'+ipa],['','ɪt']]);const a=compose(m,['link:0']);assert.deepEqual(ipas(a),['kæ',ipa+'ɪt']);assert.equal(a.transfers[0].jamo_value,id);assert.equal(m.records[0].serialization.status,'unavailable');
 }
});
test('RP linking r and chains, unsupported onset and composite coda retain linking fallback',()=>{
 assert.deepEqual(ipas(compose(model([['car','kɑː'],['is','ɪz']],'rp'),['r:0'])),['kɑː','ɹɪz']);
 assert.deepEqual(ipas(compose(model([['pick','pɪk'],['it','ɪt'],['up','ʌp']]),['link:0','link:1'])),['pɪ','kɪ','tʌp']);
 assert.deepEqual(ipas(compose(model([['sing','sɪŋ'],['it','ɪt']]),['link:0'])),['sɪŋ','ɪt']);
 assert.deepEqual(ipas(compose(model([['cats','kæts'],['eat','iːt']]),['link:0'])),['kæts','iːt']);
});
test('word stress scale and independent vowel tail sizes survive composition',()=>{
 const m=model([['','ˌkæ.ˈtæn'],['','aɪ']]);const a=compose(m,['link:0']);assert.equal(a.words[0].blocks[0].runs[0].scale,1);assert.equal(a.words[0].blocks[1].runs[0].scale,1.25);assert.equal(a.words[1].blocks[0].runs[1].scale,.5);
});
