import unittest
from ipa_format import normalize_thai,normalize_ga,normalize_card_ipa
class FormatTests(unittest.TestCase):
    def test_variants(self):
        self.assertEqual(normalize_thai('/tʰîː.nîː rɔ́ːn mâːk kʰâʔ/'),'/tʰiː˥˩ niː˥˩ rɔːn˦˥ maːk˥˩ kʰaʔ˥˩/')
        self.assertEqual(normalize_thai('paj dɔːj˧'),'/paj dɔːj˧/')
        self.assertEqual(normalize_thai('t͡ɕʰa˩˦'),'/tɕʰa˩˩˦/')
    def test_reject(self):
        for text in ('phûak rao','pàj˥˩','paj˧˥','foo!',''):
            self.assertEqual(normalize_thai(text),'',text)
    def test_containment(self):
        card={'ipa':'phûak rao','ga':'/ɪts hɑt hɪɹ/','en':"It's hot here"}
        normalize_card_ipa(card)
        self.assertEqual(card['ipa'],'')
        self.assertEqual(card['ga'],'/ɪts hɑt hɪɹ/')
        self.assertEqual(card['ipa_status']['th'],'withheld')
        self.assertEqual(normalize_ga('kʰaʔ˦˥','Hello'),'')
if __name__=='__main__':unittest.main()
