import hashlib
import json
import math
import pandas as pd
import numpy as np
from fastapi.testclient import TestClient
from app.main import app
from app.monthly_forecasts import ARCHIVE, ARTIFACT, MODELS, forecast, evaluate, metrics

def test_artifact_matches_exact_archive_and_observations():
    artifact=json.loads(ARTIFACT.read_text())
    assert artifact["archive_sha256"]==hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()
    frame=pd.read_csv(ARCHIVE)
    assert len(artifact["series"])==4
    assert sum(r["observations"] for r in artifact["series"])==230
    for r in artifact["series"]:
        subset=frame[frame.material==r["material"]].sort_values("date")
        assert r["history"]==[{"date":p.date,"price":p.price} for p in subset.itertuples()]
        assert r["unit"]==subset.unit.iloc[0]
        assert set(r["validation"])==set(MODELS)
        eligible={k:v["score"] for k,v in r["validation"].items() if v["status"]=="ok"}
        assert r["selected_model"]==min(eligible,key=eligible.get)
        for h,p in enumerate(r["forecast"],1):
            assert p["horizon"]==h
            assert pd.Period(p["date"],freq="M")==pd.Period(r["as_of"],freq="M")+h
            assert math.isfinite(p["price"]) and p["price"]>0
        for p in r["test"]["backtest"]:
            assert r["split"]["test_start"]<=p["date"]<=r["split"]["test_end"]
            assert pd.Period(p["date"],freq="M")==pd.Period(p["origin"],freq="M")+p["horizon"]
            assert p["actual"]==subset[subset.date==p["date"]+"-01"].price.iloc[0]
        for h in (1,3,6):
            assert r["test"]["metrics"][str(h)]["n"]==len([p for p in r["test"]["backtest"] if p["horizon"]==h])
            assert r["test"]["metrics"][str(h)]["n"]==r["baseline_test"]["metrics"][str(h)]["n"]

def test_gap_calendar_and_no_test_leakage():
    calendar=pd.period_range("2021-01",periods=60,freq="M")
    series=pd.Series(np.arange(60,dtype=float)+100,index=calendar)
    series.iloc[39]=np.nan
    before=evaluate("naive",series,36,48)
    modified=series.copy();modified.iloc[48:]=999999
    assert evaluate("naive",modified,36,48)==before
    assert not any(p["date"]==str(calendar[39]) for p in before["backtest"])
    assert np.all(forecast("naive",series.iloc[:36],6)==135)
    assert np.isnan(series.iloc[39])

def test_metrics_known_values():
    result=metrics([(100,90),(200,220)])
    assert result["n"]==2 and result["mae"]==15 and result["mape"]==10
    assert abs(result["rmse"]-math.sqrt(250))<.0001

def test_public_artifact_endpoint_and_private_routes():
    client=TestClient(app)
    response=client.get("/archive-forecasts")
    assert response.status_code==200
    assert response.json()==json.loads(ARTIFACT.read_text())
    assert client.post("/predict",json={}).status_code in (401,503)


def test_exports_are_deterministic(tmp_path):
    from app.monthly_forecasts import export_tables
    export_tables(json.loads(ARTIFACT.read_text()),tmp_path)
    for name in ("phase7_model_metrics.csv","phase7_monthly_estimates.csv"):
        assert (tmp_path/name).read_bytes()==(ARTIFACT.parent/name).read_bytes()
