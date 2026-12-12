"""One-time, guarded repair of the first shared card. Uses local ADC, not Gemini."""
import argparse
import datetime
import json
import uuid
from google.cloud import storage, texttospeech

KO = '우리 배고프니까 음식 빨리 주세요.'
TH = 'พวกเราหิวแล้วค่ะ ขออาหารเร็วๆ หน่อยนะคะ'
EN = 'We are hungry, please serve the food quickly.'
PATCH = {
    'ipa': '/pʰua̯k̚˥˩ raw˧ hiw˩˩˦ lɛːw˦˥ kʰaʔ˥˩ kʰɔː˩˩˦ ʔaː˧ haːn˩˩˦ rew˧ rew˧ nɔj˨˩ naʔ˦˥ kʰaʔ˦˥/',
    'ga': '/wi ɑɹ ˈhʌŋɡɹi pliz sɝv ðə fud ˈkwɪkli/',
    'follow_th': 'ขอบคุณค่ะ',
    'follow_ko': '감사합니다.',
    'register': '여성 공손체. หน่อยนะคะ로 부탁을 부드럽게 맺습니다.',
    'context': '식당에서 주문한 음식이 늦어질 때 직원에게 부탁하는 표현입니다. 실제 응답은 상황에 따라 달라집니다.',
    'content_version': 2,
    'verification': 'editorial-correction-not-native-reviewed',
}
AUDIO_KEEP = ['en-US-phrase.mp3','en-GB-phrase.mp3','en-AU-phrase.mp3','th-TH-phrase.mp3','th-TH-response.mp3']

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--project', required=True)
    p.add_argument('--apply', action='store_true')
    args=p.parse_args()
    b=storage.Client(project=args.project).bucket(args.project+'-barumi-phrases')
    state_blob=b.blob('state.json')
    state_blob.reload()
    generation=int(state_blob.generation)
    raw=state_blob.download_as_bytes(if_generation_match=generation)
    state=json.loads(raw)
    matches=[(i,x) for i,x in enumerate(state['entries']) if x.get('ko')==KO]
    if len(matches)!=1:
        raise SystemExit('STOP: expected exactly one matching Korean phrase. No changes made.')
    index,old=matches[0]
    if old.get('content_version')==2:
        print('Already corrected; no changes.');return
    if old.get('th')!=TH or old.get('en')!=EN:
        raise SystemExit('STOP: source Thai/English mismatch. No changes made.')
    print('Matched first card. Five existing clips will be copied, one follow-up regenerated.')
    if not args.apply:
        print('Dry run only; use --apply to publish the repair.');return
    eid='S-'+uuid.uuid4().hex
    old_id=old['id']
    new={**old,**PATCH,'id':eid,'supersedes':old_id,'revised':datetime.datetime.now(datetime.timezone.utc).isoformat()}
    for name in AUDIO_KEEP:
        src=b.blob(f'audio/{old_id}/{name}')
        src.reload()
        audio=src.download_as_bytes(if_generation_match=int(src.generation))
        if len(audio)<128: raise RuntimeError('invalid existing clip')
        b.blob(f'audio/{eid}/{name}').upload_from_string(audio,content_type='audio/mpeg',if_generation_match=0)
    audio=texttospeech.TextToSpeechClient().synthesize_speech(
        input={'text':new['follow_th']},
        voice={'language_code':'th-TH','name':'th-TH-Standard-A'},
        audio_config={'audio_encoding':texttospeech.AudioEncoding.MP3},timeout=30
    ).audio_content
    if len(audio)<128: raise RuntimeError('invalid new clip')
    b.blob(f'audio/{eid}/th-TH-follow.mp3').upload_from_string(audio,content_type='audio/mpeg',if_generation_match=0)
    b.blob(f'backups/state-before-first-repair-{generation}.json').upload_from_string(raw,content_type='application/json',if_generation_match=0)
    state['entries'][index]=new
    state_blob.upload_from_string(json.dumps(state,ensure_ascii=False),content_type='application/json',if_generation_match=generation)
    print('REPAIR_OK: card replaced atomically; original privately backed up. Generation counters unchanged.')

if __name__=='__main__':main()
