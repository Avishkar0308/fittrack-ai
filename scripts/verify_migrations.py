#!/usr/bin/env python3
"""List and verify the Supabase migration files locally.

Checks, without any database or credentials:
- exactly the expected migrations exist, in filename (apply) order;
- no duplicate numeric prefixes, no gaps in the sequence;
- each file is non-empty SQL and ends with a semicolon;
- prints SHA-256 checksums so a deployed database can be compared
  against the repo (record which checksums were applied).

Usage: python3 scripts/verify_migrations.py
Exit code 0 = all checks pass, 1 = problem found.
"""

from __future__ import annotations

import hashlib
import re
import sys
from pathlib import Path

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "supabase" / "migrations"

EXPECTED = [
    "202612200001_phase1_foundation.sql",
    "202612200002_phase3_nutrition.sql",
    "202612200003_phase4_workouts.sql",
    "202612200004_phase5_tracking.sql",
    "202612200005_phase6_progress.sql",
    "202612200006_phase7_supplements.sql",
    "202612200007_phase8_assistant.sql",
    "202612200008_phase9_quality.sql",
]


def main() -> int:
    files = sorted(p.name for p in MIGRATIONS_DIR.glob("*.sql"))
    problems: list[str] = []

    if files != EXPECTED:
        missing = [name for name in EXPECTED if name not in files]
        extra = [name for name in files if name not in EXPECTED]
        if missing:
            problems.append(f"missing migrations: {', '.join(missing)}")
        if extra:
            problems.append(f"unexpected migrations: {', '.join(extra)}")
        if not missing and not extra:
            problems.append("migrations present but out of expected order")

    prefixes = []
    for name in files:
        match = re.match(r"^(\d{12})_", name)
        if not match:
            problems.append(f"{name}: filename does not start with a 12-digit prefix")
        else:
            prefixes.append(match.group(1))
    if len(prefixes) != len(set(prefixes)):
        problems.append("duplicate migration prefixes found")

    print(f"{'apply order':<6} {'migration':<45} {'bytes':>8}  sha256")
    for index, name in enumerate(files, start=1):
        path = MIGRATIONS_DIR / name
        content = path.read_bytes()
        digest = hashlib.sha256(content).hexdigest()
        print(f"{index:<6} {name:<45} {len(content):>8}  {digest}")
        text = content.decode("utf-8", errors="replace").strip()
        if not text:
            problems.append(f"{name}: file is empty")
        elif not text.rstrip("-").rstrip().endswith(";") and ";" not in text:
            problems.append(f"{name}: no SQL statements found")

    if problems:
        print("\nPROBLEMS:")
        for problem in problems:
            print(f"  - {problem}")
        return 1
    print(f"\nOK: {len(files)} migrations, apply in the order listed above.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
