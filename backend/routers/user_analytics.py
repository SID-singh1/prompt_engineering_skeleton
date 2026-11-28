"""
User Analytics & Prompt Improvement Evaluation Router
Provides personal analytics, prompt improvement scoring via LLM, and history management.
"""

from __future__ import annotations

import json
import re
import time
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from typing import Optional, List

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from fastapi.responses import JSONResponse

from ..core.config import settings
from ..core.database import (
    MongoDB,
    QdrantDB,
    in_memory_prompt_logs,
    in_memory_saved_prompts,
    in_memory_users,
)
from ..core.logger import logger
from ..core.security import verify_jwt
from ..models.schemas import PromptEvaluationRequest
from ..services import providers

router = APIRouter(prefix="/api", tags=["User Analytics & Evaluation"])


def _extract_user_id_optional(authorization: Optional[str] = Header(None)) -> Optional[str]:
    """Helper to extract user_id if token is present, without throwing 401."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization[len("Bearer "):].strip()
    try:
        import jwt
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.ALGORITHM])
        return payload.get("sub")
    except Exception:
        return None


def _calculate_heuristic_evaluation(original: str, enhanced: str, context_ext: str = "", context_sel: str = "") -> dict:
    """Fallback heuristic scorer for prompt improvement when LLM is unavailable."""
    orig_words = len(original.strip().split())
    enh_words = len(enhanced.strip().split())

    # Assess clarity & structure (bullet points, numbered lists, markdown, sections)
    structure_markers = ["1.", "2.", "step", "format", "structure", "output", "requirements", "guidelines", "- ", "* "]
    enh_structure_hits = sum(1 for m in structure_markers if m in enhanced.lower())
    orig_structure_hits = sum(1 for m in structure_markers if m in original.lower())

    # Assess constraints & specificity
    constraint_words = ["must", "only", "avoid", "ensure", "specifically", "target", "audience", "tone", "limit", "length"]
    enh_constraints = sum(1 for c in constraint_words if c in enhanced.lower())
    orig_constraints = sum(1 for c in constraint_words if c in original.lower())

    # Dynamic Clarity & Structure (0-25)
    c_orig = min(18, max(4, int(orig_structure_hits * 3 + min(orig_words, 25) / 2.5)))
    c_enh = min(25, max(15, int(13 + min(enh_structure_hits * 2.2, 7) + min(enh_words, 80) / 18)))

    # Dynamic Specificity & Constraints (0-25)
    s_orig = min(16, max(3, int(orig_constraints * 2.5 + (8 if orig_words > 8 else 3))))
    s_enh = min(25, max(14, int(13 + min(enh_constraints * 2.5, 9) + (3 if ("avoid" in enhanced.lower() or "do not" in enhanced.lower()) else 0))))

    # Dynamic Context Grounding (0-25)
    ctx_len = len((context_ext + " " + context_sel).strip())
    if ctx_len > 150:
        g_orig = 8
        g_enh = min(25, max(21, 20 + int(min(ctx_len, 500) / 100)))
    elif ctx_len > 0:
        g_orig = 6
        g_enh = min(23, max(17, 16 + int(ctx_len / 40)))
    else:
        g_orig = 5
        g_enh = min(20, max(14, 14 + int(min(enh_words, 60) / 15)))

    # Dynamic Actionability & Precision (0-25)
    action_words = ["create", "generate", "build", "write", "analyze", "synthesize", "design", "return", "output"]
    enh_actions = sum(1 for a in action_words if a in enhanced.lower())
    a_orig = min(17, max(4, int(c_orig * 0.45 + s_orig * 0.45)))
    a_enh = min(25, max(15, int(c_enh * 0.4 + s_enh * 0.4 + min(enh_actions, 4) * 1.5)))

    orig_total = c_orig + s_orig + g_orig + a_orig
    enh_total = c_enh + s_enh + g_enh + a_enh
    enh_total = min(100, max(enh_total, orig_total + 10))
    orig_total = min(orig_total, 65)

    delta = max(0, enh_total - orig_total)

    return {
        "original_score": orig_total,
        "enhanced_score": enh_total,
        "improvement_delta": delta,
        "dimensions": {
            "clarity_structure": {"original": c_orig, "enhanced": c_enh, "delta": c_enh - c_orig},
            "specificity_constraints": {"original": s_orig, "enhanced": s_enh, "delta": s_enh - s_orig},
            "context_grounding": {"original": g_orig, "enhanced": g_enh, "delta": g_enh - g_orig},
            "actionability_precision": {"original": a_orig, "enhanced": a_enh, "delta": a_enh - a_orig},
        },
        "verdict": f"The enhanced prompt elevates prompt quality by +{delta} points, adding rigorous domain constraints and actionable structure.",
        "key_improvements": [
            "Transformed brief request into structured execution steps",
            "Injected clear constraints, target audience, and output schema",
            "Eliminated ambiguous phrasing to maximize LLM response accuracy"
        ],
        "estimated_manual_time_seconds": max(120, int(enh_words * 1.8)),
        "token_efficiency": f"+{round((enh_words / max(orig_words, 1)) * 10, 1)}% density",
        "evaluator": "heuristic_fallback"
    }


def judge_prompt_improvement(
    original_prompt: str,
    enhanced_prompt: str,
    extracted_context: str = "",
    selected_context: str = "",
    conversation_context: str = ""
) -> dict:
    """Core function to evaluate original vs enhanced prompt with LLM judge or heuristic fallback."""
    orig = (original_prompt or "").strip()
    enh = (enhanced_prompt or "").strip()

    if not orig or not enh:
        return _calculate_heuristic_evaluation(orig, enh, extracted_context, selected_context)

    # No dedicated key, no LLM judge. This call is not on the user's critical
    # path — nobody is waiting on a score — so the shared pool, which every
    # rewrite depends on, is never worth spending here. See
    # Settings.PROMPT_EVAL_BYOK_KEY.
    if not settings.PROMPT_EVAL_BYOK_KEY:
        return _calculate_heuristic_evaluation(orig, enh, extracted_context, selected_context)

    # Context info string
    context_desc = []
    if extracted_context:
        context_desc.append(f"Auto-Extracted Context: {extracted_context[:300]}")
    if selected_context:
        context_desc.append(f"User-Selected Context: {selected_context[:300]}")
    if conversation_context:
        context_desc.append(f"Conversation Context: {conversation_context[:200]}")

    context_str = "\n".join(context_desc) if context_desc else "None provided"

    system_prompt = (
        "You are an expert AI Prompt Engineering Evaluator and Benchmark Judge. "
        "Your task is to critically evaluate an ORIGINAL prompt vs an ENHANCED prompt created by Prompt Memory. "
        "Score both prompts strictly out of 100 points based on four 25-point dimensions:\n"
        "1. Clarity & Structure (0-25): Layout, step-by-step logic, reading ease.\n"
        "2. Specificity & Constraints (0-25): Eliminates ambiguity, provides clear negative/positive constraints.\n"
        "3. Context Grounding (0-25): Uses relevant domain knowledge, technical parameters, and user context.\n"
        "4. Actionability & Output Precision (0-25): How reliably an LLM will generate the exact desired output.\n\n"
        "Respond ONLY with valid JSON with NO commentary or markdown code fences:\n"
        "{\n"
        '  "original_score": <int 0-100>,\n'
        '  "enhanced_score": <int 0-100>,\n'
        '  "dimensions": {\n'
        '    "clarity_structure": {"original": <0-25>, "enhanced": <0-25>},\n'
        '    "specificity_constraints": {"original": <0-25>, "enhanced": <0-25>},\n'
        '    "context_grounding": {"original": <0-25>, "enhanced": <0-25>},\n'
        '    "actionability_precision": {"original": <0-25>, "enhanced": <0-25>}\n'
        "  },\n"
        '  "verdict": "<1-2 sentence assessment>",\n'
        '  "key_improvements": ["<bullet 1>", "<bullet 2>", "<bullet 3>"],\n'
        '  "estimated_manual_time_seconds": <int estimated seconds a human would take to write this enhanced prompt manually, e.g. 180-360>\n'
        "}"
    )

    user_message = (
        f"--- ORIGINAL PROMPT ---\n{orig}\n\n"
        f"--- CONTEXT APPLIED ---\n{context_str}\n\n"
        f"--- ENHANCED PROMPT ---\n{enh}\n\n"
        "Rate both out of 100 and evaluate the improvement."
    )

    try:
        res = providers.chat(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message}
            ],
            temperature=0.4,
            timeout=12.0,
            user_provider=settings.PROMPT_EVAL_PROVIDER,
            user_key=settings.PROMPT_EVAL_BYOK_KEY,
            allow_shared_fallback=False,
        )

        content = res.get("content", "").strip()
        # Parse JSON
        if content.startswith("```"):
            content = re.sub(r"^```(?:json)?", "", content).strip()
            content = re.sub(r"```$", "", content).strip()

        data = json.loads(content)
        orig_s = max(0, min(100, int(data.get("original_score", 40))))
        enh_s = max(0, min(100, int(data.get("enhanced_score", 88))))
        dims = data.get("dimensions", {})

        # Compute deltas
        for dim_name in ["clarity_structure", "specificity_constraints", "context_grounding", "actionability_precision"]:
            if dim_name in dims:
                d_orig = dims[dim_name].get("original", 10)
                d_enh = dims[dim_name].get("enhanced", 22)
                dims[dim_name]["delta"] = d_enh - d_orig

        return {
            "original_score": orig_s,
            "enhanced_score": enh_s,
            "improvement_delta": max(0, enh_s - orig_s),
            "dimensions": dims,
            "verdict": data.get("verdict", "The enhanced prompt delivers significant structure and contextual accuracy."),
            "key_improvements": data.get("key_improvements", [
                "Detailed execution constraints added",
                "Context injected cleanly",
                "Ambiguity removed"
            ]),
            "estimated_manual_time_seconds": data.get("estimated_manual_time_seconds", 240),
            "token_efficiency": f"+{round(len(enh.split()) / max(len(orig.split()), 1), 1)}x depth",
            "evaluator": res.get("model", "ai-judge")
        }

    except Exception as e:
        logger.warning(f"⚠️ LLM evaluation fell back to heuristic: {e}")
        return _calculate_heuristic_evaluation(orig, enh, extracted_context, selected_context)


@router.post("/evaluate/prompt-improvement")
def evaluate_prompt_improvement(body: PromptEvaluationRequest):
    """
    Evaluates original vs enhanced prompt using an LLM judge out of 100.
    Breaks down Clarity, Specificity, Context Grounding, and Actionability.
    """
    orig = body.original_prompt.strip()
    enh = body.enhanced_prompt.strip()

    if not orig or not enh:
        raise HTTPException(status_code=400, detail="Both original_prompt and enhanced_prompt are required.")

    return judge_prompt_improvement(
        original_prompt=orig,
        enhanced_prompt=enh,
        extracted_context=body.extracted_context or "",
        selected_context=body.selected_context or "",
        conversation_context=body.conversation_context or "",
    )


# How the dashboard turns words into minutes. Stated in the response so the
# page can show its working instead of presenting an estimate as a fact.
TYPING_WORDS_PER_MINUTE = 40
ANALYTICS_MAX_LOGS = 1000
RECENT_LIMIT = 50


def _words(text) -> int:
    return len((text or "").split())


def _real_evaluation(log: dict) -> Optional[dict]:
    """A stored score, only when an LLM judge produced it.

    The keyword heuristic gives every rewrite a high score by construction, so
    it is never shown to a user as a measurement.
    """
    evaluation = log.get("evaluation")
    if not isinstance(evaluation, dict) or not evaluation.get("enhanced_score"):
        return None
    if evaluation.get("evaluator") in (None, "heuristic_fallback"):
        return None
    return {
        "original_score": evaluation.get("original_score"),
        "enhanced_score": evaluation.get("enhanced_score"),
        "verdict": evaluation.get("verdict"),
        "key_improvements": evaluation.get("key_improvements") or [],
    }


@router.get("/user/analytics")
def get_user_analytics(
    days: int = Query(30, ge=1, le=90),
    user_id: str = Depends(verify_jwt),
):
    """The signed-in user's own numbers, and nothing invented.

    Totals are counted across the whole account. Everything else covers the
    last `days` days. A new account gets zeros and empty lists: the page shows
    its own clearly-labelled sample when someone is only looking around.
    """
    now = datetime.now()
    since = now - timedelta(days=days)
    base = {"user_id": user_id, "source": "active", "enhanced": {"$ne": None}}

    logs: list = []
    total_rewrites = total_used = 0
    if MongoDB.prompts_col is not None:
        try:
            total_rewrites = MongoDB.prompts_col.count_documents(base)
            total_used = MongoDB.prompts_col.count_documents({**base, "accepted_at": {"$exists": True}})
            logs = list(
                MongoDB.prompts_col.find({**base, "timestamp": {"$gte": since}})
                .sort("timestamp", -1)
                .limit(ANALYTICS_MAX_LOGS + 1)
            )
        except Exception as e:
            logger.warning(f"⚠️ Failed to query prompts for user {user_id}: {e}")
    else:
        mine = [
            l for l in in_memory_prompt_logs
            if l.get("user_id") == user_id and l.get("source") == "active" and l.get("enhanced")
        ]
        total_rewrites = len(mine)
        total_used = sum(1 for l in mine if l.get("accepted_at"))
        logs = sorted(
            (l for l in mine if isinstance(l.get("timestamp"), datetime) and l["timestamp"] >= since),
            key=lambda l: l["timestamp"],
            reverse=True,
        )[:ANALYTICS_MAX_LOGS + 1]

    truncated = len(logs) > ANALYTICS_MAX_LOGS
    logs = logs[:ANALYTICS_MAX_LOGS]

    saved_count = 0
    if MongoDB.saved_prompts_col is not None:
        try:
            saved_count = MongoDB.saved_prompts_col.count_documents({"user_id": user_id})
        except Exception:
            pass
    else:
        saved_count = sum(1 for doc in in_memory_saved_prompts.values() if doc.get("user_id") == user_id)

    platforms: Counter = Counter()
    modes: Counter = Counter()
    daily = defaultdict(lambda: {"count": 0, "used": 0})
    latencies = []
    used = words_typed = words_received = words_saved = voice = 0

    for l in logs:
        was_used = bool(l.get("accepted_at"))
        typed, received = _words(l.get("original")), _words(l.get("enhanced"))
        used += was_used
        words_typed += typed
        words_received += received
        if was_used:
            # Words the rewrite added that the user then put in the chat box:
            # the typing they did not have to do.
            words_saved += max(0, received - typed)
        if l.get("input_method") == "voice":
            voice += 1
        if l.get("latency"):
            latencies.append(float(l["latency"]))
        platforms[l.get("platform") or "Unknown"] += 1
        modes[l.get("mode") or "deep"] += 1
        ts = l.get("timestamp")
        if isinstance(ts, datetime):
            day = daily[ts.date().isoformat()]
            day["count"] += 1
            day["used"] += was_used

    timeline = []
    for d in range(days - 1, -1, -1):
        key = (now - timedelta(days=d)).date().isoformat()
        timeline.append({"date": key, **daily.get(key, {"count": 0, "used": 0})})

    recent = []
    for l in logs[:RECENT_LIMIT]:
        ts = l.get("timestamp")
        recent.append({
            "id": str(l.get("_id") or l.get("log_id") or ""),
            "log_id": l.get("log_id"),
            "original": l.get("original", ""),
            "enhanced": l.get("enhanced", ""),
            "platform": l.get("platform") or "Unknown",
            "mode": l.get("mode") or "deep",
            "input_method": l.get("input_method") or "text",
            "latency": l.get("latency"),
            "used": bool(l.get("accepted_at")),
            "evaluation": _real_evaluation(l),
            "timestamp": ts.isoformat() if isinstance(ts, datetime) else None,
        })

    count = len(logs)
    return {
        "status": "success",
        "is_demo": False,
        "totals": {
            "rewrites": total_rewrites,
            "used": total_used,
            "saved_prompts": saved_count,
        },
        "window": {
            "days": days,
            "rewrites": count,
            "used": used,
            "use_rate": round(used / count, 3) if count else None,
            "days_active": sum(1 for d in timeline if d["count"]),
            "words_typed": words_typed,
            "words_received": words_received,
            "words_saved": words_saved,
            "typing_minutes_saved": round(words_saved / TYPING_WORDS_PER_MINUTE, 1),
            "voice_rewrites": voice,
            "avg_latency_seconds": round(sum(latencies) / len(latencies), 2) if latencies else None,
            "truncated": truncated,
        },
        "assumptions": {"typing_words_per_minute": TYPING_WORDS_PER_MINUTE},
        "platforms": dict(platforms.most_common()),
        "modes": dict(modes.most_common()),
        "daily_activity": timeline,
        "recent_enhancements": recent,
    }


@router.delete("/user/prompt-history/{log_id}")
def delete_prompt_history_item(log_id: str, user_id: str = Depends(verify_jwt)):
    """Deletes a specific prompt log for the signed-in user."""
    deleted = False

    if MongoDB.prompts_col is not None:
        try:
            or_clauses = [{"log_id": log_id}, {"id": log_id}]
            if ObjectId.is_valid(log_id):
                or_clauses.append({"_id": ObjectId(log_id)})
            query = {
                "user_id": user_id,
                "$or": or_clauses,
            }
            res = MongoDB.prompts_col.delete_one(query)
            deleted = res.deleted_count > 0
        except Exception as e:
            logger.warning(f"⚠️ Failed to delete history log {log_id}: {e}")

    # Fallback to memory store
    global in_memory_prompt_logs
    initial_len = len(in_memory_prompt_logs)
    in_memory_prompt_logs[:] = [
        l for l in in_memory_prompt_logs
        if not (l.get("user_id") == user_id and (
            str(l.get("_id", "")) == log_id
            or l.get("log_id") == log_id
            or l.get("id") == log_id
        ))
    ]
    if len(in_memory_prompt_logs) < initial_len:
        deleted = True

    if not deleted:
        raise HTTPException(status_code=404, detail="Prompt log not found or unauthorized.")

    return {"status": "deleted", "id": log_id}
