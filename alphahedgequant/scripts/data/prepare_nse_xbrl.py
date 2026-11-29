#!/usr/bin/env python3
"""Prepare AHQ's own NSE datasets for ahq_build.py.

Reads (paths relative to --raw, the "RAW DATA" folder):
  screener_agent 2/output/nse_fundamentals_latest.parquet   NSE XBRL results filings, latest revision per period
  ahq_backtester/data/daily/year=*.parquet                    daily bars built from 1-minute candles

Writes (to --out, which is then passed to ahq_build.py --in):
  fundamentals/nse_xbrl_long.parquet   long format: symbol, period_end, period_type, line_item, value, basis, fy_end_month, note
  prices/daily/daily.parquet           symbol, date, open, high, low, close, volume
  prepare_report.json                  what was chosen and why (basis per symbol, derived years, skipped rows)

Intraday is not copied: pass the Upstox folder to ahq_build.py with
  --intraday-dir "<RAW DATA>/upstox-minute-data-agent-v4.1/data/market/1min/NSE"

Rules (no number is estimated):
  * one statement basis per company: consolidated when the company files consolidated results for its latest
    period, otherwise standalone. Bases are never mixed inside one company.
  * quarterly income statement = the quarter's own columns. Full-year-only filings (relating_to = "Annual") carry
    no quarter, so their quarter columns (zero placeholders) are ignored.
  * annual income statement = the full-year (ytd_*) columns of the financial-year filing. When a year has no
    full-year figures in the source but all four quarters were filed, flow items (revenue, expenses, profit…) are
    the sum of the four quarters, and the period carries a note saying so. EPS is never summed.
  * balance sheet: as of the period end, from whichever filing carries it (half-yearly in practice).
  * cash flow: annual only, from the filing at the financial-year end (the half-year figures are cumulative and
    are not shown as a quarter).
  * bank asset-quality percentages are left out: the source records zero where they were not parsed.
"""
import argparse, datetime as dt, glob, json, os, sys
from pathlib import Path

import pandas as pd

FUND_FILE = "screener_agent 2/output/nse_fundamentals_latest.parquet"
DAILY_GLOB = "ahq_backtester/data/daily/year=*.parquet"

# source column -> line item label (labels resolve to standard codes in line_items.py; others are kept as labelled)
INCOME = {
    "revenue": "Revenue from operations", "other_income": "Other income", "total_income": "Total income",
    "material_cost": "Raw materials consumed", "employee_cost": "Employee benefits expense",
    "finance_costs": "Finance costs", "depreciation": "Depreciation and amortisation expense",
    "total_expenses": "Total expenses", "exceptional_items": "Exceptional items", "pbt": "Profit before tax",
    "tax": "Tax expense", "net_profit": "Net profit", "net_profit_owners": "Profit attributable to owners",
    "oci": "Other comprehensive income",
    "operating_profit_bank": "Operating profit before provisions (bank)", "provisions_bank": "Provisions and contingencies (bank)",
}
PER_SHARE = {"eps_basic": "Basic EPS", "eps_diluted": "Diluted EPS"}  # reported only, never summed
BALANCE = {
    "cash": "Cash and cash equivalents", "receivables": "Trade receivables", "inventories": "Inventories",
    "current_assets": "Total current assets", "fixed_assets": "Fixed assets", "cwip": "Capital work in progress",
    "total_assets": "Total assets", "borrowings_current": "Current borrowings", "current_liabilities": "Total current liabilities",
    "borrowings_noncurrent": "Non current borrowings", "total_borrowings": "Total borrowings",
    "equity_capital": "Equity share capital", "other_equity": "Other equity", "equity": "Total equity",
    "minority_interest": "Non controlling interest",
}
CASHFLOW = {"cfo": "Cash flow from operating activities", "capex": "Capital expenditure",
            "cfi": "Cash flow from investing activities", "cff": "Cash flow from financing activities"}
MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
NOTE_SUMMED = "Income statement: sum of the four quarterly filings (full-year figures not in the source); EPS not shown"


def ok(v):
    return v is not None and not (isinstance(v, float) and pd.isna(v))


def month_end(d):
    return (pd.Timestamp(d) + pd.offsets.MonthEnd(0)).normalize()


