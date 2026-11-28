from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import AIDecision, Order, User
from ..security import require
from ..services.ledger import append

router = APIRouter(prefix="/api", tags=["admin"])


@router.get("/admin/verification-queue")
def verification_queue(
    user: dict = Depends(require("ADMIN")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(User).where(User.is_verified.is_(False))).all()
    return [{"id": row.id, "name": row.name, "role": row.role} for row in rows]


@router.post("/admin/verify/{user_id}")
def verify_user(
    user_id: str,
    user: dict = Depends(require("ADMIN")),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(404, "User not found")
    target.is_verified = True
    append(db, "USER_VERIFIED", {"user_id": user_id, "by": user["sub"]})
    db.commit()
    return {"id": user_id, "is_verified": True}


@router.get("/admin/fraud-queue")
def fraud_queue(
    user: dict = Depends(require("ADMIN")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(Order).where(Order.status == "UNDER_REVIEW")).all()
    return [{"id": row.id, "fraud_score": row.fraud_score, "status": row.status} for row in rows]


@router.get("/admin/model-versions")
def model_versions(
    user: dict = Depends(require("ADMIN")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(AIDecision)).all()
    versions: dict[str, int] = {}
    for row in rows:
        versions[row.model_version] = versions.get(row.model_version, 0) + 1
    return [{"model_version": key, "decisions": value} for key, value in sorted(versions.items())]
