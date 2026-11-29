"""Tests for prepare_nse_xbrl.py on synthetic filings (made-up numbers, not market data)."""
import sys, tempfile, unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import prepare_nse_xbrl as P  # noqa: E402


def row(sym, end, basis="consolidated", relating=None, fy=False, **vals):
    r = {"symbol": sym, "basis": basis, "period_end": pd.Timestamp(end), "relating_to": relating, "is_fy_filing": fy,
         "parsed": True, "period": "Annual" if relating == "Annual" else "Quarterly"}
    for c in list(P.INCOME) + list(P.PER_SHARE) + list(P.BALANCE) + list(P.CASHFLOW):
        r[c] = None; r["ytd_" + c] = None
    r.update(vals)
    return r


def frame(rows):
    return pd.DataFrame(rows)


class PrepareTests(unittest.TestCase):
    def run_prepare(self, rows):
        with tempfile.TemporaryDirectory() as t:
            f = Path(t) / "f.parquet"; frame(rows).to_parquet(f)
            report = {}
            out, _ = P.prepare_fundamentals(f, None, report)
        return out, report["fundamentals"]

    def test_quarters_fy_ytd_and_summed_year(self):
        rows = [
            # FY2024 (no full-year figures in source): four quarters -> summed, with a note; EPS not summed
            row("AAA", "2023-06-30", revenue=10, net_profit=1, eps_basic=0.5),
            row("AAA", "2023-09-30", revenue=11, net_profit=1, eps_basic=0.5, total_assets=100),
            row("AAA", "2023-12-31", revenue=12, net_profit=2, eps_basic=0.6),
            row("AAA", "2024-03-31", revenue=13, net_profit=2, eps_basic=0.7, total_assets=110, cfo=9, capex=2),
            # FY2025 filed with full-year columns
            row("AAA", "2024-06-30", revenue=14, net_profit=2),
            row("AAA", "2024-09-30", revenue=15, net_profit=2),
            row("AAA", "2024-12-31", revenue=16, net_profit=3),
            row("AAA", "2025-03-31", fy=True, revenue=17, ytd_revenue=62, net_profit=3, ytd_net_profit=10, ytd_eps_basic=5.0,
                total_assets=130, cfo=12, capex=3),
        ]
        out, rep = self.run_prepare(rows)
        a = out[out.period_type == "annual"]
        def val(end, label): return a[(a.period_end == end) & (a.line_item == label)]["value"].tolist()
        self.assertEqual(val("2025-03-31", "Revenue from operations"), [62.0])          # reported full year
        self.assertEqual(val("2025-03-31", "Basic EPS"), [5.0])
        self.assertEqual(val("2024-03-31", "Revenue from operations"), [46.0])          # 10+11+12+13
        self.assertEqual(val("2024-03-31", "Basic EPS"), [])                            # never summed
        self.assertEqual(val("2024-03-31", "Cash flow from operating activities"), [9.0])
        self.assertTrue(a[a.period_end == "2024-03-31"]["note"].eq(P.NOTE_SUMMED).all())
        self.assertTrue(a[a.period_end == "2025-03-31"]["note"].isna().all())
        q = out[out.period_type == "quarterly"]
        self.assertEqual(q[(q.period_end == "2025-03-31") & (q.line_item == "Revenue from operations")]["value"].tolist(), [17.0])
        self.assertEqual(q[q.line_item == "Cash flow from operating activities"].shape[0], 0)  # cash flow is annual only
        self.assertEqual(rep["annual_income_summed_from_quarters"], {"AAA": ["2024-03-31"]})

    def test_annual_only_filing_ignores_zero_quarter_columns(self):
        out, _ = self.run_prepare([row("BBB", "2019-03-31", relating="Annual", revenue=0.0, ytd_revenue=480.0)])
        self.assertEqual(out[out.period_type == "quarterly"].shape[0], 0)
        a = out[(out.period_type == "annual") & (out.line_item == "Revenue from operations")]
        self.assertEqual(a["value"].tolist(), [480.0])

    def test_one_basis_per_company(self):
        rows = [row("CCC", "2025-03-31", basis="standalone", revenue=5),
                row("CCC", "2025-03-31", basis="consolidated", revenue=7),
                row("CCC", "2024-12-31", basis="standalone", revenue=4)]
        out, rep = self.run_prepare(rows)
        self.assertEqual(set(out["basis"]), {"consolidated"})
        self.assertEqual(rep["basis_chosen_where_both_exist"], {"CCC": "consolidated"})

    def test_year_end_change_is_flagged_and_never_summed(self):
        rows = [row("DDD", "2023-12-31", fy=True, revenue=5, ytd_revenue=20)]
        rows += [row("DDD", e, revenue=6) for e in ("2024-03-31", "2024-06-30", "2024-09-30", "2024-12-31")]
        rows += [row("DDD", "2025-03-31", fy=True, revenue=7, ytd_revenue=31)]
        out, rep = self.run_prepare(rows)
        a = out[(out.period_type == "annual") & (out.line_item == "Revenue from operations")]
        self.assertEqual(sorted(a["period_end"]), ["2023-12-31", "2025-03-31"])  # no invented Mar-2024 or Dec-2024 year
        note = a[a.period_end == "2025-03-31"]["note"].iloc[0]
        self.assertIn("changed from Dec to Mar", note)
        self.assertIn("may not cover 12 months", note)
        self.assertEqual(set(out["fy_end_month"]), {3})
        self.assertTrue(rep["non_march_year_end"]["DDD"]["changed_year_end"])

    def test_end_to_end_with_builder(self):
        import json
        import ahq_build as B
        rows = [row("EEE", e, revenue=r, net_profit=1) for e, r in
                (("2023-06-30", 1), ("2023-09-30", 2), ("2023-12-31", 3), ("2024-03-31", 4))]
        rows.append(row("EEE", "2025-03-31", fy=True, revenue=5, ytd_revenue=18, ytd_net_profit=4))
        rows += [row("FFF", "2023-12-31", fy=True, ytd_revenue=50), row("FFF", "2024-12-31", fy=True, ytd_revenue=60)]
        with tempfile.TemporaryDirectory() as t:
            t = Path(t); src = t / "f.parquet"; frame(rows).to_parquet(src)
            out, _ = P.prepare_fundamentals(src, None, {})
            (t / "in" / "fundamentals").mkdir(parents=True); out.to_parquet(t / "in" / "fundamentals" / "long.parquet")
            B.REPORT.update({"errors": [], "warnings": [], "files": [], "unmapped_labels": {}})
            self.assertEqual(B.main(["--in", str(t / "in"), "--out", str(t / "out"), "--source", "test"]), 0)
            e = json.load(open(t / "out" / "fundamentals" / "EEE.json"))
            f = json.load(open(t / "out" / "fundamentals" / "FFF.json"))
        self.assertEqual(e["basis"], "consolidated")
        self.assertEqual([p["label"] for p in e["annual"]["periods"]], ["FY2025", "FY2024"])
        self.assertEqual(e["annual"]["periods"][1]["notes"], [P.NOTE_SUMMED])
        self.assertNotIn("notes", e["annual"]["periods"][0])
        self.assertEqual(e["annual"]["income"]["revenue"], [18.0, 10.0])
        self.assertEqual(f["fyEndMonth"], 12)                     # December year end kept per company
        self.assertEqual([p["label"] for p in f["annual"]["periods"]], ["FY2024", "FY2023"])


if __name__ == "__main__":
    unittest.main()
