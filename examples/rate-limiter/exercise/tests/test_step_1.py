import unittest

from limiter import Limiter


class Step1(unittest.TestCase):
    def test_default_limit_is_3(self):
        limiter = Limiter()
        answers = [limiter.allow(0) for _ in range(4)]
        self.assertEqual(answers, [True, True, True, False],
                         "Step 1: a new Limiter() should allow 3 requests and refuse the 4th")
