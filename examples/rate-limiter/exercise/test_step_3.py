import unittest

from limiter import Limiter


class Step3(unittest.TestCase):
    def test_waits_for_the_oldest_request(self):
        limiter = Limiter(limit=2)
        limiter.allow(0)
        limiter.allow(10)
        self.assertEqual(limiter.wait_time(20), 40,
                         "Step 3: with a limit of 2 and requests at 0 and 10, the wait at 20 should be 40 seconds")

    def test_no_wait_when_allowed(self):
        limiter = Limiter(limit=2)
        limiter.allow(0)
        self.assertEqual(limiter.wait_time(20), 0, "Step 3: the wait should be 0 when a request would be allowed now")

    def test_no_wait_after_a_minute(self):
        limiter = Limiter(limit=1)
        limiter.allow(0)
        self.assertEqual(limiter.wait_time(90), 0, "Step 3: requests older than a minute should not cause a wait")
