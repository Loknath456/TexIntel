from typing import Literal

from pydantic import BaseModel, Field


class TrainRequest(BaseModel):
    dataset_id: str = Field(min_length=1, max_length=200)
    csv_content: str = Field(min_length=1, max_length=5_000_000)
    provenance: Literal["demo", "real"] = "demo"


class PredictRequest(BaseModel):
    material: str | None = Field(default=None, min_length=1, max_length=200)
    dataset_id: str | None = Field(default=None, min_length=1, max_length=200)


class Forecast(BaseModel):
    material: str
    forecast_date: str | None
    predicted_price: float
    unit: str | None
    model_name: str
    model_version: str
    training_dataset_id: str
    training_observations: int
    forecast_horizon: int = 1
    frequency: str
    metrics: dict[str, float | int | None]
    baseline_metrics: dict[str, float | int | None]
    provenance: Literal["demo", "real"]
    is_demo: bool


class TrainResponse(BaseModel):
    dataset_id: str
    model_version: str
    trained_materials: list[str]
    provenance: Literal["demo", "real"]
    forecasts: list[Forecast]
