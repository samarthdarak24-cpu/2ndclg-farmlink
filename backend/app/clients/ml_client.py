from __future__ import annotations

import httpx

from ..config import settings

PREMIUM = {"C": -0.15, "B": 0.0, "A": 0.10, "A+": 0.25}
GRADE_NUM = {"C": 0, "B": 1, "A": 2, "A+": 3}


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def rule_fair_price(mandi: float, grade: str, forecast_ratio: float = 1.0, msp: float | None = None) -> dict:
    """Deterministic fallback used when the ML service is unavailable."""
    base = mandi
    adjustment = base * clamp(forecast_ratio - 1.0, -0.15, 0.15) * 0.5
    premium = base * PREMIUM.get(grade.upper(), 0.0)
    price = base + adjustment + premium
    if msp is not None:
        price = max(price, msp)
    return {
        "fair_price_qtl": round(price, 2),
        "band_low": round(price * 0.95, 2),
        "band_high": round(price * 1.05, 2),
        "parts": {
            "mandi": mandi,
            "msp": msp,
            "forecast_adjustment": round(adjustment, 2),
            "quality_premium": round(premium, 2),
        },
        "reasons": [
            {"factor": "grade", "impact_pct": round(PREMIUM.get(grade.upper(), 0.0) * 100, 2)},
            {"factor": "forecast_adjustment", "impact_pct": round((adjustment / base) * 100, 2)},
        ],
        "model_version": "rule-fallback-v1",
        "source": "rule_fallback",
    }


def _post(path: str, payload: dict, timeout: float = 6.0) -> dict | None:
    url = f"{settings.ml_service_url}{path}"
    for attempt in range(2):
        try:
            with httpx.Client(timeout=timeout) as client:
                response = client.post(url, json=payload, headers={"X-Internal-Token": settings.ml_internal_token})
                response.raise_for_status()
                return response.json()
        except Exception:
            if attempt == 1:
                return None
    return None


def fair_price(crop: str, grade: str, mandi: float, msp: float | None = None, district: str = "") -> dict:
    result = _post(
        "/price/fair",
        {"crop": crop, "grade": grade, "mandi": mandi, "msp": msp, "district": district},
    )
    if result is not None:
        result.setdefault("source", "ml-service")
        return result
    return rule_fair_price(mandi, grade, msp=msp)


def forecast(crop: str, market: str = "", weeks: int = 4) -> dict | None:
    return _post("/forecast", {"crop": crop, "market": market, "weeks": weeks})


def fraud_score(features: dict) -> float | None:
    result = _post("/fraud/score", features)
    if result is None:
        return None
    return float(result.get("score", 0.0))
