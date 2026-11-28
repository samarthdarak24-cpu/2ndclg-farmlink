from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Grievance, Order
from ..security import require
from ..services.ledger import append
from ..services.order_state import transition

router = APIRouter(prefix="/api", tags=["grievance"])


@router.get("/grievances")
def list_grievances(
    user: dict = Depends(require("ADMIN")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(Grievance).order_by(Grievance.created_at.desc())).all()
    return [
        {
            "id": row.id,
            "order_id": row.order_id,
            "reason": row.reason,
            "status": row.status,
        }
        for row in rows
    ]


@router.post("/grievances/{grievance_id}/resolve")
def resolve_grievance(
    grievance_id: str,
    user: dict = Depends(require("ADMIN")),
    db: Session = Depends(get_db),
):
    grievance = db.get(Grievance, grievance_id)
    if grievance is None:
        raise HTTPException(404, "Grievance not found")
    grievance.status = "RESOLVED"
    grievance.resolved_at = datetime.now(timezone.utc)
    order = db.get(Order, grievance.order_id)
    if order and order.status == "DISPUTED":
        transition(db, order, "SETTLED", user["sub"])
    append(db, "GRIEVANCE_RESOLVED", {"grievance_id": grievance_id, "by": user["sub"]})
    db.commit()
    return {"id": grievance_id, "status": "RESOLVED"}
