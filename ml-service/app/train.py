from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from app.data_processing import DatasetValidationError, infer_frequency, parse_price_csv
from app.evaluate import calculate_metrics
from app.features import LAGS, latest_features, make_supervised

MODEL_VERSION = "1.0.0"
MIN_OBSERVATIONS = 20


def _model_candidates(random_state: int) -> dict[str, object]:
    return {
        "linear_regression": make_pipeline(StandardScaler(), LinearRegression()),
        "random_forest": make_pipeline(
            StandardScaler(), RandomForestRegressor(n_estimators=200, min_samples_leaf=2, random_state=random_state, n_jobs=1)
        ),
    }


def train_csv(csv_content: str, dataset_id: str, provenance: str, model_dir: Path) -> dict:
    frame = parse_price_csv(csv_content)
    results = []
    errors = []
    model_dir.mkdir(parents=True, exist_ok=True)
    for material, group in frame.groupby("material", sort=True):
        group = group.sort_values("date")
        observations = len(group)
        if observations < MIN_OBSERVATIONS:
            errors.append(f"{material}: requires at least {MIN_OBSERVATIONS} observations; received {observations}")
            continue
        prices = group["price"].astype(float).reset_index(drop=True)
        features, targets = make_supervised(prices)
        count = len(targets)
        train_end = int(count * 0.6)
        validation_end = int(count * 0.8)
        if train_end < 3 or validation_end - train_end < 2 or count - validation_end < 2:
            errors.append(f"{material}: not enough rows for chronological train/validation/test splits")
            continue
        target_values = targets.to_numpy()
        x_train, y_train = features.iloc[:train_end], target_values[:train_end]
        x_validation = features.iloc[train_end:validation_end]
        y_validation = target_values[train_end:validation_end]
        validation_prices = prices.iloc[LAGS + train_end - 1: LAGS + validation_end - 1].to_numpy()
        baseline_validation = validation_prices
        validation_scores = {"naive": calculate_metrics(y_validation, baseline_validation, prices.iloc[:LAGS + train_end].to_numpy())}
        candidates = _model_candidates(random_state=0)
        for name, model in candidates.items():
            model.fit(x_train, y_train)
            validation_scores[name] = calculate_metrics(y_validation, model.predict(x_validation), prices.iloc[:LAGS + train_end].to_numpy())
        selected_name = min(validation_scores, key=lambda name: validation_scores[name]["mae"])
        test_start = validation_end
        test_x = features.iloc[test_start:]
        test_y = target_values[test_start:]
        test_prices = prices.iloc[LAGS + test_start - 1: LAGS + count - 1].to_numpy()
        training_history = prices.iloc[:LAGS + validation_end].to_numpy()
        if selected_name == "naive":
            test_prediction = test_prices
            model = None
            next_prediction = float(prices.iloc[-1])
        else:
            model = _model_candidates(random_state=0)[selected_name]
            model.fit(features.iloc[:validation_end], target_values[:validation_end])
            test_prediction = model.predict(test_x)
            next_prediction = float(model.predict(latest_features(prices.tolist()))[0])
        metrics = calculate_metrics(test_y, test_prediction, training_history)
        baseline_metrics = calculate_metrics(test_y, test_prices, training_history)
        frequency, forecast_date = infer_frequency(group["date"])
        unit = group["unit"].iloc[-1] if "unit" in group and group["unit"].iloc[-1] else None
        record = {
            "dataset_id": dataset_id,
            "material": material,
            "model_name": selected_name,
            "model_version": MODEL_VERSION,
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "provenance": provenance,
            "is_demo": provenance == "demo",
            "training_observations": observations,
            "date_range": {"start": group["date"].iloc[0].isoformat(), "end": group["date"].iloc[-1].isoformat()},
            "evaluation_period": {"train_end": group["date"].iloc[LAGS + train_end - 1].isoformat(), "validation_end": group["date"].iloc[LAGS + validation_end - 1].isoformat(), "test_start": group["date"].iloc[LAGS + test_start].isoformat(), "test_end": group["date"].iloc[-1].isoformat()},
            "validation_metrics": validation_scores,
            "metrics": metrics,
            "baseline_metrics": baseline_metrics,
            "forecast_price": next_prediction,
            "forecast_date": forecast_date.isoformat() if forecast_date is not None else None,
            "frequency": frequency,
            "unit": unit,
        }
        artifact = {"record": record, "pipeline": model, "history": prices.tolist()}
        joblib.dump(artifact, model_dir / f"{_safe_filename(dataset_id)}-{_safe_filename(material)}.joblib")
        results.append(record)
    if errors:
        for result in results:
            (model_dir / f"{_safe_filename(dataset_id)}-{_safe_filename(result['material'])}.joblib").unlink(missing_ok=True)
        raise DatasetValidationError("; ".join(errors))
    if not results:
        raise DatasetValidationError(f"No material has at least {MIN_OBSERVATIONS} valid observations")
    return {"dataset_id": dataset_id, "model_version": MODEL_VERSION, "trained_materials": [item["material"] for item in results], "provenance": provenance, "models": results}


def _safe_filename(value: str) -> str:
    return "".join(char if char.isalnum() or char in "-_." else "_" for char in value)[:120]
