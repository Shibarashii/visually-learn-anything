class Limiter:
    """Allows a few requests a minute and refuses the rest."""

    def __init__(self, limit=5):
        self.limit = limit
        self.times = []  # when each allowed request was made, in seconds, oldest first

    def forget_old(self, now):
        pass  # Step 2: drop the requests that no longer count

    def allow(self, now):
        self.forget_old(now)
        if len(self.times) >= self.limit:
            return False
        self.times.append(now)
        return True

    def wait_time(self, now):
        return 0  # Step 3: work out how many seconds until the next request is allowed


# Steps 4 and 5: write UserLimiter here
