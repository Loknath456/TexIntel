from pathlib import Path

import numpy as np
import pandas as pd

from app.predict import predict_all
from app.train import train_csv


def test_prediction_uses_persisted_model_and_metadata(tmp_path: Path):
    dates = pd.date_range("2024-01-01", periods=40, freq="D")
    frame = pd.DataFrame({"date": dates.strftime("%Y-%m-%d"), "material": "cotton", "price": 10 + np.arange(40) / 10})
    train_csv(frame.to_csv(index=False), "dataset-forecast", "demo", tmp_path)
    result = predict_all(tmp_path, "cotton")[0]
    assert result["dataset_id"] == "dataset-forecast"
    assert result["forecast_horizon"] == 1
    assert np.isfinite(result["forecast_price"])
