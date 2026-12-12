import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pilotPhrase } from '../js/pilot-lexicon.js';
const pilotPack=JSON.parse(await readFile(new URL('../data/pilot-tourist-en-20261211.json',import.meta.url),'utf8'));
import { openapi } from './openapi.mjs';
import { timingSafeEqual } from 'node:crypto';
import { VERSION } from '../js/registry.js';
import { convertPhrase, ENGINE_REVISION } from '../js/engine.js';
import { lookupLocal } from './lexicon.mjs';
import { convertLexicalLookup } from '../js/lexical-conversion.js';
import { proportionalDisplayBlocks, linearDisplay, DISPLAY_PROFILE } from '../js/display.js';
import { createConnectedModel, evaluateConnected, recommendedConnections } from '../js/connected.js';

const API_VERSION = 'barumi-alpha-api-0.2.0';
const send = (res, status, data) => {
  if (res.destroyed || res.writableEnded) return;
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'",
    'referrer-policy': 'no-referrer'
  });
  res.end(body);
};
const failure = (code, message, extra = {}) => Object.assign(new Error(message), {code, ...extra});
const authorized = (received, token) => {
  if (!token) return false;
  const a = Buffer.from(received || '', 'utf8'), b = Buffer.from('Bearer ' + token, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
};
const visual = record => ({
  status: record.availability?.visual_display ?? (record.serialization.status === 'available' ? 'available' : 'partial'),
  profile: DISPLAY_PROFILE,
  representation: 'client-optical-render-required',
  plain_display_preview: record.display.blocks.map(linearDisplay).join(''),
  blocks: proportionalDisplayBlocks(record.display.blocks)
});
async function readBody(req, maxBytes) {
  if (String(req.headers['content-type'] || '').toLowerCase().split(';',1)[0].trim() !== 'application/json')
    throw failure('E-CONTENT-TYPE', 'application/json is required');
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw failure('E-INPUT-LIMIT', 'Request body too large');
    chunks.push(chunk);
  }
  let value;
  try { value = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw failure('E-JSON', 'Invalid JSON body'); }
  if (!value || Array.isArray(value) || typeof value !== 'object')
    throw failure('E-JSON', 'Expected an object');
  return value;
}
function validate(input) {
  const mode = input.mode ?? 'english', accent = input.accent ?? (mode==='pilot'?'ga':'rp');
  const language = input.language ?? 'en';
  const text = input.text;
  if (language !== 'en') throw failure('E-LANGUAGE', 'Only English is supported in this pilot');
  if (!['rp','ga'].includes(accent)) throw failure('E-ACCENT', 'Accent must be rp or ga');
  if (!['english','ipa','pilot'].includes(mode)) throw failure('E-MODE', 'Mode must be english, ipa or pilot');
  if (mode==='pilot' && accent!=='ga') throw failure('E-ACCENT','Curated pilot phrases are GA only');
  if (typeof text !== 'string' || !text.trim() || text.length > 500)
    throw failure('E-TEXT', 'text must contain 1–500 characters');
  if (text.trim().split(/\s+/u).length > 50) throw failure('E-TEXT', 'Maximum 50 words');
  return {mode, accent, text};
}
async function convertInput(input) {
  const {mode, accent, text} = validate(input);
  let records, inputTokens = [], tokenResults, missing;
  if (mode === 'pilot') {
    const curated=pilotPhrase(pilotPack,text.trim());
    if(!curated) throw failure('E-PILOT-ID','Unknown pilot phrase ID');
    return {mode,accent,input:curated.phrase.english,records:curated.records,inputTokens:curated.inputTokens,pilot_id:curated.phrase.id,phrase:curated.phrase};
  }
  if (mode === 'ipa') records = convertPhrase(text, {accent}).records;
  else {
    const found = await lookupLocal(text, accent);
    const lexical=convertLexicalLookup(found,accent);
    ({records,input_tokens:inputTokens,token_results:tokenResults,missing}=lexical);
    if (!records.length && tokenResults.length) {
      const code=tokenResults.every(t=>t.status==='missing')?'E-LOOKUP':'E-LEXICON-IPA';
      throw failure(code, 'No spelling token yielded a pronunciation record', {missing,tokenResults});
    }
  }
  if (!records.length) throw failure('E-TEXT','No pronunciation records found');
  return {mode, accent, input:text, records, inputTokens, tokenResults, missing};
}
function result(input, conversion, includeDisplay = true) {
  const partial=!!conversion.tokenResults?.some(t=>t.status!=='converted');
  return {
    api_version: API_VERSION, engine_version: ENGINE_REVISION, registry_version: VERSION,
    request: {text: conversion.input, accent: conversion.accent, mode: conversion.mode, language:'en'},
    ...(conversion.pilot_id ? {pilot_id:conversion.pilot_id,phrase:conversion.phrase} : {}),
    viewer_fragment:conversion.pilot_id ? '#pilot='+encodeURIComponent(conversion.pilot_id) : '#'+new URLSearchParams({[conversion.mode==='ipa'?'ipa':'text']:conversion.input,accent:conversion.accent}).toString(),
    viewer_note:'Browser viewer recomputes the original reference with the same version; not a connected-speech or narrow rendering.',
    ...(conversion.tokenResults ? {token_results:conversion.tokenResults,
      partial,
      ...(conversion.missing?{missing:conversion.missing}:{})} : {}),
    records: conversion.records.map(r => includeDisplay ? {...r, visual: visual(r)} : r),
    review: {
      all_source_examples: !partial && conversion.records.every(r => r.source.provenance.review_status === 'document-example'),
      any_unreviewed: conversion.records.some(r => r.source.provenance.review_status === 'unreviewed') ||
        !!conversion.tokenResults?.some(t=>t.source?.provenance.review_status==='unreviewed'),
      all_lexical_source_checked: !partial && conversion.records.every(r => r.source.provenance.review_status==='cmudict-lexical-source-checked'),
      sentence_prosody_verified:false
    }
  };
}
export function createHmbrServer({token = '', maxBytes = 16384, maxRequestsPerMinute = 120} = {}) {
  const limits = new Map();
  return createServer({requestTimeout:10000,headersTimeout:5000},async (req, res) => {
    try {
      req.setTimeout(5000,()=>req.destroy());
      const path = new URL(req.url || '/', 'http://localhost').pathname;
      if (req.method === 'GET' && path === '/health') {
        send(res, 200, {status:'ok', api_version:API_VERSION, engine_version:ENGINE_REVISION, registry_version:VERSION});
        return;
      }
      if (!authorized(req.headers.authorization, token))
        throw failure('E-AUTH', 'Missing or invalid bearer token');
      if (req.headers.origin) throw failure('E-ORIGIN', 'Browser cross-origin requests are not permitted');
      const identity = req.socket.remoteAddress || 'local';
      const now = Date.now();
      for (const [key, stamps] of limits) if (!stamps.length || stamps.at(-1) <= now-60000) limits.delete(key);
      const previous = limits.get(identity) || [];
      const current = previous.filter(t => now - t < 60000);
      if (current.length >= maxRequestsPerMinute) throw failure('E-RATE-LIMIT', 'Rate limit exceeded');
      current.push(now); limits.set(identity, current);
      if (req.method === 'GET' && path === '/openapi.json') { send(res,200,openapi); return; }
      if (req.method === 'GET' && path === '/v1/capabilities') {
        send(res, 200, {api_version:API_VERSION, engine_version:ENGINE_REVISION, registry_version:VERSION, languages:['en'],
          accents:['rp','ga'], modes:['english','ipa','pilot'], connected_speech:true,
          pilot_phrases:pilotPack.phrases.map(({id,english,korean,scenario_ko})=>({id,english,korean,scenario_ko})),
          rendering:{method:'client-optical-render-required', display_profile:DISPLAY_PROFILE},
          canonical_serialization:'NFD L+V+T*, unavailable for five assigned codas lacking Unicode T forms'});
        return;
      }
      if (req.method !== 'POST' || !['/v1/convert','/v1/connected','/v1/render'].includes(path))
        throw failure('E-ROUTE', 'Unknown endpoint');
      const input = await readBody(req, maxBytes);
      const converted = await convertInput(input);
      if (path === '/v1/connected') {
        const options = input.options ?? {};
        if (!options || typeof options!=='object' || Array.isArray(options) || Object.keys(options).some(k=>!['pace','emphasis','pauses'].includes(k))) throw failure('E-OPTIONS','Invalid options object');
        if (options.pace!==undefined&&!['slow','normal','fast'].includes(options.pace)) throw failure('E-OPTIONS','Invalid pace');
        for (const key of ['emphasis','pauses']) if (options[key]!==undefined && (!Array.isArray(options[key])||options[key].length>50||options[key].some(i=>!Number.isInteger(i)||i<0||i>=(converted.tokenResults?.length ?? converted.records.length)))) throw failure('E-OPTIONS','Invalid word indices');
        const selection = input.selection ?? [];
        if (!Array.isArray(selection) || selection.length > 100 || selection.some(x => typeof x !== 'string'))
          throw failure('E-SELECTION', 'selection must be an array of candidate IDs');
        const model = createConnectedModel(converted.records, {accent:converted.accent, tokens:converted.inputTokens,tokenResults:converted.tokenResults});
        const connected = evaluateConnected(model, options, selection);
        send(res, 200, {...result(input,converted), suggested:recommendedConnections(model, options), connected,
          note:'Broad reference records are distinct from optional surface-phonetic annotations'});
      } else if (path === '/v1/render') {
        send(res, 200, {...result(input,converted), rendering:'display-runs-only; browser font and optical SVG renderer required'});
      } else send(res, 200, result(input,converted));
    } catch (e) {
      const code = e.code || 'E-INTERNAL';
      const status = code === 'E-AUTH' ? 401 : code === 'E-RATE-LIMIT' ? 429
        : code === 'E-ROUTE' ? 404 : code === 'E-INTERNAL' ? 500 : 422;
      send(res, status, {error:{code, message:code === 'E-INTERNAL' ? 'Internal conversion error' : e.message,
        ...(e.missing ? {missing:e.missing} : {}), ...(e.tokenResults?{token_results:e.tokenResults}:{})}});
    }
  });
}
