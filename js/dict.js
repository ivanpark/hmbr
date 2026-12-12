import { cleanWord, collectLookup, needsDictionary, parseLookupInput } from './lookup-core.js?v=aus-trial';
export { cleanWord };
const cache = new Map();
export async function loadJSON(relative) {
  if (!cache.has(relative)) {
    const url = new URL(relative, import.meta.url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    cache.set(relative, fetch(url, {signal: controller.signal}).then(r => {
      if (!r.ok) throw new Error('사전 파일을 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.');
      return r.json();
    }).catch(error => {
      cache.delete(relative);
      if (controller.signal.aborted) throw new Error('사전 응답이 늦어지고 있습니다. 연결 상태를 확인하고 다시 시도해 주세요.');
      throw error;
    }).finally(() => clearTimeout(timer)));
  }
  return cache.get(relative);
}
export async function lookup(phrase, accent = 'rp') {
  const tokens = parseLookupInput(phrase, accent);
  const [exampleMap, correctionMap] = await Promise.all([
    loadJSON('../data/examples.json'),
    loadJSON('../data/ipa-corrections.json?v=20261212-rp-unsweetened'),
  ]);
  const examples=exampleMap[accent], corrections=correctionMap[accent];
  const dict=needsDictionary(tokens,examples,corrections) ? await loadJSON('../data/dict-'+accent+'.json') : null;
  return collectLookup(phrase,accent,tokens,examples,corrections,dict);
}
