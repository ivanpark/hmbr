import unittest
from vi_format import validated
class VietnameseFormat(unittest.TestCase):
    def setUp(self):
        self.card=dict(vi='Xin chào',hangul='씬 짜오',en='Hello',response_vi='Chào chị',response_ko='안녕하세요',response_hangul='짜오 찌',follow_vi='Cảm ơn',follow_ko='고마워요',follow_hangul='깜 언')
    def test_valid(self):
        self.assertEqual(validated(self.card),self.card)
    def test_reject_unaligned(self):
        self.card['hangul']='씬짜오'
        with self.assertRaises(ValueError):validated(self.card)
    def test_reject_thai(self):
        self.card['vi']='สวัสดี'
        self.card['hangul']='싸왓디'
        with self.assertRaises(ValueError):validated(self.card)
    def test_reject_missing(self):
        del self.card['follow_ko']
        with self.assertRaises(ValueError):validated(self.card)
    def test_reject_non_hangul(self):
        self.card['hangul']='xin chao'
        with self.assertRaises(ValueError):validated(self.card)
