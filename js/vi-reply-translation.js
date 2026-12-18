// One interpreter per language. Keep real replies out of storage and requests.
import {quickMeaning,checkMeaning} from './vi-quick-meaning.js?v=1';

export function createInterpreter(sourceLanguage,{quickMeaning,checkMeaning}){
  const pair={sourceLanguage,targetLanguage:'ko'};
  let worker, initializing, ready=false, nextId=0, waiting, idle;
  let builtIn=null;
  const MAX_MS=120000;
  function dispose(){
    clearTimeout(idle);
    worker?.terminate();worker=null;ready=false;
    if(waiting){waiting.fail();waiting=null;}
  }
  function releaseTranslation(){
    dispose();
    builtIn?.destroy?.();builtIn=null;
  }
  function run(payload,ms,progress){
    return new Promise((resolve,reject)=>{
      if(waiting) waiting.fail();
      const timer=setTimeout(dispose,ms);
      waiting={
        fail(){clearTimeout(timer);reject(Error('번역 중단'));},
        finish(data){clearTimeout(timer);resolve(data);},
        id:payload.id,
        progress
      };
      worker.postMessage(payload);
    });
  }
  function resetIdle(){
    clearTimeout(idle);
    idle=setTimeout(dispose,180000);
  }
  function prepare(download,progress){
    if(ready){resetIdle();return Promise.resolve(true);}
    if(initializing)return initializing;
    if(!globalThis.Worker || !globalThis.WebAssembly || !globalThis.crypto?.subtle) return Promise.resolve(false);
    const w=worker=new Worker(new URL('./vi-interpreter-worker.js?v=2&lang='+sourceLanguage,import.meta.url));
    w.onmessage=({data})=>{
      if(w!==worker || !waiting)return;
      if(data.type==='progress'){waiting.progress?.(data.percent);return;}
      if(data.type==='failed'){dispose();return;}
      if(data.id!==waiting.id)return;
      waiting.finish(data);waiting=null;
    };
    w.onerror=()=>{if(w===worker)dispose();};
    initializing=run({type:'prepare',download},download?MAX_MS:20000,progress)
      .then(res=>{
        if(w!==worker)return false;
        if(res.type!=='ready'){dispose();return false;}
        ready=true;resetIdle();return true;
      }).finally(()=>{initializing=null;});
    return initializing;
  }
  async function setupTranslation(progress){
    return prepare(true,progress);
  }
  function translationReady(){return ready||!!builtIn;}
  async function interpret(text,signal) {
    const exact=quickMeaning(text);
    if(exact)return {ko:exact,source:'짧은 답'};
    if(globalThis.Translator){
      try {
        if(!builtIn && await Translator.availability(pair)==='available' && !signal.aborted) {
          const local=await Translator.create({...pair,signal});
          if(signal.aborted)local.destroy?.();
          else builtIn=local;
        }
        if(builtIn && !signal.aborted){
          const ko=checkMeaning(text,(await builtIn.translate(text,{signal})).trim());
          if(ko)return {ko,source:'기기 번역'};
        }
      }catch{ /* A missing or incomplete language pack can use the worker. */ }
    }
    if(signal.aborted || !(await prepare(false)) || signal.aborted) return {needsPack:true};
    resetIdle();
    const result=await run({type:'translate',id:++nextId,text},15000);
    const ko=checkMeaning(text,result.ko);
    return ko?{ko,source:'자동 번역 · 영어 경유'}:{uncertain:true};
  }
  return {interpret,releaseTranslation,setupTranslation,translationReady};
}

export const vietnamese=createInterpreter('vi',{quickMeaning,checkMeaning});
export const {interpret,releaseTranslation,setupTranslation,translationReady}=vietnamese;
