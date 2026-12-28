import unittest

import limiter


class Step4(unittest.TestCase):
    def setUp(self):
        self.assertTrue(hasattr(limiter, "UserLimiter"), "Step 4: limiter.py should have a class named UserLimiter")
        self.users = limiter.UserLimiter()

    def test_each_user_has_their_own_limit(self):
        for _ in range(3):
            self.users.allow("ana", 0)
        self.assertFalse(self.users.allow("ana", 1), "Step 4: ana's 4th request in a minute should be refused")
        self.assertTrue(self.users.allow("ben", 1), "Step 4: ben should be allowed even when ana has reached the limit")
