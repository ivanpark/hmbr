"""Format normalization only. Never infer a lexical tone or pronounce a translation."""
import re
import unicodedata

PITCH = {'˧':'˧','˨˩':'˨˩','˩':'˨˩','˥˩':'˥˩','˦˥':'˦˥','˥':'˦˥','˩˩˦':'˩˩˦','˩˦':'˩˩˦'}
ACCENTS = {'\u0300':'˨˩','\u0301':'˦˥','\u0302':'˥˩','\u030c':'˩˩˦'}
TH = re.compile(r'(?:pʰ[rl]|kʰ[rlw]|[pk][rl]|kw|tr|tɕʰ|tɕ|[ptk]ʰ|[ptkbdɡmnŋɲfshɕʔwrlj])?(?:[ieɛɯɤauoɔə]ː?|i[aeə]ː?|ɯ[aə]ː?|u[aə]ː?|iː[aə]|ɯː[aə]|uː[aə])̯?(?:[ptkmnŋjwʔ]̚?)?')
GA = re.compile(r'[pbtdkɡgfvθðszʃʒhmnŋlɹrjwɪiɛeæɑaɔoʊuʌəɚɝˈˌː. ]+')
def core(value):
    return value.strip().strip('/[]').strip()
def normalize_thai(value):
    result=[]
    for raw in re.split(r'[\s.|,;]+',core(value)):
        if not raw:
            continue
        s=unicodedata.normalize('NFD',raw).replace('t͡ɕ','tɕ').replace('g','ɡ')
        marks=[c for c in s if c in ACCENTS]
        pitches=re.findall(r'[˥˦˧˨˩]+',s)
        if len(marks)+len(pitches)>1:
            return ''
        if pitches and pitches[0] not in PITCH:
            return ''
        tone=ACCENTS[marks[0]] if marks else PITCH[pitches[0]] if pitches else ''
        segment=re.sub(r'[\u0300\u0301\u0302\u030c˥˦˧˨˩]','',s)
        if not TH.fullmatch(segment):
            return ''
        result.append(segment+tone)
    return '/'+ ' '.join(result)+'/' if result else ''
def normalize_ga(value, english):
    s=re.sub(r'[\s|,;]+',' ',core(value)).strip().replace('t͡ʃ','tʃ').replace('d͡ʒ','dʒ').replace('g','ɡ')
    if not (s and GA.fullmatch(s) and re.search(r'[aeiouɪʊɛæɑɔʌəɚɝ]',s) and len(s.split())>=max(1,len(english.split())//2)):
        return ''
    return '/'+s+'/'
def normalize_card_ipa(card):
    thai=normalize_thai(card['ipa'])
    ga=normalize_ga(card['ga'],card['en'])
    if core(ga)==core(thai) or core(card['ga'])==core(card['ipa']):
        ga=''
    card['ipa'],card['ga']=thai,ga
    card['ipa_status']={'th':'format-accepted-unreviewed' if thai else 'withheld','ga':'format-accepted-unreviewed' if ga else 'withheld'}
    return card

# The Thai display profile accepts all normalized TH syllables except these
# unassigned onsets. This is a structural check, not phonetic verification.
THAI_FIELDS=('ipa','response_ipa','follow_ipa')
CANONICAL_TONES=('˧','˨˩','˥˩','˦˥','˩˩˦')
def thai_display_complete(value):
    normalized=normalize_thai(value or '')
    return bool(normalized) and all(
        syllable.endswith(CANONICAL_TONES) and not re.search(r'[ɡɲɕ]', syllable.replace('tɕ',''))
        for syllable in core(normalized).split()
    )
def incomplete_ipa_fields(card):
    missing=[k for k in THAI_FIELDS if not thai_display_complete(card.get(k,''))]
    if not normalize_ga(card.get('ga',''),card.get('en','')):
        missing.append('ga')
    return missing
