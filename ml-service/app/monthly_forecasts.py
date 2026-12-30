"""Deterministic, calendar-aware archive backtest and forecast artifact generator."""
import argparse
import csv
import hashlib
import json
import math
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from statsmodels.tsa.statespace.sarimax import SARIMAX
from xgboost import XGBRegressor

HORIZONS = (1, 3, 6)
MODELS = ("naive", "seasonal_naive", "arima", "sarima", "random_forest", "xgboost")
VERSION = "2.0.0"
ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "data/textile_historical_prices.csv"
ARTIFACT = ROOT / "data/monthly_forecasts.json"


def features(history, target):
    # Only previously observed values or recursively forecast values may enter.
    observed = history.dropna()
    last = float(observed.iloc[-1])
    values = [last, float((target - observed.index[-1]).n)]
    for lag in (1, 2, 3, 6, 12):
        value = history.get(target - lag, np.nan)
        values.extend([last if pd.isna(value) else float(value), float(pd.isna(value))])
    values.extend([float(observed.iloc[-3:].mean()), math.sin(2*math.pi*target.month/12), math.cos(2*math.pi*target.month/12)])
    return values


def forecast(name, history, steps=6):
    history = history.copy()
    if history.notna().sum() < 18 or pd.isna(history.iloc[-1]):
        raise ValueError("Insufficient observations or unknown forecast origin")
    last = float(history.iloc[-1])
    if name in ("arima", "sarima"):
        # State space handles absent calendar observations natively; no price imputation.
        # Fit on log prices to constrain forecasts to positive values.
        seasonal = (1, 0, 0, 12) if name == "sarima" else (0, 0, 0, 0)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            fit = SARIMAX(np.log(history), order=(1, 1, 0), seasonal_order=seasonal,
                          enforce_stationarity=True, enforce_invertibility=True).fit(disp=False, maxiter=80)
        if not fit.mle_retvals.get("converged", False):
            raise ValueError("Model did not converge")
        result = np.exp(np.asarray(fit.forecast(steps)))
    elif name in ("naive", "seasonal_naive"):
        result = []
        for h in range(1, steps+1):
            value = history.get(history.index[-1] + h - 12, np.nan) if name == "seasonal_naive" else last
            result.append(last if pd.isna(value) else float(value))
    else:
        x, y = [], []
        for i in range(12, len(history)):
            if pd.notna(history.iloc[i]):
                x.append(features(history.iloc[:i], history.index[i]))
                y.append(float(history.iloc[i]))
        if len(y) < 10:
            raise ValueError("Too few observed training targets")
        model = (RandomForestRegressor(n_estimators=100, max_depth=4, min_samples_leaf=3, random_state=42, n_jobs=1)
                 if name == "random_forest" else
                 XGBRegressor(n_estimators=90, max_depth=2, learning_rate=.05, subsample=.9,
                              reg_lambda=5, random_state=42, n_jobs=1, objective="reg:squarederror"))
        model.fit(np.asarray(x), np.asarray(y))
        result = []
        for _ in range(steps):
            target = history.index[-1]+1
            value = float(model.predict(np.asarray([features(history, target)]))[0])
            result.append(value)
            history.loc[target] = value
    result = np.asarray(result, dtype=float)
    if len(result) != steps or not np.all(np.isfinite(result) & (result > 0)):
        raise ValueError("Invalid forecasts")
    return result


def metrics(pairs):
    if not pairs:
        return None
    a, p = np.asarray(pairs).T
    error = p-a
    return {"n": len(a), "mae": round(float(np.mean(abs(error))), 4),
            "rmse": round(float(np.sqrt(np.mean(error**2))), 4),
            "mape": round(float(np.mean(abs(error)/a)*100), 4)}


def evaluate(name, series, start, stop):
    pairs = {h: [] for h in HORIZONS}
    backtest = []
    for origin in range(start-1, stop-1):
        if pd.isna(series.iloc[origin]):
            continue
        targets = [h for h in HORIZONS if origin+h < stop and pd.notna(series.iloc[origin+h])]
        if not targets:
            continue
        try:
            predictions = forecast(name, series.iloc[:origin+1], max(targets))
        except (ValueError, RuntimeError, np.linalg.LinAlgError, FloatingPointError) as exc:
            return {"status": "unavailable", "reason": str(exc)}
        for h in targets:
            actual, predicted = float(series.iloc[origin+h]), float(predictions[h-1])
            pairs[h].append((actual, predicted))
            backtest.append({"origin": str(series.index[origin]), "date": str(series.index[origin+h]),
                             "horizon": h, "actual": actual, "predicted": round(predicted, 2)})
    scores = {str(h): metrics(pairs[h]) for h in HORIZONS}
    if not all(scores.values()):
        return {"status": "unavailable", "reason": "No observed target for one or more horizons"}
    return {"status": "ok", "score": round(sum(m["mae"] for m in scores.values())/len(HORIZONS), 4),
            "metrics": scores, "backtest": backtest}


