# Farmilink Saathi Setup

## Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL (existing Farmilink DB)
- Sarvam AI API key

## Backend setup

```bash
cd saathi/backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Fill SARVAM_API_KEY, FARMILINK_API_URL, FARMILINK_API_KEY
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Frontend setup

```bash
cd /path/to/farmlink
npm install
npm run dev
```

## Connect frontend to voice backend

In development, ensure:
- Frontend runs on `http://localhost:5173`
- Backend runs on `http://localhost:8000`
- `WS_ALLOWED_ORIGINS` includes `http://localhost:5173`

## Connect to Farmilink backend

Ensure:
- `FARMILINK_API_URL` points to existing Express server (default `http://localhost:3001/api`)
- `FARMILINK_API_KEY` matches server middleware auth if required

## Run tests

```bash
cd saathi/backend
pytest tests/ -v
```

## Production notes
- Replace in-memory `SessionManager` with Redis
- Add rate limiting and auth on `/ws/voice`
- Use HTTPS/WSS
- Set `SESSION_TIMEOUT_SECS` appropriately
- Enable structured logging to your observability stack
