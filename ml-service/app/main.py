from fastapi import FastAPI

from . import advisory, chat, forecast, fraud, pricing, quality

app = FastAPI(title="KisanNexus ML Service", version="1.0.0")

for module in (forecast, pricing, chat, advisory, quality, fraud):
    app.include_router(module.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "kisannexus-ml-service"}
