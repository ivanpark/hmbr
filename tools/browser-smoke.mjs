import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('dist'), mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    // Keep device-only smoke checks deterministic with or without a production cache.
    if(url.pathname==='/assets/tts/manifest.json'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({schema:'barumi-tts-cache/1',entries:[]}));return;}
    const file=resolve(root,'.'+decodeURIComponent(url.pathname));
    if(file!==root&&!file.startsWith(root+sep))throw Error('outside root');
    const data=await readFile(file);
    res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream'});res.end(data);
  }catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=await mkdtemp(join(tmpdir(),'hmbr-browser-'));
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--disable-extensions','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
const origin='http://127.0.0.1:'+server.address().port;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let log='',socket;chrome.stderr.on('data',d=>{log+=d.toString()});
try{
  let port;
  // Chrome writes this file when a dynamically allocated DevTools port is ready.
  // The stderr banner alone can be delayed or suppressed on headless CI hosts.
  for(let i=0;i<300&&!port;i++){
    const raw=await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>null);
    if(raw){const n=Number(raw.split(/\r?\n/)[0]);if(Number.isInteger(n)&&n>0)port=n;}
    if(!port){if(chrome.exitCode!==null)throw Error(log);await sleep(100)}
  }
  assert.ok(port,'Chrome DevTools port did not become ready: '+log);
  const list=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  const target=list.find(t=>t.type==='page');
  assert.ok(target,'No browser page');
  socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true})});
  let seq=0;const pending=new Map(),errors=[];
  socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+(m.params.exceptionDetails.exception?.description||''))});
  const cmd=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
  const evaluate=async expression=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
  const wait=async(expression,label)=>{for(let i=0;i<120;i++){try{if(await evaluate(expression))return;}catch(e){if(!/context|navigat|target/i.test(String(e)))throw e;}await sleep(100)}throw Error(label+'; page: '+await evaluate('document.body?.innerText?.slice(0,1200)')+'; exceptions: '+errors.join('; '))};
  await cmd('Runtime.enable');await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await cmd('Page.navigate',{url:origin+'/index.html'});
  await wait("document.querySelector('#pilot-course-link')?.getBoundingClientRect().width>0 && document.querySelector('#lab-link')?.getBoundingClientRect().width>0",'Both audience entrances visible');
  for(const width of [390,320,1280]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:width<700});
    assert.ok(await evaluate("(()=>{const a=document.querySelector('#pilot-course-link'),b=document.querySelector('#lab-link'),x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return x.left<y.left && Math.abs(x.top-y.top)<1 && Math.abs(x.width-y.width)<1 && Math.abs(x.height-y.height)<1 && x.right<=y.left && y.right<=innerWidth && a.querySelector('small').textContent==='학습자용' && b.querySelector('small').textContent==='교육자용' && b.getAttribute('href')==='app.html'})()"));
  }
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  assert.ok(await evaluate("(()=>{const a=document.querySelector('#learner-guide-link'),b=document.querySelector('#understanding-link'),x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return x.left<y.left && Math.abs(x.top-y.top)<1 && Math.abs(x.width-y.width)<1 && Math.abs(x.height-y.height)<1 && a.getAttribute('href')==='guide.html' && b.getAttribute('href')==='review-brief-260916.html'})()"));
  for(const width of [320,390,1280]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:width<700});
    assert.ok(await evaluate("(()=>{const a=document.querySelector('#thai-travel-link'),b=document.querySelector('#thai-research-link'),x=a.getBoundingClientRect(),y=b.getBoundingClientRect(),old=document.querySelector('#understanding-link').getBoundingClientRect();return x.left<y.left && Math.abs(x.top-y.top)<1 && Math.abs(x.width-y.width)<1 && Math.abs(x.height-y.height)<1 && x.right<=y.left && y.right<=innerWidth && x.top>old.bottom && a.getAttribute('href')==='chiangmai-travel.html' && b.getAttribute('href')==='chiangmai.html' && document.querySelector('#thai-entrances-title').textContent==='훈민바름 태국어 실험판'})()"));
  }
  assert.ok(await evaluate("!document.querySelector('.statement') && !document.querySelector('.book-shelf') && !document.querySelector('.hero-specimen') && !!document.querySelector('#more-link') && document.querySelector('.hero-lead').textContent==='훈민바름은 세상 모든 말의 소리를 한글로 나타내려는 연구입니다.'"));
  await evaluate("document.querySelector('#more-link').click()");
  await wait("document.title==='훈민바름 더 알아보기' && document.querySelector('.specimen-card .word')?.textContent==='boost' && document.querySelectorAll('.book-card').length===4 && !!document.querySelector('#status') && !!document.querySelector('#principles')",'Research content relocated');
  await cmd('Page.navigate',{url:origin+'/index.html#books'});
  await wait("document.querySelector('#books a')?.getBoundingClientRect().width>0",'Old research fragment remains navigable');
  await cmd('Page.navigate',{url:origin+'/index.html'});
  await wait("document.querySelector('#learner-guide-link')?.getBoundingClientRect().width>0",'Home restored');
  await evaluate("document.querySelector('#learner-guide-link').click()");
  await wait("document.title==='훈민바름 길라잡이' && document.querySelector('#guide-start')?.getBoundingClientRect().width>0",'Learner guide is reachable');
  await cmd('Page.navigate',{url:origin+'/index.html'});
  await wait("document.querySelector('#understanding-link')?.getBoundingClientRect().width>0",'Homepage restored');
  await evaluate("document.querySelector('#understanding-link').click()");
  await wait("document.title==='훈민바름의 이해 · 훈민바름' && !!document.querySelector('#documents')",'Research understanding is reachable');
  await cmd('Page.navigate',{url:origin+'/index.html'});
  await wait("document.querySelector('#pilot-course-link')?.getBoundingClientRect().width>0",'Homepage restored again');
  await evaluate("document.querySelector('#pilot-course-link').click()");
  await wait("document.readyState==='complete' && document.querySelector('#pilot-form') && document.querySelector('#phrase')?.value==='' && !document.querySelector('#phrase-library') && document.querySelector('#connected-panel')?.hidden===true",'Clean learner entry');
  assert.ok(await evaluate("(()=>{const a=document.querySelector('[name=accent][value=aus]');return a?.disabled && !a.checked && a.closest('label').textContent.includes('WIP')})()"));
  assert.ok(await evaluate("document.querySelector('#pilot-form').firstElementChild.id==='phrase-label'"));
  await cmd('Page.navigate',{url:origin+'/pilot.html?case=airport&qa=1#pilot=airport-baggage'});
  await wait("!!document.querySelector('#results svg.ink-glyph')",'Preserved explicit curated phrase optical rendering');
  assert.ok(await evaluate("(()=>{const f=document.querySelector('#pilot-form');return f===document.querySelector('main > header').nextElementSibling && f.getBoundingClientRect().bottom<=document.querySelector('#connected-panel').getBoundingClientRect().top && !document.querySelector('#phrase-library')})()"));
  assert.equal(await evaluate("document.querySelector('#phrase-label').textContent"),'영어 단어, 표현 또는 문장을 입력하세요.');
  await evaluate("document.querySelector('#pilot-form [name=mode][value=ipa]').click()");
  assert.ok(await evaluate("document.querySelector('#phrase-label').textContent.includes('국제음성기호') && document.querySelector('#phrase').placeholder==='예: /kæt/'"));
  await evaluate("document.querySelector('#pilot-form [name=mode][value=english]').click()");
  assert.equal(await evaluate("document.querySelector('#phrase-label').textContent"),'영어 단어, 표현 또는 문장을 입력하세요.');


  await wait("Array.from(document.querySelectorAll('#results .el-coda[data-scale=\"0.75\"] svg text')).some(n=>n.textContent==='ᅈ')",'Independent /dʒ/ coda at 75%');
  assert.equal(await evaluate("document.fonts.check('1000px HMBR')"),true);
  assert.ok(await evaluate("Array.from(document.querySelectorAll('#results svg.ink-glyph')).every(s=>s.getAttribute('viewBox').split(' ').map(Number).every(Number.isFinite))"));
  assert.ok(await evaluate("document.querySelector('#results').textContent.includes('CMU 사전 대조')"));
  await wait("!document.querySelector('#connected-panel').hidden && document.querySelector('#connected-hmbr svg.ink-glyph') && document.querySelector('#connected-ipa').textContent.includes('wɛɹ‿ɪz')",'Phrase-first connected optical rendering');
  assert.ok(await evaluate("document.querySelector('#connected-panel').compareDocumentPosition(document.querySelector('#results')) & Node.DOCUMENT_POSITION_FOLLOWING"));
  await wait("Array.from(document.querySelectorAll('#connected-hmbr .el-coda[data-scale=\"0.75\"] svg text')).some(n=>n.textContent==='ᅈ')",'Connected independent /dʒ/ coda');
  await wait("!document.querySelector('#prosody-overlay').hasAttribute('hidden') && document.querySelector('#prosody-overlay path') && document.querySelector('#prosody-label').textContent.includes('하강')",'WH pedagogical overlay');
  await cmd('Page.navigate',{url:origin+'/pilot.html?case=payment#pilot=payment-card'});
  await wait("document.querySelector('#connected-ipa')?.textContent.includes('kən‿aɪ') && document.querySelector('#connected-hmbr svg.ink-glyph')",'Recommended weak form and linking');
  assert.ok(await evaluate("Array.from(document.querySelectorAll('#connected-hmbr svg text')).some(n=>n.textContent==='나')"));
  await evaluate("document.querySelector('#cs-weak-0').click()");
  await wait("document.querySelector('#connected-ipa').textContent.includes('kæn‿aɪ')",'Weak form independently disabled');
  assert.ok(await evaluate("Array.from(document.querySelectorAll('#connected-hmbr svg text')).some(n=>n.textContent==='캐')"));
  await evaluate("document.querySelector('#cs-link-0').click()");
  await wait("document.querySelector('#connected-ipa').textContent.includes('kæn aɪ')",'Link independently disabled');
  assert.ok(await evaluate("Array.from(document.querySelectorAll('#connected-hmbr svg text')).some(n=>n.textContent==='캔')"));
  assert.ok(await evaluate("document.querySelector('#connected-original').textContent.includes('kæn aɪ')"));
  await evaluate("document.querySelector('#connected-apply').click()");
  await wait("document.querySelector('#connected-ipa').textContent.includes('kən‿aɪ')",'Recommended forms restored');
  assert.ok(await evaluate("!document.querySelector('#audio-panel').hidden && document.querySelector('#connected-audio-host #audio-play') && document.querySelectorAll('#results .audio-word').length===5"));
  await wait("!document.querySelector('#prosody-overlay').hasAttribute('hidden') && document.querySelector('#prosody-overlay path') && document.querySelector('#prosody-label').textContent.includes('상승')",'Yes/no pedagogical overlay');
  const originalGlyphs=await evaluate("document.querySelector('#connected-hmbr').innerHTML");
  const firstContour=await evaluate("document.querySelector('#prosody-overlay path').getAttribute('d')");
  await evaluate("document.querySelector('#prosody-pattern').value='fallrise';document.querySelector('#prosody-pattern').dispatchEvent(new Event('input'))");
  await wait("document.querySelector('#prosody-label').textContent.includes('하강–상승')",'Fall-rise choice');
  assert.notEqual(await evaluate("document.querySelector('#prosody-overlay path').getAttribute('d')"),firstContour);
  await evaluate("document.querySelector('#prosody-opacity').value='25';document.querySelector('#prosody-opacity').dispatchEvent(new Event('input'))");
  await wait("document.querySelector('#prosody-overlay path')?.getAttribute('opacity')==='0.25'",'Overlay opacity');
  await evaluate("document.querySelector('#prosody-enabled').click()");
  await wait("document.querySelector('#prosody-overlay').hasAttribute('hidden')",'Overlay disabled');
  assert.equal(await evaluate("document.querySelector('#connected-hmbr').innerHTML"),originalGlyphs);
  await evaluate("document.querySelector('#prosody-enabled').click()");
  await wait("!document.querySelector('#prosody-overlay').hasAttribute('hidden')",'Overlay restored');
  const beforeResize=await evaluate("document.querySelector('#prosody-overlay').getAttribute('viewBox')");
  await cmd('Emulation.setDeviceMetricsOverride',{width:320,height:844,deviceScaleFactor:2,mobile:true});
  await wait("document.querySelector('#prosody-overlay').getAttribute('viewBox')!=="+JSON.stringify(beforeResize)+" && document.querySelector('#prosody-overlay path')",'Overlay responsive geometry');
  assert.ok(await evaluate("Array.from(document.querySelectorAll('#prosody-overlay path')).every(p=>!p.getAttribute('d').includes('NaN'))"));
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  assert.equal(await evaluate("document.querySelector('#audio-accent').value"),'match');
  // Mock the browser voice inventory for deterministic UI verification, not acoustic testing.
  await evaluate("Object.defineProperty(speechSynthesis,'getVoices',{configurable:true,value:()=>[{voiceURI:'mock-us',name:'Mock US',lang:'en-US',localService:true},{voiceURI:'mock-uk-f',name:'Mock UK Female',lang:'en-GB',localService:true},{voiceURI:'mock-uk-m',name:'Mock UK Male',lang:'en-GB',localService:false},{voiceURI:'mock-au',name:'Mock AU',lang:'en-AU',localService:true}]});speechSynthesis.dispatchEvent(new Event('voiceschanged'))");
  assert.equal(await evaluate("document.querySelector('#audio-voice').value"),'mock-us');
  const opticalBeforeVoice=await evaluate("document.querySelector('#connected-hmbr').innerHTML");
  await evaluate("document.querySelector('#audio-accent').value='rp';document.querySelector('#audio-accent').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelectorAll('#audio-voice option').length"),2);
  assert.ok(await evaluate("document.querySelector('#audio-locale').textContent.includes('다른 발음 기준')"));
  await evaluate("document.querySelector('#audio-voice').value='mock-uk-m';document.querySelector('#audio-voice').dispatchEvent(new Event('change'));document.querySelector('#audio-accent').value='match';document.querySelector('#audio-accent').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelector('#audio-voice').value"),'mock-us');
  await evaluate("document.querySelector('#audio-accent').value='rp';document.querySelector('#audio-accent').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelector('#audio-voice').value"),'mock-uk-m');
  assert.equal(await evaluate("document.querySelector('#connected-hmbr').innerHTML"),opticalBeforeVoice);
  await evaluate("document.querySelector('#audio-accent').value='aus';document.querySelector('#audio-accent').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelector('#audio-voice').value"),'mock-au');
  assert.ok(await evaluate("document.querySelector('#audio-locale').textContent.includes('en-AU')"));
  assert.equal(await evaluate("document.querySelector('#connected-hmbr').innerHTML"),opticalBeforeVoice);
  assert.equal(await evaluate("document.querySelector('#audio-rate').value"),'1');
  await evaluate("document.querySelector('#audio-rate').value='0.75';document.querySelector('#audio-rate').dispatchEvent(new Event('change'))");
  assert.ok(await evaluate("document.querySelector('#connected-ipa').textContent.includes('kən‿aɪ')"));
  await cmd('Page.navigate',{url:origin+'/pilot.html?case=ipa#ipa=k%C3%A6t%CA%83&accent=ga'});
  await wait("!!document.querySelector('#results svg.ink-glyph')",'IPA optical display');
  assert.equal(await evaluate("document.querySelector('#audio-panel').hidden"),true);
  assert.equal(await evaluate("document.querySelector('#prosody-controls').hidden"),true);
  await cmd('Page.navigate',{url:origin+'/app.html'});
  await wait("!!document.querySelector('[data-example=\"catch\"]') && !!document.querySelector('#word-results svg.ink-glyph') && document.querySelector('#word-results').textContent.includes('boost') && !document.querySelector('#btn-convert').disabled",'Reference application initial conversion and event handlers');
  assert.ok(await evaluate("(()=>{const a=document.querySelector('[name=accent][value=aus]');return a?.disabled && !a.checked && a.closest('label').textContent.includes('WIP')})()"));
  await wait("!document.querySelector('#audio-panel').hidden && document.querySelector('#word-results .audio-word')",'Lab word audio');
  assert.equal(await evaluate("document.title"),'소리풀기 · 훈민바름');
  await evaluate("document.querySelector('[data-example=\"pick it up\"]').click()");
  await wait("!document.querySelector('#connected-panel').hidden && document.querySelector('#connected-hmbr svg.ink-glyph') && document.querySelector('#connected-audio-host #audio-panel:not([hidden])')",'Lab phrase connected and audio');
  await evaluate("Object.defineProperty(speechSynthesis,'getVoices',{configurable:true,value:()=>[{voiceURI:'lab-us',name:'Mock US',lang:'en-US',localService:true},{voiceURI:'lab-uk',name:'Mock UK',lang:'en-GB',localService:true},{voiceURI:'lab-au',name:'Mock AU',lang:'en-AU',localService:true}]});speechSynthesis.dispatchEvent(new Event('voiceschanged'))");
  assert.equal(await evaluate("document.querySelector('#audio-voice').value"),'lab-uk');
  await evaluate("document.querySelector('#audio-accent').value='ga';document.querySelector('#audio-accent').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelector('#audio-voice').value"),'lab-us');
  await evaluate("document.querySelector('#audio-accent').value='aus';document.querySelector('#audio-accent').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelector('#audio-voice').value"),'lab-au');
  await evaluate("document.querySelector('[data-example=\"catch\"]').click()");
  await wait("Array.from(document.querySelectorAll('#word-results .el-coda[data-scale=\"0.75\"] svg text')).some(n=>n.textContent==='ᅉ')",'catch coda display');
  assert.equal(await evaluate("document.querySelector('#btn-copy').disabled"),true);
  assert.equal(await evaluate("document.querySelector('#audio-panel').hidden"),true);
  await evaluate("document.querySelector('#in-ipa').value='/kætʃ ɪt/';document.querySelector('#btn-connect').click()");
  await wait("Array.from(document.querySelectorAll('#connected-hmbr .el-coda svg text')).some(n=>n.textContent==='ᅉ')",'Connected-speech coda display');
  await evaluate("document.querySelector('[name=mode][value=english]').click(); const input=document.querySelector('#in-english'); input.value='alpha AD-HOC beta'; input.dispatchEvent(new Event('input')); document.querySelector('#btn-convert').click()");
  await wait("document.querySelector('#word-results [data-token-index]:nth-child(3) svg.ink-glyph') && document.querySelector('#word-results [data-token-index]:nth-child(2)').textContent.includes('æd hɒk')",'Lab malformed row with good optical neighbours');
  assert.ok(await evaluate("(()=>{const r=[...document.querySelectorAll('#word-results .word-result')];return r.length===3 && r[0].textContent.includes('alpha') && r[0].querySelector('svg.ink-glyph') && !r[1].querySelector('svg.ink-glyph') && r[2].textContent.includes('beta') && document.querySelector('#btn-copy').disabled && !document.querySelector('#btn-json').disabled && document.querySelector('#audio-panel').hidden})()"));
  assert.ok(await evaluate("document.querySelector('#connected-ipa').textContent.includes('…') && !document.querySelector('#connected-ipa').textContent.includes('‿')"));
  await cmd('Page.navigate',{url:origin+'/pilot.html?case=lexical-containment#text=alpha+AD-HOC+beta&accent=rp'});
  await wait("document.querySelector('#results [data-token-index]:nth-child(3) svg.ink-glyph') && document.querySelector('#results [data-token-index]:nth-child(2)').textContent.includes('æd hɒk')",'Learner malformed row with good optical neighbours');
  assert.ok(await evaluate("(()=>{const r=[...document.querySelectorAll('#results .word-card')];return r.length===3 && r[0].textContent.includes('alpha') && r[0].querySelector('svg.ink-glyph') && !r[1].querySelector('svg.ink-glyph') && r[2].textContent.includes('beta') && document.querySelector('#audio-panel').hidden && document.querySelector('#prosody-controls').hidden})()"));
  await cmd('Page.navigate',{url:origin+'/pilot.html?case=lexical-gap#text=pick+zzlexicalnonwordxxx+up+pick+it&accent=rp'});
  await wait("document.querySelector('#cs-link-3') && document.querySelector('#connected-ipa').textContent.includes('…')",'Learner keeps legal connected boundary after missing-token gap');
  assert.ok(await evaluate("!document.querySelector('#cs-link-0') && !document.querySelector('#cs-link-1') && document.querySelector('#connected-ipa').textContent.includes('pɪk‿ɪt')"));
  // Exercise ordinary GA lookup, not the curated phrase library.
  await cmd('Page.navigate',{url:origin+'/pilot.html?case=ga-dictionary-corrections#text=where+is+the+hotel%3F&accent=ga'});
  await wait("(()=>{const r=[...document.querySelectorAll('#results .word-card')];return r.length===4 && r[0].querySelector('.ipa')?.textContent==='/wɛɹ/' && r[3].querySelector('.ipa')?.textContent==='/hoʊˈtɛl/' && r.every(x=>x.querySelector('svg.ink-glyph'))})()", 'Ordinary GA where is the hotel lookup and optical rendering');
  assert.ok(await evaluate("document.querySelector('#connected-hmbr svg.ink-glyph') && !document.querySelector('#connected-ipa').textContent.includes('…')"));
  await cmd('Page.navigate',{url:origin+'/chiangmai.html'});
  await wait("document.querySelectorAll('#cards article').length===30",'Chiang Mai essential expressions');
  await evaluate("document.querySelector('[data-mode=cheeky]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),15);
  assert.equal(await evaluate("document.querySelectorAll('#cards .solution > .thai-hmbr').length"),15);
  assert.equal(await evaluate("document.querySelectorAll('#cards .english-hmbr').length"),15);
  await evaluate("document.querySelector('[data-mode=vocab]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),59);
  await evaluate("document.querySelector('[data-mode=essential]').click()");
  assert.ok(await evaluate("document.querySelector('#showTones').checked && document.querySelectorAll('#cards .solution > .thai-hmbr').length===30 && document.querySelectorAll('#cards .english-hmbr').length===30 && document.querySelector('.tone-cell .travel-glyph') && document.querySelector('.tone-cell svg path')"));
  await evaluate("document.querySelector('#showTones').click()");
  assert.ok(await evaluate("document.querySelector('.tone-cell svg[display=none]') && document.querySelector('.tone-cell .travel-glyph')"));
  await evaluate("document.querySelector('#showTones').click()");
  await evaluate("document.querySelector('#practice').click()");
  assert.ok(await evaluate("document.querySelector('#cards .solution[hidden]')"));
  await evaluate("document.querySelector('#cards .reveal').click()");
  assert.ok(await evaluate("document.querySelector('#cards .solution:not([hidden])')"));
  await evaluate("Object.defineProperty(speechSynthesis,'getVoices',{configurable:true,value:()=>[{voiceURI:'mock-th',name:'Thai',lang:'th-TH',localService:true},{voiceURI:'mock-au',name:'AU',lang:'en-AU',localService:true}]});speechSynthesis.dispatchEvent(new Event('voiceschanged'));document.querySelector('#enAccent').value='en-AU';document.querySelector('#enAccent').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.querySelector('#thVoice').value"),'mock-th');
  assert.equal(await evaluate("document.querySelector('#enVoice').value"),'mock-au');
  assert.ok(await evaluate("Array.from(document.querySelectorAll('[data-speech-lang]')).every(b=>!b.disabled)"));
  await evaluate("Object.defineProperty(speechSynthesis,'getVoices',{configurable:true,value:()=>[{voiceURI:'mock-au',name:'AU',lang:'en-AU',localService:true}]});speechSynthesis.dispatchEvent(new Event('voiceschanged'))");
  assert.ok(await evaluate("Array.from(document.querySelectorAll('[data-speech-lang=th]')).every(b=>b.disabled) && Array.from(document.querySelectorAll('[data-speech-lang=en]')).every(b=>!b.disabled)"));

  assert.ok(await evaluate("!document.querySelector('[data-mode=personal]') && !document.querySelector('#personal-form') && !!document.querySelector('#shared-form')"));
  await evaluate("localStorage.setItem('barumi.chiangmai.personal.v1',JSON.stringify([{id:'P-test',ko:'기존 자료',en:'',th:'',note:''}]))");
  await cmd('Page.navigate',{url:origin+'/chiangmai.html?legacy=reload'});
  await wait("document.querySelector('#legacy-drafts')?.hidden===false",'Legacy draft backup remains accessible');
  assert.ok(await evaluate("JSON.parse(localStorage.getItem('barumi.chiangmai.personal.v1'))[0].ko==='기존 자료'"));
  assert.ok(await evaluate("!document.querySelector('#shared-code') && !!document.querySelector('#shared-ko')"));
  await evaluate("localStorage.removeItem('barumi.chiangmai.personal.v1')");
  await cmd('Page.navigate',{url:origin+'/chiangmai-travel.html'});
  await wait("document.querySelectorAll('#cards article').length===30 && document.querySelector('.english-hmbr[data-ready=true] .travel-glyph')",'Simple traveler page RP lookup');
  assert.ok(await evaluate("document.querySelector('#enAccent').value==='en-GB' && !document.querySelector('#cards .ipa') && !document.querySelector('#cards .tone-cell b') && !!document.querySelector('#cards .tone-cell svg path') && [...document.querySelectorAll('#cards .english-hmbr')].every(x=>x.dataset.accent==='rp')"));
  await evaluate("document.querySelector('[data-mode=cheeky]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),15);
  await evaluate("document.querySelector('[data-mode=vocab]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),59);
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"));
  await evaluate("document.querySelector('[data-mode=essential]').click();document.querySelector('#cards details').open=true");
  assert.ok(await evaluate("document.querySelectorAll('#cards article:first-child .dialogue-pronunciation .tone-cell .travel-glyph').length>0 && !document.querySelector('#cards .ipa')"));
  assert.deepEqual(errors,[]);
  console.log('PASS: Chromium 390px viewport: curated phrase, HMBR font, optical SVG, 75% codas, canonical-copy guard, connected display and lexical containment on both pages');
}finally{socket?.close();chrome.kill('SIGTERM');await new Promise(r=>server.close(r));await sleep(250);await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:250}).catch(()=>{})}
