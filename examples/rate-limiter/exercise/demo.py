from limiter import Limiter

limiter = Limiter()

for second in [0, 1, 2, 3, 4, 5, 70]:
    answer = "allowed" if limiter.allow(second) else "refused"
    print(f"request at {second} seconds: {answer}")
