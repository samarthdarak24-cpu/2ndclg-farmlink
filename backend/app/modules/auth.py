from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..limiting import limiter
from ..models import Consent, User
from ..security import (
    current_user,
    decrypt_field,
    encrypt_field,
    hash_password,
    make_token,
    phone_lookup,
    verify_password,
)
from ..services.ledger import append

router = APIRouter(prefix="/api", tags=["auth"])

VALID_ROLES = {"FARMER", "FPO", "BUYER", "ADMIN"}


class ConsentIn(BaseModel):
    purpose: str
    granted: bool
    language: str = "hi"


class RegisterIn(BaseModel):
    phone: str
    name: str
    password: str = Field(min_length=8)
    role: str = "FARMER"
    language: str = "hi"
    state: str = ""
    district: str = ""
    gender: str | None = None
    land_hectares: float | None = None
    consents: list[ConsentIn] = Field(default_factory=list)


class LoginIn(BaseModel):
    phone: str
    password: str


@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    role = payload.role.upper()
    if role not in VALID_ROLES:
        raise HTTPException(400, "Unknown role")
    if role == "ADMIN":
        raise HTTPException(403, "Admin accounts cannot be self-registered")

    phone_hash = phone_lookup(payload.phone)
    if db.scalar(select(User).where(User.phone_hash == phone_hash)):
        raise HTTPException(409, "Phone already registered")

    user = User(
        phone=encrypt_field(payload.phone),
        phone_hash=phone_hash,
        name=payload.name,
        password_hash=hash_password(payload.password),
        role=role,
        language=payload.language,
        state=payload.state,
        district=payload.district,
        gender=payload.gender,
        land_hectares=payload.land_hectares,
        is_verified=(role == "FARMER"),
    )
    db.add(user)
    db.flush()

    for consent in payload.consents:
        db.add(
            Consent(
                user_id=user.id,
                purpose=consent.purpose,
                language=consent.language,
                granted=consent.granted,
            )
        )
    append(
        db,
        "USER_REGISTERED",
        {"user_id": user.id, "role": role, "language": payload.language},
    )
    db.commit()
    return {"id": user.id, "role": role, "token": make_token(user.id, role)}


@router.post("/auth/login")
@limiter.limit("5/minute")
def login(request: Request, payload: LoginIn, db: Session = Depends(get_db)):
    phone_hash = phone_lookup(payload.phone)
    user = db.scalar(select(User).where(User.phone_hash == phone_hash))
    if user is None or not verify_password(user.password_hash, payload.password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")
    return {
        "access_token": make_token(user.id, user.role),
        "token_type": "bearer",
        "user": {"id": user.id, "role": user.role, "name": user.name},
    }


@router.get("/auth/me")
def me(user: dict = Depends(current_user)):
    return user


@router.get("/me/data-export")
def data_export(user: dict = Depends(current_user), db: Session = Depends(get_db)):
    record = db.get(User, user["sub"])
    if record is None:
        raise HTTPException(404, "User not found")
    consents = db.scalars(select(Consent).where(Consent.user_id == record.id)).all()
    return {
        "id": record.id,
        "name": record.name,
        "phone": decrypt_field(record.phone),
        "role": record.role,
        "language": record.language,
        "district": record.district,
        "consents": [
            {
                "purpose": c.purpose,
                "language": c.language,
                "granted": c.granted,
                "at": c.at.isoformat(),
            }
            for c in consents
        ],
    }


@router.delete("/me")
def erase_me(user: dict = Depends(current_user), db: Session = Depends(get_db)):
    from datetime import datetime, timezone

    record = db.get(User, user["sub"])
    if record is None:
        raise HTTPException(404, "User not found")
    record.name = "Erased User"
    record.phone = encrypt_field(f"erased-{record.id}")
    record.phone_hash = phone_lookup(f"erased-{record.id}")
    record.gender = None
    record.erased_at = datetime.now(timezone.utc)
    append(db, "USER_ERASED", {"user_id": record.id})
    db.commit()
    return {"status": "anonymised"}
