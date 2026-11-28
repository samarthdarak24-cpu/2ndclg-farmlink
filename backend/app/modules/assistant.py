from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..clients.ml_client import _post
from ..db import get_db
from ..models import AIDecision
from ..security import current_user

router = APIRouter(prefix="/api", tags=["assistant"])


class MessageIn(BaseModel):
    text: str
    lang: str = "hi"


@router.post("/assistant/message")
def assistant_message(
    payload: MessageIn,
    user: dict = Depends(current_user),
    db: Session = Depends(get_db),
):
    result = _post("/chat", {"text": payload.text, "lang": payload.lang, "user_id": user["sub"]})
    if result is None:
        result = {
            "intent": "unknown",
            "confidence": 0.0,
            "entities": {},
            "reply": "The AI assistant is offline. Please try again shortly.",
            "actions": [],
            "model_version": "offline-fallback-v1",
        }
    db.add(
        AIDecision(
            kind="ASSISTANT_REPLY",
            input={"text": payload.text, "lang": payload.lang},
            output=result,
            model_version=result.get("model_version", "rule-v1"),
            user_id=user["sub"],
        )
    )
    db.commit()
    return result
