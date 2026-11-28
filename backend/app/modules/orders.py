from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..clients.ml_client import fraud_score
from ..db import get_db
from ..models import Grievance, Listing, Order, Payment, User
from ..security import require
from ..services.ledger import append
from ..services.order_state import InvalidTransition, transition
from ..services.payments import MockEscrow

router = APIRouter(prefix="/api", tags=["orders"])
provider = MockEscrow()


class OrderIn(BaseModel):
    listing_id: str
    quantity_kg: float = Field(gt=0)


@router.post("/orders", status_code=201)
def create_order(
    payload: OrderIn,
    user: dict = Depends(require("BUYER")),
    db: Session = Depends(get_db),
):
    buyer = db.get(User, user["sub"])
    if buyer is None or not buyer.is_verified:
        raise HTTPException(403, "Buyer not verified")
    listing = db.get(Listing, payload.listing_id)
    if listing is None or listing.status != "ACTIVE":
        raise HTTPException(404, "Listing not available")
    if payload.quantity_kg > listing.quantity_kg:
        raise HTTPException(400, "Quantity exceeds listing")

    score = fraud_score(
        {
            "price_dev_vs_fair": round(float(listing.ask_price_qtl - (listing.fair_price_qtl or listing.ask_price_qtl)), 2),
            "qty_zscore_for_crop": 0.0,
            "buyer_orders_24h": 0,
            "account_age_days": 0,
            "hour_of_day": datetime.now(timezone.utc).hour,
            "repeat_pair_ratio": 0.0,
        }
    )
    order = Order(
        listing_id=listing.id,
        buyer_id=user["sub"],
        seller_id=listing.seller_id,
        quantity_kg=payload.quantity_kg,
        price_qtl=listing.ask_price_qtl,
        status="UNDER_REVIEW" if score is not None and score > 0.8 else "CREATED",
        fraud_score=score,
    )
    db.add(order)
    listing.quantity_kg -= payload.quantity_kg
    if listing.quantity_kg <= 0:
        listing.status = "SOLD"
    db.flush()
    append(db, "ORDER_CREATED", {"order_id": order.id, "listing_id": listing.id, "buyer_id": user["sub"]})
    db.commit()
    return {"id": order.id, "status": order.status, "fraud_score": score}


@router.get("/orders/{order_id}")
def get_order(
    order_id: str,
    user: dict = Depends(require("BUYER", "FARMER", "FPO", "ADMIN")),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(404, "Order not found")
    role = user.get("role", "").upper()
    if role != "ADMIN" and user["sub"] not in {order.buyer_id, order.seller_id}:
        raise HTTPException(404, "Order not found")
    return {
        "id": order.id,
        "status": order.status,
        "buyer_id": order.buyer_id,
        "seller_id": order.seller_id,
        "quantity_kg": order.quantity_kg,
        "price_qtl": order.price_qtl,
        "fraud_score": order.fraud_score,
    }


@router.post("/orders/{order_id}/pay")
def pay_order(
    order_id: str,
    user: dict = Depends(require("BUYER")),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if order is None or order.buyer_id != user["sub"]:
        raise HTTPException(404, "Order not found")
    try:
        transition(db, order, "ESCROW_FUNDED", user["sub"])
    except InvalidTransition as exc:
        raise HTTPException(400, str(exc))
    payment = provider.hold(db, order_id, order.quantity_kg * order.price_qtl / 100)
    append(db, "PAYMENT_HELD", {"order_id": order_id, "reference": payment.reference})
    db.commit()
    return {"order_id": order_id, "status": order.status, "payment_reference": payment.reference}


@router.post("/orders/{order_id}/dispatch")
def dispatch_order(
    order_id: str,
    user: dict = Depends(require("FARMER", "FPO")),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if order is None or order.seller_id != user["sub"]:
        raise HTTPException(404, "Order not found")
    try:
        transition(db, order, "DISPATCHED", user["sub"])
    except InvalidTransition as exc:
        raise HTTPException(400, str(exc))
    db.commit()
    return {"order_id": order_id, "status": order.status}


@router.post("/orders/{order_id}/confirm-delivery")
def confirm_delivery(
    order_id: str,
    user: dict = Depends(require("BUYER")),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if order is None or order.buyer_id != user["sub"]:
        raise HTTPException(404, "Order not found")
    try:
        transition(db, order, "DELIVERED", user["sub"])
    except InvalidTransition as exc:
        raise HTTPException(400, str(exc))
    payment = db.scalar(select(Payment).where(Payment.order_id == order_id))
    if payment:
        provider.release(db, payment)
        append(db, "PAYMENT_RELEASED", {"order_id": order_id, "reference": payment.reference})
    db.commit()
    return {"order_id": order_id, "status": order.status, "escrow": payment.status if payment else None}


@router.post("/orders/{order_id}/dispute", status_code=201)
def dispute_order(
    order_id: str,
    reason: str,
    user: dict = Depends(require("BUYER", "FARMER", "FPO")),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if order is None or user["sub"] not in {order.buyer_id, order.seller_id}:
        raise HTTPException(404, "Order not found")
    if order.delivered_at and datetime.now(timezone.utc) - order.delivered_at > timedelta(hours=72):
        raise HTTPException(400, "72-hour grievance window closed")
    try:
        transition(db, order, "DISPUTED", user["sub"])
    except InvalidTransition as exc:
        raise HTTPException(400, str(exc))
    grievance = Grievance(order_id=order_id, raised_by=user["sub"], reason=reason)
    db.add(grievance)
    db.flush()
    append(db, "GRIEVANCE_RAISED", {"grievance_id": grievance.id, "order_id": order_id})
    db.commit()
    return {"grievance_id": grievance.id, "status": "OPEN"}
