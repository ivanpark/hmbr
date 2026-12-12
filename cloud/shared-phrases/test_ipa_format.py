import unittest
from ipa_format import normalize_thai,normalize_ga,normalize_card_ipa,thai_display_complete,incomplete_ipa_fields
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
    def test_complete_display(self):
        for value in ('miː˧ raːn˦˥','tɕʰa˩˦','kʰwaj˧','ʔaː˧'):
            self.assertTrue(thai_display_complete(value),value)
        for value in ('','miː˧ raːn','ɲa˧','ɕa˧','ɡa˧','phaa','pa˧˥'):
            self.assertFalse(thai_display_complete(value),value)
    def test_repair_targets(self):
        card={'ipa':'miː˧','response_ipa':'kʰaʔ','follow_ipa':'','ga':'/hɛloʊ/','en':'Hello'}
        self.assertEqual(incomplete_ipa_fields(card),['response_ipa','follow_ipa'])
        card.update(response_ipa='kʰaʔ˥˩',follow_ipa='paj˧')
        self.assertEqual(incomplete_ipa_fields(card),[])
if __name__=='__main__':unittest.main()
