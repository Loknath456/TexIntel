import os
from pathlib import Path
from secrets import compare_digest

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.data_processing import DatasetValidationError
from app.predict import list_models, predict_all
from app.schemas import Forecast, PredictRequest, TrainRequest, TrainResponse
from app.train import train_csv

MODEL_DIR = Path(os.getenv("MODEL_DIR", "data/models"))
API_TOKEN = os.getenv("ML_API_TOKEN", "")
app = FastAPI(title="TexIntel Forecast API", version="1.0.0")
origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()]
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])


def require_service_token(authorization: str | None = Header(default=None)) -> None:
    if not API_TOKEN:
        raise HTTPException(status_code=503, detail="ML_API_TOKEN is not configured")
    provided = authorization.removeprefix("Bearer ") if authorization else ""
    if not provided or not compare_digest(provided, API_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid service credentials")


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model_count": len(list(MODEL_DIR.glob("*.joblib"))) if MODEL_DIR.exists() else 0}


@app.post("/train", response_model=TrainResponse, dependencies=[Depends(require_service_token)])
def train(request: TrainRequest) -> dict:
    try:
        result = train_csv(request.csv_content, request.dataset_id, request.provenance, MODEL_DIR)
    except DatasetValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {**result, "forecasts": [
        {"material": item["material"], "forecast_date": item["forecast_date"], "predicted_price": item["forecast_price"], "unit": item["unit"], "model_name": item["model_name"], "model_version": item["model_version"], "training_dataset_id": item["dataset_id"], "training_observations": item["training_observations"], "forecast_horizon": 1, "frequency": item["frequency"], "metrics": item["metrics"], "baseline_metrics": item["baseline_metrics"], "provenance": item["provenance"], "is_demo": item["is_demo"]}
        for item in result["models"]
    ]}


@app.post("/predict", response_model=list[Forecast], dependencies=[Depends(require_service_token)])
def predict(request: PredictRequest) -> list[dict]:
    return [
        {"material": item["material"], "forecast_date": item["forecast_date"], "predicted_price": item["forecast_price"], "unit": item["unit"], "model_name": item["model_name"], "model_version": item["model_version"], "training_dataset_id": item["dataset_id"], "training_observations": item["training_observations"], "forecast_horizon": 1, "frequency": item["frequency"], "metrics": item["metrics"], "baseline_metrics": item["baseline_metrics"], "provenance": item["provenance"], "is_demo": item["is_demo"]}
        for item in predict_all(MODEL_DIR, request.material, request.dataset_id)
    ]


@app.get("/models", dependencies=[Depends(require_service_token)])
def models() -> list[dict]:
    return list_models(MODEL_DIR)


@app.get("/model-metrics", dependencies=[Depends(require_service_token)])
def model_metrics() -> list[dict]:
    return [{"material": item["material"], "model_name": item["model_name"], "model_version": item["model_version"], "dataset_id": item["dataset_id"], "trained_at": item["trained_at"], "metrics": item["metrics"], "baseline_metrics": item["baseline_metrics"], "validation_metrics": item["validation_metrics"], "evaluation_period": item["evaluation_period"], "provenance": item["provenance"], "is_demo": item["is_demo"]} for item in list_models(MODEL_DIR)]


@app.get("/archive-forecasts")
def archive_forecasts() -> dict:
    """Public historical results only. Never reads uploaded data or private model files."""
    import json
    from app.monthly_forecasts import ARTIFACT
    if not ARTIFACT.is_file():
        raise HTTPException(status_code=503, detail="Archive forecast artifact has not been generated")
    return json.loads(ARTIFACT.read_text(encoding="utf-8"))
