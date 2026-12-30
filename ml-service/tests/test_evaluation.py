import numpy as np

from app.evaluate import calculate_metrics


def test_metrics_use_actual_errors_and_naive_scale():
    metrics = calculate_metrics(np.array([10.0, 12.0]), np.array([9.0, 14.0]), np.array([7.0, 8.0, 9.0]))
    assert metrics["mae"] == 1.5
    assert metrics["rmse"] == np.sqrt(2.5)
    assert metrics["mase"] == 1.5
    assert metrics["mape"] is not None
