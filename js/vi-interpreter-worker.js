// Classic worker. Only public model files are fetched, from the site itself.
// Engine v0.6, vi-en 1.0 or th-en 2.0 and en-ko 2.1 (mobile), MPL-2.0. See vendor/NOTICE.txt.
'use strict';
// One worker per language. The existing cache and URL store public files by
// hash so the runtime and English-to-Korean files can be reused across trips.
const language=new URL(self.location.href).searchParams.get('lang')==='th'?'th':'vi';
let assets;
const cacheName='hmbr.vi-ko.mt.1';
const assetUrl=file=>new URL('../assets/vi-reply/'+assets[file][2]+'-'+file,self.location.href);
let engine, service, first, second;

// Only the public binary resources are stored. Some mobile browser
// contexts drop CacheStorage on navigation even when cache.put succeeds.
function openModelStore(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(cacheName,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onerror=request.onblocked=()=>reject(Error('No local storage'));
    request.onsuccess=()=>resolve(request.result);
  });
}
function stored(db,method,key,bytes){
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction('files',method==='get'?'readonly':'readwrite');
    const store=transaction.objectStore('files');
    const q=method==='put'?store.put(bytes,key):store[method](key);
    transaction.oncomplete=()=>resolve(q.result);
    transaction.onabort=transaction.onerror=()=>reject(Error('Local storage unavailable'));
  });
}

// Always check cached bytes too. A cache miss must not silently spend mobile data.
async function loadAssets(download) {
  async function manifest(lang) {
    const res=await fetch('./'+lang+'-reply-assets.json?v=1',{credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok)throw Error('Model manifest unavailable');
    return res.json();
  }
  assets=await manifest('vi');
  if(language==='th'){
    for(const f of Object.keys(assets))if(f.includes('.vien.'))delete assets[f];
    Object.assign(assets,await manifest('th'));
  }
  const db=await openModelStore().catch(()=>null);
  const names=Object.keys(assets);
  if(!download && !db) return false;
  const files={};
  let completed=0;
  const total=names.reduce((n,f)=>n+assets[f][1],0);
  async function read(file) {
    const url=assetUrl(file),[,size,hash]=assets[file];
    let bytes=db && await stored(db,'get',hash).catch(()=>null);
    const hit=bytes instanceof ArrayBuffer;
    if (!hit && !download) return false;
    if (!hit) {
      const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
      if (!res.ok) throw Error('File unavailable');
      bytes=await res.arrayBuffer();
    }
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    if (bytes.byteLength!==size || hex!==hash) {
      if(hit) await stored(db,'delete',hash).catch(()=>{});
      throw Error('Unexpected file');
    }
    if (!hit && db) await stored(db,'put',hash,bytes).catch(()=>{});
    files[file]=bytes;
    completed+=size;
    if(download) postMessage({type:'progress',percent:Math.round(95*completed/total)});
    return true;
  }
  try {
    for(let i=0;i<names.length;i+=2) {
      const ok=await Promise.all(names.slice(i,i+2).map(read));
      if(!ok.every(Boolean)) return false;
    }
  }finally{db?.close();}
  importScripts('vendor/bergamot-translator.js');
  engine=await new Promise((resolve,reject)=>{
    const instance=loadBergamot({
      INITIAL_MEMORY:41943040,wasmBinary:new Uint8Array(files['bergamot-translator.wasm']),
      print(){},printErr(){},onAbort(){reject(Error('Could not load translation engine'));},
      onRuntimeInitialized(){queueMicrotask(()=>resolve(instance));}
    });
  });
  function allocate(name,alignment=64){
    const data=files[name];
    const memory=new engine.AlignedMemory(data.byteLength,alignment);
    memory.getByteArrayView().set(new Uint8Array(data));
    delete files[name];
    return memory;
  }
  const config=[
    'beam-size: 1','normalize: 1.0','word-penalty: 0','max-length-break: 64',
    'mini-batch-words: 256','workspace: 16','max-length-factor: 2.0',
    'skip-cost: true','cpu-threads: 0','quiet: true','quiet-translation: true',
    'gemm-precision: int8shiftAlphaAll','alignment: soft',''
  ].join('\n');
  function model(from,to,vocabs){
    const pair=from+to, list=new engine.AlignedMemoryList();
    for(const name of vocabs) list.push_back(allocate(name+'.'+pair+'.spm'));
    return new engine.TranslationModel(from,to,config,allocate('model.'+pair+'.intgemm.alphas.bin',256),
      allocate('lex.50.50.'+pair+'.s2t.bin'),list,null);
  }
  first=model(language,'en',['vocab']);
  second=model('en','ko',['srcvocab','trgvocab']);
  service=new engine.BlockingService({cacheSize:0});
  return true;
}
function translate(text){
  const messages=new engine.VectorString(), options=new engine.VectorResponseOptions();
  let responses,answer;
  try {
    messages.push_back(text);
    options.push_back({qualityScores:false,alignment:true,html:false});
    responses=service.translateViaPivoting(first,second,messages,options);
    answer=responses.get(0);
    return answer.getTranslatedText().trim();
  } finally {
    answer?.delete();responses?.delete();messages.delete();options.delete();
  }
}
self.onmessage=async ({data})=>{
  try {
    if(data.type==='prepare'){
      const ready=await loadAssets(data.download===true);
      postMessage({type:ready?'ready':'missing'});
    } else if(data.type==='translate' && service && typeof data.text==='string' &&
              data.text.length>0 && data.text.length<=360) {
      postMessage({type:'result',id:data.id,ko:translate(data.text)});
    }
  } catch { postMessage({type:'failed'}); }
};
