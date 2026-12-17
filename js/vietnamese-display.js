// Phú Quốc teaching profile. The Vietnamese spelling is the sole input.
// Keep the guide's phoneme choices separate from the shared display rules.
import {linearDisplayRuns, SCALE} from './display.js';
import {syllables, toneOf} from './vietnamese-tone-v01.js';

const initials = {
  b:'ɓ', c:'k', ch:'c', d:'j', đ:'ɗ', g:'ɣ', gh:'ɣ', gi:'j', h:'h',
  k:'k', kh:'x', l:'l', m:'m', n:'n', ng:'ŋ', ngh:'ŋ', nh:'ɲ',
  ph:'f', qu:'kw', r:'ʐ', s:'ʂ', t:'t', th:'tʰ', tr:'ʈ', v:'j', x:'s',
};
const onsets = {
  t:'ᄄ', 'tʰ':'ᄐ', k:'ᄁ', m:'ᄆ', n:'ᄂ', ŋ:'ᅌ', f:'ᅋ', s:'ᄉ', h:'ᄒ', l:'ᄅ',
  j:'ᅙ', w:'ᅇ', 'ɓ':'ᄇ', 'ɗ':'ᄃ', 'ɲ':'ᄔ', c:'ᅚ', 'ʈ':'ᅞ', x:'ᄭ', 'ɣ':'ᅁ',
  'ʂ':'ꥬ', 'ʐ':'ᄰ',
};
const nuclei = {
  a:'aː', ă:'a', â:'ɤ', e:'ɛ', ê:'e', i:'i', y:'i', o:'ɔ', ô:'o', ơ:'ɤː', u:'u', ư:'ɯ',
  iê:'iə', yê:'iə', ia:'iə', ya:'iə', ươ:'ɯə', ưa:'ɯə', uô:'uə', ua:'uə',
};
const vowels = {
  i:'ᅵ', e:'ᅦ', ɛ:'ᅢ', ɯ:'ᅳ', ɤ:'ᅥ', a:'ᅡ', u:'ᅮ', o:'ᅩ', ɔ:'ᆂ',
  'aː':'ᅡᅡ', 'ɤː':'ᅥᅥ', 'iə':'ᅵᆞ', 'ɯə':'ᅳᆞ', 'uə':'ᅮᆞ',
};
const finals = {p:'ᇁ', t:'ᇀ', k:'ᆿ', m:'ᆷ', n:'ᆫ', ŋ:'ᆼ'};
// Separate off-glides from vowels before making display runs. Never use an
// onset-form j/w as the third jamo of a composed Hangul block.
const offglides = {
  ai:'j', ay:'j', ây:'j', oi:'j', ôi:'j', ơi:'j', ui:'j', ưi:'j', uôi:'j', ươi:'j',
  ao:'w', au:'w', âu:'w', eo:'w', êu:'w', iu:'w', ưu:'w', iêu:'w', yêu:'w', ươu:'w',
};

function finalSound(end, vowel) {
  // Broad southern reading. Rounded velars can have simultaneous lip
  // closure. Do not invent a second, sequential coda for that gesture.
  switch (end) {
    case 'ch': return 't';
    case 'nh': return 'n';
    case 't': return /^[iêy]$/.test(vowel) ? 't' : 'k';
    case 'n': return /^[iêy]$/.test(vowel) ? 'n' : 'ŋ';
    case 'ng': return 'ŋ';
    case 'c': return 'k';
    default: return end;
  }
}

function parse(word) {
  // Strip only the five tone signs. The horn, breve and circumflex carry
  // vowel identity, including in decomposed Vietnamese input.
  const plain = word.toLowerCase().normalize('NFD')
    .replace(/[\u0300\u0301\u0303\u0309\u0323]/gu,'').normalize('NFC');
  const match = /^(ngh|ng|nh|gh|gi|qu|ch|tr|th|ph|kh|[bcdđghklmnrstvx]?)([aăâeêioôơuưy]*)(ng|nh|ch|[cmnpt]?)$/u.exec(plain);
  if (!match) return null;
  let [,initial,body,end] = match;
  // gi shares its i with the nucleus of gì, gìn, giếng, but not già or giúp.
  if (initial === 'gi' && (!body || body.startsWith('ê'))) body = 'i' + body;
  if (!body) return null;
  const head = initial ? initials[initial] : '';
  const onset = head === 'kw' ? ['k','w'] : head ? [head] : [];
  if (initial !== 'qu' && /^(?:o[aăe]|u[âêơy])/.test(body)) {
    onset.push('w');
    body = body.slice(1);
  }
  const glide = offglides[body];
  if (glide && end) return null;
  const vowel = glide ? body.slice(0,-1) : body;
  const shortA = vowel === 'a' && (body === 'ay' || body === 'au' || end === 'nh' || end === 'ch');
  const nucleus = shortA ? 'a' : nuclei[vowel];
  if (!nucleus) return null;
  if ((vowel === 'ă' || vowel === 'â') && !end && !glide) return null;
  if (/^(ia|ya|ua|ưa)$/.test(vowel) && end) return null;
  if (/^(iê|yê|uô|ươ)$/.test(vowel) && !end && !glide) return null;
  if ((end === 'nh' || end === 'ch') && !/^[aêi]$/.test(vowel)) return null;
  const coda = glide || finalSound(end,vowel);
  return {onset,nucleus,coda};
}

export function vietnameseSyllable(word) {
  const tone = toneOf(word);
  const sounds = tone && parse(word);
  if (!sounds) return {word,tone:null,runs:[],unresolved:true};
  const {onset,nucleus,coda} = sounds;
  const runs = linearDisplayRuns({
    onset:onset.length ? onset.map(sound => onsets[sound]) : ['ᄋ'],
    nucleus:Array.from(vowels[nucleus]),
    coda:finals[coda] ? [finals[coda]] : [],
  });
  if (coda === 'j' || coda === 'w') runs.push({text:onsets[coda],role:'coda',scale:SCALE.coda});
  return {word,tone,runs,unresolved:false,phones:sounds,segments:onset.join('')+nucleus+coda};
}

export function vietnameseLine(text) {
  return syllables(text).map(vietnameseSyllable);
}
