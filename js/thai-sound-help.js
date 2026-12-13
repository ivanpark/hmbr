// Learner-facing paraphrases; separate from the formal Haerye and phonetic mappings.
import {THAI_ONSETS,THAI_VOWELS,THAI_CODAS,THAI_INDEPENDENT_CODAS} from './thai-display.js';
import {isolatedJamoDisplay} from './display.js';
export const EASY_SOUNDS={
p:'두 입술을 붙였다 떼세요. 입에서 센 바람을 내보내지 마세요.',
'pʰ':'두 입술을 붙였다 떼면서 센 바람을 내보내세요.',
b:'두 입술을 붙였다 떼면서 목을 울리세요.',
t:'혀끝을 윗잇몸에 붙였다 떼세요. 센 바람을 내지 마세요.',
'tʰ':'혀끝을 윗잇몸에 붙였다 떼면서 센 바람을 내보내세요.',
d:'혀끝을 윗잇몸에 붙였다 떼면서 목을 울리세요.',
k:'혀 뒤쪽을 입천장 뒤쪽에 붙였다 떼세요. 센 바람을 내지 마세요.',
'kʰ':'혀 뒤쪽을 입천장 뒤쪽에 붙였다 떼면서 센 바람을 내보내세요.',
'tɕ':'혀 앞쪽으로 윗잇몸 뒤를 막았다가 좁은 틈을 열어 소리 내세요. 센 바람은 내지 마세요.',
'tɕʰ':'혀 앞쪽으로 윗잇몸 뒤를 막았다가 좁은 틈을 열면서 센 바람을 내보내세요.',
f:'윗니를 아랫입술에 가볍게 대고 그 사이로 바람을 내보내세요.',
s:'혀를 윗잇몸 가까이 두고 좁은 틈으로 바람을 내보내세요.',
h:'목을 열어 둔 채 숨을 내보내세요.',
m:'두 입술을 닫고 코로 소리를 내세요.',
n:'혀끝을 윗잇몸에 붙이고 코로 소리를 내세요.',
'ŋ':'혀 뒤쪽을 입천장 뒤에 붙이고 코로 소리를 내세요.',
l:'혀끝을 윗잇몸에 대고 혀 옆으로 소리를 흘려 보내세요.',
r:'혀끝을 윗잇몸 가까이에서 짧게 튕기거나 떨면서 소리 내세요.',
j:'혀 앞쪽을 입천장 가까이 올렸다가 다음 모음으로 이어 가세요.',
w:'입술을 둥글게 하고 혀 뒤쪽을 올렸다가 다음 모음으로 이어 가세요.',
'ʔ':'목 안의 소리 길을 잠깐 닫았다가 열어 소리를 시작하세요. 끝소리로 쓰일 때는 모음 끝을 목에서 짧게 끊으세요. ㅎ을 두 번 발음하는 것이 아닙니다.',
i:'혀 앞쪽을 높이고 입술을 펴세요.',
e:'혀 앞쪽을 조금 높게 두고 입술을 펴세요.',
'ɛ':'혀 앞쪽을 조금 낮추고 입을 더 벌리세요. 입술은 펴세요.',
'ɯ':'혀 뒤쪽을 높이되 입술을 둥글게 하지 마세요.',
'ɤ':'혀 뒤쪽을 중간 높이에 두고 입술을 둥글게 하지 마세요.',
a:'혀를 낮추고 입을 넓게 벌리세요.',
u:'혀 뒤쪽을 높이고 입술을 둥글게 하세요.',
o:'혀 뒤쪽을 조금 높게 두고 입술을 둥글게 하세요.',
'ɔ':'혀 뒤쪽을 조금 낮추고 입술을 둥글게 하세요.',
'ə':'혀를 입 가운데에 두고 입술에 힘을 빼세요.'
};
const maps=[['첫소리',THAI_ONSETS],['모음',THAI_VOWELS],['끝소리',{...THAI_CODAS,...THAI_INDEPENDENT_CODAS}]];
export function soundParts(run){
 const out=[];
 for(const char of run.text.normalize('NFD')){
  const candidates=run.role==='coda'?[maps[2]]:run.role==='onset'?[maps[0]]:run.role==='nucleus'?[maps[1]]:maps;
  for(const [role,map] of candidates){
   const p=Object.keys(map).find(p=>map[p]===char||(run.role!=='core'&&isolatedJamoDisplay(map[p])===char));
   if(p){out.push({p,role,symbol:map[p]});break;}
  }
 }
 return out;
}
export function easyInstruction(p,role){
 if(role==='끝소리'){
  if(p==='ʔ')return '앞의 모음을 내다가 목에서 소리를 짧게 끊으세요. ㅎ을 두 번 발음하는 것이 아닙니다. (성문폐쇄음)';
  if(p==='p')return '두 입술을 닫은 채 소리를 끝내세요. 다시 터뜨리지 마세요.';
  if(p==='t')return '혀끝을 윗잇몸에 붙인 채 소리를 끝내세요. 다시 터뜨리지 마세요.';
  if(p==='k')return '혀 뒤쪽을 입천장 뒤쪽에 붙인 채 소리를 끝내세요. 다시 터뜨리지 마세요.';
  if(p==='j')return '모음을 내다가 혀 앞쪽을 입천장 가까이 올리며 끝내세요. 새 음절을 만들지 마세요.';
  if(p==='w')return '모음을 내다가 입술을 둥글게 하고 혀 뒤쪽을 올리며 끝내세요. 새 음절을 만들지 마세요.';
 }
 return EASY_SOUNDS[p]||'이 소리의 설명은 준비 중입니다.';
}
