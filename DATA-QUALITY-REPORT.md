# Historical cotton data — quality report

| Series | Observations | First month | Last month | Original unit |
|---|---:|---|---|---|
| Kapas, Virudhunagar LRA | 60 | Jan 2021 | Dec 2025 | INR/quintal |
| Lint, Kanpur | 60 | Jan 2021 | Dec 2025 | INR/quintal |
| Lint, Nandyal NH 44 | 60 | Jan 2021 | Dec 2025 | INR/quintal |
| Lint, S-6 domestic spot | 50 | Jan 2021 | May 2026 | INR/candy |
| Total | 230 | Jan 2021 | May 2026 | Separate units |

All 230 observations have positive finite prices, valid month labels, distinct series/date keys, and per-row official publisher/source references. No missing prices were imputed, forward filled, extrapolated or randomized. The 72-month target window (Jan 2021–Dec 2026) has 12 unavailable months for each DES series and 22 unavailable months for CCI S-6. These include months after its last sourced observation. Within the S-6 first-to-last range, 15 months are absent. All missing target months are enumerated in `data/quality-summary.json`. CSV is deterministic and the summary includes its SHA-256.

## Scope
Official PDF table values were manually transcribed; validation is structural and selected anchors were cross-checked against the source tables. This is not independent verification of every original market transaction. The data are monthly averages/quotations, not daily records. Values from differing units/markets are never averaged together. 2022 DES source edition values may differ from the earlier report; latest selected edition is used. No unsupported units or date frequency are inferred for the new data. Legacy uploads without unit metadata retain existing visual conventions, not independently verified provenance.

## Regenerate
From the project directory:
```sh
python scripts/prepare_dataset.py --split
python -m unittest discover -s tests -p "test_prepare_dataset.py"
node --test tests/dataset-validation.test.mjs tests/phase6-data.test.mjs
```
Python requires no external dependencies for normalization. For new monthly source blocks, add a source-register row, series metadata, and a contiguous sequence of reported values (NA for missing). The script rejects duplicates, nonpositive prices and out-of-window dates. Extend the configured target period deliberately for later years. Use exact source references, not invented values.

The underlying monthly datasets are suitable for exploratory trend analysis and a limited monthly forecasting experiment. 50–60 observations per series do not establish robust model accuracy and are insufficient for daily price predictions; Phase 7 must handle frequency and gaps explicitly.
