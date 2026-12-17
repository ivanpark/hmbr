import { mkdir, cp, rm, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const name of ['index.html','more.html','app.html','pilot.html','chiangmai.html','chiangmai-travel.html','phuquoc-travel.html','phuquoc.html','vietnamese-mapping-lab.html','thai-script.html','thai-script-legacy.html','thai-script-lab.html','guide.html','review-brief-260916.html','css','js','fonts','data','assets','docs','SHA256SUMS.txt']) await cp(root+name,dist+name,{recursive:true});
await mkdir(dist+'legacy',{recursive:true});
for(const name of ['index.html','css','js'])await cp(root+'legacy/'+name,dist+'legacy/'+name,{recursive:true});
// Publish the Thai school page-specific CSS and module as one HTML revision.
// Hash exact inline text for CSP; shared assets and fonts remain external.
const schoolPath=dist+'thai-script-legacy.html';
let school=await readFile(schoolPath,'utf8');
const schoolCSS=await readFile(root+'css/thai-script-r7.css','utf8');
const schoolJS=(await readFile(root+'js/thai-script-r7.js','utf8')).replace("from './thai-display.js'","from './js/thai-display.js'");
const hash=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const cssTag='<link rel="stylesheet" href="css/thai-script-r7.css">';
const jsTag='<script type="module" src="js/thai-script-r7.js"></script>';
if(!school.includes(cssTag)||!school.includes(jsTag)||/<\/style/i.test(schoolCSS)||/<\/script/i.test(schoolJS))throw new Error('Thai school bundle mismatch');
school=school.replace(cssTag,()=>'<style id="thai-school-css">'+schoolCSS+'</style>').replace(jsTag,()=>'<script type="module" id="thai-school-module">'+schoolJS+'</script>').replace("script-src 'self';","script-src 'self' "+hash(schoolJS)+";").replace("style-src 'self';","style-src 'self' "+hash(schoolCSS)+";");
await writeFile(schoolPath,school);
// Bundle the promoted school and preserved experiment with their matching modules.
const labOverview=await readFile(root+'css/thai-script-overview-v011.css','utf8');
const overviewTag='<link rel="stylesheet" href="css/thai-script-overview-v011.css">';
for(const [page,module] of [['thai-script.html','thai-script-v013.js'],['thai-script-lab.html','thai-script-lab-v010.js']]){
 const labPath=dist+page;
 let lab=await readFile(labPath,'utf8');
 const labJS=(await readFile(root+'js/'+module,'utf8'))
   .replace(/from '\.\/(thai-display|thai-sound-help|modern-hangul|reading-mode)\.js(\?v=\d+)?'/g, "from './js/$1.js$2'");
 const labModuleTag='<script type="module" src="js/'+module+'"></script>';
 if(!lab.includes(overviewTag)||!lab.includes(labModuleTag)||/<\/style/i.test(labOverview)||/<\/script/i.test(labJS))throw new Error('Thai school bundle mismatch: '+page);
 lab=lab.replace(overviewTag,()=>'<style id="thai-lab-overview-css">'+labOverview+'</style>').replace(labModuleTag,()=>'<script type="module" id="thai-lab-module">'+labJS+'</script>').replace("script-src 'self';","script-src 'self' "+hash(labJS)+";").replace("style-src 'self';","style-src 'self' "+hash(labOverview)+";");
 await writeFile(labPath,lab);
}
// Keep local, offline builds usable. Pages ships a verified optional pack.
if(process.env.GITHUB_ACTIONS==='true' || process.env.HMBR_VI_MODELS==='1'){
  const {packageReplyModels}=await import('./package-vi-reply.mjs');
  await packageReplyModels(dist);
}
await writeFile(dist+'.nojekyll','');
console.log('Static site ready: dist/');
