# TexIntel Phase 6 — source register

Collected 23 December 2026 from official published tables as exposed by web document retrieval. Numeric observations were transcribed from the displayed tables into the compact, auditable source columns in `data/source/observations_by_month.csv`. The original PDFs are linked below (not included in the ZIP). Values are factual published observations; this is not an official bulk download, a live data feed, or an independently audited data service.

## Directorate of Economics and Statistics, Ministry of Agriculture, Government of India
Use the indicated calendar year from each report (newer overlapping publication for 2022, 2023, 2024); no averaging across reports. Table 2.82, column 13: Virudhunagar, Tamil Nadu, LRA kapas (seed cotton); Table 2.83, columns 2 and 3: Kanpur, Uttar Pradesh (variety unspecified), and Nandyal, Andhra Pradesh (NH 44 lint cotton). All prices in INR per quintal. Each series is separate.

| Calendar year | Publication | Table links |
|---|---|---|
| 2021 | Agricultural Prices in India 2022 | [Kapas](https://desagri.gov.in/wp-content/uploads/2022/05/Agricultural-Prices-in-India-2022-1.pdf#page=172), [Lint](https://desagri.gov.in/wp-content/uploads/2022/05/Agricultural-Prices-in-India-2022-1.pdf#page=173) |
| 2022 | Agricultural Prices in India 2023 | [Kapas](https://desagri.gov.in/wp-content/uploads/2024/05/Agricultural-Prices-in-India-2023.pdf#page=167), [Lint](https://desagri.gov.in/wp-content/uploads/2024/05/Agricultural-Prices-in-India-2023.pdf#page=168) |
| 2023 | Agricultural Prices in India 2024 | [Kapas](https://desagri.gov.in/wp-content/uploads/2025/06/Agricultural-Prices-in-India-2024.pdf#page=168), [Lint](https://desagri.gov.in/wp-content/uploads/2025/06/Agricultural-Prices-in-India-2024.pdf#page=169) |
| 2024–2025 | Agricultural Prices in India 2025 | [Kapas](https://www.desagri.gov.in/wp-content/uploads/2026/07/Agricultural-Prices-in-India-2025-PDF.pdf#page=155), [Lint](https://www.desagri.gov.in/wp-content/uploads/2026/07/Agricultural-Prices-in-India-2025-PDF.pdf#page=156) |

## Cotton Corporation of India (CCI), Ministry of Textiles undertaking
CCI publishes monthly spot lint prices with Cotton Association of India, Mumbai as the data source. Only the S-6 column is transcribed; this is an Indian domestic spot series, **not** the Virudhunagar, Kanpur or Nandyal wholesale series and not a seed cotton price. Preserve INR per candy as reported; no assumed conversion rate.

| Report | Observed months included | Source |
|---|---|---|
| 51st, 2020–21 | Jan–Jul 2021 | [p22](https://cotcorp.org.in/Writereaddata/Downloads/CCI%20ANNUAL%20REPORT%202020-21.pdf#page=24) |
| 52nd, 2021–22 | Oct 2021–Jun 2022 | [p23](https://cotcorp.org.in/storage/Annualreports/Annualreports_1765955566_Annualreports_687e06f359d3c.pdf#page=25) |
| 53rd, 2022–23 | Oct 2022–Jun 2023 | [p21](https://cotcorp.org.in/storage/Annualreports/Annualreports_1765955625_Annualreports_687e069aae9b7.pdf#page=23) |
| 54th, 2023–24 | Oct 2023–Jun 2024 | [p24](https://cotcorp.org.in/storage/Annualreports/Annualreports_1765955719_Annualreports_687e0599ca0a9.pdf#page=26) |
| 55th, 2024–25 | Oct 2024–May 2025 | [p19](https://cotcorp.org.in/storage/Annualreports/Annualreports_1767863419_CCI_ANNUAL_REPORT_2024-25.pdf#page=21) |
| 56th, 2025–26 | Oct 2025–May 2026 | [p22](https://cotcorp.org.in/storage/Annualreports/Annualreports_1793341938_CCI_56TH_ANNUAL_REPORT_2025-26.pdf#page=24) |

Latest source table snapshot ends May 2026. Some last reporting months may be partial (e.g. the 2023–24 report table states a position as of 25 June 2024). Preserve as published; do not imply a full-month or closing price. Months with no comparable source row were omitted. No 2026 DES wholesale observations were verified in the selected annual reports. Later CCI current-scenario figures were not incorporated because the selected page's table lacks an explicit price unit.

## Data dictionary
- date: ISO YYYY-MM-01 month label, not a daily trade date.
- material: stable series ID including market or variety; unique (material,date).
- price: published positive INR price in that series' unit, no imputation.
- label, unit, market, variety, frequency, kind: measurement/series metadata.
- source, source_url, source_reference, source_id: publisher and exact report/table reference for every row.
- A separate series ID is mandatory for another market, unit, variety or frequency; do not combine incompatible prices.
- New forecasts, yarn, fabric, silk and polyester prices are not supplied. Obtain reliable comparable source exports before extending coverage.