def train_archive(path=ARCHIVE):
    raw = Path(path).read_bytes()
    frame = pd.read_csv(path, dtype={"date": str, "material": str})
    required = {"date","material","price","frequency","unit","market","label","variety","kind"}
    if not required.issubset(frame.columns) or frame.empty:
        raise ValueError("Missing required archive columns")
    dates = pd.to_datetime(frame.date, format="%Y-%m-%d", errors="raise")
    if not (dates.dt.day == 1).all() or not (frame.frequency == "monthly").all():
        raise ValueError("Only month-labelled observations supported")
    if frame.duplicated(["material","date"]).any() or not np.isfinite(frame.price).all() or (frame.price <= 0).any():
        raise ValueError("Duplicate or nonpositive observations")
    results = []
    for material, group in frame.groupby("material", sort=True):
        group = group.sort_values("date")
        for col in ("unit","market","label","variety","kind","frequency"):
            if group[col].nunique(dropna=False)!=1 or pd.isna(group[col].iloc[0]):
                raise ValueError(f"Mixed or missing {col}: {material}")
        index = pd.PeriodIndex(group.date, freq="M")
        series = pd.Series(group.price.to_numpy(dtype=float), index=index).reindex(pd.period_range(index.min(),index.max(),freq="M"))
        n = len(series)
        validation_start, test_start = int(n*.6), int(n*.8)
        if series.iloc[:validation_start].notna().sum()<24 or n-test_start<7:
            raise ValueError(f"Insufficient history: {material}")
        comparison = {}
        for name in MODELS:
            result = evaluate(name, series, validation_start, test_start)
            result.pop("backtest",None)
            comparison[name] = result
        eligible = [name for name in MODELS if comparison[name]["status"]=="ok"]
        if not eligible:
            raise ValueError(f"No eligible model: {material}")
        selected = min(eligible, key=lambda name: comparison[name]["score"])
        test = evaluate(selected, series, test_start, n)
        baseline = evaluate("naive", series, test_start, n)
        if test["status"] != "ok":
            raise ValueError(f"Selected model failed holdout: {material}")
        future = forecast(selected, series, 6)
        record = {"material":material,"label":group.label.iloc[0],"unit":group.unit.iloc[0],
                  "market":group.market.iloc[0],"frequency":"monthly","observations":len(group),
                  "missing_months":int(series.isna().sum()),"as_of":str(index.max()),
                  "history":[{"date":r.date,"price":float(r.price)} for r in group.itertuples()],
                  "split":{"initial_end":str(series.index[validation_start-1]),"validation_start":str(series.index[validation_start]),
                           "validation_end":str(series.index[test_start-1]),"test_start":str(series.index[test_start]),"test_end":str(series.index[-1])},
                  "selected_model":selected,"validation":comparison,"test":test,"baseline_test":baseline,
                  "forecast":[{"date":str(index.max()+h),"horizon":h,"price":round(float(p),2)} for h,p in enumerate(future,1)],
                  "interval_note":"No calibrated prediction interval: short and incomplete history limits reliable coverage estimates."}
        results.append(record)
        print(material, selected, "validation MAE",comparison[selected]["score"],"test MAE",test["score"],flush=True)
    return {"version":VERSION,"archive_sha256":hashlib.sha256(raw).hexdigest(),
            "method":"Expanding-window rolling-origin; observed targets only; equal-weight 1/3/6-month validation MAE; untouched chronological holdout; final refit on full history.",
            "series":results}


def export_tables(artifact, directory):
    """Export estimates separately from actual observations and holdout metrics."""
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    with (directory / "phase7_model_metrics.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["material","unit","selected_model","horizon_months","test_targets","mae","rmse","mape_percent","naive_mae","last_observation"])
        for r in artifact["series"]:
            for h in HORIZONS:
                m = r["test"]["metrics"][str(h)]
                writer.writerow([r["material"],r["unit"],r["selected_model"],h,m["n"],m["mae"],m["rmse"],m["mape"],r["baseline_test"]["metrics"][str(h)]["mae"],r["as_of"]])
    with (directory / "phase7_monthly_estimates.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["material","unit","selected_model","last_observation","forecast_month","horizon_months","estimated_price","kind"])
        for r in artifact["series"]:
            for point in r["forecast"]:
                writer.writerow([r["material"],r["unit"],r["selected_model"],r["as_of"],point["date"],point["horizon"],point["price"],"model_estimate_not_observation"])


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--input",type=Path,default=ARCHIVE)
    parser.add_argument("--output",type=Path,default=ARTIFACT)
    parser.add_argument("--export-csv",action="store_true")
    args=parser.parse_args()
    result=train_archive(args.input)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n",encoding="utf-8")
    if args.export_csv:
        export_tables(result,args.output.parent)
    print("Saved",args.output)

if __name__=="__main__":
    main()
