# TexIntel ML service

FastAPI forecasting service for price observations with required columns `date`, `material`, and `price`. Optional columns are `unit`, `region`, and `source`. Prices must be finite and positive; dates must parse; materials use one consistent unit. Identical `(material, date, price)` rows are deduplicated. Conflicting prices for one material/date, missing required values, and mixed units are rejected. No missing prices are interpolated.

Legacy private model endpoint forecast target: the next observed row for each material. Calendar horizons are intentionally omitted until daily/weekly frequency and sufficient history can be established. Features use the five prior prices, a prior-three-observation mean and standard deviation, and the prior one-step change. No future values enter features.

For each material, data is sorted by date and split chronologically into 60% training, 20% validation, and 20% test after lag creation. The naïve last-observation, linear regression, and random forest models are compared on validation MAE. The selected model is refit on training plus validation and evaluated once on the held-out test period. Results include MAE, RMSE, MASE against the training-history naïve scale, MAPE for positive prices, and the baseline comparison. At least 20 observations per material are required. Pipeline/model and training metadata are persisted together with joblib. Model files are trusted local artifacts; do not load artifacts from untrusted sources.

Training provenance defaults to `demo`. Set `provenance` to `real` only when the uploader has verified the data source; the service does not independently verify market authenticity.

## Windows PowerShell

```powershell
cd ml-service
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:ML_API_TOKEN = "replace-with-a-long-random-secret"
$env:CORS_ORIGINS = "https://your-frontend.example"
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

## Linux/macOS

```bash
cd ml-service
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
export ML_API_TOKEN="replace-with-a-long-random-secret"
export CORS_ORIGINS="https://your-frontend.example"
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Set `ML_API_URL` and the same `ML_API_TOKEN` as Supabase Edge Function secrets. A future private model client may call the authenticated `ml-api` Edge Function and must never contain the service token. Service endpoints: `/health`, `/train`, `/predict`, `/models`, and `/model-metrics`; interactive API docs are at `/docs`. Model artifacts are stored under `MODEL_DIR` (default `data/models`), so production deployments need a persistent volume or durable model artifact storage. Configure CORS to the actual frontend origin when direct browser access is used; the recommended Edge Function proxy does not require browser-to-ML CORS.

Run tests from this directory with `python -m pytest`.

## Phase 7 — monthly archive service

The new separate monthly pipeline uses six fixed candidates and expanding calendar-month validation/holdout, including state-space treatment of missing months. The original token-protected private endpoints remain unchanged. The public `GET /archive-forecasts` endpoint returns only the bundled evaluated public archive artifact, never uploaded/private data. No private upload is sent to Python by the Forecasts page.

### Optional local API (Windows PowerShell, from project root)

Terminal 1:

```powershell
cd ml-service
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:CORS_ORIGINS = "http://localhost:8080,http://127.0.0.1:8080"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use actual Vite origin if its port differs. Terminal 2 (project root):

```powershell
$env:VITE_FORECAST_API_URL = "http://127.0.0.1:8000"
npm run dev
```

Forecasts displays Python API status if the response exactly matches the release artifact. Unavailable or mismatched API responses fall back to the evaluated bundled snapshot, not random forecasts. API URL is not a secret; do not add a service-role key or private API token to Vite variables.

### Reproduce training

From ml-service after installing dependencies:

```powershell
python -m app.monthly_forecasts --export-csv
python -m pytest -q
```

Retraining writes data/monthly_forecasts.json in the project root. The script accepts --input and --output for separate experiments. Do not overwrite the official archive with private data: this artifact is public and bundled into the frontend. Rebuild the frontend after regenerating the release artifact. Forecasts are historical-origin predictions; results are not current quotations. No calibrated intervals are asserted because the available sample sizes are too small.
