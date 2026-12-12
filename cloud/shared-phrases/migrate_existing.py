"""One-shot migration of legacy cards. No key in terminal output."""
import argparse,json,urllib.request,urllib.error
p=argparse.ArgumentParser()
p.add_argument('--url',required=True)
a=p.parse_args()
url=a.url.rstrip('/')
with urllib.request.urlopen(url+'/entries',timeout=30) as r:entries=json.load(r)['entries']
failed=0
for x in entries:
    if x.get('content_version',0)>=3:continue
    req=urllib.request.Request(url+'/entries/'+x['id']+'/upgrade',data=b'{}',headers={'Origin':'https://hmbr.co.kr','Content-Type':'application/json'},method='POST')
    try:
        with urllib.request.urlopen(req,timeout=180) as r:result=json.load(r)
        print('UPGRADED:',x['id'])
        if not all(result['entry'].get(k) for k in ('ipa','response_ipa','follow_ipa')):print('Some pronunciation fields remain withheld.')
    except urllib.error.HTTPError as e:
        print('NOT CHANGED:',x['id'],e.code,e.read().decode())
        failed+=1
    except Exception as e:
        print('CHECK RESULT:',x['id'],type(e).__name__)
        failed+=1
print('Migration complete. Unsuccessful cards:',failed)
if failed:raise SystemExit(1)
