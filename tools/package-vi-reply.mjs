// Package byte-for-byte public Mozilla binaries for static serving. Phones
// never contact the upstream CDN. No server secrets or model execution here.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir,readFile,rename,rm,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const run=promisify(execFile);
const files={};
for(const lang of ['vi','th']){
  const entries=JSON.parse(await readFile(new URL('../js/'+lang+'-reply-assets.json',import.meta.url),'utf8'));
  for(const [name,entry] of Object.entries(entries)){
    if(Object.hasOwn(files,name))throw Error('Duplicate model file: '+name);
    files[name]=entry;
  }
}
const upstream='https://firefox-settings-attachments.cdn.mozilla.net/';
async function matches(path,size,hash){
  if((await stat(path).catch(()=>null))?.size!==size)return false;
  const h=createHash('sha256');
  for await(const chunk of createReadStream(path))h.update(chunk);
  return h.digest('hex')===hash;
}

export async function packageReplyModels(dist){
  const out=resolve(dist,'assets/vi-reply');
  await mkdir(out,{recursive:true});
  const entries=Object.entries(files);
  async function copy([file,[source,bytes,hash]]){
    if(!/^[a-z0-9.-]+$/.test(file) || !/^[a-f0-9]{64}$/.test(hash) ||
       !/^main-workspace\/translations-(wasm|models)\/[a-f0-9-]+\.(wasm|bin|spm)$/.test(source))
      throw Error('Invalid model entry');
    const dest=resolve(out,hash+'-'+file),tmp=dest+'.part';
    if(await matches(dest,bytes,hash))return;
    try{
      await run('curl',['--silent','--show-error','--fail','--proto','=https','--connect-timeout','10',
        '--max-time','80','--retry','2','--max-filesize',String(bytes),'--output',tmp,upstream+source]);
      if(!await matches(tmp,bytes,hash))throw Error('Unexpected model bytes: '+file);
      await rename(tmp,dest);
    }finally{await rm(tmp,{force:true});}
  }
  for(let i=0;i<entries.length;i+=3){
    const results=await Promise.allSettled(entries.slice(i,i+3).map(copy));
    const error=results.find(r=>r.status==='rejected');
    if(error)throw error.reason;
  }
  console.log('Vietnamese and Thai interpreters checked '+entries.length+' model and runtime files');
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  await packageReplyModels(fileURLToPath(new URL('../dist/',import.meta.url)));
}
