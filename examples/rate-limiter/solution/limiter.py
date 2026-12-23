class Limiter:
    """Allows a few requests a minute and refuses the rest."""

    def __init__(self, limit=3):
        self.limit = limit
        self.times = []  # when each allowed request was made, in seconds, oldest first

    def forget_old(self, now):
        self.times = [t for t in self.times if now - t < 60]

    def allow(self, now):
        self.forget_old(now)
        if len(self.times) >= self.limit:
            return False
        self.times.append(now)
        return True

    def wait_time(self, now):
        self.forget_old(now)
        if len(self.times) < self.limit:
            return 0
        return self.times[0] + 60 - now


class UserLimiter:
    """Gives every user a limit of their own."""

    def __init__(self):
        self.limiters = {}

    def limiter_for(self, user):
        return self.limiters.setdefault(user, Limiter())

    def allow(self, user, now):
        return self.limiter_for(user).allow(now)

    def wait_time(self, user, now):
        return self.limiter_for(user).wait_time(now)
