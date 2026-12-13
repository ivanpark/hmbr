"""Vietnamese draft-card format checks; never a phonetic verification."""
import re
import unicodedata

FIELDS=('vi','hangul','en','response_vi','response_ko','response_hangul','follow_vi','follow_ko','follow_hangul')
PAIRS=(('vi','hangul'),('response_vi','response_hangul'),('follow_vi','follow_hangul'))
def words(s):
    return re.findall(r'[A-Za-zÀ-ỹĐđ]+',unicodedata.normalize('NFC',s))
def validated(data):
    if not isinstance(data,dict):
        raise ValueError('card')
    out={}
    for k in FIELDS:
        v=data.get(k)
        if not isinstance(v,str) or not 1<=len(v.strip())<=500 or any(unicodedata.category(c).startswith('C') for c in v):
            raise ValueError(k)
        out[k]=unicodedata.normalize('NFC',v.strip())
    for vi,ko in PAIRS:
        original=out[vi]
        parts=out[ko].split()
        if not re.fullmatch(r"[A-Za-zÀ-ỹĐđ\s.,!?;:()'’–-]+",original) or not words(original) or any(c.isalpha() and not unicodedata.name(c,'').startswith('LATIN ') for c in original):
            raise ValueError(vi)
        if len(words(original))!=len(parts) or not all(re.fullmatch(r'[가-힣]+',p) for p in parts):
            raise ValueError(ko)
    if not all(re.search('[가-힣]',out[k]) for k in ('response_ko','follow_ko')):
        raise ValueError('Korean meaning')
    return out
