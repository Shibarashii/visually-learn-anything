import unittest

from limiter import Limiter


class Step2(unittest.TestCase):
    def test_forgets_after_60_seconds(self):
        limiter = Limiter(limit=1)
        limiter.allow(0)
        self.assertTrue(limiter.allow(60), "Step 2: a request made 60 seconds ago should no longer count")

    def test_remembers_for_59_seconds(self):
        limiter = Limiter(limit=1)
        limiter.allow(0)
        self.assertFalse(limiter.allow(59), "Step 2: a request made 59 seconds ago should still count")
