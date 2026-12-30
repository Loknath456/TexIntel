from io import StringIO

import numpy as np
import pandas as pd

MAX_ROWS = 50_000
REQUIRED_COLUMNS = {"date", "material", "price"}
OPTIONAL_COLUMNS = {"unit", "region", "source"}


class DatasetValidationError(ValueError):
    pass


def parse_price_csv(content: str) -> pd.DataFrame:
    if not content.strip():
        raise DatasetValidationError("CSV is empty")
    try:
        frame = pd.read_csv(StringIO(content), skipinitialspace=True)
    except Exception as exc:
        raise DatasetValidationError(f"Could not parse CSV: {exc}") from exc
    frame.columns = [str(column).strip().lower() for column in frame.columns]
    missing = REQUIRED_COLUMNS - set(frame.columns)
    if missing:
        raise DatasetValidationError(f"Missing required columns: {', '.join(sorted(missing))}")
    if len(frame) > MAX_ROWS:
        raise DatasetValidationError(f"CSV exceeds the {MAX_ROWS} row limit")
    frame = frame[list(REQUIRED_COLUMNS | (OPTIONAL_COLUMNS & set(frame.columns)))].copy()
    if frame[list(REQUIRED_COLUMNS)].isna().any().any():
        raise DatasetValidationError("date, material, and price cannot be missing")
    frame["date"] = pd.to_datetime(frame["date"], errors="coerce", utc=True)
    if frame["date"].isna().any():
        raise DatasetValidationError("Every date must be parseable")
    frame["material"] = frame["material"].astype(str).str.strip()
    if frame["material"].eq("").any():
        raise DatasetValidationError("Material identifiers cannot be empty")
    frame["material"] = frame["material"].str.casefold()
    frame["price"] = pd.to_numeric(frame["price"], errors="coerce")
    prices = frame["price"].to_numpy(dtype=float)
    if not np.isfinite(prices).all() or (prices <= 0).any():
        raise DatasetValidationError("Prices must be finite positive numbers")
    for column in OPTIONAL_COLUMNS & set(frame.columns):
        frame[column] = frame[column].fillna("").astype(str).str.strip()
    if "unit" in frame.columns:
        units_per_material = frame.groupby("material")["unit"].nunique()
        if (units_per_material > 1).any():
            raise DatasetValidationError("Each material must use one consistent unit")
    duplicate_key = ["date", "material"]
    duplicated = frame[frame.duplicated(duplicate_key, keep=False)]
    if not duplicated.empty and (duplicated.groupby(duplicate_key)["price"].nunique() > 1).any():
        raise DatasetValidationError("Conflicting prices exist for the same material and date")
    frame = frame.drop_duplicates(duplicate_key, keep="last")
    return frame.sort_values(["material", "date"]).reset_index(drop=True)


def infer_frequency(dates: pd.Series) -> tuple[str, pd.Timestamp | None]:
    ordered = pd.Series(pd.to_datetime(dates, utc=True).sort_values().unique())
    if len(ordered) < 2:
        return "irregular", None
    deltas = ordered.diff().dropna()
    if not deltas.eq(deltas.iloc[0]).all():
        return "irregular", None
    delta = deltas.iloc[0]
    next_date = ordered.iloc[-1] + delta
    if delta == pd.Timedelta(1, unit="D"):
        frequency = "daily"
    elif delta == pd.Timedelta(7, unit="D"):
        frequency = "weekly"
    elif delta.days in (28, 29, 30, 31):
        frequency = "monthly-observation"
    else:
        frequency = f"every-{delta}"
    return frequency, next_date
