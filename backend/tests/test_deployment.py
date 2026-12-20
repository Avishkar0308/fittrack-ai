"""Phase 10 deployment-preparation regressions.

The backend must boot when only the backend/ directory is deployed
(Render rootDir / Docker), where the monorepo shared/ folder may not
exist. Bundled copies in app/data/ are the fallback and must never
drift from shared/.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from app.data import shared_data_path
from app.main import VERSION

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_FILES = ["indian-foods.json", "exercises.json", "supplements.json"]


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_bundled_reference_data_matches_shared_source() -> None:
    for name in DATA_FILES:
        bundled = REPO_ROOT / "backend" / "app" / "data" / name
        assert bundled.is_file(), f"missing bundled fallback {name}"
        shared = REPO_ROOT / "shared" / name
        if shared.is_file():
            assert _sha256(bundled) == _sha256(shared), (
                f"{name} drifted: re-copy shared/{name} to backend/app/data/"
            )


def test_shared_data_path_resolves_and_parses() -> None:
    for name in DATA_FILES:
        path = shared_data_path(name)
        payload = json.loads(path.read_text(encoding="utf-8"))
        assert isinstance(payload, dict) and payload


def test_reference_data_counts() -> None:
    foods = json.loads(shared_data_path("indian-foods.json").read_text())
    exercises = json.loads(shared_data_path("exercises.json").read_text())
    supplements = json.loads(shared_data_path("supplements.json").read_text())
    assert len(foods["foods"]) == 57
    assert len(exercises["exercises"]) == 106
    assert len(supplements["supplements"]) == 20


def test_deployment_config_files_exist() -> None:
    for relative in [
        "frontend/vercel.json",
        "render.yaml",
        "backend/Dockerfile",
        "backend/.python-version",
        "scripts/verify_migrations.py",
        "docs/DEPLOYMENT.md",
    ]:
        assert (REPO_ROOT / relative).is_file(), f"missing {relative}"

    vercel = json.loads((REPO_ROOT / "frontend" / "vercel.json").read_text())
    assert vercel["buildCommand"] == "npm run build"
    assert vercel["outputDirectory"] == "dist"

    render = (REPO_ROOT / "render.yaml").read_text()
    assert "rootDir: backend" in render
    assert "healthCheckPath: /health" in render
    assert "$PORT" in render
    assert "AI_ASSISTANT_ENABLED" in render


def test_version_is_1_0_0() -> None:
    assert VERSION == "1.0.0"
