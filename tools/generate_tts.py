#!/usr/bin/env python3
"""Pre-generate bounded Google Cloud reference speech on a trusted host, never a browser."""
import argparse, hashlib, json, os, pathlib, re, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
DEST=ROOT/'assets'/'tts'
VOICES={'en-US':'en-US-Standard-C','en-GB':'en-GB-Standard-A','en-AU':'en-AU-Standard-A','th-TH':'th-TH-Standard-A','vi-VN':'vi-VN-Standard-A'}
def jobs(locale=None):
    if locale is not None and locale not in VOICES:
        raise ValueError('Unsupported locale: '+locale)
    selected=set(VOICES) if locale is None else {locale}
    english=selected.intersection(('en-US','en-GB','en-AU'))
    out=set()
    def add(lang,text):
        if lang in selected and isinstance(text,str) and text.strip() and len(text.strip())<=500:
            out.add((lang,text.strip()))
    if english or 'th-TH' in selected:
        data=json.loads((ROOT/'data'/'chiangmai-lesson.json').read_text(encoding='utf-8'))
        for section in ('essential','cheeky','vocab'):
            for item in data[section]:
                for lang in english:
                    add(lang,item.get('en'))
                if 'th-TH' in selected and not re.search(r'คำเมือง|Northern Thai|북부 태국어',item.get('variety') or '',re.I):
                    for field in ('th','response_th','follow_th'):
                        add('th-TH',item.get(field))
    if english:
        pack=json.loads((ROOT/'data'/'pilot-tourist-en-20261211.json').read_text(encoding='utf-8'))
        for lang in english:
            for p in pack['phrases']:
                add(lang,p['english'])
                for w in p['words']: add(lang,w['spelling'])
            for p in ('where is the hotel?','Where is the hotel?','where','is','the','hotel','boost','play','friend','cats','pass','hot','near','about','catch','pick it up','we can play','ten men','next day','button','winter','get me','docile','niche','herbs'):
                add(lang,p)
    if 'vi-VN' in selected:
        data=json.loads((ROOT/'data'/'phuquoc-lesson-v01.json').read_text(encoding='utf-8'))
        for card in data['cards']:
            add('vi-VN',card['vi'])
    return out
def filename(locale,text):
    return hashlib.sha256(json.dumps(['google-standard-v1',VOICES[locale],text,'MP3',1.0],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()+'.mp3'
def atomic(path,body):
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f: f.write(body);tmp=f.name
    os.replace(tmp,path)
def valid_mp3(p):
    if not p.is_file() or p.stat().st_size<128:return False
    with p.open('rb') as f:h=f.read(3)
    return h==b'ID3' or (h[0]==255 and h[1]&224==224)
def main():
    p=argparse.ArgumentParser();p.add_argument('--generate',action='store_true',help='explicitly permit authenticated billable API calls');p.add_argument('--locale',choices=VOICES);p.add_argument('--text',help='optional additional exact phrase, requires --locale');p.add_argument('--max-new-chars',type=int,default=50000);a=p.parse_args()
    if a.text is not None and (not a.locale or not a.text.strip() or len(a.text.strip())>500):p.error('--text requires --locale and 1–500 characters')
    todo=jobs(a.locale) if a.text is None else {(a.locale,a.text.strip())}
    pending=[(l,t) for l,t in sorted(todo) if not valid_mp3(DEST/filename(l,t))]
    chars=sum(len(t) for l,t in pending)
    print(f'{len(todo)} unique requests; {len(pending)} new clips; {chars} new input characters')
    if not a.generate:return
    if chars>a.max_new_chars:raise SystemExit('Refusing: exceeds explicit character cap')
    DEST.mkdir(parents=True,exist_ok=True)
    path=DEST/'manifest.json';manifest=json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'schema':'barumi-tts-cache/1','entries':[]}
    if manifest.get('schema')!='barumi-tts-cache/1':raise SystemExit('Unknown manifest schema')
    entries={(e['locale'],e['text']):e for e in manifest['entries'] if re.fullmatch(r'[a-f0-9]{64}\.mp3',e['file']) and valid_mp3(DEST/e['file'])}
    if pending:
        from google.cloud import texttospeech
        client=texttospeech.TextToSpeechClient()
    for locale,text in sorted(todo):
        file=filename(locale,text);dest=DEST/file
        if not valid_mp3(dest):
            response=client.synthesize_speech(input={'text':text},voice={'language_code':locale,'name':VOICES[locale]},audio_config={'audio_encoding':texttospeech.AudioEncoding.MP3,'speaking_rate':1.0},retry=None,timeout=30)
            atomic(dest,response.audio_content)
            if not valid_mp3(dest):raise RuntimeError('Invalid MP3: '+file)
        entries[(locale,text)]={'locale':locale,'text':text,'voice':VOICES[locale],'file':file,'provider':'google-cloud-standard','validation':'synthetic_not_acoustically_reviewed'}
        atomic(path,json.dumps({'schema':'barumi-tts-cache/1','entries':list(entries.values())},ensure_ascii=False,indent=2).encode())
    print(f'Cached {len(entries)} clips. No credentials included. Review generated audio before publishing.')
if __name__=='__main__':main()
