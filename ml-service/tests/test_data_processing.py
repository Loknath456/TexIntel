import pytest
import pandas as pd

from app.data_processing import DatasetValidationError, infer_frequency, parse_price_csv


def test_infers_daily_frequency_without_numpy_timedelta_deprecation():
    frequency, next_date = infer_frequency(pd.Series(["2025-01-01", "2025-01-02"]))

    assert frequency == "daily"
    assert next_date == pd.Timestamp("2025-01-03", tz="UTC")


def test_sorts_and_deduplicates_identical_rows():
    frame = parse_price_csv("date,material,price,unit\n2025-01-02,cotton,11,kg\n2025-01-01,cotton,10,kg\n2025-01-02,cotton,11,kg\n")
    assert frame["price"].tolist() == [10, 11]
    assert frame["material"].tolist() == ["cotton", "cotton"]


@pytest.mark.parametrize("csv", [
    "date,material,price\nnot-a-date,cotton,10\n",
    "date,material,price\n2025-01-01,cotton,-1\n",
    "date,material,price\n2025-01-01,cotton,inf\n",
    "date,material,price\n2025-01-01,cotton,10\n2025-01-01,cotton,12\n",
])
def test_rejects_malformed_or_conflicting_input(csv):
    with pytest.raises(DatasetValidationError):
        parse_price_csv(csv)


def test_rejects_inconsistent_units():
    with pytest.raises(DatasetValidationError, match="consistent unit"):
        parse_price_csv("date,material,price,unit\n2025-01-01,cotton,10,kg\n2025-01-02,cotton,11,lb\n")
