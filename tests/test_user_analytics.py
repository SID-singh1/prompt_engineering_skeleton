"""The personal dashboard reports the caller's own activity, never sample data."""
from datetime import datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient

from backend.core.config import settings
from backend.core.database import MongoDB, in_memory_prompt_logs, in_memory_saved_prompts
from backend.main import app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(MongoDB, "prompts_col", None)
    monkeypatch.setattr(MongoDB, "saved_prompts_col", None)
    kept_logs, kept_prompts = list(in_memory_prompt_logs), dict(in_memory_saved_prompts)
    in_memory_prompt_logs.clear()
    in_memory_saved_prompts.clear()
    yield TestClient(app)
    in_memory_prompt_logs[:] = kept_logs
    in_memory_saved_prompts.clear()
    in_memory_saved_prompts.update(kept_prompts)


def _auth(user_id="u1"):
    token = jwt.encode({"sub": user_id}, settings.JWT_SECRET, algorithm=settings.ALGORITHM)
    return {"Authorization": f"Bearer {token}"}


def _log(user_id="u1", *, days_ago=0, used=False, **extra):
    entry = {
        "log_id": f"log-{len(in_memory_prompt_logs)}",
        "user_id": user_id,
        "timestamp": datetime.now() - timedelta(days=days_ago),
        "original": "fix bug",                                        # 2 words
        "enhanced": "Find and fix the bug in this function please",   # 9 words
        "source": "active",
        "mode": "deep",
        "platform": "ChatGPT",
        "latency": 1.5,
        **extra,
    }
    if used:
        entry["accepted_at"] = datetime.now()
    in_memory_prompt_logs.append(entry)
    return entry


def test_requires_sign_in(client):
    assert client.get("/api/user/analytics").status_code in (401, 403)


def test_new_account_gets_zeros_not_sample_data(client):
    data = client.get("/api/user/analytics", headers=_auth()).json()
    assert data["is_demo"] is False
    assert data["totals"] == {"rewrites": 0, "used": 0, "saved_prompts": 0}
    assert data["window"]["rewrites"] == 0
    assert data["window"]["use_rate"] is None
    assert data["recent_enhancements"] == []
    assert len(data["daily_activity"]) == 30


def test_counts_only_the_callers_rewrites(client):
    _log(used=True)
    _log(used=False)
    _log(days_ago=45, used=True)          # outside the 30 day window
    _log(user_id="someone-else", used=True)
    in_memory_prompt_logs.append({
        "user_id": "u1", "source": "passive_tracker", "original": "x", "timestamp": datetime.now(),
    })

    data = client.get("/api/user/analytics", headers=_auth()).json()
    assert data["totals"]["rewrites"] == 3
    assert data["totals"]["used"] == 2
    window = data["window"]
    assert window["rewrites"] == 2
    assert window["used"] == 1
    assert window["use_rate"] == 0.5
    assert window["words_typed"] == 4
    assert window["words_saved"] == 7
    assert window["typing_minutes_saved"] == round(7 / 40, 1)
    assert window["days_active"] == 1
    assert data["platforms"] == {"ChatGPT": 2}
    assert sorted(item["used"] for item in data["recent_enhancements"]) == [False, True]
    assert data["daily_activity"][-1] == {
        "date": datetime.now().date().isoformat(), "count": 2, "used": 1,
    }


def test_window_follows_the_days_parameter(client):
    _log(days_ago=45, used=True)
    assert client.get("/api/user/analytics?days=30", headers=_auth()).json()["window"]["rewrites"] == 0
    assert client.get("/api/user/analytics?days=90", headers=_auth()).json()["window"]["rewrites"] == 1


def test_heuristic_scores_are_not_reported(client):
    _log(evaluation={"enhanced_score": 95, "original_score": 40, "evaluator": "heuristic_fallback"})
    _log(evaluation={"enhanced_score": 88, "original_score": 52, "evaluator": "a-judge-model", "verdict": "Clearer."})
    items = client.get("/api/user/analytics", headers=_auth()).json()["recent_enhancements"]
    scores = sorted((item["evaluation"] or {}).get("enhanced_score") or 0 for item in items)
    assert scores == [0, 88]
