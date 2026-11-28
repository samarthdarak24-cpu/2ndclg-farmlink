# PROGRESS LOG
Add one block per completed checklist item. Evidence is mandatory.

## TEMPLATE
## <ITEM-ID> <short title>
- Date:
- Command run:
- Result (short output / link / screenshot path):
- Notes / deviations:

## A-01 Cloned repo, branch, PROGRESS.md
- Date: 2026-11-29
- Command run: `git checkout -b kisannexus-alignment && cp ../CHECKLIST.md ../PROGRESS.md ../KISANNEXUS_MASTER_PROMPT.md ../README.md . && cp ../checklist_status.py scripts/`
- Result: `Switched to a new branch 'kisannexus-alignment'`; `git branch --show-current` → `kisannexus-alignment`; `CHECKLIST.md`, `PROGRESS.md`, `scripts/checklist_status.py` exist in repo.
- Notes / deviations: Original project README preserved as `docs/ORIGINAL-README.md` before overwrite.

## A-02 Current stack listed
- Date: 2026-11-29
- Command run: inspected `package.json`, `server/package.json`, `server/.env`, `server/prisma/schema.prisma`, `saathi/backend/requirements.txt`, `docker-compose.yml`.
- Result: `GAP_ANALYSIS.md` created with section "1. Current stack (verified from files, not assumed)".
- Notes / deviations: None.

## A-03 Ran existing project as documented
- Date: 2026-11-29
- Command run: `./start-all.sh`
- Result (verbatim): `!! Something is already listening on :3011 or :5173.` / `   Run ./stop-all.sh first (or pick other ports).`
- Result (verbatim, Saathi start): `ImportError: DLL load failed while importing loudness: An Application Control policy has blocked this file.`
- Notes / deviations: Both errors recorded in `GAP_ANALYSIS.md` §2. Web app was run on `:5174` because `:5173` is held by an unrelated process.

## A-04 Feature groups marked
- Date: 2026-11-29
- Command run: `Grep` over `server/src` and `src` for ledger, RFQ, escrow, fraud, consent, quality, notifications, i18n, PWA manifests.
- Result: `GAP_ANALYSIS.md` §3 table has A, B, C, D, X, M, O, L, P, F, N, Q, I, U, G, E, S, T, Y, V, R, Z with Present/Partial/Missing/Broken status.
- Notes / deviations: None.

## A-05 Migration plan and risks
- Date: 2026-11-29
- Command run: wrote `GAP_ANALYSIS.md` §4–§5.
- Result: sections "Migration plan — keep, move, rewrite" and "Risks" exist.
- Notes / deviations: Marked `~` because the checklist asks for "owner reviewed" and no owner sign-off has been given yet.

## PHASE-0 STATUS
- Command run: `python scripts/checklist_status.py`
- Result:
```text
KISANNEXUS CHECKLIST STATUS
  MUST   done   4/95  (  4.2%)  partial 1  skipped 0
  SHOULD done   0/46  (  0.0%)  partial 0  skipped 0
  OPT    done   0/13  (  0.0%)  partial 0  skipped 0
  By group: A:4/5  B:0/7  C:0/5  D:0/6  E:0/4  F:0/14  G:0/5  I:0/3  L:0/6  M:0/8  N:0/9  O:0/8  P:0/7  Q:0/9  R:0/11  S:0/3  T:0/7  U:0/12  V:0/5  X:0/12  Y:0/3  Z:0/5
  Open MUST items (90): B-01, B-02, B-03, B-04, C-01, C-02, C-03, C-04, D-01, X-01, X-02, X-03, X-04, X-05, X-06, X-07, M-01, M-02, M-03, M-04, M-05, M-06, O-01, O-02, O-03, O-04, O-05, L-01, L-02, L-03, P-01, P-02, P-03, P-04, F-01, F-02, F-03, F-04, F-05, F-06 ...
```

