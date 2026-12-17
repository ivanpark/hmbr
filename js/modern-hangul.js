// A reading aid for Korean beginners. Consume the same syllable boundaries,
// phones and accent as HMBR. Never derive it from spelling or serialized jamo.
// Multiple source sounds can legitimately share a modern Korean spelling.
const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const vowels = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const finals = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
function syllable(first, middle, last = ' ') {
  const i = initials.indexOf(first), v = vowels.indexOf(middle), f = finals.indexOf(last);
  if (i < 0 || v < 0 || f < 0) return '';
  return String.fromCodePoint(0xac00 + (i * 21 + v) * 28 + f);
}
const glides = {
  j: {'ㅏ':'ㅑ','ㅐ':'ㅒ','ㅓ':'ㅕ','ㅔ':'ㅖ','ㅗ':'ㅛ','ㅜ':'ㅠ','ㅣ':'ㅣ'},
  w: {'ㅏ':'ㅘ','ㅐ':'ㅙ','ㅓ':'ㅝ','ㅔ':'ㅞ','ㅣ':'ㅟ','ㅜ':'ㅜ'},
};
const travelOnset = {
  p:'ㅃ','pʰ':'ㅍ',b:'ㅂ','ɓ':'ㅂ',t:'ㄸ','tʰ':'ㅌ',d:'ㄷ','ɗ':'ㄷ',
  k:'ㄲ','kʰ':'ㅋ',x:'ㅋ','ɣ':'ㄱ',f:'ㅍ',s:'ㅅ','ʂ':'ㅅ',h:'ㅎ',
  'tɕ':'ㅉ','tɕʰ':'ㅊ',c:'ㅉ','ʈ':'ㅉ',m:'ㅁ',n:'ㄴ','ɲ':'ㄴ',
  l:'ㄹ',r:'ㄹ','ʐ':'ㄹ','ʔ':'ㅇ',j:'ㅇ',w:'ㅇ','ŋ':'ㅇ',
};
const travelVowel = {a:'ㅏ',i:'ㅣ',e:'ㅔ',ɛ:'ㅐ',ɯ:'ㅡ',ɤ:'ㅓ',ə:'ㅓ',u:'ㅜ',o:'ㅗ',ɔ:'ㅗ'};
const travelFinal = {p:'ㅂ',t:'ㅅ',k:'ㄱ',m:'ㅁ',n:'ㄴ',ŋ:'ㅇ'};
export function thaiLetter(sound, final = false) {
  return final ? travelFinal[sound] || ({j:'이',w:'우','ʔ':'끊기'})[sound]
    : ({j:'이',w:'우',ŋ:'응'})[sound] || travelOnset[sound];
}

// An initial consonant cluster may need extra Hangul blocks, but the entire
// result stays in ONE cell under the original tone. No extra pitch events.
export function modernTravel(part) {
  if (!part?.phones || part.unresolved) return '';
  const {onset, nucleus, coda} = part.phones;
  const sounds = [...onset];
  let glide = '';
  if (['w','j'].includes(sounds.at(-1))) glide = sounds.pop();
  const main = sounds.pop() || 'ʔ';
  if (main === 'ɲ') glide = 'j';
  const vs = [...nucleus.replaceAll('ː','')].map(x=>travelVowel[x]);
  if (!vs.length || vs.includes(undefined) || !travelOnset[main]) return '';
  let prefix = sounds.map(x=>syllable(travelOnset[x],'ㅡ')).join('');
  if (main === 'ŋ') prefix += '응';
  if (glide) {
    const merged = glides[glide][vs[0]];
    if (merged) vs[0] = merged;
    else vs.unshift(glide === 'w' ? 'ㅜ' : 'ㅣ');
  }
  if (coda === 'j') vs.push('ㅣ');
  if (coda === 'w') vs.push(vs.at(-1) === 'ㅏ' ? 'ㅗ' : 'ㅜ');
  const end = travelFinal[coda] || ' ';
  return prefix + vs.map((v,i)=>syllable(i ? 'ㅇ' : travelOnset[main], v, i === vs.length-1 ? end : ' ')).join('');
}

