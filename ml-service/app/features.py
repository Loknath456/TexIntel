import numpy as np
import pandas as pd

LAGS = 5


def make_supervised(prices: pd.Series) -> tuple[pd.DataFrame, pd.Series]:
    values = pd.Series(prices, dtype=float).reset_index(drop=True)
    rows = []
    targets = []
    for target_index in range(LAGS, len(values)):
        history = values.iloc[:target_index]
        row = {f"lag_{lag}": float(values.iloc[target_index - lag]) for lag in range(1, LAGS + 1)}
        row["mean_3"] = float(history.iloc[-3:].mean())
        row["std_3"] = float(history.iloc[-3:].std(ddof=0))
        row["change_1"] = float(values.iloc[target_index - 1] - values.iloc[target_index - 2])
        rows.append(row)
        targets.append(float(values.iloc[target_index]))
    return pd.DataFrame(rows), pd.Series(targets, dtype=float)


def latest_features(prices: list[float]) -> pd.DataFrame:
    if len(prices) < LAGS:
        raise ValueError(f"At least {LAGS} observations are required for a forecast")
    history = np.asarray(prices, dtype=float)
    return pd.DataFrame([{
        **{f"lag_{lag}": float(history[-lag]) for lag in range(1, LAGS + 1)},
        "mean_3": float(history[-3:].mean()),
        "std_3": float(history[-3:].std(ddof=0)),
        "change_1": float(history[-1] - history[-2]),
    }])