def fy_quarters(end):
    end = pd.Timestamp(end)
    return [month_end(end - pd.DateOffset(months=k)) for k in (0, 3, 6, 9)]


def prepare_fundamentals(src: Path, symbols, report):
    d = pd.read_parquet(src)
    d = d[d["parsed"].fillna(False)] if "parsed" in d else d
    if symbols: d = d[d["symbol"].isin(symbols)]
    d = d.copy()
    d["period_end"] = pd.to_datetime(d["period_end"]).map(month_end)
    d["fy_row"] = d["is_fy_filing"].fillna(False).astype(bool) | (d["relating_to"] == "Annual")
    d["annual_only"] = d["relating_to"] == "Annual"
    rows, basis_report, derived_report, fye_report, basis_of = [], {}, {}, {}, {}

    def emit(sym, end, kind, label, value, basis, fye, note=None):
        rows.append({"symbol": sym, "period_end": end.date().isoformat(), "period_type": kind, "line_item": label,
                     "value": float(value), "basis": basis, "fy_end_month": fye, "note": note})

    for sym, g in d.groupby("symbol", sort=True):
        latest = g["period_end"].max()
        basis = "consolidated" if ((g["basis"] == "consolidated") & (g["period_end"] == latest)).any() else "standalone"
        if g["basis"].nunique() > 1: basis_report[sym] = basis
        basis_of[sym] = basis
        g = g[g["basis"] == basis].sort_values("period_end")
        by_end = {r.period_end: r for r in g.itertuples(index=False)}
        fy_row_ends = sorted(e for e, r in by_end.items() if r.fy_row)
        # the current year end is the month of the latest full-year filing; a company is "consistent" if it never changed it
        fye = fy_row_ends[-1].month if fy_row_ends else 3
        consistent = all(e.month == fye for e in fy_row_ends)
        if fye != 3 or not consistent: fye_report[sym] = {"current_year_end_month": fye, "changed_year_end": not consistent}

        # quarterly income + per-share, and balance sheet (stock values as of the period end)
        for r in g.itertuples(index=False):
            end = r.period_end
            if not r.annual_only:
                for col, label in {**INCOME, **PER_SHARE}.items():
                    v = getattr(r, col, None)
                    if ok(v): emit(sym, end, "quarterly", label, v, basis, fye)
            for col, label in BALANCE.items():
                v = getattr(r, col, None)
                if ok(v): emit(sym, end, "quarterly", label, v, basis, fye)

        # annual: one period per financial-year end
        # every full-year filing; plus, for companies that never changed their year end, each year end (to fill missing years)
        fy_ends = sorted(set(fy_row_ends) | ({e for e in by_end if e.month == fye} if consistent else set()))
        for end in fy_ends:
            r = by_end[end]
            is_fy = bool(r.fy_row)
            reported = {}
            if is_fy:
                for col in list(INCOME) + list(PER_SHARE):
                    v = getattr(r, "ytd_" + col, None)
                    if ok(v): reported[col] = v
            note = None
            prev = [e for e in fy_row_ends if e < end]
            if is_fy and prev and prev[-1].month != end.month:
                # the length of the period can't be measured from the data (earlier filings may be missing), so say so
                note = (f"Financial year end changed from {MON[prev[-1].month - 1]} to {MON[end.month - 1]}; "
                        "this period may not cover 12 months")
            # sum quarters only for a company that never changed its year end, at its normal year end
            if not any(c in reported for c in INCOME) and consistent and end.month == fye:
                qs = [by_end.get(q) for q in fy_quarters(end)]
                if all(q is not None and not q.annual_only for q in qs):
                    summed = {}
                    for col in INCOME:
                        vals = [getattr(q, col, None) for q in qs]
                        if all(ok(v) for v in vals): summed[col] = sum(vals)
                    if summed:
                        reported = summed; note = NOTE_SUMMED
                        derived_report.setdefault(sym, []).append(end.date().isoformat())
            for col, v in reported.items():
                emit(sym, end, "annual", ({**INCOME, **PER_SHARE})[col], v, basis, fye, note)
            for col, label in BALANCE.items():
                v = getattr(r, col, None)
                if ok(v): emit(sym, end, "annual", label, v, basis, fye, note)
            for col, label in CASHFLOW.items():
                v = getattr(r, col, None)
                if ok(v): emit(sym, end, "annual", label, v, basis, fye, note)

    # shares outstanding (crore) = paid-up equity capital (Rs crore) / face value (Rs), per filing
    sh = d[d["basis"].eq(d["symbol"].map({k: v for k, v in basis_of.items()}))].copy() if basis_of else d.iloc[0:0].copy()
    col = lambda c: pd.to_numeric(sh[c], errors="coerce") if c in sh.columns else pd.Series(float("nan"), index=sh.index)
    pu = col("paid_up_capital").where(col("paid_up_capital").fillna(0) > 0, col("ytd_paid_up_capital"))
    fv = col("face_value").where(col("face_value").fillna(0) > 0, col("ytd_face_value"))
    sh = sh.assign(shares_crore=pu / fv)[["symbol", "period_end", "shares_crore"]]
    sh = sh[sh["shares_crore"].gt(0) & sh["shares_crore"].lt(1e5)]
    sh["period_end"] = sh["period_end"].dt.date.astype(str)
    report["shares_rows"] = len(sh)
    report["fundamentals"] = {
        "source_file": str(src), "symbols": int(d["symbol"].nunique()), "rows_out": len(rows),
        "basis_chosen_where_both_exist": basis_report, "non_march_year_end": fye_report,
        "annual_income_summed_from_quarters": derived_report,
        "symbols_with_summed_years": len(derived_report),
    }
    return pd.DataFrame(rows), sh