const enVowel = {
  i:'ㅣ',ɪ:'ㅣ',ɛ:'ㅔ',e:'ㅔ',æ:'ㅐ',ɑ:'ㅏ',a:'ㅏ',ɒ:'ㅗ',o:'ㅗ',ɔ:'ㅗ',u:'ㅜ',
  ʊ:'ㅜ',ʌ:'ㅓ',ə:'ㅓ',ɜ:'ㅓ',ɐ:'ㅏ',ʉ:'ㅜ',eɪ:'ㅔㅣ',aɪ:'ㅏㅣ',ɔɪ:'ㅗㅣ',
  aʊ:'ㅏㅜ',əʊ:'ㅗㅜ',oʊ:'ㅗㅜ',ɪə:'ㅣㅓ',ʊə:'ㅜㅓ',
  æɪ:'ㅐㅣ',ɑe:'ㅏㅔ',oɪ:'ㅗㅣ',æɔ:'ㅐㅗ',əʉ:'ㅓㅜ',
};
const enOnset = {
  p:'ㅍ',b:'ㅂ',t:'ㅌ',d:'ㄷ',k:'ㅋ',ɡ:'ㄱ',f:'ㅍ',v:'ㅂ',θ:'ㅅ',ð:'ㄷ',
  s:'ㅅ',z:'ㅈ',ʃ:'ㅅ',ʒ:'ㅈ',tʃ:'ㅊ',dʒ:'ㅈ',h:'ㅎ',m:'ㅁ',n:'ㄴ',ŋ:'ㅇ',l:'ㄹ',ɹ:'ㄹ',
};
const enFinal = {m:'ㅁ',n:'ㄴ',ŋ:'ㅇ',l:'ㄹ',ɹ:'ㄹ'};
const stops = {t:'ㅅ',k:'ㄱ',p:'ㅂ'};
const loose = {
  p:'프',b:'브',t:'트',d:'드',k:'크',ɡ:'그',f:'프',v:'브',θ:'스',ð:'드',s:'스',z:'즈',
  ʃ:'시',ʒ:'지',tʃ:'치',dʒ:'지',h:'흐',m:'므',n:'느',ŋ:'응',l:'르',ɹ:'르',j:'이',w:'우',
};
const consonants = text => text.match(/tʃ|dʒ|./gu) || [];

// Use the normalized IPA of this block, including a transferred consonant
// in a connected-speech block. Never infer it from the spelling of the word.
export function modernEnglish(block, next) {
  const match = block?.ipa?.match(/^([^iɪɛeæɑaɒoɔuʊʌəɜɐʉ]*)([iɪɛeæɑaɒoɔuʊʌəɜɐʉ]+)(ː?)(.*)$/u);
  if (!match || !enVowel[match[2]]) return '';
  const [,head,vowel,length,tail] = match;
  const before=consonants(head), after=consonants(tail), vs=[...enVowel[vowel]];
  if ([...before,...after].some(x=>!Object.hasOwn(loose,x))) return '';
  let glide = ['j','w'].includes(before.at(-1)) ? before.pop() : '';
  // In a glide cluster, give an earlier glide its own support vowel.
  const initial = enOnset[before.at(-1)] ? before.pop() : '';
  if (initial === 'ʃ' && !glide) glide='j';
  if (glide) {
    const merged = glides[glide][vs[0]];
    if (merged) vs[0]=merged;
    else vs.unshift(glide==='w'?'ㅜ':'ㅣ');
  }
  let prefix=before.map(c=>loose[c]).join('');
  // Distinguish e.g. play and pray in the reading aid.
  if (prefix && initial==='l') prefix=(prefix+'ᆯ').normalize('NFC');
  let last=' ', suffix='';
  if (after[0]==='ɹ' && ['ɛ','e','ɪ','ʊ'].includes(vowel)) {
    vs.push('ㅓ');after.shift();
  } else if (after[0]==='ɹ' && after.length>1) after.shift();
  else if (enFinal[after[0]]) last=enFinal[after.shift()];
  else if (after[0]==='t' && after[1]==='s') {
    last='ㅅ';suffix='츠';after.splice(0,2);
  } else if (after.length===1 && !length && stops[after[0]]) {
    last=stops[after.shift()];
  }
  // Keep a medial lateral distinct from the Korean tap (hello → 헬로우).
  if (last===' ' && !suffix && !after.length && next?.ipa?.startsWith('l')) last='ㄹ';
  const body=vs.map((v,i)=>syllable(i || !initial ? 'ㅇ' : enOnset[initial],v,i===vs.length-1 ? last : ' ')).join('');
  return prefix + body + suffix + after.map(c=>loose[c]).join('');
}
