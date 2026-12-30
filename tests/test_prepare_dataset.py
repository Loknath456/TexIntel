import sys
import csv
import tempfile
import unittest
from pathlib import Path
import shutil
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from prepare_dataset import normalize,write,report,ROOT,month_add
class DatasetTests(unittest.TestCase):
    def test_reproducible(self):
        with tempfile.TemporaryDirectory() as folder:
            out=Path(folder)/"data.csv"
            rows=normalize(ROOT/"data/source")
            write(rows,out)
            self.assertEqual(out.read_bytes(),(ROOT/"data/textile_historical_prices.csv").read_bytes())
            self.assertEqual(report(rows,out)["rows"],230)
    def test_expected_gap(self):
        rows=normalize(ROOT/"data/source")
        self.assertEqual(len([r for r in rows if r["material"]=="cotton-lint-s6"]),50)
        self.assertFalse(any(r["material"]=="cotton-lint-s6" and r["date"]=="2021-08-01" for r in rows))
    def test_reject_duplicate(self):
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/"source"
            shutil.copytree(ROOT/"data/source",target)
            f=target/"observations_by_month.csv"
            with f.open("a") as out: out.write("cotton-kapas-virudhunagar,des2022,2021-01,1\n")
            with self.assertRaises(ValueError):normalize(target)
    def test_month_rollover(self):self.assertEqual(month_add("2025-12",1),"2026-01-01")
    def test_reject_bad_price(self):
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/"source"
            shutil.copytree(ROOT/"data/source",target)
            f=target/"observations_by_month.csv"
            f.write_text(f.read_text().replace("5700 5700","0 5700",1))
            with self.assertRaises(ValueError):normalize(target)
if __name__=="__main__":unittest.main()
