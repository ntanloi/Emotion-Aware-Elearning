"""
FastAPI Server (NLP-only) - Service kiem duyet tu vung & lemmatization nhe.
Chi bao gom NLTK (WordNet, CMUdict, WordNetLemmatizer) va wordfreq.
Khong nap MediaPipe, OpenCV hay NumPy de chay nhe (~100-140MB RAM) tren goi mien phi Render/Koyeb.
"""
import hmac
import logging
import os
import threading
import time
import urllib.request
from contextlib import asynccontextmanager
from typing import List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .vocab_checker import (
    _CMUDICT_AVAILABLE,
    _WORDFREQ_AVAILABLE,
    _WORDNET_AVAILABLE,
    check_word_details,
    get_word_lemmas,
)

logger = logging.getLogger("ai-service.nlp")

BACKEND_WAKEUP_URL = os.getenv("BACKEND_WAKEUP_URL", "").strip()
_WAKEUP_COOLDOWN_SEC = 300.0
_last_backend_wakeup = 0.0


def _wakeup_backend_once():
    """Gui 1 request nhe luc service khoi dong de danh thuc toeic-backend (khong gay vong lap ping-pong)."""
    global _last_backend_wakeup
    if not BACKEND_WAKEUP_URL:
        return
    now = time.monotonic()
    if _last_backend_wakeup > 0 and now - _last_backend_wakeup < _WAKEUP_COOLDOWN_SEC:
        return
    _last_backend_wakeup = now

    def _ping():
        try:
            req = urllib.request.Request(
                BACKEND_WAKEUP_URL,
                headers={"User-Agent": "toeic-nlp-wakeup/1.0"},
                method="GET",
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                resp.read(64)
            logger.info("Da gui tin hieu danh thuc backend: %s", BACKEND_WAKEUP_URL)
        except Exception as exc:
            logger.debug("Ping danh thuc backend chua phan hoi (%s): %s", BACKEND_WAKEUP_URL, exc)

    threading.Thread(target=_ping, name="backend-wakeup", daemon=True).start()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ham nong WordNetLemmatizer ngay khi khoi dong de request dau khong bi tre
    try:
        get_word_lemmas(words=["running"])
    except Exception as exc:
        logger.warning("Khoi tao tu dien gap loi nhe: %s", exc)
    logger.info(
        "NLP service san sang (wordnet=%s, cmudict=%s, wordfreq=%s)",
        _WORDNET_AVAILABLE,
        _CMUDICT_AVAILABLE,
        _WORDFREQ_AVAILABLE,
    )
    _wakeup_backend_once()
    yield


app = FastAPI(
    title="E-Learning NLP Moderation Service",
    description="Microservice kiem duyet tu vung WordNet/CMUdict/wordfreq & lemmatization",
    version="1.0.0",
    lifespan=lifespan,
)

_default_origins = "http://localhost:5173,http://localhost:8080,http://localhost:3000"
ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", _default_origins).split(",") if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS if "*" not in ALLOWED_ORIGINS else ["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Internal-Secret"],
)

AI_SERVICE_SECRET = os.getenv("AI_SERVICE_SECRET", "").strip()
AI_ALLOW_NO_SECRET = os.getenv("AI_ALLOW_NO_SECRET", "true").lower() in ("true", "1", "yes")
if not AI_SERVICE_SECRET:
    if not AI_ALLOW_NO_SECRET:
        raise RuntimeError("Thieu AI_SERVICE_SECRET (hoac dat AI_ALLOW_NO_SECRET=true CHI khi chay dev).")
    logger.warning("AI_ALLOW_NO_SECRET=true: service NLP dang chay KHONG co khoa X-Internal-Secret.")


def verify_internal_secret(x_internal_secret: Optional[str] = Header(None)):
    if not AI_SERVICE_SECRET:
        return True
    provided = (x_internal_secret or "").strip()
    if not hmac.compare_digest(provided.encode("utf-8"), AI_SERVICE_SECRET.encode("utf-8")):
        raise HTTPException(status_code=403, detail="Forbidden: Khoa xac thuc noi bo AI Service khong hop le")
    return True


class VocabCheckItem(BaseModel):
    word: str
    part_of_speech: Optional[str] = None
    ipa: Optional[str] = None


class VocabCheckRequest(BaseModel):
    words: List[VocabCheckItem]


class VocabCheckResultItem(BaseModel):
    word: str
    in_dictionary: bool
    valid_pos: List[str]
    pos_match: bool
    ipa_match: bool
    frequency_zipf: float
    is_rare: bool
    suggestions: List[str] = []


class VocabCheckResponse(BaseModel):
    results: List[VocabCheckResultItem]


class LemmaRequest(BaseModel):
    text: Optional[str] = None
    words: Optional[List[str]] = None


class LemmaResponse(BaseModel):
    lemmas: List[str]


@app.get("/")
@app.get("/health")
def health():
    return {
        "status": "ok",
        "mode": "nlp-only",
        "wordnet": _WORDNET_AVAILABLE,
        "cmudict": _CMUDICT_AVAILABLE,
        "wordfreq": _WORDFREQ_AVAILABLE,
    }


@app.post(
    "/v1/vocab/check",
    response_model=VocabCheckResponse,
    dependencies=[Depends(verify_internal_secret)],
)
def check_vocab(req: VocabCheckRequest):
    """Kiem tra tu vung tieng Anh bang WordNet, CMUdict va wordfreq."""
    results = [
        VocabCheckResultItem(**check_word_details(item.word, item.part_of_speech, item.ipa))
        for item in req.words
    ]
    return VocabCheckResponse(results=results)


@app.post(
    "/v1/text/lemma",
    response_model=LemmaResponse,
    dependencies=[Depends(verify_internal_secret)],
)
def get_lemmas(req: LemmaRequest):
    """Tach cac tu trong cau van hoac danh sach tu ve dang goc (lemmas)."""
    lemmas = get_word_lemmas(text=req.text, words=req.words)
    return LemmaResponse(lemmas=lemmas)
