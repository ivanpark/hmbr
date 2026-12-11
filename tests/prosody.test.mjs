import test from 'node:test';
import assert from 'node:assert/strict';
import {PATTERNS,pitchAt,recommendedPattern} from '../js/prosody/patterns.js';
test('conservative sentence-type examples',()=>{
 assert.equal(recommendedPattern('Where is baggage claim?'),'fall');
 assert.equal(recommendedPattern('Can I pay by card?'),'rise');
 assert.equal(recommendedPattern('I have a reservation.'),'fall');
 for(const s of ['Really?','Hello','Where is it? Can I pay?','Could I get coffee, please?'])assert.equal(recommendedPattern(s),null);
});
test('four bounded curves have the intended end movement',()=>{
 for(const p of Object.keys(PATTERNS))for(let i=0;i<=100;i++){const y=pitchAt(p,i/100);assert.ok(y>=0&&y<=1);}
 assert.ok(pitchAt('fall',1)<pitchAt('fall',.8));
 assert.ok(pitchAt('rise',1)>pitchAt('rise',.76));
 assert.ok(pitchAt('fallrise',1)>pitchAt('fallrise',.78));
 assert.ok(pitchAt('risefall',1)<pitchAt('risefall',.58));
});
