// Orthographic tone marks, not a segmental IPA converter.
export const TONES={
 ngang:{name:'평평하게',mark:'없음',path:'M3 9 H57'},
 huyen:{name:'내리기',mark:'◌̀',path:'M3 12 Q30 23 57 30'},
 sac:{name:'올리기',mark:'◌́',path:'M3 23 Q30 23 57 3'},
 hoi:{name:'내렸다 올리기',mark:'◌̉',path:'M3 13 Q25 39 33 29 T57 10'},
 nga:{name:'내렸다 올리기',mark:'◌̃',path:'M3 13 Q25 39 33 29 T57 10'},
 nang:{name:'낮게 내렸다 살짝 올리기',mark:'◌̣',path:'M3 24 Q25 38 36 32 T57 24'},
 checkedSac:{name:'짧게 올리기',mark:'◌́',path:'M3 23 Q30 20 48 4'},
 checkedNang:{name:'짧게 내리기',mark:'◌̣',path:'M3 17 L48 32'}
};
const marks={'\u0300':'huyen','\u0301':'sac','\u0309':'hoi','\u0303':'nga','\u0323':'nang'};
export function syllables(text){return text.match(/[\p{L}\p{M}]+/gu)||[];}
export function toneOf(word){
 const s=word.normalize('NFD').toLowerCase(), found=[...s].filter(c=>Object.hasOwn(marks,c));
 if(found.length>1)return null;
 let tone=found.length?marks[found[0]]:'ngang';
 const checked=/(?:ch|[cpt])$/.test(s.replace(/\p{M}/gu,''));
 if(checked){if(tone==='sac')return 'checkedSac';if(tone==='nang')return 'checkedNang';return null;}
 return tone;
}
