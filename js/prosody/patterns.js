// Illustrative normalized pitch shapes, not measurements or canonical HMBR.
export const PROSODY_PROFILE='pedagogical-overlay-v0.1';
export const PATTERNS={
 fall:[[0,.65],[.18,.78],[.38,.56],[.63,.64],[.8,.58],[1,.16]],
 rise:[[0,.38],[.18,.48],[.38,.35],[.60,.52],[.76,.26],[1,.9]],
 fallrise:[[0,.62],[.25,.69],[.5,.54],[.78,.15],[1,.62]],
 risefall:[[0,.25],[.25,.4],[.58,.88],[.76,.71],[1,.12]]
};
export const NAMES={fall:'하강',rise:'상승',fallrise:'하강–상승',risefall:'상승–하강'};
export function recommendedPattern(text){
 const s=String(text).trim().replace(/^[“"'‘]+/u,'');
 // Sentence-type example only, not discourse or dialect inference.
 if(!s||/[.!?]\s+\S/u.test(s)||/[,;:]/u.test(s))return null;
 if(/\?["'”’]*$/u.test(s)){
  if(/^(what|where|when|who|whom|whose|which|why|how)\b/i.test(s))return 'fall';
  if(/^(am|is|are|was|were|do|does|did|have|has|had|can|could|will|would|shall|should|may|might|must)\b/i.test(s))return 'rise';
  return null;
 }
 return /\.[”’"']*$/u.test(s)?'fall':null;
}
export function pitchAt(pattern,t){
 const points=PATTERNS[pattern];if(!points)return null;
 t=Math.max(0,Math.min(1,t));
 for(let i=1;i<points.length;i++){const [a,y]=points[i-1],[b,z]=points[i];if(t<=b){const u=(t-a)/(b-a),smooth=u*u*(3-2*u);return y+(z-y)*smooth;}}
 return points.at(-1)[1];
}
