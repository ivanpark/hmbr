// Experimental HCE profile; never changes the shared RP/GA registry.
// Temporary approximations are explicitly marked and not canonical.
import { VOWELS } from './registry.js';
export const AUS_PROFILE='aus-hce-experimental-v0.1';
const v=(parts,approximation)=>({ids:parts.flatMap(p=>VOWELS[p].ids),codes:parts.flatMap(p=>VOWELS[p].codes),modules:['aus'],...(approximation?{approximation}:{})});
export const AUS_VOWELS={
 'ɪ':v(['ɪ']), 'e':v(['e']), 'æ':v(['æ']), 'ɔ':v(['ɔ']), 'ʊ':v(['ʊ']), 'ə':v(['ə']),
 'iː':v(['i','i']), 'eː':v(['e','e']), 'oː':v(['o','o']), 'æɪ':v(['æ','ɪ']), 'ɑe':v(['ɑ','e']), 'oɪ':v(['o','ɪ']), 'æɔ':v(['æ','ɔ']), 'ɪə':v(['ɪ','ə']),
 'ɐ':v(['ɑ'],'/ɐ/ 임시 근사: JV-A'), 'ɐː':v(['ɑ','ɑ'],'/ɐː/ 임시 근사: JV-A 장음'),
 'ʉː':v(['u','u'],'/ʉː/ 임시 근사: JV-U 장음'), 'əʉ':v(['ə','u'],'/əʉ/ 임시 근사: JV-SCHWA + JV-U'),
 'ɜː':v(['ʌ','ʌ'],'/ɜː/ 기존 JV-EO 장음 임시 재사용'), 'ʊə':v(['ʊ','ə'],'CURE 변이 · 직접 입력 시 임시 대응')
};
