import { readFile } from 'node:fs/promises';
import { collectLookup, needsDictionary, parseLookupInput } from '../js/lookup-core.js';

// Node-only adapter for the original, immutable data files.
// Browser js/dict.js keeps its fetch, timeout and cache contract unchanged.
const cache = new Map();
async function source(name) {
  if (!cache.has(name)) cache.set(name,
    readFile(new URL('../data/'+name, import.meta.url),'utf8').then(JSON.parse)
      .catch(error=>{cache.delete(name);throw error;}));
  return cache.get(name);
}
export async function lookupLocal(phrase,accent='rp') {
  const tokens=parseLookupInput(phrase,accent);
  const [exampleMap,correctionMap]=await Promise.all([source('examples.json'),source('ipa-corrections.json')]);
  const examples=exampleMap[accent],corrections=correctionMap[accent];
  const dict=needsDictionary(tokens,examples,corrections)?await source('dict-'+accent+'.json'):null;
  return collectLookup(phrase,accent,tokens,examples,corrections,dict);
}
