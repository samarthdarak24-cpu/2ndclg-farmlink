
## SHOULD ITEMS — GOVERNANCE, DATA STORES, MATCHING (session 4, parallel agents)

- **P-05** festival calendar: `ml-service/data/festivals.csv` has 32 dated rows (2024-01-26 … 2027-12-25). `ml-service/training/features.py` loads it (`load_festivals`, `festival_week`); `python -m app.jobs.ingest_festivals` → `{'rows': 32, 'first_date': '2024-01-26', 'last_date': '2027-12-25'}`; feature samples `[0.0, 1.0, 1.0, 0.0, 6.0]`; `reports/metrics/festival_feature.json` written.
- **P-06** APScheduler: `app/jobs/scheduler.py` registers mandi 20:00, weather 06:00, forecast 02:00, festivals 23:30, weather_alerts 03:00. `JOBS_LOG_PATH=... python -m app.jobs.scheduler --once` wrote 5 log lines (`mandi ok 5`, `weather ok 24`, `festivals ok`, `weather_alerts ok`; forecast logged a ConnectError without Docker, not fatal). Startability: `create_scheduler(); s.start()` → `state 1 jobs 5`; shutdown → `state 0`.
- **E-01** weather/drought alerts: `notifications.create_weather_alerts()` compares 14-day forecast with the district normal; test 10 mm vs 100 mm → `kind=DROUGHT_ALERT`, `alerts_created=1`, normal case → 0. Admin trigger `POST /api/notifications/alerts/weather`; nightly `app/jobs/weather_alerts.py` uses Open-Meteo.
- **S-01** transaction fee: `FEE_RATE = 0.015`; `Order.fee_inr` set at creation and finalised by `POST /api/orders/{id}/settle` with a `FEE_CHARGED` ledger event. Test asserts `fee_inr == qty × price_qtl/100 × 0.015`.
- **S-02** FPO SaaS: `GET /api/admin/fpos` returns `saas_plan` + `monthly_fee_inr`; `PATCH /api/admin/fpos/{id}/saas-plan` accepts free/basic ₹2,000/standard ₹3,500/growth ₹5,000 and appends a ledger event; invalid plan → 400.
- **F-13** model versioning: `model_version` is returned and written to `ai_decisions` for FAIR_PRICE, ASSISTANT_REPLY and FRAUD_SCORE; tests assert the DB rows and response keys.
- **N-08** chat consent/delete: consent grant → `/assistant/log` 200; `DELETE /assistant/log` → `{"status":"erased","deleted":n}`; revoke consent → 403. Test added.
- **G-04** ethics review template: `docs/data_ethics_committee.md` (composition, review log, DPDP/fairness checklist, escalation/sign-off; example row labelled illustrative).
- **G-05** equal-quality advisory: 1.5 ha farmer with no orders and 250 ha farmer with 12 settled orders receive identical fair price/band/label/reasons/model_version; DB values equal. Test added.
- Backend verification: `cd backend && DATABASE_URL=sqlite:///./gov_test.db FIELD_ENCRYPTION_KEY=... python -m pytest -q` → **36 passed** (baseline 30; 6 new governance tests).
- **D-03** Redis cache: `_post` in `backend/app/clients/ml_client.py` now calls `_cache_get`/`_cache_set` (300 s TTL). Live check after creating a listing: `redis-cli --scan --pattern 'kisannexus:ml:*'` → `kisannexus:ml:/price/fair:2542139b36aee090a86104b9`, `ttl=278`.
- **D-04** MinIO storage: new `backend/app/clients/storage.py` and `backend/app/modules/uploads.py`; `POST /api/uploads?purpose=produce` with a PNG → **201**, `object_key=produce/<user>/<uuid>.png`, `size=70`; the returned presigned URL fetched **200 image/png** with identical bytes. S3 settings added to `backend/app/config.py` and `.env.example`.
- **E-03** nearest-buyer preference: `GET /api/matches/listings/{id}` and `/matches/rfqs/{id}` now rank same-district buyers/listings first (district is the distance proxy because the schema stores no coordinates) and return `same_district`, `match_basis`, `rank`. New `backend/tests/test_matching.py` → **2 passed**.
- **Integration fix (registration)**: FastAPI `/api/auth/register` returned `{id, role, token}` while the UI expected `{token, user}`; it now returns `token`, `access_token`, `token_type` and `user`. The UI accepts either envelope and sends language/state/district/gender/land.
- **Integration fix (`/api/auth/me`)**: previously returned only JWT claims (`sub`, `role`), so `BackendSync` failed its `me.id` check and profiles rendered nulls. It now returns the persisted profile (`id`, `name`, `email`, `phone`, `language`, `state`, `district`, `gender`, `land_hectares`, `is_verified`, `created_at`).
- **Admin governance panel**: new `GET /api/admin/overview`, `/api/admin/orders`, `/api/admin/verification-queue`, `/api/admin/fraud-queue`, `/api/grievances`, `/api/grievances/{id}/resolve` routes in FastAPI; React `AdminDashboard` reads them and shows live KPIs, verification/fraud queues and grievance list with resolve buttons.

## FINAL COMPLETION (session 5)

- **Pushed** `kisannexus-alignment` to origin (commit 0872a53). Y-01: CI will run on push; green run pending GitHub.
- **PR** create manually: https://github.com/samarthdarak24-cpu/2ndclg-farmlink/pull/new/kisannexus-alignment (no gh CLI / token in this environment).
- **Z-04** `scripts/checklist_status.py` created and verified: MUST 89/95, TOTAL 132/154.
- **FPO aggregation batches** now persisted in PostgreSQL `aggregation_batches` table (startup create_all); full CRUD verified and survives container restart.
- **Farmer inline produce edit** added to detail panel; PUT verified 200 and persisted (500→600 kg, ₹3000→₹3200).
- **Remaining MUST items** (A-05, P-01, N-06, U-01, U-02) require owner sign-off / external API keys — cannot be honestly self-certified.
- **Docs** added: T-05, R-10, R-11, V-05, U-12, D-02, E-02, A-05 review checklist.
- **Advisory KB** rebuilt (28 chunks, keyword fallback — FAISS DLL blocked by policy).

