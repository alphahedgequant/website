"""Tests for the AHQ data builder. Fixtures are synthetic and exist only for these tests."""
import json, sys, tempfile, unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ahq_build  # noqa: E402
from line_items import match  # noqa: E402


def make_raw(root: Path):
    f = root / "fundamentals"; f.mkdir(parents=True)
    # Wide workbook (screener-style): periods across, line items down; one sheet per statement.
    with pd.ExcelWriter(f / "TESTCO_financials.xlsx") as xw:
        pd.DataFrame([["Narration", "Mar 2024", "Mar 2025", "Mar 2026"],
                      ["Sales +", 1000, 1200, 1500],
                      ["Cost of materials consumed", 600, 700, 800],
                      ["Gross Profit", 400, 500, 700],
                      ["Finance Costs", 10, 12, 15],
                      ["Profit before tax", 200, 260, 340],
                      ["Net Profit +", 150, 195, 255],
                      ["EPS in Rs", 15.0, 19.5, 25.5],
                      ["Some company-specific item", 1, 2, 3]]).to_excel(xw, sheet_name="Profit & Loss", header=False, index=False)
        pd.DataFrame([["", "Jun 2025", "Sep 2025"], ["Revenue from operations", 360, 380], ["Net profit", 60, 64]]).to_excel(xw, sheet_name="Quarters", header=False, index=False)
        pd.DataFrame([["Item", "Mar 2025", "Mar 2026"], ["Total Assets", 2000, 2400], ["Total Liabilities", 900, 1000],
                      ["Total Equity", 1100, 1300], ["Borrowings", 300, 280], ["Cash and cash equivalents", 150, 210]]).to_excel(xw, sheet_name="Balance Sheet", header=False, index=False)
    # Long format CSV with a broken identity, to prove we warn and never "fix".
    pd.DataFrame([
        {"symbol": "LONGCO.NS", "period_end": "2026-03-31", "period_type": "annual", "line_item": "Revenue", "value": "2,000"},
        {"symbol": "LONGCO.NS", "period_end": "2026-03-31", "period_type": "annual", "line_item": "Cost of revenue", "value": "1,100"},
        {"symbol": "LONGCO.NS", "period_end": "2026-03-31", "period_type": "annual", "line_item": "Gross profit", "value": "800"},
        {"symbol": "LONGCO.NS", "period_end": "2026-03-31", "period_type": "annual", "line_item": "Net income", "value": "(50)"},
    ]).to_csv(f / "long.csv", index=False)
    d = root / "prices" / "daily"; d.mkdir(parents=True)
    pd.DataFrame({"Date": ["2026-11-25", "2026-11-26", "2026-11-26", "2026-11-27"], "Open": [10, 11, 11, 12], "High": [11, 12, 12, 11],
                  "Low": [9, 10, 10, 11.5], "Close": [10.5, 11.5, 11.5, 12.5], "Volume": [100, 200, 200, 300]}).to_csv(d / "TESTCO.csv", index=False)
    i = root / "prices" / "intraday"; i.mkdir(parents=True)
    pd.DataFrame({"symbol": ["TESTCO"] * 3, "datetime": ["2026-10-31 15:25", "2026-11-02 09:15", "2026-11-02 09:20"],
                  "open": [1, 2, 3], "high": [1, 2, 3], "low": [1, 2, 3], "close": [1, 2, 3], "volume": [5, 6, 7]}).to_csv(i / "bars.csv", index=False)


class BuildTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(); root = Path(cls.tmp.name)
        make_raw(root / "raw")
        ahq_build.REPORT.update({"errors": [], "warnings": [], "files": [], "unmapped_labels": {}})
        cls.code = ahq_build.main(["--in", str(root / "raw"), "--out", str(root / "out"), "--source", "Unit-test fixture"])
        cls.out = root / "out"

    @classmethod
    def tearDownClass(cls): cls.tmp.cleanup()

    def j(self, p): return json.loads((self.out / p).read_text())

    def test_alias_matching(self):
        for label, code in [("Sales +", "revenue"), ("Revenue from operations (net)", "revenue"), ("Net Profit +", "net_income"),
                            ("Finance Costs", "interest"), ("Total Equity", "equity"), ("EPS in Rs", "eps"), ("Borrowings", "total_debt"),
                            ("Profit after tax", "net_income"), ("Depreciation & Amortisation", "depreciation")]:
            self.assertEqual(match(label), code, label)
        self.assertIsNone(match("Some company-specific item"))

    def test_wide_workbook(self):
        d = self.j("fundamentals/TESTCO.json")
        self.assertEqual(d["source"], "Unit-test fixture"); self.assertEqual(d["unit"], "crore")
        a = d["annual"]
        self.assertEqual([p["label"] for p in a["periods"]], ["FY2026", "FY2025", "FY2024"])
        self.assertEqual(a["income"]["revenue"], [1500, 1200, 1000])
        self.assertEqual(a["income"]["net_income"], [255, 195, 150])
        self.assertEqual(a["balance"]["equity"], [1300, 1100, None])        # balance sheet only has 2 years
        self.assertEqual(a["other"]["Some company-specific item"], [3, 2, 1])  # unmapped kept, not dropped
        q = d["quarterly"]
        self.assertEqual([p["label"] for p in q["periods"]], ["Q2 FY26", "Q1 FY26"])
        self.assertEqual(q["income"]["revenue"], [380, 360])

    def test_long_csv_values_kept_and_identity_warned(self):
        d = self.j("fundamentals/LONGCO.json")                               # .NS suffix stripped
        self.assertEqual(d["annual"]["income"]["revenue"], [2000])            # "2,000" parsed
        self.assertEqual(d["annual"]["income"]["net_income"], [-50])          # "(50)" = negative
        self.assertEqual(d["annual"]["income"]["gross_profit"], [800])        # never "corrected"
        rep = self.j("report.json")
        self.assertTrue(any("gross profit" in w["msg"] and w.get("symbol") == "LONGCO" for w in rep["warnings"]))

    def test_daily_prices(self):
        d = self.j("prices/daily/TESTCO.json")
        self.assertEqual(d["t"], ["2026-11-25", "2026-11-26", "2026-11-27"])  # duplicate date removed
        self.assertEqual(d["c"], [10.5, 11.5, 12.5])
        rep = self.j("report.json")
        self.assertTrue(any("duplicate dates" in w["msg"] for w in rep["warnings"]))
        self.assertTrue(any("OHLC sanity" in w["msg"] for w in rep["warnings"]))  # high 11 < close 12.5 on 27th

    def test_intraday_months_in_ist(self):
        import pyarrow.parquet as pq
        idx = self.j("intraday/TESTCO/index.json")
        self.assertEqual([m["month"] for m in idx["months"]], ["2026-10", "2026-11"])
        t = pq.read_table(self.out / "intraday/TESTCO/2026-11.parquet").to_pydict()
        # 09:15 IST = 03:45 UTC
        self.assertEqual(pd.Timestamp(t["ts"][0], unit="ms", tz="UTC").strftime("%H:%M"), "03:45")
        self.assertEqual(t["close"], [2.0, 3.0])

    def test_manifest_and_screener(self):
        m = self.j("manifest.json")
        self.assertEqual(set(m["symbols"]), {"TESTCO", "LONGCO"})
        self.assertEqual(m["symbols"]["TESTCO"]["fundamentals"]["annual"], {"periods": 3, "first": "FY2024", "last": "FY2026"})
        self.assertEqual(m["symbols"]["TESTCO"]["daily"]["bars"], 3)
        s = self.j("screener/fundamentals-latest.json")
        row = next(r for r in s["rows"] if r["symbol"] == "TESTCO")
        self.assertEqual((row["period"], row["revenue"], row["equity"]), ("FY2026", 1500, 1300))
        self.assertEqual(self.code, 0)


if __name__ == "__main__":
    unittest.main()
