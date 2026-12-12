import test from 'node:test';
import assert from 'node:assert/strict';
import {createCachedAudio} from '../js/audio/cached.js';
test('cached audio matches exact text and locale and rejects untrusted files',async()=>{
 const played=[];class A{constructor(url){this.url=url;}play(){played.push(this);return Promise.resolve();}pause(){}}
 const c=createCachedAudio({AudioClass:A,fetcher:async()=>({ok:true,json:async()=>({schema:'barumi-tts-cache/1',entries:[{locale:'en-AU',text:'Hello',voice:'en-AU-Standard-A',file:'a'.repeat(64)+'.mp3'},{locale:'th-TH',text:'Hello',voice:'th-TH-Standard-A',file:'../../secret.mp3'}]})})});
 await c.load();assert.equal(c.hasLocale('en-AU'),true);assert.equal(c.hasLocale('th-TH'),false);assert.equal(c.play('en-US','Hello'),false);assert.equal(c.play('en-AU','hello'),false);assert.equal(c.play('en-AU','Hello',.75),true);assert.equal(played[0].playbackRate,.75);c.stop();
});