import test from 'node:test';
import assert from 'node:assert/strict';
import {matchingVoices,createBrowserAudio} from '../js/audio/core.js';
const us={voiceURI:'us',lang:'en-US',localService:true},uk={voiceURI:'uk',lang:'en_GB',localService:true},other={voiceURI:'au',lang:'en-AU'};
test('never silently substitute a different accent locale',()=>{assert.deepEqual(matchingVoices([uk,other,us],'ga'),[us]);assert.deepEqual(matchingVoices([uk,other,us],'rp'),[uk]);assert.deepEqual(matchingVoices([other],'rp'),[]);});
test('browser provider passes original English and rate, no IPA; no invented success',()=>{
 const calls=[],status=[];const synth={getVoices:()=>[us,uk],cancel:()=>calls.push('stop'),speak:u=>calls.push(u)};
 class Utterance{constructor(text){this.text=text;}}
 const a=createBrowserAudio({synth,Utterance,onStatus:s=>status.push(s)});
 assert.equal(a.play({text:'Can I pay by card?',accent:'ga',voiceURI:'uk'}),false);
 assert.equal(a.play({text:'Can I pay by card?',accent:'ga',voiceURI:'us',rate:.75}),true);
 const u=calls.at(-1);assert.equal(u.text,'Can I pay by card?');assert.equal(u.voice,us);assert.equal(u.rate,.75);assert.equal(status.at(-1),'starting');
 u.onstart();assert.equal(status.at(-1),'playing');a.stop();u.onend();assert.equal(status.at(-1),'idle');
});
test('no browser voice means unavailable',()=>{const a=createBrowserAudio({synth:null,Utterance:null});assert.equal(a.available,false);assert.deepEqual(a.voices('ga'),[]);assert.equal(a.play({text:'Hello',accent:'ga',voiceURI:'us'}),false);});

test('Australian reference voice uses only en-AU and does not fall back',()=>{
 const calls=[]; const synth={getVoices:()=>[us,uk,other],cancel(){},speak:u=>calls.push(u)};class Utterance{constructor(text){this.text=text;}}
 const a=createBrowserAudio({synth,Utterance});assert.deepEqual(a.voices('aus'),[other]);assert.deepEqual(matchingVoices([us,uk],'aus'),[]);assert.equal(a.play({text:'Hello',accent:'aus',voiceURI:'uk'}),false);assert.equal(a.play({text:'Hello',accent:'aus',voiceURI:'au'}),true);assert.equal(calls.at(-1).lang,'en-AU');assert.equal(calls.at(-1).voice,other);
});
