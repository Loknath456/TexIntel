from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from app.data_processing import DatasetValidationError
from app.train import train_csv


def make_csv(count=40):
    dates = pd.date_range("2024-01-01", periods=count, freq="D")
    prices = 10 + np.arange(count) * 0.2 + np.sin(np.arange(count)) * 0.1
    frame = pd.DataFrame({"date": dates.strftime("%Y-%m-%d"), "material": "cotton", "price": prices, "unit": "kg"})
    return frame.to_csv(index=False)


def test_train_persists_model_and_returns_test_metrics(tmp_path: Path):
    result = train_csv(make_csv(), "dataset-1", "demo", tmp_path)
    item = result["models"][0]
    assert item["model_name"] in {"naive", "linear_regression", "random_forest"}
    assert item["metrics"]["observations"] > 0
    assert item["baseline_metrics"]["mae"] >= 0
    assert item["is_demo"] is True
    assert list(tmp_path.glob("*.joblib"))


def test_small_dataset_is_rejected(tmp_path: Path):
    with pytest.raises(DatasetValidationError, match="at least 20"):
        train_csv(make_csv(10), "small", "demo", tmp_path)
