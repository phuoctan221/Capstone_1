"""Map an exercise outcome to an FSRS rating (FR08/FR09 proposal).

Only used when ``settings.AUTO_FSRS_FROM_EXERCISE`` is enabled (default off).
Pure function so the mapping can be reviewed and unit-tested on its own:

* Again (1): wrong answer, skipped or timed out
* Hard  (2): correct with a hint, or correct but slower than ``slow_ms`` (15 s)
* Good  (3): correct, no hint, within ``slow_ms``
* Easy  (4): correct, no hint, within ``easy_ms`` (4 s)

An unknown response time (0 / None) is treated as "within 15 s, not fast",
mirroring the Mastery fast bonus, which also requires a positive time.
"""
from __future__ import annotations

AGAIN, HARD, GOOD, EASY = 1, 2, 3, 4


def rating_from_exercise(
    correct: bool,
    hint_used: bool,
    response_time_ms: int | None,
    *,
    skipped: bool = False,
    easy_ms: int = 4000,
    slow_ms: int = 15000,
) -> int:
    if skipped or not correct:
        return AGAIN
    if hint_used:
        return HARD
    elapsed = int(response_time_ms or 0)
    if elapsed > slow_ms:
        return HARD
    if 0 < elapsed <= easy_ms:
        return EASY
    return GOOD
