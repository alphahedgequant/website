"""Key ratios from an ahq.fundamentals.v1 document (reported figures only; nothing is estimated).

A ratio is None whenever any input is missing or the definition does not apply (e.g. growth from a
non-positive base, ROCE / current ratio / operating margin for banks). Methods (shown on the site):

  TTM            sum of the latest four consecutive quarters; if unavailable, the latest financial year (ttmBasis = "FY")
  Growth (TTM)   TTM vs the four quarters before it (or FY vs prior FY when TTM is FY-based)
  Quarter YoY    latest quarter vs the same quarter a year earlier
  3y CAGR        latest FY vs the FY three years earlier
  EBIT           profit before tax + finance costs
  Operating      profit before tax + finance costs - other income
  EBITDA         EBIT + depreciation
  ROE            TTM net profit / average equity (latest balance sheet and the one ~12 months earlier; latest alone if none)
  ROCE           TTM EBIT / average (equity + total borrowings)
  ROA            TTM net profit / average total assets
  Debt/Equity    total borrowings / equity (latest balance sheet)
  Interest cover TTM EBIT / TTM finance costs
  FCF            operating cash flow - capital expenditure (latest FY)
  Shares         paid-up equity capital / face value (latest filing that reports both), in crore
"""
from __future__ import annotations

import datetime as dt
import math

BANK_HINTS = ("(bank)", "provisions and contingencies")


def _d(s): return dt.date.fromisoformat(str(s)[:10])


def _months(a: dt.date, b: dt.date) -> int: return (a.year - b.year) * 12 + a.month - b.month


def _num(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) else None


def _pct(cur, prev):
    cur, prev = _num(cur), _num(prev)
    if cur is None or prev is None or prev <= 0: return None
    return round((cur / prev - 1) * 100, 2)


def _ratio(a, b, scale=1.0, nd=2, positive_b=True):
    a, b = _num(a), _num(b)
    if a is None or b is None or b == 0 or (positive_b and b < 0): return None
    return round(a / b * scale, nd)


def _avg(a, b):
    a, b = _num(a), _num(b)
    if a is None: return None
    return a if b is None else (a + b) / 2


def _series(block, st, code):
    return (block or {}).get(st, {}).get(code) or []


def _get(block, st, code, i):
    s = _series(block, st, code)
    return _num(s[i]) if i < len(s) else None


def _sum(vals):
    vals = [_num(v) for v in vals]
    return None if not vals or any(v is None for v in vals) else round(sum(vals), 4)


def _consecutive_quarters(ends, start, n=4):
    """Indexes start..start+n-1 if those quarter ends are each 3 months apart (newest first)."""
    idx = list(range(start, start + n))
    if idx[-1] >= len(ends): return None
    return idx if all(_months(ends[i], ends[i + 1]) == 3 for i in idx[:-1]) else None


def is_bank(doc) -> bool:
    for kind in ("quarterly", "annual"):
        for label in (doc.get(kind, {}).get("other") or {}):
            if any(h in label.lower() for h in BANK_HINTS): return True
    return False


