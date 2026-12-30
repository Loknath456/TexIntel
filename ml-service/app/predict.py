from pathlib import Path

import joblib
from fastapi import HTTPException

from app.features import latest_features


def list_models(model_dir: Path) -> list[dict]:
    records = []
    for path in model_dir.glob("*.joblib"):
        try:
            records.append(joblib.load(path)["record"])
        except Exception:
            continue
    return sorted(records, key=lambda item: (item["material"], item["dataset_id"]))


def predict_all(model_dir: Path, material: str | None = None, dataset_id: str | None = None) -> list[dict]:
    artifacts = []
    for path in model_dir.glob("*.joblib"):
        try:
            artifacts.append((path, joblib.load(path)))
        except Exception:
            continue
    if not artifacts:
        raise HTTPException(status_code=404, detail="No trained models are available")
    latest_by_material = {}
    for path, artifact in artifacts:
        record = artifact["record"]
        if dataset_id and record["dataset_id"] != dataset_id:
            continue
        if material and record["material"] != material.casefold():
            continue
        key = record["material"]
        if key not in latest_by_material or record["trained_at"] > latest_by_material[key][1]["record"]["trained_at"]:
            latest_by_material[key] = (path, artifact)
    if material and not latest_by_material:
        detail = f"No trained model for material '{material}'" if material else f"No trained model for dataset '{dataset_id}'"
        raise HTTPException(status_code=404, detail=detail)
    forecasts = []
    for _, artifact in latest_by_material.values():
        record = artifact["record"]
        if record["model_name"] == "naive":
            price = float(artifact["history"][-1])
        else:
            price = float(artifact["pipeline"].predict(latest_features(artifact["history"]))[0])
        forecasts.append({**record, "forecast_price": price, "forecast_horizon": 1})
    return forecasts
