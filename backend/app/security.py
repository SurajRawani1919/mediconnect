from datetime import datetime, timedelta, timezone
from threading import Lock
from time import monotonic

import jwt
from pwdlib import PasswordHash

from .config import settings
from .models import User

hasher = PasswordHash.recommended()
# Verified when the email is unknown, so timing does not reveal which emails exist
DUMMY_HASH = hasher.hash("no-such-user")


def make_token(user: User) -> str:
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.token_minutes)
    return jwt.encode({"sub": str(user.id), "ver": user.token_version, "exp": expires}, settings.secret_key, "HS256")


def read_token(token: str) -> dict:
    return jwt.decode(token, settings.secret_key, algorithms=["HS256"], options={"require": ["exp", "sub"]})


class Limiter:
    """Per-process sliding window. Put a shared store behind it before running several workers."""

    def __init__(self, limit: int, seconds: int):
        self.limit, self.seconds = limit, seconds
        self.hits: dict[str, list[float]] = {}
        self.lock = Lock()

    def hit(self, key: str) -> bool:
        """Records an attempt; False once the key is over its limit."""
        t = monotonic()
        with self.lock:
            if len(self.hits) > 10_000:
                self.hits = {k: v for k, v in self.hits.items() if v[-1] > t - self.seconds}
            recent = [x for x in self.hits.get(key, []) if x > t - self.seconds]
            if len(recent) >= self.limit:
                return False
            self.hits[key] = [*recent, t]
            return True

    def clear(self, key: str) -> None:
        with self.lock:
            self.hits.pop(key, None)


login_limiter = Limiter(8, 300)  # per email and address
account_limiter = Limiter(40, 300)  # per email, in case the address is forged behind a proxy
form_limiter = Limiter(10, 600)
