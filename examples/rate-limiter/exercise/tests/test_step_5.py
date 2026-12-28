import unittest

import limiter


class Step5(unittest.TestCase):
    def setUp(self):
        self.assertTrue(hasattr(getattr(limiter, "UserLimiter", None), "wait_time"),
                        "Step 5: UserLimiter should have a method named wait_time")
        self.users = limiter.UserLimiter()

    def test_wait_is_per_user(self):
        for _ in range(3):
            self.users.allow("ana", 0)
        self.assertEqual(self.users.wait_time("ana", 15), 45,
                         "Step 5: after 3 requests at 0 seconds, ana's wait at 15 should be 45 seconds")
        self.assertEqual(self.users.wait_time("ben", 15), 0, "Step 5: a user with no requests should not have to wait")
