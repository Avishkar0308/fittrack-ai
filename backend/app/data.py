"""Locate shared reference-data JSON files.

In the monorepo the source of truth is ``shared/`` at the repo root
(also used by the frontend and the Supabase seed generators). When only
the ``backend/`` directory is deployed (Render rootDir, Docker image),
that folder may not exist, so identical bundled copies live in
``backend/app/data/`` as a fallback. A test asserts the copies stay
byte-identical to ``shared/`` whenever both are present.

Set ``FITTRACK_SHARED_DIR`` to override the search directory.
"""

from __future__ import annotations

import os
from pathlib import Path

_HERE = Path(__file__).resolve().parent


def shared_data_path(filename: str) -> Path:
    candidates: list[Path] = []
    override = os.getenv("FITTRACK_SHARED_DIR", "").strip()
    if override:
        candidates.append(Path(override) / filename)
    candidates.append(_HERE.parents[1] / "shared" / filename)  # monorepo
    candidates.append(_HERE / "data" / filename)  # bundled fallback
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise FileNotFoundError(
        f"Reference data {filename!r} not found in any of: "
        + ", ".join(str(c) for c in candidates)
    )
