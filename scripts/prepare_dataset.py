"""Normalize transcribed monthly public source tables; standard library only.
No imputation, interpolation, extrapolation, or exchange-rate conversion.
Run from any directory: python scripts/prepare_dataset.py
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
from datetime import date
from decimal import Decimal, InvalidOperation

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ["date","material","price","label","unit","market","variety","frequency","kind","source","source_url","source_reference","source_id"]
def read(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))
def month_add(month, offset):
    year, mon = map(int, month.split("-"))
    date(year, mon, 1)
    n = year * 12 + mon - 1 + offset
    return date(n // 12, n % 12 + 1, 1).isoformat()
def source_link(provenance, meta):
    pages={"des2022":(172,173),"des2023":(167,168),"des2024":(168,169),"des2025":(155,156)}
    if provenance["source_id"] in pages:
        page=pages[provenance["source_id"]][0 if meta["kind"]=="wholesale" and "kapas" in meta["material"] else 1]
        return provenance["url"]+"#page="+str(page)
    return provenance["url"]
def reference(provenance, meta):
    if provenance["source_id"].startswith("des"):
        return "Table 2.82, Virudhunagar LRA" if "kapas" in meta["material"] else "Table 2.83, "+meta["market"]
    return "Monthly average lint spot price, S-6; "+provenance["location"].strip()

def normalize(source_dir):
    sources = {r["source_id"]:r for r in read(source_dir/"sources.csv")}
    series = {r["material"]:r for r in read(source_dir/"series.csv")}
    rows, seen = [], set()
    for block in read(source_dir/"observations_by_month.csv"):
        meta, provenance = series[block["material"]], sources[block["source_id"]]
        if meta["unit"] not in ("INR/quintal","INR/candy","INR/kg") or meta["frequency"] != "monthly":
            raise ValueError("Unsupported unit or frequency")
        if not provenance["url"].startswith("https://") or not provenance["publisher"]:
            raise ValueError("Missing source attribution")
        for i, value in enumerate(block["prices"].split()):
            if value.upper() in {"NA","N/A","-"}:
                continue
            try: price = Decimal(value)
            except InvalidOperation as exc: raise ValueError(f"Invalid price {value}") from exc
            if not price.is_finite() or price <= 0: raise ValueError("Price must be finite and positive")
            day = month_add(block["start_month"],i)
            if not "2021-01-01" <= day <= "2026-12-01": raise ValueError("Observation outside target window")
            key = (meta["material"],day)
            if key in seen: raise ValueError(f"Duplicate observation: {key}")
            seen.add(key)
            rows.append(dict(date=day,price=format(price,"f"),**meta,source=provenance["publisher"],
                source_url=source_link(provenance,meta),source_reference=provenance["publication"]+"; "+reference(provenance,meta),source_id=block["source_id"]))
    return sorted(rows,key=lambda r:(r["material"],r["date"]))
def write(rows, output):
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS,lineterminator="\n");w.writeheader();w.writerows(rows)
def report(rows,output):
    summary={}
    for material in sorted({r["material"] for r in rows}):
        group=[r for r in rows if r["material"]==material]
        dates={r["date"] for r in group}
        missing=[month_add("2021-01",i) for i in range(72) if month_add("2021-01",i) not in dates]
        summary[material]={"count":len(group),"first":group[0]["date"],"last":group[-1]["date"],"unit":group[0]["unit"],"missing_target_months":missing}
    return {"rows":len(rows),"series":summary,"sha256":hashlib.sha256(output.read_bytes()).hexdigest(),"imputed":0}
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir",type=Path,default=ROOT/"data/source")
    parser.add_argument("--output",type=Path,default=ROOT/"data/textile_historical_prices.csv")
    parser.add_argument("--split",action="store_true",help="Also write the kapas and lint subsets beside the combined CSV")
    args=parser.parse_args()
    rows=normalize(args.source_dir)
    write(rows,args.output)
    if args.split:
        write([r for r in rows if "kapas" in r["material"]],args.output.parent/"cotton_kapas_virudhunagar.csv")
        write([r for r in rows if "lint" in r["material"]],args.output.parent/"cotton_lint_historical.csv")
    print(json.dumps(report(rows,args.output),indent=2))
if __name__=="__main__": main()
