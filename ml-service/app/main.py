from fastapi import FastAPI

app = FastAPI(title="KisanNexus ML Service", version="1.0.0")


@app.get("/health")
def health():
    return {"status": "ok", "service": "kisannexus-ml-service"}
