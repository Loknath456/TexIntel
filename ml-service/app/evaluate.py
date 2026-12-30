import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error


def calculate_metrics(actual: np.ndarray, predicted: np.ndarray, training: np.ndarray) -> dict[str, float | int | None]:
    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)
    training = np.asarray(training, dtype=float)
    mae = float(mean_absolute_error(actual, predicted))
    denominator = float(np.mean(np.abs(np.diff(training)))) if len(training) > 1 else 0.0
    mase = mae / denominator if denominator > 0 else None
    mape = float(np.mean(np.abs((actual - predicted) / actual)) * 100) if np.all(actual != 0) else None
    return {
        "observations": int(len(actual)),
        "mae": mae,
        "rmse": float(np.sqrt(mean_squared_error(actual, predicted))),
        "mase": float(mase) if mase is not None else None,
        "mape": mape,
    }
