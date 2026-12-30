import pandas as pd

from app.features import latest_features, make_supervised


def test_features_only_use_observations_before_target():
    features, targets = make_supervised(pd.Series([1, 2, 3, 4, 5, 999]))
    assert targets.iloc[0] == 999
    assert features.iloc[0]["lag_1"] == 5
    assert features.iloc[0]["mean_3"] == 4


def test_latest_feature_shape():
    row = latest_features([1, 2, 3, 4, 5])
    assert row.iloc[0]["lag_1"] == 5
    assert row.iloc[0]["lag_5"] == 1
