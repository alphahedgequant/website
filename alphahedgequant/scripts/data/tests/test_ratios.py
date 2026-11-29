"""ratios.compute on synthetic documents (made-up numbers chosen so every ratio can be checked by hand)."""
import sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ratios as R  # noqa: E402

Q_ENDS = ["2026-09-30", "2026-06-30", "2026-03-31", "2025-12-31", "2025-09-30", "2025-06-30", "2025-03-31", "2024-12-31"]


def qdoc(**over):
    n = len(Q_ENDS)
    q = {"periods": [{"end": e, "label": f"Q{i}"} for i, e in enumerate(Q_ENDS)],
         "income": {"revenue": [30, 30, 20, 20, 25, 25, 25, 25],            # TTM 100, prior 100? -> see below
                    "net_income": [3, 3, 2, 2, 2, 2, 2, 2], "eps": [1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5],
                    "pbt": [4, 4, 3, 3, 3, 3, 3, 3], "interest": [1, 1, 1, 1, 1, 1, 1, 1],
                    "other_income": [1, 1, 0, 0, 0, 0, 0, 0], "depreciation": [2, 2, 2, 2, 2, 2, 2, 2]},
         "balance": {"equity": [100, None, None, None, 80, None, None, None],
                     "total_debt": [50, None, None, None, 30, None, None, None],
                     "cash": [10, None, None, None, 5, None, None, None],
                     "total_assets": [200, None, None, None, 160, None, None, None],
                     "current_assets": [60, None, None, None, None, None, None, None],
                     "current_liabilities": [40, None, None, None, None, None, None, None]}}
    a = {"periods": [{"end": "2026-03-31", "label": "FY2026"}, {"end": "2025-03-31", "label": "FY2025"},
                     {"end": "2024-03-31", "label": "FY2024"}, {"end": "2023-03-31", "label": "FY2023"}],
         "income": {"revenue": [95, 100, 80, 50], "net_income": [9, 8, 6, 4]},
         "cashflow": {"cfo": [12, 10, None, None], "capex": [-4, 3, None, None]}}
    d = {"quarterly": q, "annual": a}
    d.update(over)
    return d


class RatioTests(unittest.TestCase):
    def test_ttm_growth_margins_returns(self):
        r = R.compute(qdoc(), shares=[("2026-09-30", 10.0), ("2025-09-30", 9.0)])
        self.assertEqual(r["ttmBasis"], "4Q")
        self.assertEqual(r["revenueTTM"], 100)          # 30+30+20+20
        self.assertEqual(r["netProfitTTM"], 10)         # 3+3+2+2
        self.assertEqual(r["epsTTM"], 4)
        self.assertEqual(r["revenueGrowthTTMPct"], 0.0)  # prior four quarters 25*4 = 100
        self.assertEqual(r["netProfitGrowthTTMPct"], 25.0)  # 10 vs 8
        self.assertEqual(r["epsGrowthTTMPct"], 100.0)    # 4 vs 2
        self.assertEqual(r["revenueQYoYPct"], 20.0)      # 30 vs 25 (Sep-26 vs Sep-25)
        self.assertEqual(r["netProfitQYoYPct"], 50.0)    # 3 vs 2
        self.assertEqual(r["ebitTTM"], 18)               # pbt 14 + interest 4
        self.assertEqual(r["ebitdaTTM"], 26)             # + depreciation 8
        self.assertEqual(r["operatingMarginPct"], 16.0)  # (18 - other income 2) / 100
        self.assertEqual(r["netMarginPct"], 10.0)
        self.assertEqual(r["roePct"], 11.11)             # 10 / avg(100, 80)
        self.assertEqual(r["roaPct"], 5.56)              # 10 / avg(200, 160)
        self.assertEqual(r["rocePct"], 13.85)            # 18 / avg(150, 110) = 18 / 130
        self.assertEqual(r["debtEquity"], 0.5)
        self.assertEqual(r["currentRatio"], 1.5)
        self.assertEqual(r["interestCoverage"], 4.5)     # 18 / 4
        self.assertEqual(r["netDebt"], 40)
        self.assertEqual(r["revenueCagr3yPct"], 23.86)   # (95/50)^(1/3) - 1
        self.assertEqual(r["cfo"], 12); self.assertEqual(r["capex"], 4); self.assertEqual(r["fcf"], 8)
        self.assertEqual(r["cfoToNetProfit"], 1.33)      # 12 / 9
        self.assertEqual(r["sharesCrore"], 10.0); self.assertEqual(r["bookValuePerShare"], 10.0)
        self.assertEqual(r["ttmLabel"], "TTM to Q0")

    def test_fy_fallback_and_missing_inputs(self):
        d = qdoc()
        d["quarterly"]["periods"] = d["quarterly"]["periods"][:2]       # not four consecutive quarters
        for st in ("income", "balance"):
            d["quarterly"][st] = {k: v[:2] for k, v in d["quarterly"][st].items()}
        r = R.compute(d)
        self.assertEqual(r["ttmBasis"], "FY")
        self.assertEqual(r["revenueTTM"], 95)
        self.assertEqual(r["revenueGrowthTTMPct"], -5.0)   # 95 vs 100
        self.assertNotIn("ebitTTM", r)                    # FY doc has no pbt/interest -> no EBIT, ROCE, cover
        self.assertNotIn("rocePct", r); self.assertNotIn("interestCoverage", r)
        self.assertNotIn("sharesCrore", r)

    def test_growth_from_non_positive_base_is_blank(self):
        d = qdoc()
        d["quarterly"]["income"]["net_income"] = [3, 3, 2, 2, -2, -2, 1, 1]
        self.assertNotIn("netProfitGrowthTTMPct", R.compute(d))

    def test_bank_skips_non_applicable_ratios(self):
        d = qdoc()
        d["quarterly"]["other"] = {"Provisions and contingencies (bank)": [1] * len(Q_ENDS)}
        r = R.compute(d)
        self.assertTrue(r["isBank"])
        for k in ("debtEquity", "currentRatio", "rocePct", "operatingMarginPct", "interestCoverage", "ebitdaMarginPct"):
            self.assertNotIn(k, r)
        self.assertIn("roePct", r)


if __name__ == "__main__":
    unittest.main()
