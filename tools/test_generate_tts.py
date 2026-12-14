"""Offline tests for actual lesson inputs and locale isolation; no cloud credentials."""
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch
import subprocess
import sys
import generate_tts as tts

class TTSJobs(unittest.TestCase):
    def test_real_vietnamese_coverage(self):
        cards=json.loads((tts.ROOT/'data'/'phuquoc-lesson-v01.json').read_text(encoding='utf-8'))['cards']
        self.assertEqual(tts.jobs('vi-VN'),{('vi-VN',c['vi'].strip()) for c in cards})
        self.assertTrue(cards)
    def test_locale_isolation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)
            (root/'data').mkdir()
            (root/'data'/'phuquoc-lesson-v01.json').write_text(json.dumps({'cards':[{'vi':'Xin chào'}]}),encoding='utf-8')
            with patch.object(tts,'ROOT',root):
                self.assertEqual(tts.jobs('vi-VN'),{('vi-VN','Xin chào')})
    def test_all_locales_match_separate_jobs(self):
        separate=set().union(*(tts.jobs(locale) for locale in tts.VOICES))
        self.assertEqual(tts.jobs(),separate)
        for locale in tts.VOICES:
            self.assertTrue(tts.jobs(locale),locale)
            self.assertEqual({lang for lang,_ in tts.jobs(locale)},{locale})
    def test_cli_dry_run(self):
        result=subprocess.run([sys.executable,str(tts.ROOT/'tools'/'generate_tts.py'),'--locale','vi-VN'],capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertIn(str(len(tts.jobs('vi-VN')))+' unique requests',result.stdout)
    def test_cache_hash_stable(self):
        self.assertEqual(tts.filename('vi-VN','Xin chào'),tts.filename('vi-VN','Xin chào'))
        self.assertNotEqual(tts.filename('vi-VN','Xin chào'),tts.filename('th-TH','Xin chào'))
if __name__=='__main__':unittest.main()