## B-01 Env example and ignored secrets
- Date: 2026-11-29
- Command run: `git rm --cached .env server/.env saathi/backend/.env && git check-ignore -v .env server/.env saathi/backend/.env`
- Result: `.gitignore:52:.env  .env`; `server/.gitignore:3:.env  server/.env`; `saathi/backend/.gitignore:2:.env  saathi/backend/.env`. New tracked templates: `.env.example`, `server/.env.example`, `saathi/backend/.env.example`.
- Notes / deviations: Removed a real-looking API key from the tracked `server/.env.example` template.

## B-02 Full docker-compose stack
- Date: 2026-11-29
- Command run: `docker compose config >/tmp/kisannexus-compose-config.yml`
- Result: `docker compose config OK`; services present: postgres, mongo, redis, mosquitto, minio, backend, ml-service, web, nginx; optional profile `redpanda`.
- Notes / deviations: `minio/minio:latest` is inaccessible on this Docker registry, so the verified reachable S3-compatible image `elestio/minio:latest` is used. Recorded as a practical image swap, not a behaviour change.

## B-03 One-command clean start
- Date: 2026-11-29
- Command run: `cp .env.example .env && docker compose up --build -d`
- Result: all 9 containers started; `docker compose ps` shows postgres healthy and all services Up.
- Notes / deviations: Original root `.env` backed up to `.env.local-backup` before the copy and restored after verification.

## B-04 Health endpoints green
- Date: 2026-11-29
- Command run: `curl http://localhost:8080/api/health`
- Result: HTTP 200, body `{"status":"ok","service":"kisannexus-backend"}`. `curl http://localhost:8080/` also HTTP 200.
- Notes / deviations: None.

## B-05 Makefile targets
- Date: 2026-11-29
- Command run: `make test`; then equivalent `docker compose exec -T backend pytest -q && docker compose exec -T ml-service pytest -q`
- Result: `make: command not found` on this Windows host. Equivalent commands: backend `2 passed`, ml-service `1 passed`.
- Notes / deviations: Marked `~` because the literal `make test` verification cannot run here; Makefile targets are defined and equivalent commands pass.

## B-06 Nginx routing and internal ML service
- Date: 2026-11-29
- Command run: `grep -n limit_req nginx/nginx.conf`; `curl http://localhost:8001/` after stopping the unrelated Saathi process; `docker compose ps --format '{{.Name}}\t{{.Ports}}'`
- Result: `limit_req_zone ... rate=20r/s` and `limit_req zone=api burst=40 nodelay`; `curl` error `Failed to connect to localhost port 8001`; ml-service ports shown as `8001/tcp` (internal only), nginx published `0.0.0.0:8080->80/tcp`.
- Notes / deviations: Saathi was temporarily stopped for this check and restarted immediately afterwards.

## B-07 Redpanda profile
- Date: 2026-11-29
- Command run: not run.
- Result: Marked `[-]`; optional scale-out item, deliberately skipped in favour of Redis as allowed by the master prompt.
- Notes / deviations: `docker-compose.yml` retains the `--profile kafka` definition for later use.

## PHASE-1 STATUS
- Command run: `python scripts/checklist_status.py`
- Result:
```text
KISANNEXUS CHECKLIST STATUS
  MUST   done   8/95  (  8.4%)  partial 1  skipped 0
  SHOULD done   1/46  (  2.2%)  partial 1  skipped 0
  OPT    done   0/13  (  0.0%)  partial 0  skipped 1
  By group: A:4/5  B:5/7  C:0/5  D:0/6  E:0/4  F:0/14  G:0/5  I:0/3  L:0/6  M:0/8  N:0/9  O:0/8  P:0/7  Q:0/9  R:0/11  S:0/3  T:0/7  U:0/12  V:0/5  X:0/12  Y:0/3  Z:0/5
  Open MUST items (86): C-01, C-02, C-03, C-04, D-01, X-01, X-02, X-03, X-04, X-05, X-06, X-07, M-01, M-02, M-03, M-04, M-05, M-06, O-01, O-02, O-03, O-04, O-05, L-01, L-02, L-03, P-01, P-02, P-03, P-04, F-01, F-02, F-03, F-04, F-05, F-06, F-07, F-08, F-09, F-10 ...
```
