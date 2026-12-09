"""Kiem thu FastAPI NLP-only service (khong nap MediaPipe/OpenCV)."""
import asyncio
import os
import sys

from fastapi import HTTPException

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import app.main_nlp as main_nlp


def test_health_routes_and_no_cv_deps():
    paths = {getattr(r, "path", None) for r in main_nlp.app.routes}
    assert "/" in paths
    assert "/health" in paths
    assert "/v1/vocab/check" in paths
    assert "/v1/text/lemma" in paths

    body = main_nlp.health()
    assert body["status"] == "ok"
    assert body["mode"] == "nlp-only"
    assert "mediapipe" not in sys.modules
    assert "cv2" not in sys.modules


def test_lifespan_vocab_check_and_lemma():
    async def _warm():
        async with main_nlp.lifespan(main_nlp.app):
            pass

    asyncio.run(_warm())

    v_res = main_nlp.check_vocab(
        main_nlp.VocabCheckRequest(
            words=[main_nlp.VocabCheckItem(word="company", part_of_speech="noun")]
        )
    )
    assert len(v_res.results) == 1
    assert v_res.results[0].word == "company"
    assert v_res.results[0].in_dictionary is True
    assert v_res.results[0].pos_match is True

    l_res = main_nlp.get_lemmas(main_nlp.LemmaRequest(text="running faster companies"))
    assert "run" in l_res.lemmas or "running" in l_res.lemmas
    assert "company" in l_res.lemmas or "companies" in l_res.lemmas


def test_internal_secret_enforcement():
    orig_secret = main_nlp.AI_SERVICE_SECRET
    try:
        main_nlp.AI_SERVICE_SECRET = "test-secret-123"

        for bad_val in (None, "", "wrong"):
            raised = False
            try:
                main_nlp.verify_internal_secret(bad_val)
            except HTTPException as exc:
                raised = exc.status_code == 403
            assert raised, f"Expected 403 for secret={bad_val!r}"

        assert main_nlp.verify_internal_secret("test-secret-123") is True
    finally:
        main_nlp.AI_SERVICE_SECRET = orig_secret


def test_backend_wakeup_throttle():
    orig_url = main_nlp.BACKEND_WAKEUP_URL
    orig_last = main_nlp._last_backend_wakeup
    orig_urlopen = main_nlp.urllib.request.urlopen
    calls = []

    class _DummyResp:
        def read(self, *_args):
            return b"ok"

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

    try:
        main_nlp.BACKEND_WAKEUP_URL = "http://localhost:8080/actuator/health"
        main_nlp._last_backend_wakeup = 0.0
        main_nlp.urllib.request.urlopen = lambda req, timeout=15: calls.append(req.full_url) or _DummyResp()

        main_nlp._wakeup_backend_once()
        # Doi thread nen hoan tat toi da 1s
        import time
        deadline = time.monotonic() + 1.0
        while not calls and time.monotonic() < deadline:
            time.sleep(0.01)
        assert len(calls) == 1

        # Goi lai ngay trong cua so cooldown -> bi chan
        main_nlp._wakeup_backend_once()
        time.sleep(0.05)
        assert len(calls) == 1
    finally:
        main_nlp.BACKEND_WAKEUP_URL = orig_url
        main_nlp._last_backend_wakeup = orig_last
        main_nlp.urllib.request.urlopen = orig_urlopen


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("PASS", name)
