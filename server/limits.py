"""Usage limits, so a public link cannot use up the Sarvam quota.

The counts live in memory: they start again from zero when the server restarts,
and they are right only with one server process (see render.yaml).
"""

import os
from collections import deque
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from threading import Lock

INDIA = timezone(timedelta(hours=5, minutes=30))
MINUTE = 60
HOUR = 3600


def now_in_india() -> datetime:
    return datetime.now(INDIA)


class LimitReached(Exception):
    """code is "slow-down" (this visitor) or "daily-limit" (everyone)."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class UsageLimits:
    def __init__(
        self,
        sarvam_calls_per_day: int,
        visitor_per_minute: int,
        visitor_per_hour: int,
        now: Callable[[], datetime] = now_in_india,
    ) -> None:
        self.sarvam_calls_per_day = sarvam_calls_per_day
        self.visitor_per_minute = visitor_per_minute
        self.visitor_per_hour = visitor_per_hour
        self.now = now
        self.day = now().date()
        self.calls_today = 0
        self.visits: dict[str, deque[float]] = {}
        # Routes run in several threads at once.
        self.lock = Lock()

    @classmethod
    def from_env(cls) -> "UsageLimits":
        return cls(
            int(os.getenv("MAX_SARVAM_CALLS_PER_DAY", "300")),
            int(os.getenv("MAX_VISITOR_REQUESTS_PER_MINUTE", "20")),
            int(os.getenv("MAX_VISITOR_REQUESTS_PER_HOUR", "100")),
        )

    def start_new_day_if_needed(self) -> None:
        today = self.now().date()
        if today != self.day:
            self.day = today
            self.calls_today = 0

    def count_sarvam_call(self) -> None:
        """Call this just before every paid request to Sarvam."""
        with self.lock:
            self.start_new_day_if_needed()
            if self.calls_today >= self.sarvam_calls_per_day:
                raise LimitReached("daily-limit")
            self.calls_today += 1

    def count_visit(self, visitor: str) -> None:
        """Call this for every request from the app that may use Sarvam."""
        with self.lock:
            self.start_new_day_if_needed()
            if self.calls_today >= self.sarvam_calls_per_day:
                raise LimitReached("daily-limit")

            time = self.now().timestamp()
            # Forget visitors who have been away for an hour.
            for other in [v for v, t in self.visits.items() if t[-1] <= time - HOUR]:
                del self.visits[other]

            times = self.visits.get(visitor, deque())
            while times and times[0] <= time - HOUR:
                times.popleft()
            in_last_minute = sum(1 for t in times if t > time - MINUTE)
            if (
                in_last_minute >= self.visitor_per_minute
                or len(times) >= self.visitor_per_hour
            ):
                raise LimitReached("slow-down")
            times.append(time)
            self.visits[visitor] = times