def compute(doc: dict, shares: list[tuple[str, float]] | None = None) -> dict:
    """shares: [(period_end ISO, shares_crore)] from the source filings (optional)."""
    q, a = doc.get("quarterly") or {}, doc.get("annual") or {}
    qends = [_d(p["end"]) for p in q.get("periods", [])]
    aends = [_d(p["end"]) for p in a.get("periods", [])]
    bank = is_bank(doc)
    out = {"method": "ahq.ratios.v1", "isBank": bank}

    # ---- TTM flows
    flows = {"revenue": "revenue", "netProfit": "net_income", "pbt": "pbt", "finance": "interest",
             "otherIncome": "other_income", "depreciation": "depreciation"}
    ttm, prev_ttm, basis = {}, {}, None
    cur = _consecutive_quarters(qends, 0)
    if cur:
        ttm = {k: _sum([_get(q, "income", c, i) for i in cur]) for k, c in flows.items()}
        ttm["eps"] = _sum([_get(q, "income", "eps", i) for i in cur])
        if ttm["revenue"] is not None or ttm["netProfit"] is not None:
            basis = "4Q"
            out["ttmEnd"] = qends[0].isoformat()
            out["ttmLabel"] = "TTM to " + q["periods"][0]["label"]
            prev = _consecutive_quarters(qends, 4) if len(qends) > 4 and _months(qends[3], qends[4]) == 3 else None
            if prev:
                prev_ttm = {k: _sum([_get(q, "income", c, i) for i in prev]) for k, c in flows.items()}
                prev_ttm["eps"] = _sum([_get(q, "income", "eps", i) for i in prev])
    if basis is None and aends:
        ttm = {k: _get(a, "income", c, 0) for k, c in flows.items()}
        ttm["eps"] = _get(a, "income", "eps", 0)
        if ttm["revenue"] is not None or ttm["netProfit"] is not None:
            basis = "FY"
            out["ttmEnd"] = aends[0].isoformat()
            out["ttmLabel"] = a["periods"][0]["label"]
            if len(aends) > 1 and _months(aends[0], aends[1]) == 12:
                prev_ttm = {k: _get(a, "income", c, 1) for k, c in flows.items()}
                prev_ttm["eps"] = _get(a, "income", "eps", 1)
    out["ttmBasis"] = basis
    if q.get("periods"): out["latestQuarter"], out["latestQuarterEnd"] = q["periods"][0]["label"], q["periods"][0]["end"]
    if a.get("periods"): out["latestAnnual"], out["latestAnnualEnd"] = a["periods"][0]["label"], a["periods"][0]["end"]

    ebit = None
    if ttm.get("pbt") is not None and ttm.get("finance") is not None: ebit = ttm["pbt"] + ttm["finance"]
    op = ebit - ttm["otherIncome"] if ebit is not None and ttm.get("otherIncome") is not None else None
    ebitda = ebit + ttm["depreciation"] if ebit is not None and ttm.get("depreciation") is not None else None
    out.update({"revenueTTM": ttm.get("revenue"), "netProfitTTM": ttm.get("netProfit"), "epsTTM": ttm.get("eps"),
                "ebitTTM": None if ebit is None else round(ebit, 4), "ebitdaTTM": None if ebitda is None else round(ebitda, 4)})

    # ---- growth
    out["revenueGrowthTTMPct"] = _pct(ttm.get("revenue"), prev_ttm.get("revenue"))
    out["netProfitGrowthTTMPct"] = _pct(ttm.get("netProfit"), prev_ttm.get("netProfit"))
    out["epsGrowthTTMPct"] = _pct(ttm.get("eps"), prev_ttm.get("eps"))
    if qends:
        j = next((k for k, e in enumerate(qends) if _months(qends[0], e) == 12), None)
        if j is not None:
            out["revenueQYoYPct"] = _pct(_get(q, "income", "revenue", 0), _get(q, "income", "revenue", j))
            out["netProfitQYoYPct"] = _pct(_get(q, "income", "net_income", 0), _get(q, "income", "net_income", j))
    if aends:
        j = next((k for k, e in enumerate(aends) if _months(aends[0], e) == 36), None)
        if j is not None:
            for key, code in (("revenueCagr3yPct", "revenue"), ("netProfitCagr3yPct", "net_income")):
                c, p = _get(a, "income", code, 0), _get(a, "income", code, j)
                out[key] = round(((c / p) ** (1 / 3) - 1) * 100, 2) if c is not None and p is not None and c > 0 and p > 0 else None

    # ---- margins
    rev = ttm.get("revenue")
    out["netMarginPct"] = _ratio(ttm.get("netProfit"), rev, 100)
    out["operatingMarginPct"] = None if bank else _ratio(op, rev, 100)
    out["ebitdaMarginPct"] = None if bank else _ratio(ebitda, rev, 100)

    # ---- balance sheet (latest quarter-end or year-end that reports equity)
    def latest_bs():
        cands = []
        for kind, block, ends in (("quarterly", q, qends), ("annual", a, aends)):
            for i, e in enumerate(ends):
                if _get(block, "balance", "equity", i) is not None or _get(block, "balance", "total_assets", i) is not None:
                    cands.append((e, block, i))
        cands.sort(key=lambda x: x[0], reverse=True)
        return cands
    bs = latest_bs()
    if bs:
        e0, b0, i0 = bs[0]
        prior = next(((e, b, i) for e, b, i in bs if _months(e0, e) == 12), None)
        g0 = lambda c: _get(b0, "balance", c, i0)
        gp = (lambda c: _get(prior[1], "balance", c, prior[2])) if prior else (lambda c: None)
        eq, debt, cash, ta = g0("equity"), g0("total_debt"), g0("cash"), g0("total_assets")
        out.update({"balanceAsOf": e0.isoformat(), "equity": eq, "totalDebt": debt, "cash": cash, "totalAssets": ta,
                    "netDebt": round(debt - cash, 4) if debt is not None and cash is not None else None})
        if not bank:
            out["debtEquity"] = _ratio(debt, eq, 1, 2)
            out["currentRatio"] = _ratio(g0("current_assets"), g0("current_liabilities"), 1, 2)
        avg_eq = _avg(eq, gp("equity"))
        out["roePct"] = _ratio(ttm.get("netProfit"), avg_eq, 100) if basis else None
        out["roaPct"] = _ratio(ttm.get("netProfit"), _avg(ta, gp("total_assets")), 100) if basis else None
        if not bank and basis:
            cap0 = eq + debt if eq is not None and debt is not None else None
            capp = gp("equity") + gp("total_debt") if gp("equity") is not None and gp("total_debt") is not None else None
            out["rocePct"] = _ratio(ebit, _avg(cap0, capp), 100)
    if not bank:
        out["interestCoverage"] = _ratio(ebit, ttm.get("finance"), 1, 2)

    # ---- cash flow (latest FY that reports CFO)
    for i, e in enumerate(aends):
        cfo = _get(a, "cashflow", "cfo", i)
        if cfo is None: continue
        capex = _get(a, "cashflow", "capex", i)
        out.update({"cashFlowFY": a["periods"][i]["label"], "cfo": cfo,
                    "capex": None if capex is None else abs(capex),
                    "fcf": None if capex is None else round(cfo - abs(capex), 4)})
        np_fy = _get(a, "income", "net_income", i)
        out["cfoToNetProfit"] = _ratio(cfo, np_fy, 1, 2)
        break

    # ---- shares and book value per share
    if shares:
        s = sorted(((str(e)[:10], v) for e, v in shares if _num(v) and v > 0), reverse=True)
        if s:
            out["sharesCrore"], out["sharesAsOf"] = round(s[0][1], 6), s[0][0]
            if out.get("equity") is not None:
                out["bookValuePerShare"] = round(out["equity"] / s[0][1], 2)
    return {k: v for k, v in out.items() if v is not None}


SCREENER_FIELDS = ["latestQuarter", "latestQuarterEnd", "latestAnnual", "ttmBasis", "ttmLabel", "revenueTTM", "netProfitTTM",
                   "epsTTM", "ebitdaTTM", "revenueGrowthTTMPct", "netProfitGrowthTTMPct", "epsGrowthTTMPct", "revenueQYoYPct",
                   "netProfitQYoYPct", "revenueCagr3yPct", "netProfitCagr3yPct", "netMarginPct", "operatingMarginPct",
                   "ebitdaMarginPct", "roePct", "rocePct", "roaPct", "debtEquity", "currentRatio", "interestCoverage",
                   "equity", "totalDebt", "cash", "netDebt", "totalAssets", "balanceAsOf", "cfo", "capex", "fcf",
                   "cfoToNetProfit", "cashFlowFY", "sharesCrore", "bookValuePerShare", "isBank"]
