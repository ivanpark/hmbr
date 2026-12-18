import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,stat,writeFile,mkdir} from 'node:fs/promises';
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
  async function chooseReading(mode) {
    const key='[data-reading-mode=modern]';
    assert.equal(await evaluate("document.querySelectorAll('[data-reading-mode]').length"),1);
    await evaluate("document.querySelector('"+key+"').click()");
    assert.equal(await evaluate("document.querySelector('"+key+"').getAttribute('aria-pressed')"),String(mode==='modern'));
    assert.equal(await evaluate("document.documentElement.dataset.reading"),mode);
  }
  const contours=()=>evaluate("[...document.querySelectorAll('#cards .lexical-curve')].map(c=>c.outerHTML)");
  const stacked=selector=>evaluate(`(()=>{
    const scope=document.querySelector('${selector}');
    const runs=scope.querySelectorAll('.modern-glyph');
    return runs.length>0 && !scope.querySelector('.reading-unresolved') && [...runs].every(x=>{
      const top=x.previousElementSibling;
      if (!top?.classList.contains('reading-main') || !top.childNodes.length || !(x.closest('.letter-hmbr') ? /^[ㄱ-ㅎ가-힣]+$/u : /^[가-힣]+$/u).test(x.textContent)) return false;
      const a=top.getBoundingClientRect(),b=x.getBoundingClientRect();
      if (!b.width && !b.height) return !a.width && !a.height;
      return a.width>0 && a.height>0 && b.height>0 && a.bottom<=b.top+.5 && Math.abs(a.left+a.width/2-b.left-b.width/2)<1;
    });
  })()`);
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
  assert.ok(await evaluate("!document.querySelector('.statement') && !document.querySelector('.book-shelf') && !document.querySelector('.hero-specimen') && !!document.querySelector('.site-header #more-link') && !document.querySelector('.home-more') && document.querySelector('.hero-lead').textContent==='훈민바름은 세상 모든 말의 소리를 한글로 나타내려는 연구입니다.'"));
  await evaluate("document.querySelector('#more-link').click()");
  await wait("document.title==='훈민바름 더 알아보기' && document.querySelector('.specimen-card .word')?.textContent==='boost' && document.querySelectorAll('.book-card').length===4 && !!document.querySelector('#status') && !!document.querySelector('#principles')",'Research content relocated');
  await cmd('Page.navigate',{url:origin+'/index.html#books'});
  await wait("document.querySelector('#books a')?.getBoundingClientRect().width>0",'Old research fragment remains navigable');
  await cmd('Page.navigate',{url:origin+'/index.html'});
  await wait("document.querySelector('#learner-guide-link')?.getBoundingClientRect().width>0",'Home restored');
  await evaluate("document.querySelector('#learner-guide-link').click()");
  await wait("document.title==='훈민바름 길라잡이' && document.querySelector('#guide-start')?.getBoundingClientRect().width>0",'Learner guide is reachable');
  await wait("document.querySelectorAll('[data-mapping-guide=english] .mapping-table').length===3 && document.querySelectorAll('[data-mapping-guide=english] .mapping-note').length>30",'English reference maps and haerye');
  assert.ok(await evaluate("document.querySelectorAll('.mapping-table thead tr').length===3 && [...document.querySelectorAll('.mapping-table thead tr')].every(r=>r.cells.length===2) && document.documentElement.scrollWidth<=innerWidth+1"));
  await cmd('Page.navigate',{url:origin+'/index.html'});
  await wait("document.querySelector('#understanding-link')?.getBoundingClientRect().width>0",'Homepage restored');
  await evaluate("document.querySelector('#understanding-link').click()");
  await wait("document.title==='훈민바름의 이해 · 훈민바름' && !!document.querySelector('#documents')",'Research understanding is reachable');
  await cmd('Page.navigate',{url:origin+'/index.html'});
  await wait("document.querySelector('#pilot-course-link')?.getBoundingClientRect().width>0",'Homepage restored again');
  await evaluate("document.querySelector('#pilot-course-link').click()");
  await wait("document.readyState==='complete' && document.querySelector('#pilot-form') && document.querySelector('#phrase')?.value==='' && !document.querySelector('#phrase-library') && document.querySelector('#connected-panel')?.hidden===true",'Clean learner entry');
  assert.ok(await evaluate("(()=>{const a=document.querySelector('[name=accent][value=aus]');return a && !a.disabled && !a.checked && a.closest('label').textContent.includes('실험판')})()"));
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
  const beforeSwitch=await evaluate("document.querySelector('#connected-hmbr').innerHTML");
  await chooseReading('modern');
  assert.ok(await stacked('#results') && await stacked('#connected-hmbr'));
  assert.equal(await evaluate("[...document.querySelector('#connected-hmbr .connected-render-group').querySelectorAll('.modern-glyph')].map(g=>g.textContent).join('')"),'커나이');
  await evaluate("document.querySelector('#cs-weak-0').click()");
  await wait("[...document.querySelector('#connected-hmbr .connected-render-group').querySelectorAll('.modern-glyph')].map(g=>g.textContent).join('')==='캐나이' && document.querySelector('#prosody-overlay path')",'Modern connected speech and intonation');
  await chooseReading('hmbr');
  assert.ok(await evaluate("!document.querySelector('#cs-weak-0').checked && document.querySelector('#cs-link-0').checked && !document.querySelector('.modern-glyph')"));
  await evaluate("document.querySelector('#cs-weak-0').click()");
  assert.equal(await evaluate("document.querySelector('#connected-hmbr').innerHTML"),beforeSwitch);
  await wait("!!document.querySelector('#prosody-overlay path')",'HMBR intonation restored');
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
  assert.ok(await evaluate("(()=>{const a=document.querySelector('[name=accent][value=aus]');return a && !a.disabled && !a.checked && a.closest('label').textContent.includes('실험판')})()"));
  await wait("!document.querySelector('#audio-panel').hidden && document.querySelector('#word-results .audio-word')",'Lab word audio');
  await chooseReading('modern');
  assert.ok(await stacked('#word-results'));
  assert.equal(await evaluate("[...document.querySelector('#word-results .hmbr').querySelectorAll('.modern-glyph')].map(g=>g.textContent).join('')"),'부스트');
  assert.ok(await evaluate("!document.querySelector('#btn-copy').disabled && document.querySelector('#btn-copy').textContent.includes('훈민바름')"));
  await chooseReading('hmbr');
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
  await cmd('Page.navigate',{url:origin+'/pilot.html?case=aus#text=high+how+here&accent=aus'});
  await wait("document.querySelectorAll('#results .word-card svg.ink-glyph').length>0 && document.querySelectorAll('#results .word-card').length===3",'AUS pilot lexical lookup');
  assert.ok(await evaluate("document.querySelector('#results').textContent.includes('hɑe') && document.querySelector('#connected-panel').hidden && document.querySelector('#audio-locale').textContent.includes('en-AU')"));
  await cmd('Page.navigate',{url:origin+'/app.html?case=aus'});
  await wait("document.querySelector('#btn-convert') && !document.querySelector('#btn-convert').disabled",'AUS lab ready');
  await evaluate("document.querySelector('[name=mode][value=ipa]').click();document.querySelector('#in-ipa').value='/hɑe/';document.querySelector('[name=accent][value=aus]').click()");
  await wait("document.querySelector('#word-results svg.ink-glyph') && document.querySelector('#word-results').textContent.includes('hɑe')",'AUS lab IPA');
  assert.ok(await evaluate("document.querySelector('#btn-copy').disabled && document.querySelector('#connected-panel').hidden"));
  await chooseReading('modern');
  assert.ok(await stacked('#word-results') && await evaluate("document.querySelector('#btn-copy').disabled"));
  async function thaiControls(expected,show,click=-1) {
    const report=await evaluate(`(()=>{
      const switches=[...document.querySelectorAll('#cards [data-reading-switch=entry]')];
      const buttons=switches.map(bar=>bar.querySelector('.reading-toggle'));
      if(${click}>=0) buttons[${click}].click();
      return {
        count:buttons.length,total:document.querySelectorAll('[data-reading-switch]').length,
        synced:buttons.every(b=>b.getAttribute('aria-pressed')==='${show}'),
        placed:switches.every((bar,i)=>{
          const audio=bar.nextElementSibling;
          if(!audio?.matches('[data-speech-lang=th],.listen'))return false;
          const r=buttons[i].getBoundingClientRect(),p=audio.getBoundingClientRect();
          return !r.height || (r.height>=43.9 && r.bottom<=p.top+.5 && r.left>=-1 && r.right<=innerWidth+1);
        })
      };
    })()`);
    assert.deepEqual(report,{count:expected,total:expected,synced:true,placed:true},'Thai controls by each audio action');
  }
  await cmd('Page.navigate',{url:origin+'/chiangmai.html'});
  await wait("document.querySelectorAll('#cards article').length===30",'Chiang Mai essential expressions');
  assert.ok(await evaluate("document.querySelector('[data-reading-mode=modern][aria-pressed=true]')"),'Saved preference across languages');
  assert.ok(await stacked('#cards .thai-hmbr') && await stacked('#cards .english-hmbr'));
  await thaiControls(60,true);
  await thaiControls(60,false,0);
  await evaluate("document.querySelector('[data-mode=cheeky]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),15);
  assert.equal(await evaluate("document.querySelectorAll('#cards .solution > .thai-hmbr').length"),15);
  assert.equal(await evaluate("document.querySelectorAll('#cards .english-hmbr').length"),15);
  await evaluate("document.querySelector('[data-mode=vocab]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),113);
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
  await wait("document.querySelectorAll('#cards article').length===1 && document.querySelector('.english-hmbr[data-ready=true] .travel-glyph')",'Mobile traveler default single card');
  await wait("document.querySelector('#th-reply-welcome')?.open",'First-visit Thai reply notice');
  assert.ok(await evaluate("document.querySelector('.vi-dialogue[open] > summary .vi-update')?.textContent==='업데이트'"));
  await evaluate(`(()=>{
    window.thSessions=[];
    Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:class{
      start(){thSessions.push(this);this.onstart()}
      abort(){this.aborted=true}
      stop(){this.stopped=true}
    }});
    document.querySelector('.vi-reply').refreshReply();
    document.querySelector('#th-welcome-start').click();
  })()`);
  await wait("!document.querySelector('#th-reply-welcome').open && document.activeElement===document.querySelector('.vi-dialogue>summary')",'Jump to Thai reply without recording');
  assert.equal(await evaluate("thSessions.length"),0);
  await evaluate("document.querySelector('.reply-mic').click()");
  assert.ok(await evaluate("thSessions.length===1 && thSessions[0].lang==='th-TH' && !thSessions[0].continuous && !thSessions[0].interimResults"));
  await evaluate("thSessions[0].onresult({results:[{isFinal:false,0:{transcript:'ไป'}}]})");
  assert.ok(await evaluate("document.querySelector('.reply-result').hidden"));
  await evaluate("thSessions[0].onresult({results:[{isFinal:true,0:{transcript:'ไปค่ะ ขึ้นได้เลยค่ะ'}}]})");
  await wait("document.querySelector('.reply-ko').textContent==='가요. 타시면 돼요.' && document.querySelector('.reply-vi[lang=th]').textContent==='ไปค่ะ ขึ้นได้เลยค่ะ'",'Final Thai answer and original');
  await evaluate("document.querySelector('.reply-sounds').open=true");
  await wait("document.querySelectorAll('.reply-sounds .tone-cell .lexical-curve').length===6",'Thai reply has six syllables with contours');
  await evaluate("document.querySelector('.reply-clear').click();document.querySelector('.reply-mic').click();document.querySelector('.vi-dialogue').open=false");
  await wait("thSessions[1].aborted && !document.querySelector('.reply-ko').textContent",'Closing stops Thai recording and clears text');
  await cmd('Page.reload',{ignoreCache:true});
  await wait("!window.thSessions && document.querySelector('#th-reply-jump')?.hidden===false && document.querySelector('#cards .english-hmbr[data-ready=true] .travel-glyph')",'Revisit Thai learner page');
  assert.ok(await evaluate("!document.querySelector('#th-reply-welcome').open && document.querySelector('.vi-dialogue').open"));
  console.log('PASS: Thai notice, explicit listening, final result, tones, cancellation and revisit');
  assert.ok(await evaluate("document.querySelector('#deck-position').textContent==='1 / 30' && document.querySelector('#deck-prev').disabled && !document.querySelector('#deck-next').disabled && !document.querySelector('#travel-add-panel').open"));
  assert.ok(await evaluate("!document.querySelector('#practice') && !document.querySelector('#stop') && !document.querySelector('#cards .solution').hidden"));
  await evaluate("Object.defineProperty(speechSynthesis,'getVoices',{configurable:true,value:()=>[{voiceURI:'test-th',name:'Thai',lang:'th-TH'},{voiceURI:'test-en',name:'English',lang:'en-GB'}]});window.testUtterances=[];window.testCancels=0;Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});Object.defineProperty(speechSynthesis,'speak',{configurable:true,value:u=>{testUtterances.push(u);u.onstart?.()}});Object.defineProperty(speechSynthesis,'cancel',{configurable:true,value:()=>{testCancels++}});speechSynthesis.dispatchEvent(new Event('voiceschanged'))");
  await evaluate("document.querySelector('[data-speech-lang=th]').click()");
  assert.ok(await evaluate("document.querySelector('[data-speech-lang=th]').textContent==='■ 중지' && testUtterances.length===1"));
  const originalThai=await contours();
  await evaluate("document.querySelector('#cards details').open=true");
  await thaiControls(3,false);
  await thaiControls(3,true,1);
  const suthep=await evaluate(`(()=>{
    const line=document.querySelector('#entry-E01 .english-hmbr');
    const name=line.querySelector('[data-reading-source=thai]');
    return {
      text:line.previousElementSibling.textContent,
      top:[...name.querySelectorAll('.reading-main')].map(x=>x.textContent),
      lower:[...name.querySelectorAll('.modern-glyph')].map(x=>x.textContent).join(''),
      label:line.querySelector('.tone-help')?.textContent,
      missing:line.querySelectorAll('.hmbr-unresolved,.reading-unresolved').length
    };
  })()`);
  assert.equal(suthep.text,'Are you going to Doi Suthep?');
  assert.equal(suthep.lower,'도이수텝');
  assert.equal(suthep.label,'Doi Suthep · 태국어식 발음');
  assert.equal(suthep.missing,0);
  assert.deepEqual(suthep.top,await evaluate("[...document.querySelectorAll('#entry-E01 .solution > .thai-hmbr .reading-main')].slice(1,4).map(n=>n.textContent)"));
  console.log('PASS: Doi Suthep uses its Thai syllables in the learner English line; RP neighbours and source label preserved');
  assert.ok(await stacked('#cards') && await stacked('#cards .dialogue-pronunciation') && await stacked('#cards .english-hmbr'));
  assert.equal(await evaluate("[...document.querySelectorAll('#cards .solution > .thai-hmbr .modern-glyph')].map(x=>x.textContent).join(' ')"),'빠이 도이 수 텝 마이 카');
  assert.deepEqual(await contours(),originalThai);
  assert.ok(await evaluate("document.querySelector('#cards details').open && document.querySelector('[data-speech-lang=th]').textContent==='■ 중지' && testUtterances.length===1"));
  await thaiControls(3,false,2);
  assert.ok(await evaluate("document.querySelector('#cards details').open && !document.querySelector('#cards .modern-glyph')"));
  await evaluate("document.querySelector('#cards details').open=false");
  await evaluate("document.querySelector('[data-speech-lang=th]').click()");
  assert.ok(await evaluate("document.querySelector('[data-speech-lang=th]').textContent==='▶ 태국어 듣기' && testUtterances.length===1 && testCancels>=2"));
  await evaluate("document.querySelector('[data-speech-lang=th]').click();document.querySelector('[data-speech-lang=en]').click();testUtterances[1].onend()");
  assert.ok(await evaluate("document.querySelector('[data-speech-lang=th]').textContent==='▶ 태국어 듣기' && document.querySelector('[data-speech-lang=en]').textContent==='■ 중지'"));
  await evaluate("testUtterances.at(-1).onend()");
  assert.ok(await evaluate("document.querySelector('[data-speech-lang=en]').textContent==='▶ 영어 듣기'"));
  await evaluate("document.querySelector('[data-speech-lang=en]').click();testUtterances.at(-1).onerror()");
  assert.ok(await evaluate("document.querySelector('[data-speech-lang=en]').getAttribute('aria-pressed')==='false'"));
  await evaluate("document.querySelector('[data-speech-lang=th]').click()");
  await thaiControls(3,false);
  const firstMobileCard=await evaluate("document.querySelector('#cards article').id");
  await evaluate("document.querySelector('#deck-next').click()");
  assert.ok(await evaluate("document.querySelectorAll('#cards article').length===1 && document.querySelector('#deck-position').textContent==='2 / 30' && !document.querySelector('#deck-prev').disabled"));
  assert.notEqual(await evaluate("document.querySelector('#cards article').id"),firstMobileCard);
  assert.ok(await evaluate("!document.querySelector('[data-listen-label][aria-pressed=true]')"));
  await evaluate("document.querySelector('#deck-prev').click()");
  assert.equal(await evaluate("document.querySelector('#cards article').id"),firstMobileCard);
  await evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
  assert.ok(await evaluate("document.querySelector('#deck-position').textContent==='2 / 30'"));
  await evaluate("document.querySelector('#find').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))");
  assert.ok(await evaluate("document.querySelector('#deck-position').textContent==='2 / 30'"));
  await evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))");
  assert.equal(await evaluate("document.querySelector('#cards article').id"),firstMobileCard);
  await evaluate("document.querySelector('[data-mode=cheeky]').click()");
  assert.ok(await evaluate("document.querySelectorAll('#cards article').length===1 && document.querySelector('#deck-position').textContent==='1 / 15'"));
  await evaluate("document.querySelector('#pick').click()");
  assert.ok(await evaluate("document.querySelectorAll('#cards article').length===1 && document.querySelector('#deck-position').textContent!=='1 / 15'"));
  await evaluate("document.querySelector('#find').value='zzzz-no-match-zzzz';document.querySelector('#find').dispatchEvent(new Event('input'))");
  assert.ok(await evaluate("document.querySelectorAll('#cards article').length===0 && document.querySelector('#deck-position').textContent==='0 / 0' && document.querySelector('#deck-next').disabled && document.querySelector('#deck-prev').disabled"));
  await evaluate("document.querySelector('#find').value='';document.querySelector('#find').dispatchEvent(new Event('input'));document.querySelector('[data-mode=essential]').click()");
  await cmd('Emulation.setDeviceMetricsOverride',{width:320,height:844,deviceScaleFactor:2,mobile:true});
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.querySelectorAll('#cards article').length===1"));
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await evaluate("document.querySelector('#deck-toggle').click()");
  await wait("document.querySelectorAll('#cards .travel-accordion-trigger').length===30 && !document.querySelector('#cards article')",'Collapsed Korean-only full list');
  assert.ok(await evaluate("document.querySelector('#deck-controls').hidden && [...document.querySelectorAll('#cards .travel-accordion-trigger')].every(b=>b.getAttribute('aria-expanded')==='false' && b.querySelector('.travel-accordion-label').textContent.trim())"));
  await evaluate("document.querySelector('#cards .travel-accordion-trigger').click()");
  await wait("document.querySelector('#cards article .english-hmbr[data-ready=true] .travel-glyph')",'Expanded first row retains RP lookup');
  await thaiControls(3,false);
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),1);
  await evaluate("document.querySelectorAll('#cards .travel-accordion-trigger')[1].click()");
  assert.ok(await evaluate("document.querySelectorAll('#cards article').length===1 && document.querySelectorAll('#cards .travel-accordion-trigger')[0].getAttribute('aria-expanded')==='false' && document.querySelectorAll('#cards .travel-accordion-trigger')[1].getAttribute('aria-expanded')==='true'"));
  await evaluate("document.querySelectorAll('#cards .travel-accordion-trigger')[1].click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards article').length"),0);
  for(const width of [320,768,1024,1280,390]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:width<701});
    await wait("getComputedStyle(document.querySelector('#cards')).gridTemplateColumns.split(' ').length===1",'Traveler responsive accordion '+width);
    assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.querySelectorAll('#cards .travel-accordion-trigger').length===30"));
  }
  await evaluate("document.querySelector('#pick').click()");
  assert.ok(await evaluate("document.querySelectorAll('#cards article').length===1 && !document.querySelector('#deck-controls').hidden"));
  await evaluate("document.querySelector('#deck-toggle').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards .travel-accordion-trigger').length"),30);

  await wait("document.querySelectorAll('[data-mapping-guide=thai] .mapping-table').length===3 && document.querySelectorAll('.mapping-tone').length===5",'Thai reference maps and tones');
  await evaluate("document.querySelector('#thai-mapping').open=true");
  assert.ok(await evaluate("[...document.querySelectorAll('[data-mapping-guide=thai] .mapping-note')].every(n=>n.querySelector('summary .mapping-thai-script')?.textContent.trim() && n.querySelector('summary .mapping-ipa') && n.querySelector('summary .mapping-glyph'))"));
  assert.ok(await evaluate("[...document.querySelectorAll('[data-mapping-guide=thai] .mapping-note summary .mapping-thai-script')].some(e=>e.textContent==='ผ พ ภ') && [...document.querySelectorAll('[data-mapping-guide=thai] .mapping-note summary .mapping-thai-script')].some(e=>e.textContent==='◌ิ · ◌ี') && document.querySelectorAll('[data-mapping-guide=thai] .mapping-note summary .mapping-thai-script').length===31"));

  assert.ok(await evaluate("[...document.querySelectorAll('[data-mapping-guide=thai] .mapping-table')].every(t=>t.tHead.rows[0].cells.length===3 && [...t.tBodies[0].rows].every(r=>r.cells.length===3 && r.cells[0].textContent.trim().length>0))"));
  assert.ok(await evaluate("document.querySelector('[data-mapping-guide=thai] .mapping-table').tHead.rows[0].cells[0].textContent==='태국 문자' && [...document.querySelectorAll('[data-mapping-guide=thai] .mapping-thai-script')].some(e=>e.textContent==='เ◌อะ') && [...document.querySelectorAll('[data-mapping-guide=thai] .mapping-thai-script')].some(e=>e.textContent==='บ ป พ ฟ ภ')"));

  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.querySelectorAll('[data-mapping-guide=thai] .mapping-note').length===31"));
  await evaluate("document.querySelector('#thai-mapping').open=false");
  await evaluate("document.querySelector('[data-entry=E14] .travel-accordion-trigger').click()");
  await wait("document.querySelector('#entry-E14 .english-hmbr[data-ready=true]')",'RP unsweetened lookup');
  assert.ok(await evaluate("!document.querySelector('#entry-E14 .english-hmbr .hmbr-unresolved')"));
  await evaluate("document.querySelector('[data-entry=E12] .travel-accordion-trigger').click()");
  assert.ok(await evaluate("[...document.querySelectorAll('#entry-E12 > .solution > .thai-hmbr .tone-cell')].map(e=>e.getAttribute('aria-label')).join(',')==='중평 성조,저 성조,중평 성조,하강 성조,중평 성조,중평 성조,상승 성조,고 성조'"));
  assert.ok(await evaluate("!document.querySelector('#cards .travel-glyph .role-unassigned')"));
  assert.ok(await evaluate("!document.querySelector('#cards .lexical-curve .unknown') && [...document.querySelectorAll('#cards .hmbr-unresolved,#cards .role-unassigned')].every(e=>!e.textContent.includes('?')) && getComputedStyle(document.querySelector('#cards .travel-glyph')).fontFamily.includes('HMBR')"));
  assert.ok(await evaluate("document.querySelector('#enAccent').value==='en-GB' && !document.querySelector('#cards .ipa') && !document.querySelector('#cards .tone-cell b') && !!document.querySelector('#cards .tone-cell svg path') && [...document.querySelectorAll('#cards .english-hmbr')].every(x=>x.dataset.accent==='rp')"));
  await evaluate("document.querySelector('[data-mode=cheeky]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards .travel-accordion-trigger').length"),15);
  await evaluate("document.querySelector('[data-mode=vocab]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards .travel-accordion-trigger').length"),113);
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"));
  await evaluate("document.querySelector('[data-mode=essential]').click();document.querySelector('#cards .travel-accordion-trigger').click();document.querySelector('#cards details').open=true");
  assert.ok(await evaluate("document.querySelectorAll('#cards article .dialogue-pronunciation .tone-cell .travel-glyph').length>0 && !document.querySelector('#cards .ipa')"));
  await wait("document.querySelector('.hmbr-reading-size [data-size=\"150\"]')",'Shared reading-size controls');
  const normalThaiSize=await evaluate("parseFloat(getComputedStyle(document.querySelector('#cards .travel-glyph')).fontSize)");
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\"150\"]').click()");
  assert.ok(await evaluate("document.documentElement.dataset.hmbrText==='150' && getComputedStyle(document.documentElement).fontSize==='24px' && document.querySelector('.hmbr-reading-size [data-size=\"150\"]').getAttribute('aria-pressed')==='true'"));
  assert.ok(await evaluate("parseFloat(getComputedStyle(document.querySelector('#cards .travel-glyph')).fontSize)")>=normalThaiSize*1.49);
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"));
  await thaiControls(3,false);
  console.log('PASS: Thai reading controls above main and dialogue audio at 100% and 150%');
  for(const page of ['chiangmai.html','chiangmai-travel.html']){
    await cmd('Page.navigate',{url:origin+'/'+page});
    await wait("document.querySelector('.hmbr-reading-size [data-size=\"150\"][aria-pressed=true]') && getComputedStyle(document.documentElement).fontSize==='24px'",'Reading-size preference on '+page);
  }
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\"125\"]').click()");
  assert.ok(await evaluate("getComputedStyle(document.documentElement).fontSize==='20px'"));
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\"100\"]').click()");
  assert.ok(await evaluate("getComputedStyle(document.documentElement).fontSize==='16px'"));
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\"150\"]').click()");
  for(const page of ['index.html','more.html','guide.html','pilot.html','app.html','review-brief-260916.html']){
    await cmd('Page.navigate',{url:origin+'/'+page});
    await wait("document.readyState==='complete'",'Unchanged non-Thai page '+page);
    assert.ok(await evaluate("!document.querySelector('.hmbr-reading-size') && !document.documentElement.hasAttribute('data-hmbr-text')"));
  }
  await evaluate("localStorage.removeItem('hmbr.reading-size.v1')");
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await cmd('Page.navigate',{url:origin+'/thai-script-legacy.html'});
  await wait("document.querySelectorAll('#letter-grid button').length===44 && document.querySelectorAll('#vowel-grid button').length===18",'Thai script alphabet and vowels');
  assert.ok(await evaluate("document.querySelectorAll('#letter-grid .letter-hmbr').length===44 && [...document.querySelectorAll('#letter-grid button')].every(b=>b.querySelector('.letter-original').textContent.length===1 && b.querySelector('.letter-hmbr').textContent.length===1 && getComputedStyle(b.querySelector('.letter-hmbr')).fontFamily.includes('HMBR'))"));
  assert.ok(await evaluate("document.querySelector('#letter-grid button:first-child .letter-hmbr').textContent==='ᄁ' && document.querySelector('#letter-grid button:nth-child(2) .letter-hmbr').textContent==='ᄏ'"));
  assert.ok(await evaluate("document.querySelectorAll('#vowel-grid .vowel-hmbr').length===18 && [...document.querySelectorAll('#vowel-grid button')].every((b,i)=>b.querySelector('.vowel-original').textContent.trim() && b.querySelectorAll('.vowel-hmbr .travel-run').length===(i%2?2:1) && getComputedStyle(b.querySelector('.vowel-hmbr')).fontFamily.includes('HMBR'))"));
  assert.ok(await evaluate("document.querySelector('#vowel-grid button:first-child .vowel-hmbr').textContent==='아' && document.querySelector('#vowel-grid button:nth-child(2) .vowel-hmbr').textContent==='아아' && document.querySelector('#vowel-grid button:nth-child(2) .role-nucleus').style.fontSize==='0.5em'"));
  assert.ok(await evaluate("document.querySelectorAll('#letter-grid [data-class=mid]').length===9 && document.querySelectorAll('#letter-grid [data-class=high]').length===11 && document.querySelectorAll('#letter-grid [data-class=low]').length===24 && document.querySelector('#trace-guide').textContent==='ก'"));
  await evaluate("document.querySelector('#class-filter').value='high';document.querySelector('#class-filter').dispatchEvent(new Event('change'))");
  assert.ok(await evaluate("document.querySelectorAll('#letter-grid button').length===11 && document.querySelector('#trace-guide').textContent==='ข'"));
  await evaluate("document.querySelector('#letter-known').click()");
  assert.ok(await evaluate("document.querySelector('#progress').textContent.includes('1 / 44') && JSON.parse(localStorage.getItem('hmbr.thai-script.known.v1')).includes('ข')"));
  await evaluate("document.querySelectorAll('#vowel-grid button')[2].click()");
  assert.ok(await evaluate("document.querySelector('#vowel-detail').textContent.includes('กิ') && document.querySelector('#vowel-detail .ipa').textContent.includes('kiʔ˩')"));
  await evaluate("document.querySelector('#tone-class').value='low';document.querySelector('#tone-type').value='long';document.querySelector('#tone-type').dispatchEvent(new Event('change'))");
  assert.ok(await evaluate("document.querySelector('#tone-detail').textContent.includes('มาก') && document.querySelector('#tone-detail').textContent.includes('하강 성조')"));
  await evaluate("document.querySelector('#tone-mark').value='4';document.querySelector('#tone-mark').dispatchEvent(new Event('change'))");
  assert.ok(await evaluate("document.querySelector('#tone-audio').disabled"));
  await wait("getComputedStyle(document.querySelector('#writing-toggle')).display!=='none' && getComputedStyle(document.querySelector('#writing-content')).display==='none'",'Mobile writing accordion starts closed');
  assert.ok(await evaluate("document.querySelector('#thai-school-css') && document.querySelector('#thai-school-module') && getComputedStyle(document.querySelector('#letter-study')).display==='grid' && !document.body.textContent.includes('NIU 문자 연습 자료') && [...document.querySelectorAll('#writing a')].some(a=>a.href==='https://gorgai.net/')"));
  await cmd('Emulation.setDeviceMetricsOverride',{width:650,height:844,deviceScaleFactor:2,mobile:true});
  await wait("getComputedStyle(document.querySelector('#writing-toggle')).display==='none' && getComputedStyle(document.querySelector('#writing-content')).display!=='none'",'Intermediate-width unfolded mobile layout');
  assert.ok(await evaluate("document.querySelector('#writing').getBoundingClientRect().left>=document.querySelector('.letter-info').getBoundingClientRect().right"));
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\"150\"]').click()");
  await wait("getComputedStyle(document.querySelector('#writing-toggle')).display!=='none' && getComputedStyle(document.querySelector('#writing-content')).display==='none'",'Intermediate width accommodates larger text');
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\"100\"]').click()");
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await wait("getComputedStyle(document.querySelector('#writing-toggle')).display!=='none' && getComputedStyle(document.querySelector('#writing-content')).display==='none'",'Return to narrow mobile layout');
  assert.ok(await evaluate("document.querySelector('#letters').contains(document.querySelector('#writing')) && document.querySelectorAll('#trace-pad').length===1 && document.querySelector('#writing-toggle .writing-char').textContent==='ข'"));
  await evaluate("document.querySelector('#writing-toggle').click()");
  assert.ok(await evaluate("document.querySelector('#writing-toggle').getAttribute('aria-expanded')==='true' && document.querySelector('#trace-pad').getBoundingClientRect().width>0"));
  assert.ok(await evaluate("document.querySelector('#writing-hmbr').textContent==='ᄏ' && !document.querySelector('.trace-box').contains(document.querySelector('#writing-hmbr')) && getComputedStyle(document.querySelector('#writing-hmbr')).fontFamily.includes('HMBR') && parseFloat(getComputedStyle(document.querySelector('#trace-guide')).fontSize)>=document.querySelector('#trace-pad').getBoundingClientRect().width*.95"));
  await wait("!document.querySelector('#stroke-play').disabled && document.querySelectorAll('#stroke-guide .stroke-base path').length===10 && !document.querySelector('#stroke-guide').hasAttribute('hidden')",'Local school-style stroke data loaded for ข');
  await evaluate("document.querySelector('#stroke-play').click()");
  await wait("document.querySelector('#stroke-play').getAttribute('aria-pressed')==='true' && [...document.querySelectorAll('#stroke-guide .stroke-ink path')].some(p=>Number(p.getAttribute('stroke-dashoffset'))<1)",'Stroke animation begins');
  await evaluate("document.querySelector('#stroke-play').click()");
  assert.ok(await evaluate("document.querySelector('#stroke-play').getAttribute('aria-pressed')==='false' && [...document.querySelectorAll('#stroke-guide .stroke-ink path')].every(p=>p.getAttribute('stroke-dashoffset')==='1')"));
  await evaluate("window.savedCanvas=document.querySelector('#trace-pad'); savedCanvas.getContext('2d').fillRect(10,10,4,4);");
  await cmd('Emulation.setDeviceMetricsOverride',{width:1000,height:844,deviceScaleFactor:2,mobile:false});
  await wait("getComputedStyle(document.querySelector('#writing-toggle')).display==='none' && getComputedStyle(document.querySelector('#writing-content')).display!=='none'",'Wide inline handwriting panel');
  assert.ok(await evaluate("document.querySelector('#writing').getBoundingClientRect().left>=document.querySelector('.letter-info').getBoundingClientRect().right && window.savedCanvas===document.querySelector('#trace-pad') && savedCanvas.getContext('2d').getImageData(10,10,1,1).data[3]>0"));
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await wait("getComputedStyle(document.querySelector('#writing-toggle')).display!=='none' && getComputedStyle(document.querySelector('#writing-content')).display!=='none'",'Accordion remembers open state after resize');
  await evaluate("document.querySelector('#writing-toggle').click()");
  assert.ok(await evaluate("getComputedStyle(document.querySelector('#writing-content')).display==='none'"));
  await evaluate("document.querySelector('.script-nav a[href=\"#writing\"]').click()");
  assert.ok(await evaluate("document.querySelector('#writing-toggle').getAttribute('aria-expanded')==='true'"));
  await evaluate("document.querySelector('#letter-grid button:nth-child(2)').click()");
  assert.ok(await evaluate("document.querySelector('#trace-guide').textContent==='ฃ' && document.querySelector('#writing-toggle .writing-char').textContent==='ฃ' && document.querySelector('#writing-hmbr').textContent==='ᄏ' && savedCanvas.getContext('2d').getImageData(10,10,1,1).data[3]===0"));
  await evaluate("document.querySelector('#class-filter').value='all';document.querySelector('#class-filter').dispatchEvent(new Event('change'));document.querySelector('#letter-grid button:first-child').click()");
  assert.ok(await evaluate("document.querySelector('#trace-guide').textContent==='ก' && document.querySelector('#writing-hmbr').textContent==='ᄁ'"));
  assert.ok(await evaluate("document.querySelectorAll('#stroke-guide .stroke-base path').length===6 && document.querySelector('#stroke-guide .stroke-base path').getAttribute('d')==='M 1 4 L 1 1.25'"));
  await evaluate("document.querySelector('#trace-toggle').click()");
  assert.ok(await evaluate("document.querySelector('#trace-guide').hidden && document.querySelector('#stroke-guide').hasAttribute('hidden') && document.querySelectorAll('#reading-cards details').length===10"));
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\"150\"]').click()");
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"));
  await evaluate("localStorage.removeItem('hmbr.thai-script.known.v1');localStorage.removeItem('hmbr.reading-size.v1')");
  // Promotion: preserve the old URL snapshot and merge existing progress only once.
  await evaluate("localStorage.setItem('hmbr.thai-script.known.v1',JSON.stringify(['ก']));localStorage.setItem('hmbr.thai-script.lab.known.v1',JSON.stringify(['ข','ก']));localStorage.removeItem('hmbr.thai-script.promoted.v012')");
  await cmd('Page.navigate',{url:origin+'/thai-script-lab.html'});
  await wait("document.querySelectorAll('#letter-grid button').length===44 && document.querySelector('.lab-banner a').getAttribute('href')==='thai-script.html'",'Preserved experiment snapshot');
  assert.ok(await evaluate("document.querySelector('#progress').textContent.includes('2 / 44')"));
  // The complete previously validated experiment is now the canonical school.
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await cmd('Page.navigate',{url:origin+'/thai-script.html'});
  await wait("document.querySelectorAll('#letter-grid button').length===44 && document.querySelectorAll('#combo-consonant option').length===42 && document.querySelectorAll('[data-tw=pattern] option').length===31 && !document.querySelector('#stroke-play').disabled",'Experimental school ready');
  assert.ok(await evaluate("document.querySelector('.lab-banner a').getAttribute('href')==='thai-script-legacy.html' && document.querySelector('#progress').textContent.includes('2 / 44') && JSON.parse(localStorage.getItem('hmbr.thai-script.known.v1')).sort().join('')==='กข' && localStorage.getItem('hmbr.thai-script.promoted.v012')==='1'"));
  await evaluate("document.querySelector('#letter-known').click()");
  assert.ok(await evaluate("JSON.parse(localStorage.getItem('hmbr.thai-script.known.v1')).join('')==='ข' && JSON.parse(localStorage.getItem('hmbr.thai-script.lab.known.v1')).length===2"));

  assert.ok(await evaluate("document.querySelector('#sound-help-title').textContent==='소리내기' && document.querySelector('#overview-title').textContent.includes('처음 읽는') && document.querySelector('#letter-detail').textContent.includes('첫소리')"));
  await chooseReading('modern');
  assert.ok(await evaluate("document.querySelectorAll('#letter-grid .letter-hmbr').length===44 && document.querySelector('#letter-grid .letter-hmbr .modern-glyph').textContent==='ㄲ' && !!document.querySelector('#letter-grid .letter-hmbr .reading-main') && document.querySelectorAll('#vowel-grid .modern-glyph').length===18"));
  assert.ok(await stacked('#letter-grid') && await stacked('#vowel-grid') && await stacked('#writing-hmbr'));
  await evaluate("document.querySelector('[data-tw=hmbr] .modern-glyph').click()");
  assert.ok(await evaluate("document.querySelector('#sound-help').open && document.querySelector('#sound-help-body').textContent.includes('성문폐쇄음')"));
  await evaluate("document.querySelector('#sound-help-close').click()");
  await chooseReading('hmbr');
  await evaluate("document.querySelector('[data-tw=hmbr] .role-coda.sound-help-trigger').click()");
  assert.ok(await evaluate("document.querySelector('#sound-help').open && document.querySelector('#sound-help-body').textContent.includes('성문폐쇄음') && document.querySelector('#sound-help-body').textContent.includes('끝소리') && document.querySelector('#sound-help-body').textContent.includes('소리값')"));
  await evaluate("document.querySelector('#sound-help-close').click()");
  assert.ok(await evaluate("!document.querySelector('#sound-help').open && document.querySelector('[data-tw=guide]').textContent==='กะ'"));
  assert.ok(await evaluate("document.querySelector('#overview').nextElementSibling.id==='letters' && document.querySelectorAll('#overview .overview-tones>div').length===5 && document.querySelectorAll('#overview [data-overview-ipa] .travel-glyph').length===12 && !document.querySelector('#overview-tone-rules').open && document.querySelectorAll('#overview-tone-rules table').length===2 && document.querySelector('#thai-lab-overview-css') && document.querySelector('#thai-lab-module')"));
  await evaluate("document.querySelector('#overview-tone-rules summary').click()");
  assert.ok(await evaluate("document.querySelector('#overview-tone-rules').open && document.documentElement.scrollWidth<=innerWidth+1"));
  await evaluate("document.querySelector('#overview-tone-rules summary').click()");

  assert.ok(await evaluate("document.querySelector('#combo-guide').textContent==='กา' && document.querySelector('#vowel-detail .lab-tone').textContent.includes('중평') && document.querySelectorAll('#vowel-detail .lab-term .travel-glyph').length===3"));
  await evaluate("document.querySelector('#combo-pad').getContext('2d').fillRect(2,2,4,4);document.querySelector('#combo-consonant').value='ข';document.querySelector('#combo-consonant').dispatchEvent(new Event('change'))");
  assert.ok(await evaluate("document.querySelector('#combo-guide').textContent==='ขา' && document.querySelector('#vowel-detail .lab-tone').textContent.includes('상승') && document.querySelector('#combo-pad').getContext('2d').getImageData(2,2,1,1).data[3]===0"));
  await evaluate("document.querySelector('#vowel-grid button:first-child').click()");
  assert.ok(await evaluate("document.querySelector('#combo-guide').textContent==='ขะ' && document.querySelector('#vowel-detail .lab-tone').textContent.includes('저 성조')"));
  await evaluate("document.querySelector('#combo-consonant').value='ค';document.querySelector('#combo-consonant').dispatchEvent(new Event('change'))");
  assert.ok(await evaluate("document.querySelector('#combo-guide').textContent==='คะ' && document.querySelector('#vowel-detail .lab-tone').textContent.includes('고 성조')"));
  await evaluate("document.querySelector('[data-tw=pattern]').value='am-with-tone';document.querySelector('[data-tw=pattern]').dispatchEvent(new Event('change'))");
  assert.ok(await evaluate("document.querySelector('[data-tw=guide]').textContent==='น้ำ' && document.querySelector('[data-tw=looped]').textContent==='น้ำ' && document.querySelector('[data-tw=loopless]').textContent==='น้ำ' && document.querySelector('[data-tw=codepoints]').textContent==='U+0E19 U+0E49 U+0E33' && document.querySelector('[data-tw=hmbr] .travel-run')"));
  assert.ok(await evaluate("Promise.all([document.fonts.load('32px BarumiThaiLooped','น้ำ'),document.fonts.load('32px NotoThaiLocal','น้ำ')]).then(a=>a.every(f=>f.length && f.every(x=>x.status==='loaded')))"));
  await evaluate("document.querySelector('[data-tw=hide]').click()");
  assert.ok(await evaluate("document.querySelector('[data-tw=guide]').hidden && !document.querySelector('#combo-guide').hidden"));
  await evaluate("document.querySelector('[data-tw=hide]').click()");
  assert.ok(await evaluate("document.querySelectorAll('#reading-cards .reading-card').length===10 && [...document.querySelectorAll('#reading-cards .reading-card')].every(d=>!d.open && d.querySelector('.reading-word') && d.querySelector('.reading-meaning') && d.querySelector('.reading-body .ipa') && d.querySelector('.reading-action .travel-glyph'))"));
  await evaluate("document.querySelector('#reading-cards summary').click()");
  assert.ok(await evaluate("document.querySelector('#reading-cards details').open && document.querySelector('#reading-cards .reading-action button').getBoundingClientRect().height>=44"));
  await cmd('Emulation.setDeviceMetricsOverride',{width:950,height:500,deviceScaleFactor:2,mobile:true});
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=\\\"100\\\"]').click()");
  assert.ok(await evaluate("document.querySelector('#reading-cards .reading-action').getBoundingClientRect().left>document.querySelector('#reading-cards .reading-ipa').getBoundingClientRect().left"));
  for(const width of [320,390,650,1000]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:width<700});
    for(const size of ['100','150']){
      await evaluate("document.querySelector('.hmbr-reading-size [data-size=\\\""+size+"\\\"]').click()");
      assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"),'Experimental school overflow '+width+' '+size);
    }
  }
  await cmd('Page.reload',{ignoreCache:true});
  await wait("document.querySelectorAll('#letter-grid button').length===44 && document.querySelector('#progress').textContent.includes('1 / 44')",'Progress migration is not repeated');
  await evaluate("localStorage.removeItem('hmbr.reading-size.v1');localStorage.removeItem('hmbr.thai-script.lab.known.v1');localStorage.removeItem('hmbr.thai-script.known.v1');localStorage.removeItem('hmbr.thai-script.promoted.v012')");
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  // A legacy server response can carry wrong approximations, or omit them.
  // Test the DOM after a new shared entry has been posted and fetched again.
  const viFixture={
    id:'V-'+'1'.repeat(32),ko:'몇 분 남았어요?',vi:'Dạ còn mấy phút nữa vậy chị?',
    hangul:'자 꼰 머이 풋 늑 버이 치',en:'How many minutes are left?',
    response_vi:'Năm phút nữa.',response_ko:'오 분 더요.',response_hangul:'오류',
    follow_vi:'Cảm ơn chị nhé.',follow_ko:'고마워요.',topic:'우리의 회화장'
  };
  await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'('+((fixture)=>{const original=window.fetch.bind(window);let entries=[];window.fetch=async(input,opts={})=>{const url=String(input);if(url.endsWith('/vi/entries')){if(opts.method==='POST'){entries=[fixture];return new Response(JSON.stringify({entry:fixture}),{status:200});}return new Response(JSON.stringify({entries}),{status:200});}return original(input,opts);};}).toString()+')('+JSON.stringify(viFixture)+')'});
  // The same preference can be changed at each Vietnamese recording.
  async function verifyVietEntries(count,show=false){
    const ok=await evaluate(`(()=>{
      const play=[...document.querySelectorAll('#cards .listen')].filter(b=>b.dataset.label.includes('베트남어'));
      const switches=document.querySelectorAll('#cards [data-reading-mode=modern]');
      if(play.length!==${count} || switches.length!==play.length || document.querySelector('[data-reading-switch]:not([data-reading-switch=entry])'))return false;
      return play.every(audio=>{
        const bar=audio.previousElementSibling;
        const toggle=bar?.querySelector('button.reading-toggle');
        if (!bar?.matches('[data-reading-switch=entry]') || !bar.previousElementSibling?.matches('.vi-reading') ||
            !toggle || toggle.getAttribute('aria-pressed')!=='${show}' || toggle.textContent!=='현용한글 보기')return false;
        const reading=bar.previousElementSibling.getBoundingClientRect(),button=toggle.getBoundingClientRect(),sound=audio.getBoundingClientRect();
        return button.height>=43.9 && reading.bottom<=button.top+.5 && button.bottom<=sound.top+.5 &&
               button.left>=-1 && button.right<=innerWidth+1;
      });
    })()`);
    assert.ok(ok,'One reading control directly above each of '+count+' Vietnamese play buttons, show='+show);
  }
  async function toggleVietEntry(index,count,show){
    await evaluate(`document.querySelectorAll('#cards [data-reading-mode=modern]')[${index}].click()`);
    await verifyVietEntries(count,show);
    assert.equal(await evaluate('document.documentElement.dataset.reading'),show?'modern':'hmbr');
  }
  const noMic=await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
    for(const key of ['SpeechRecognition','webkitSpeechRecognition'])
      Object.defineProperty(window,key,{configurable:true,value:undefined});
  `});
  await cmd('Page.navigate',{url:origin+'/phuquoc-travel.html'});
  await wait("document.querySelector('#cards .hangul') && document.querySelector('#pos').textContent==='1 / 30'",'Vietnamese learner card');
  await wait("document.querySelector('#vi-reply-welcome')?.open",'First-visit Vietnamese reply notice');
  assert.ok(await evaluate("document.querySelector('.vi-dialogue[open] > summary .vi-update')?.textContent==='업데이트' && !document.querySelector('.reply-mic[data-live]')"));
  await evaluate("document.querySelector('#vi-welcome-start').click()");
  await wait("!document.querySelector('#vi-reply-welcome').open && document.activeElement===document.querySelector('.vi-dialogue>summary')",'Notice leads to current reply panel');
  assert.ok(await evaluate("document.querySelector('#pos').textContent==='1 / 30' && !document.querySelector('.reply-mic[data-live]')"));
  assert.ok(await evaluate("document.querySelector('#vi-welcome-how').textContent.includes('직접 입력') && !document.querySelector('.reply-field').hidden"));
  await evaluate("document.querySelector('.reply-field textarea').focus()");
  await cmd('Input.insertText',{text:'Còn năm phút nữa.'});
  await evaluate("document.querySelector('.reply-go').click()");
  await wait("document.querySelector('.reply-ko').textContent==='5분 남았어요.'",'Real text input after closing the modal');
  await cmd('Page.removeScriptToEvaluateOnNewDocument',{identifier:noMic.identifier});
  await cmd('Page.reload',{ignoreCache:true});
  await wait("document.querySelector('#cards .hangul') && document.querySelector('#vi-reply-jump')?.hidden===false && document.querySelector('#pos').textContent==='1 / 30'",'Revisit Vietnamese learner page');
  assert.ok(await evaluate("!document.querySelector('#vi-reply-welcome').open && document.querySelector('.vi-dialogue').open"));
  assert.ok(await evaluate("document.querySelector('#vietnamese-mapping .mapping-table') && document.querySelector('[data-mode=shared]') && document.querySelector('#shared-ko') && !document.querySelector('#personal-form')"));
  await verifyVietEntries(1);
  await toggleVietEntry(0,1,true);
  await evaluate("document.querySelector('#next').click()");
  await verifyVietEntries(1,true);
  await toggleVietEntry(0,1,false);
  assert.ok(await evaluate("document.querySelector('#pos').textContent==='2 / 30' && document.querySelector('#cards h2').textContent==='감사합니다'"));
  await evaluate("document.querySelector('[data-mode=cheeky]').click()");
  assert.ok(await evaluate("document.querySelector('#pos').textContent==='1 / 10' && document.querySelector('#cards .hangul') && document.querySelector('#tones').children.length===8"));
  await evaluate("document.querySelector('[data-mode=vocab]').click()");
  assert.ok(await evaluate("document.querySelector('#pos').textContent==='1 / 77'"));
  await evaluate("document.querySelector('.hmbr-reading-size [data-size=150]').click()".replace('[data-size=150]','[data-size="150"]'));
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"));
  assert.ok(await evaluate("document.querySelector('.tone-cell .lexical-curve') && document.querySelector('.tone-cell .vn-sound')"));
  await evaluate("document.querySelector('#view').click()");
  assert.ok(await evaluate("document.querySelectorAll('.travel-accordion-trigger').length===77 && !document.querySelector('#cards .vn-sound') && document.querySelector('#deck-controls').hidden"));
  await evaluate("document.querySelector('.travel-accordion-trigger').click()");
  assert.ok(await evaluate("document.querySelector('.travel-accordion-trigger').getAttribute('aria-expanded')==='true' && document.querySelector('#cards .vn-sound')"));
  await verifyVietEntries(1);
  await evaluate("document.querySelector('[data-mode=shared]').click()");
  await wait("!document.querySelector('#shared-submit').disabled",'Vietnamese shared mock connection');
  await evaluate("document.querySelector('#shared-ko').value='몇 분 남았어요?';document.querySelector('#shared-form').requestSubmit()");
  await wait("document.querySelector('#sharedCount').textContent==='1' && document.querySelector('.travel-accordion-trigger')",'Vietnamese shared mock generation and retrieval');
  await evaluate("document.querySelector('.travel-accordion-trigger').click()");
  assert.ok(await evaluate("document.querySelector('#cards .vn-sound') && document.querySelector('#cards [data-remote=\"1\"]:not(:disabled)') && document.querySelector('#cards').textContent.includes('대답 듣고 한마디 더')"));
  assert.ok(await evaluate("document.querySelector('#cards .vi-dialogue[open] > summary .vi-update')?.textContent==='업데이트'"));
  await evaluate("document.fonts.load('32px GuideHMBR','ᅋᅮᆿᄋᆞ').then(()=>document.fonts.ready)");
  const readings=await evaluate(`[...document.querySelectorAll('#cards .vi-reading')].map(group =>
    [...group.querySelectorAll('.tone-cell')].map(cell=>{
      const sound=cell.querySelector('.vn-sound'),curve=cell.querySelector('.lexical-curve');
      const box=sound.getBoundingClientRect(),pitch=curve.getBoundingClientRect();
      return {word:cell.dataset.word,tone:cell.dataset.tone,text:sound.textContent,
        path:curve.lastElementChild.getAttribute('d'),font:getComputedStyle(sound).fontFamily,
        aligned:Math.abs(box.left+box.width/2-pitch.left-pitch.width/2)<1 && pitch.bottom<=box.top+1};
    }))`);
  assert.deepEqual(readings.map(row=>row.length),[7,3,4]);
  assert.deepEqual(readings[0].map(x=>x.tone),['nang','huyen','sac','checkedSac','nga','nang','nang']);
  assert.notEqual(readings[0][2].path,readings[0][3].path);
  assert.equal(readings[0][3].text,'ᅋᅮᆿ');
  assert.equal(readings[0][4].text,'느ᄋᆞ');
  assert.equal(readings[1][1].text,readings[0][3].text);
  assert.equal(readings[1][2].text,readings[0][4].text);
  assert.equal(readings[2][3].text,'ᄔᅢ');
  assert.ok(readings.flat().every(c=>c.aligned && c.font.includes('GuideHMBR')));
  assert.ok(await evaluate("!document.querySelector('#cards').textContent.includes('근사 표기') && document.querySelectorAll('#cards [data-remote=\"1\"]:not(:disabled)').length===4"));
  for(const width of [320,390,670]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:true});
    assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1 && [...document.querySelectorAll('#cards .vi-reading')].every(e=>e.scrollWidth<=e.clientWidth+1)"),'Shared HMBR at 150%, '+width);
  }
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await evaluate("document.querySelector('#cards article').scrollIntoView({block:'start'})");
  await mkdir('review-evidence',{recursive:true});
  await verifyVietEntries(3);
  const originalVi=await contours();
  const beforeVi=await evaluate("document.querySelector('#cards').innerHTML");
  await toggleVietEntry(1,3,true);
  assert.ok(await stacked('#cards'));
  assert.deepEqual(await contours(),originalVi);
  assert.ok(await evaluate("document.querySelector('#cards details').open && document.querySelectorAll('#cards .modern-glyph').length===14"));
  assert.equal(await evaluate("[...document.querySelector('#cards .vi-reading').querySelectorAll('.modern-glyph')].map(g=>g.textContent).join(' ')"),'야 꽁 머이 푹 느어 여이 찌');
  for(const width of [320,390,670]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:true});
    await verifyVietEntries(3,true);
    assert.ok(await stacked('#cards'),'HMBR above modern Hangul at '+width);
    assert.ok(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1 &&
      [...document.querySelectorAll('#cards .tone-cell')].every(cell=>{
        const mark=cell.querySelector('svg').getBoundingClientRect(),glyph=cell.querySelector('.reading-main').getBoundingClientRect();
        return Math.abs(mark.left+mark.width/2-glyph.left-glyph.width/2)<1 && mark.bottom<=glyph.top+1;
      })`),'Modern Vietnamese alignment at '+width);
  }
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await toggleVietEntry(2,3,false);
  assert.equal(await evaluate("document.querySelector('#cards').innerHTML"),beforeVi);
  await evaluate("document.querySelector('#cards article').scrollIntoView({block:'start'})");
  const viTravelShot=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile('review-evidence/vietnamese-shared-390.png',Buffer.from(viTravelShot.data,'base64'));
  // Exercise recognition in the actual travel cards without recording anyone.
  await evaluate(`(()=>{
    window.micSessions=[];
    Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:class{
      start(){micSessions.push(this);this.onstart();}
      stop(){this.stopped=true;}
      abort(){this.aborted=true;}
    }});
    document.querySelector('.vi-reply').refreshReply();
    document.querySelector('.reply-mic').click();
  })()`);
  assert.ok(await evaluate("micSessions.length===1 && micSessions[0].lang==='vi-VN' && !micSessions[0].continuous && !micSessions[0].interimResults"));
  await evaluate("micSessions[0].onresult({results:[{isFinal:false,0:{transcript:'Còn'}}]})");
  assert.ok(await evaluate("document.querySelector('.reply-result').hidden && document.querySelector('.reply-mic').hasAttribute('data-live')"));
  await evaluate("micSessions[0].onresult({results:[{isFinal:true,0:{transcript:'Còn năm phút nữa.'}}]})");
  await wait("document.querySelector('.reply-ko').textContent==='5분 남았어요.'",'Final Vietnamese reply');
  assert.ok(await evaluate("micSessions[0].aborted && document.querySelector('.reply-vi').textContent==='Còn năm phút nữa.' && document.querySelector('#sharedCount').textContent==='1'"));
  await evaluate("document.querySelector('.reply-sounds').open=true");
  await wait("document.querySelectorAll('.reply-sounds .lexical-curve').length===4",'On-demand Vietnamese tones');
  await evaluate("document.querySelector('.reply-sounds .reading-toggle').click()");
  assert.equal(await evaluate("document.querySelectorAll('.reply-sounds .modern-glyph').length"),4);
  await evaluate("document.querySelector('.reply-sounds .reading-toggle').click();document.querySelector('.vi-dialogue').open=false");
  await wait("!document.querySelector('.reply-vi').textContent && !document.querySelector('.reply-field textarea').value && !document.querySelector('.reply-sounds .vi-reading')",'Clear private reply');
  await evaluate("document.querySelector('#vi-reply-jump').click()");
  await wait("document.querySelector('.vi-dialogue').open && document.querySelector('.travel-accordion-trigger[aria-expanded=true] .travel-accordion-label')?.textContent==='몇 분 남았어요?' && micSessions.length===1",'Reopen selected shared reply without recording');
  await evaluate("location.hash='reply'");
  await wait("document.querySelector('#cards h2')?.textContent==='얼마예요?' && document.querySelector('.vi-dialogue').open",'Reply shortcut');
  assert.equal(await evaluate("micSessions.length"),1);
  await evaluate("document.querySelector('.reply-mic').click();document.querySelector('#next').click()");
  assert.ok(await evaluate("micSessions[1].aborted && !document.querySelector('.reply-ko').textContent"));
  await evaluate("document.querySelector('#vietnamese-mapping').open=true");
  await wait("document.querySelectorAll('#vietnamese-mapping .vi-example').length===3",'Embedded Vietnamese guide examples');
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.querySelectorAll('#vietnamese-mapping .mapping-note').length===51"));
  await evaluate("document.querySelector('#vietnamese-mapping').open=false");
  await cmd('Page.navigate',{url:origin+'/vietnamese-mapping-lab.html'});
  await wait("document.querySelectorAll('.mapping-table').length===4 && document.querySelectorAll('[data-vi-guide-tones] .mapping-tone').length===8 && document.querySelectorAll('.mapping-char').length>30 && document.querySelectorAll('.mapping-note').length===51 && document.querySelectorAll('.vi-example').length===3",'Vietnamese pronunciation guide');
  for(const width of [320,390,650,1000]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:width<700});
    assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1 && [...document.querySelectorAll('.mapping-table thead tr')].every(r=>r.cells.length===3) && !/훈바|태국어|타이/.test(document.body.innerText)"));
  }
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});

  await mkdir('review-evidence',{recursive:true});
  await evaluate("Promise.all([document.fonts.load('24px GuideKoreanUI','훈민바름'),document.fonts.load('600 16px GuideKoreanUI','글자 크기 기본 크게 더 크게')]).then(()=>document.fonts.ready)");
  assert.ok(await evaluate("document.fonts.check('24px GuideKoreanUI','훈민바름')"));
  await evaluate("document.querySelectorAll('.vi-articulation').forEach(d=>d.open=false)");
  await evaluate("localStorage.removeItem('hmbr.reading-size.v1');document.querySelector('.hmbr-reading-size [data-size=\\\"100\\\"]')?.click()");
  await evaluate("window.scrollTo(0,0);document.fonts.ready");
  const screenshot=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile('review-evidence/vietnamese-guide-390.png',Buffer.from(screenshot.data,'base64'));
  // Actual shipped fonts, not system substitutes. A one-cell advance is a
  // necessary structural condition, not proof of a visually correct syllable.
  const viFontReport=await evaluate(`(async()=>{
    const onsets=[0x1114,0x115a,0x115e,0x112d,0x1141,0xa96c,0x1130],
      vowels=[0x1175,0x1166,0x1162,0x1173,0x1165,0x1161,0x116e,0x1169,0x1182,0x119e],
      codas=[null,0x11c1,0x11c0,0x11bf,0x11b7,0x11ab,0x11bc];
    const out=[];
    for(const [family,file] of [['VIAuditSerif','HMBR-Myeongjo-YetHangul-Full.woff2'],['VIAuditSans','HMBR-BarunGothic-YetHangul-Full.woff2']]){
      const face=new FontFace(family,'url(fonts/'+file+')');await face.load();document.fonts.add(face);
      const ctx=document.createElement('canvas').getContext('2d');ctx.font='32px '+family;
      const ref=ctx.measureText('가').width,rows=[];
      for(const o of onsets){
        const failures=[],samples=[];
        for(const v of vowels)for(const c of codas){
          const s=String.fromCodePoint(...[o,v,c].filter(x=>x!==null));
          const width=ctx.measureText(s).width;samples.push(s);
          if(Math.abs(width-ref)>1.6)failures.push({v,c,width});
        }
        const node=document.createElement('span');node.id=family+'-'+o;node.style.fontFamily=family;node.style.fontSize='32px';node.textContent=samples.join(' ');document.body.append(node);
        rows.push({onset:o,pass:70-failures.length,failures});
      }
      out.push({family,file,loaded:face.status==='loaded',ref,rows});
    }
    return out;
  })()`);
  await cmd('DOM.enable');await cmd('CSS.enable');
  const {root:viAuditRoot}=await cmd('DOM.getDocument');
  const {nodeId:viTitleNode}=await cmd('DOM.querySelector',{nodeId:viAuditRoot.nodeId,selector:'h1'});
  const viTitleFonts=(await cmd('CSS.getPlatformFontsForNode',{nodeId:viTitleNode})).fonts;
  const {nodeIds:viControls}=await cmd('DOM.querySelectorAll',{nodeId:viAuditRoot.nodeId,selector:'.hmbr-reading-size > *'});
  assert.equal(viControls.length,4);
  const viSizeFonts=[];
  for(const nodeId of viControls){
    const {fonts}=await cmd('CSS.getPlatformFontsForNode',{nodeId});
    viSizeFonts.push(fonts);
  }
  console.log('HMBR_VI_UI_FONTS '+JSON.stringify({title:viTitleFonts,controls:viSizeFonts}));
  assert.ok(viSizeFonts.every(fonts=>fonts.some(f=>f.isCustomFont&&f.familyName.includes('HMBR')&&f.glyphCount>0)),'Korean reading-size controls font missing');
  assert.ok(viTitleFonts.some(f=>f.isCustomFont&&f.familyName.includes('HMBR'))||viTitleFonts.some(f=>/CJK|Gothic|Hangul|Korean/i.test(f.familyName)),'Korean UI glyph font missing');

  for(const f of viFontReport)for(const row of f.rows){
    const {nodeId}=await cmd('DOM.querySelector',{nodeId:viAuditRoot.nodeId,selector:'#'+f.family+'-'+row.onset});
    row.platformFonts=(await cmd('CSS.getPlatformFontsForNode',{nodeId})).fonts;
  }
  console.log('HMBR_VI_FONT_AUDIT '+JSON.stringify(viFontReport));
  for(const font of viFontReport)for(const cp of [0xa96c,0x1130]){
    const row=font.rows.find(r=>r.onset===cp);
    assert.ok(row&&row.pass===70&&row.platformFonts.length===1&&row.platformFonts[0].isCustomFont&&row.platformFonts[0].familyName.includes('HMBR'),'Vietnamese retroflex candidate failed production font composition or used fallback: '+cp.toString(16));
  }
  assert.ok(await evaluate("Array.from(document.querySelectorAll('.mapping-table-vi tbody tr')).some(r=>r.cells[1].textContent==='ʂ'&&r.querySelector('[data-jamo]')?.dataset.jamo.codePointAt(0)===0xa96c)&&Array.from(document.querySelectorAll('.mapping-table-vi tbody tr')).some(r=>r.cells[1].textContent==='ʐ'&&r.querySelector('[data-jamo]')?.dataset.jamo.codePointAt(0)===0x1130)"));

  await writeFile('review-evidence/vietnamese-font-audit.json',JSON.stringify(viFontReport,null,2));
  await evaluate(`(()=>{
    document.querySelectorAll('[id^=VIAudit]').forEach(e=>e.remove());
    const panel=document.createElement('section');panel.id='vi-audit-samples';panel.style.cssText='background:#fff;color:#111;padding:12px;position:absolute;inset:0 auto auto 0;width:100%;z-index:99999';
    for(const family of ['VIAuditSerif','VIAuditSans']){
      const title=document.createElement('h2');title.textContent=family;panel.append(title);
      for(const o of [0x1114,0x115a,0x115e,0x112d,0x1141,0xa96c,0x1130,0x1109,0x110a]){
        const line=document.createElement('div');line.style.cssText='display:flex;align-items:center;gap:12px;font-size:22px;line-height:1.2';
        const label=document.createElement('span');label.textContent=o.toString(16).toUpperCase();label.style.cssText='font:12px monospace;width:38px';line.append(label);
        for(const [v,c] of [[0x1161,null],[0x1166,0x11ab],[0x116e,0x11bc],[0x1182,0x11bf],[0x1173,0x11c1]]){
          const s=document.createElement('span');s.style.fontFamily=family;s.textContent=String.fromCodePoint(...[o,v,c].filter(x=>x!==null));line.append(s);
        }
        panel.append(line);
      }
    }document.body.append(panel);window.scrollTo(0,0);
  })()`);
  const sampleShot=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile('review-evidence/vietnamese-font-samples.png',Buffer.from(sampleShot.data,'base64'));
  await evaluate("document.querySelector('#vi-audit-samples').remove()");

  await cmd('Page.navigate',{url:origin+'/phuquoc.html'});
  await wait("document.querySelectorAll('#cards .card').length===30",'Vietnamese research draft');
  assert.ok(await evaluate("document.querySelectorAll('#cards .vi-reading').length===30 && !document.querySelector('#cards .vi-unresolved') && document.querySelector('#cards .vn-sound').textContent==='신'"));
  assert.ok(await evaluate("document.querySelector('#cards details').open && document.documentElement.scrollWidth<=innerWidth+1"));
  await verifyVietEntries(30);
  await toggleVietEntry(29,30,true);
  assert.ok(await stacked('#cards'));
  await evaluate("document.querySelector('[data-mode=vocab]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#cards .card').length"),77);
  assert.ok(await stacked('#cards'));
  await verifyVietEntries(77,true);
  await toggleVietEntry(76,77,false);
  console.log('PASS: Vietnamese per-entry controls immediately above playback, including responses, follow-ups, lists and deck navigation');
  console.log('PASS: Modern Hangul below HMBR, shared tone pairing, connected English, audio state and saved preference across seven pages');
  await evaluate("localStorage.removeItem('hmbr.reading-size.v1')");
  assert.deepEqual(errors,[]);
  console.log('PASS: Chromium 390px viewport: curated phrase, HMBR font, optical SVG, 75% codas, canonical-copy guard, connected display and lexical containment on both pages');
}finally{socket?.close();chrome.kill('SIGTERM');await new Promise(r=>server.close(r));await sleep(250);await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:250}).catch(()=>{})}