def prepare_daily(raw: Path, symbols, report):
    parts = []
    for f in sorted(glob.glob(str(raw / DAILY_GLOB))):
        cols = ["sym", "date", "open", "high", "low", "close", "volume"]
        x = pd.read_parquet(f, columns=cols)
        if symbols: x = x[x["sym"].isin(symbols)]
        parts.append(x)
    if not parts:
        report["daily"] = {"error": f"no files match {DAILY_GLOB}"}; return None
    df = pd.concat(parts).rename(columns={"sym": "symbol"})
    df["date"] = pd.to_datetime(df["date"]).dt.date.astype(str)
    report["daily"] = {"files": len(parts), "symbols": int(df["symbol"].nunique()), "rows": len(df),
                       "first": df["date"].min(), "last": df["date"].max(),
                       "note": "unadjusted prices (splits/bonuses not applied)"}
    return df


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--raw", required=True, help='the "RAW DATA" folder')
    ap.add_argument("--out", required=True, help="folder to pass to ahq_build.py --in")
    ap.add_argument("--symbols", help="comma-separated subset, e.g. TCS,INFY (default: all)")
    ap.add_argument("--no-daily", action="store_true")
    a = ap.parse_args(argv)
    raw, out = Path(a.raw).expanduser(), Path(a.out).expanduser()
    symbols = [s.strip().upper() for s in a.symbols.split(",")] if a.symbols else None
    report = {"generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "symbols_requested": symbols}

    src = raw / FUND_FILE
    if not src.exists():
        print(f"missing {src}", file=sys.stderr); return 1
    f, shares = prepare_fundamentals(src, symbols, report)
    (out / "fundamentals").mkdir(parents=True, exist_ok=True)
    f.to_parquet(out / "fundamentals" / "nse_xbrl_long.parquet", index=False)
    shares.to_parquet(out / "shares.parquet", index=False)   # pass to ahq_build.py --shares

    if not a.no_daily:
        dd = prepare_daily(raw, symbols, report)
        if dd is not None:
            (out / "prices" / "daily").mkdir(parents=True, exist_ok=True)
            dd.to_parquet(out / "prices" / "daily" / "daily.parquet", index=False)

    with open(out / "prepare_report.json", "w") as fh: json.dump(report, fh, indent=1, default=str)
    fr = report["fundamentals"]
    print(f"Prepared {fr['symbols']} companies, {fr['rows_out']} statement values "
          f"({fr['symbols_with_summed_years']} with years summed from quarters) → {out}")
    if "daily" in report and "rows" in report["daily"]:
        print(f"Daily bars: {report['daily']['rows']} rows, {report['daily']['symbols']} symbols, {report['daily']['first']} to {report['daily']['last']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
