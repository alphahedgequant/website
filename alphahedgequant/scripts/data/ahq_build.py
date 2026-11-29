#!/usr/bin/env python3
"""AHQ data builder: turn raw financial data into the static file layout served from Cloudflare R2.

  python3 scripts/data/ahq_build.py --in raw/ --out build/ --source "My dataset v1" [--unit crore] [--currency INR]

Input folders (any may be missing):
  raw/fundamentals/   CSV / XLSX / Parquet — long or wide tables (see README)
  raw/prices/daily/   CSV / Parquet — date, open, high, low, close, volume [, adj_close] [, symbol]
  raw/prices/intraday/ CSV / Parquet — datetime, open, high, low, close, volume [, symbol]

Output (upload the whole folder to R2):
  manifest.json                      coverage per symbol + build metadata
  fundamentals/{SYM}.json            statements, annual + quarterly, newest period first
  prices/daily/{SYM}.json            columnar daily bars
  intraday/{SYM}/index.json          months available
  intraday/{SYM}/{YYYY-MM}.parquet   1 file per symbol per month (ts = epoch ms UTC)
  screener/fundamentals-latest.json  latest annual period per symbol (cross-section)
  report.json                        every warning and error found while building

Numbers are never altered or estimated. Checks (gross profit, balance-sheet identity, OHLC
sanity, duplicates) only produce warnings in report.json.
"""
import argparse, datetime as dt, json, math, os, re, sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).parent))
from line_items import ITEMS, STATEMENTS, match, normalise  # noqa: E402
import ratios as RATIOS  # noqa: E402

SYM_RE = re.compile(r"^[A-Z0-9&_.-]{1,40}$")
REPORT = {"errors": [], "warnings": [], "files": [], "unmapped_labels": {}}

def warn(msg, **ctx): REPORT["warnings"].append({"msg": msg, **ctx})
def err(msg, **ctx): REPORT["errors"].append({"msg": msg, **ctx})

def read_any(path: Path):
    """Yield (sheet_name, grid) — every cell as read, no header row (CSV / XLSX / Parquet)."""
    ext = path.suffix.lower()
    if ext == ".csv":
        yield path.stem, pd.read_csv(path, header=None, dtype=object)
    elif ext in (".xlsx", ".xlsm", ".xls"):
        for name, df in pd.read_excel(path, sheet_name=None, header=None).items():
            yield name, df
    elif ext == ".parquet":
        df = pd.read_parquet(path)
        yield path.stem, pd.concat([pd.DataFrame([list(df.columns)]), pd.DataFrame(df.values)], ignore_index=True)

def with_header(grid):
    """Use the first non-empty row of a grid as column names."""
    g = grid.dropna(how="all")
    if g.empty: return g
    df = g.iloc[1:].copy(); df.columns = [str(c).strip() for c in g.iloc[0]]
    return df.reset_index(drop=True)

def files(folder: Path):
    if not folder.exists(): return []
    found = []
    for root, _dirs, names in os.walk(folder, followlinks=True):  # follow linked folders (e.g. a symlinked Upstox archive)
        for n in names:
            if Path(n).suffix.lower() in (".csv", ".xlsx", ".xlsm", ".xls", ".parquet") and not n.startswith(("~$", ".")):
                found.append(Path(root) / n)
    return sorted(found)

def clean_symbol(s):
    s = str(s).strip().upper().replace(" ", "")
    s = re.sub(r"\.(NS|BO|NSE|BSE)$", "", s)
    return s if SYM_RE.match(s) else None

def num(v):
    if v is None: return None
    if isinstance(v, (int, float)):
        return None if (isinstance(v, float) and math.isnan(v)) else float(v)
    s = str(v).strip().replace(",", "").replace("₹", "").replace("$", "")
    if s in ("", "-", "—", "NA", "N/A", "nan", "None"): return None
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()")
    try: x = float(s)
    except ValueError: return None
    return -x if neg else x

# ------------------------------------------------------------------ periods
MONTHS = {m: i for i, m in enumerate(["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"], 1)}
def month_end(y, m):
    nxt = dt.date(y + (m == 12), (m % 12) + 1, 1)
    return nxt - dt.timedelta(days=1)

def parse_period(h, fy_end_month=3):
    """Header like 'Mar 2024', 'Mar-24', '2024-03-31', 'FY24', 'FY2024', 'Q1 FY25', 'Jun 2024' -> (date, label) or None."""
    if isinstance(h, (dt.date, dt.datetime, pd.Timestamp)):
        d = pd.Timestamp(h).date(); return d, d.isoformat()
    s = str(h).strip()
    if not s or s.lower() in ("nan", "none"): return None
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?", s)
    if m: d = dt.date(int(m[1]), int(m[2]), int(m[3])); return d, d.isoformat()
    m = re.fullmatch(r"([A-Za-z]{3})[a-z]*[\s\-']*(\d{2}|\d{4})", s)
    if m and m[1].lower() in MONTHS:
        y = int(m[2]); y = y + 2000 if y < 100 else y
        d = month_end(y, MONTHS[m[1].lower()]); return d, d.isoformat()
    m = re.fullmatch(r"(?:q([1-4])\s*)?fy\s*'?(\d{2}|\d{4})", s, re.I)
    if m:
        y = int(m[2]); y = y + 2000 if y < 100 else y
        if m[1]:  # Indian FY quarters: Q1 = Apr-Jun of FY start
            q = int(m[1]); start_y = y - 1 if fy_end_month == 3 else y
            mo = fy_end_month + 3 * q; yy = start_y + (mo - 1) // 12; mo = (mo - 1) % 12 + 1
            d = month_end(yy, mo)
        else:
            d = month_end(y, fy_end_month)
        return d, d.isoformat()
    m = re.fullmatch(r"(\d{4})", s)
    if m: d = month_end(int(m[1]), fy_end_month); return d, d.isoformat()
    return None

MON_ABBR = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
def fy_label(d: dt.date, kind: str, fy_end_month=3):
    fy = d.year + (1 if d.month > fy_end_month else 0)
    if kind == "annual":
        # a year that does not end in the usual month (e.g. a change of accounting year) is labelled by its end month
        return f"FY{fy}" if d.month == fy_end_month else f"Year to {MON_ABBR[d.month - 1]} {d.year}"
    q = ((d.month - fy_end_month - 1) % 12) // 3 + 1
    return f"Q{q} FY{str(fy)[2:]}"

# ------------------------------------------------------------------ fundamentals
def sym_store(store, sym):
    return store.setdefault(sym, {"annual": {}, "quarterly": {}, "other": {}, "name": None, "basis": None, "fy_end_month": None, "notes": {}})

def put(store, sym, kind, period, code, value, label, src):
    if value is None: return
    slot = sym_store(store, sym)[kind].setdefault(period, {})
    key = code or f"other::{label}"
    if key in slot and slot[key] != value:
        warn("duplicate value for the same symbol/period/line item; keeping the first", symbol=sym, period=period, item=label, file=src)
        return
    slot[key] = value
    if not code:
        REPORT["unmapped_labels"].setdefault(str(label), 0); REPORT["unmapped_labels"][str(label)] += 1

def kind_hint(text):
    t = str(text).lower()
    if re.search(r"quarter|qtr|\bq[1-4]\b", t): return "quarterly"
    if re.search(r"annual|year|yearly|\bfy\b", t): return "annual"
    return None

def load_fundamentals_long(df, src, store, default_kind):
    cols = {normalise(c).replace(" ", "_"): c for c in df.columns}
    need = ["symbol", "line_item", "value"]
    pcol = cols.get("period_end") or cols.get("period") or cols.get("date")
    if not all(k in cols for k in need) or not pcol: return False
    kcol = cols.get("period_type") or cols.get("frequency")
    # optional columns: basis (consolidated/standalone), fy_end_month (per company), note (shown on the period), company
    bcol, fcol, ncol, ccol = cols.get("basis"), cols.get("fy_end_month"), cols.get("note"), cols.get("company")
    def opt(r, c):
        if not c: return None
        v = r[c]
        return None if v is None or (isinstance(v, float) and math.isnan(v)) or str(v).strip() in ("", "nan", "None") else v
    for _, r in df.iterrows():
        sym = clean_symbol(r[cols["symbol"]])
        if not sym: warn("row skipped: invalid symbol", file=src, value=str(r[cols["symbol"]])); continue
        p = parse_period(r[pcol])
        if not p: warn("row skipped: unreadable period", file=src, value=str(r[pcol])); continue
        kind = (kind_hint(r[kcol]) if kcol else None) or default_kind or "annual"
        label = str(r[cols["line_item"]]).strip()
        put(store, sym, kind, p[0].isoformat(), match(label), num(r[cols["value"]]), label, src)
        meta_s = sym_store(store, sym)
        b, fe, nt, co = opt(r, bcol), opt(r, fcol), opt(r, ncol), opt(r, ccol)
        if b is not None:
            b = str(b).strip().lower()
            if meta_s["basis"] not in (None, b):
                warn("symbol mixes statement bases; showing as 'mixed'", symbol=sym, file=src); meta_s["basis"] = "mixed"
            elif meta_s["basis"] is None: meta_s["basis"] = b
        if fe is not None:
            try:
                fe = int(float(fe))
                if 1 <= fe <= 12: meta_s["fy_end_month"] = fe
            except (TypeError, ValueError): pass
        if nt is not None: meta_s["notes"].setdefault((kind, p[0].isoformat()), set()).add(str(nt).strip())
        if co is not None and not meta_s["name"]: meta_s["name"] = str(co).strip()
    return True

def load_fundamentals_wide(df, src, store, sym, kind):
    """First column = line item labels; a header row holds period headings."""
    df = df.dropna(how="all").dropna(axis=1, how="all")
    if df.empty: return False
    hdr_idx = None
    for i in range(min(15, len(df))):
        row = df.iloc[i, 1:]
        if sum(parse_period(v) is not None for v in row) >= max(1, int(0.6 * row.notna().sum())) and row.notna().sum() >= 1:
            hdr_idx = i; break
    if hdr_idx is None: return False
    periods = [parse_period(v) for v in df.iloc[hdr_idx, 1:]]
    used = 0
    for i in range(hdr_idx + 1, len(df)):
        label = df.iloc[i, 0]
        if pd.isna(label) or not str(label).strip(): continue
        code = match(label)
        for j, p in enumerate(periods, start=1):
            if p is None: continue
            v = num(df.iloc[i, j])
            if v is not None:
                put(store, sym, kind, p[0].isoformat(), code, v, str(label).strip(), src); used += 1
    return used > 0

def build_fundamentals(raw: Path, out: Path, meta):
    store = {}
    for f in files(raw / "fundamentals"):
        REPORT["files"].append(str(f))
        for sheet, grid in read_any(f):
            hint = kind_hint(sheet) or kind_hint(f.stem)
            if load_fundamentals_long(with_header(grid), f"{f.name}:{sheet}", store, hint):
                continue
            sym = clean_symbol(re.split(r"[_\s-]", f.stem)[0])
            if not sym: err("cannot tell the symbol for a wide table; name the file SYMBOL_*.xlsx or use the long format", file=str(f)); continue
            if not load_fundamentals_wide(grid, f"{f.name}:{sheet}", store, sym, hint or "annual"):
                warn("no fundamentals found in sheet", file=f.name, sheet=sheet)

    latest_rows, ratio_rows = [], []
    for sym, data in sorted(store.items()):
        fye = data.get("fy_end_month") or meta["fy_end_month"]
        doc = {"schema": "ahq.fundamentals.v1", "symbol": sym, "currency": meta["currency"], "unit": meta["unit"],
               "source": meta["source"], "asOf": meta["asOf"], "fyEndMonth": fye}
        if data.get("name"): doc["name"] = data["name"]
        if data.get("basis"): doc["basis"] = data["basis"]
        for kind in ("annual", "quarterly"):
            per = sorted(data[kind].keys(), reverse=True)
            if not per: continue
            block = {"periods": []}
            for p in per:
                entry = {"end": p, "label": fy_label(dt.date.fromisoformat(p), kind, fye)}
                notes = sorted(data.get("notes", {}).get((kind, p), ()))
                if notes: entry["notes"] = notes
                block["periods"].append(entry)
            for st in STATEMENTS:
                rows = {}
                for code, (s2, _lbl, _a) in ITEMS.items():
                    if s2 != st: continue
                    vals = [data[kind][p].get(code) for p in per]
                    if any(v is not None for v in vals): rows[code] = vals
                block[st] = rows
            other = {}
            for p_i, p in enumerate(per):
                for k, v in data[kind][p].items():
                    if k.startswith("other::"):
                        other.setdefault(k[7:], [None] * len(per))[p_i] = v
            if other: block["other"] = other
            validate_fundamentals(sym, kind, per, block)
            doc[kind] = block
        try:
            kr = RATIOS.compute(doc, (meta.get("shares") or {}).get(sym))
        except Exception as e:  # never let a ratio bug drop a company's statements
            warn("ratio computation failed", symbol=sym, error=repr(e)[:200]); kr = {}
        if kr: doc["keyRatios"] = kr
        write_json(out / "fundamentals" / f"{sym}.json", doc)
        ratio_rows.append({"symbol": sym, **({"name": doc["name"]} if doc.get("name") else {}),
                           **({"basis": doc["basis"]} if doc.get("basis") else {}),
                           **{k: kr[k] for k in RATIOS.SCREENER_FIELDS if k in kr}})
        a = doc.get("annual")
        if a:
            inc, bal = a.get("income", {}), a.get("balance", {})
            g = lambda d, k: (d.get(k) or [None])[0]
            latest_rows.append({"symbol": sym, "period": a["periods"][0]["label"], "end": a["periods"][0]["end"],
                                "revenue": g(inc, "revenue"), "net_income": g(inc, "net_income"), "ebit": g(inc, "ebit"),
                                "total_assets": g(bal, "total_assets"), "equity": g(bal, "equity"), "total_debt": g(bal, "total_debt")})
        meta["symbols"].setdefault(sym, {})["fundamentals"] = {
            k: {"periods": len(doc[k]["periods"]), "first": doc[k]["periods"][-1]["label"], "last": doc[k]["periods"][0]["label"]}
            for k in ("annual", "quarterly") if k in doc}
    if ratio_rows:
        write_json(out / "screener" / "ratios-latest.json", {"schema": "ahq.screener.ratios.v1", "asOf": meta["asOf"],
                   "source": meta["source"], "unit": meta["unit"], "currency": meta["currency"],
                   "methods": RATIOS.__doc__.strip(), "rows": ratio_rows})
    if latest_rows:
        write_json(out / "screener" / "fundamentals-latest.json", {"schema": "ahq.screener.fundamentals.v1", "asOf": meta["asOf"],
                   "unit": meta["unit"], "currency": meta["currency"], "rows": latest_rows})

def validate_fundamentals(sym, kind, per, block):
    inc, bal = block.get("income", {}), block.get("balance", {})
    def close(a, b, tol=0.01): return abs(a - b) <= tol * max(abs(a), abs(b), 1)
    for i, p in enumerate(per):
        g = lambda d, k: (d.get(k) or [None] * len(per))[i]
        rev, cogs, gp = g(inc, "revenue"), g(inc, "cogs"), g(inc, "gross_profit")
        if None not in (rev, cogs, gp) and not close(rev - cogs, gp):
            warn("gross profit does not equal revenue minus cost of revenue (>1%)", symbol=sym, kind=kind, period=p)
        ta, tl, eq, mi, tle = g(bal, "total_assets"), g(bal, "total_liabilities"), g(bal, "equity"), g(bal, "minority"), g(bal, "total_liabilities_equity")
        if ta is not None and tle is not None and not close(ta, tle):
            warn("total assets do not equal total liabilities and equity (>1%)", symbol=sym, kind=kind, period=p)
        elif None not in (ta, tl, eq) and not close(ta, tl + eq + (mi or 0)):
            warn("total assets do not equal liabilities + equity (+ minority) (>1%)", symbol=sym, kind=kind, period=p)

# ------------------------------------------------------------------ prices
PCOLS = {"date": ["date", "timestamp", "datetime", "time", "trade_date"], "open": ["open", "o"], "high": ["high", "h"], "low": ["low", "l"],
         "close": ["close", "c", "last"], "volume": ["volume", "vol", "v", "qty"], "adj_close": ["adj_close", "adjclose", "adjusted_close"], "symbol": ["symbol", "ticker", "tradingsymbol"]}

def price_frame(df, src):
    norm = {normalise(c).replace(" ", "_"): c for c in df.columns}
    m = {}
    for k, names in PCOLS.items():
        for n in names:
            if n in norm: m[k] = norm[n]; break
    if not all(k in m for k in ("date", "open", "high", "low", "close")):
        err("price file needs date/open/high/low/close columns", file=src, columns=list(df.columns)[:12]); return None
    out = pd.DataFrame({k: df[v] for k, v in m.items()})
    return out

def check_ohlc(df, sym, src):
    bad = df[(df.high < df[["open", "close"]].max(axis=1) - 1e-9) | (df.low > df[["open", "close"]].min(axis=1) + 1e-9) | (df[["open", "high", "low", "close"]] <= 0).any(axis=1)]
    if len(bad): warn(f"{len(bad)} bars fail OHLC sanity (high/low outside open-close or non-positive); kept as supplied", symbol=sym, file=src)

def by_symbol(df, f):
    if "symbol" in df.columns:
        for s, g in df.groupby("symbol"):
            sym = clean_symbol(s)
            if sym: yield sym, g.drop(columns=["symbol"])
            else: warn("rows skipped: invalid symbol", file=f.name, value=str(s))
    else:
        sym = clean_symbol(re.split(r"[_\s-]", f.stem)[0])
        if sym: yield sym, df
        else: err("cannot tell the symbol; add a symbol column or name the file SYMBOL_*.csv", file=str(f))

def build_daily(raw: Path, out: Path, meta):
    acc = {}
    for f in files(raw / "prices" / "daily"):
        REPORT["files"].append(str(f))
        for _sheet, grid in read_any(f):
            pf = price_frame(with_header(grid), f.name)
            if pf is None: continue
            for sym, g in by_symbol(pf, f): acc.setdefault(sym, []).append(g)
    for sym, parts in sorted(acc.items()):
        df = pd.concat(parts)
        df["date"] = pd.to_datetime(df["date"], errors="coerce").dt.date
        bad = df["date"].isna().sum()
        if bad: warn(f"{bad} rows with unreadable dates skipped", symbol=sym)
        df = df.dropna(subset=["date"])
        for c in ("open", "high", "low", "close", "volume", "adj_close"):
            if c in df: df[c] = pd.to_numeric(df[c], errors="coerce")
        dup = df.duplicated("date").sum()
        if dup: warn(f"{dup} duplicate dates; keeping the first", symbol=sym)
        df = df.drop_duplicates("date").sort_values("date")
        check_ohlc(df, sym, "daily")
        doc = {"schema": "ahq.daily.v1", "symbol": sym, "currency": meta["currency"], "source": meta["price_source"], "asOf": meta["asOf"],
               "adjusted": "adj_close" in df, "t": [d.isoformat() for d in df["date"]]}
        for k, c in (("o", "open"), ("h", "high"), ("l", "low"), ("c", "close"), ("v", "volume"), ("ac", "adj_close")):
            if c in df: doc[k] = [None if pd.isna(x) else round(float(x), 4) for x in df[c]]
        write_json(out / "prices" / "daily" / f"{sym}.json", doc)
        meta["symbols"].setdefault(sym, {})["daily"] = {"bars": len(df), "first": doc["t"][0], "last": doc["t"][-1]}

HIVE_RE = re.compile(r"^(year|month|day)=", re.I)

def hive_symbol(folder: Path, f: Path):
    """Upstox-style layout SYM/year=YYYY/month=MM/candles.parquet -> SYM (first path part that is not key=value)."""
    try: parts = f.relative_to(folder).parts[:-1]
    except ValueError: return None
    for part in parts:
        if not HIVE_RE.match(part) and part.upper() not in ("NSE", "BSE", "1MIN", "MINUTE"): return clean_symbol(part)
    return None

def intraday_groups(folder: Path):
    """Yield (symbol or None, [files]). Files inside a per-symbol folder are grouped so only one symbol is in memory."""
    by_sym, loose = {}, []
    for f in files(folder):
        s = hive_symbol(folder, f)
        (by_sym.setdefault(s, []) if s else loose).append(f)
    for s in sorted(by_sym): yield s, by_sym[s]
    for f in loose: yield None, [f]

def build_intraday(raw: Path, out: Path, meta, folder: Path = None):
    folder = folder or raw / "prices" / "intraday"
    for gsym, flist in intraday_groups(folder):
        acc = {}
        for f in flist:
            REPORT["files"].append(str(f))
            if gsym and f.suffix.lower() == ".parquet":
                head = pd.read_parquet(f)
                pf = price_frame(head.drop(columns=[c for c in head.columns if normalise(c).replace(" ", "_") in ("symbol", "ticker", "tradingsymbol", "trading_symbol")]), f.name)
                if pf is not None: acc.setdefault(gsym, []).append(pf)
                continue
            for _sheet, grid in read_any(f):
                pf = price_frame(with_header(grid), f.name)
                if pf is None: continue
                if gsym: acc.setdefault(gsym, []).append(pf.drop(columns=["symbol"], errors="ignore"))
                else:
                    for sym, g in by_symbol(pf, f): acc.setdefault(sym, []).append(g)
        for sym, parts in sorted(acc.items()):
            write_intraday_symbol(out, meta, sym, pd.concat(parts))

def write_intraday_symbol(out: Path, meta, sym, df):
    import pyarrow as pa, pyarrow.parquet as pq
    ts = pd.to_datetime(df["date"], errors="coerce")
    if ts.dt.tz is None: ts = ts.dt.tz_localize(meta["intraday_tz"], ambiguous="NaT", nonexistent="NaT")
    df = df.assign(ts=ts.dt.tz_convert("UTC")).dropna(subset=["ts"])
    for c in ("open", "high", "low", "close", "volume"):
        if c in df: df[c] = pd.to_numeric(df[c], errors="coerce")
    df = df.drop_duplicates("ts").sort_values("ts")
    check_ohlc(df, sym, "intraday")
    if df.empty:
        warn("no usable intraday bars", symbol=sym); return
    months = []
    local = df["ts"].dt.tz_convert(meta["intraday_tz"])
    for key, g in df.groupby(local.dt.strftime("%Y-%m")):
        ms = ((g["ts"] - pd.Timestamp("1970-01-01", tz="UTC")) // pd.Timedelta(milliseconds=1)).astype("int64")
        tbl = pa.table({"ts": pa.array(ms.tolist(), pa.int64()),
                        **{c: pa.array(g[c].astype("float64").tolist(), pa.float64()) for c in ("open", "high", "low", "close") },
                        "volume": pa.array(g["volume"].astype("float64").tolist() if "volume" in g else [None] * len(g), pa.float64())})
        path = out / "intraday" / sym / f"{key}.parquet"; path.parent.mkdir(parents=True, exist_ok=True)
        pq.write_table(tbl, path, compression="snappy")
        months.append({"month": key, "bars": len(g)})
    write_json(out / "intraday" / sym / "index.json", {"schema": "ahq.intraday.index.v1", "symbol": sym, "timezone": meta["intraday_tz"],
               "source": meta["price_source"], "asOf": meta["asOf"], "months": months})
    meta["symbols"].setdefault(sym, {})["intraday"] = {"months": len(months), "first": months[0]["month"], "last": months[-1]["month"]}

# ------------------------------------------------------------------ output
def write_json(path: Path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w") as fh: json.dump(obj, fh, separators=(",", ":"), allow_nan=False)

# ------------------------------------------------------------------ announcements
ANN_KINDS = {"concall", "results", "investor_presentation", "board_meeting", "dividend", "corporate_action", "acquisition",
             "order_win", "credit_rating", "management_change", "shareholder_meeting", "press_release", "regulatory",
             "routine", "other"}
NSE_LINK = re.compile(r"^https://(nsearchives\.nseindia\.(com|in)|archives\.nseindia\.com|www\.nseindia\.com)/", re.I)

_BOILER = re.compile(r"^.{0,240}?\bhas (?:informed|intimated) the exchange\s*(?:about|regarding|that|of|on|for)?\s*[:\-]?\s*", re.I)

def clean_subject(s: str) -> str:
    """Display text only: drop NSE's '<Company> has informed the Exchange about' prefix and wrapping quotes."""
    s = (s or "").strip()
    t = _BOILER.sub("", s).strip()
    t = re.sub(r"^['\"]+|['\"]+\.?$", "", t).strip()
    if not t: return s
    return t[0].upper() + t[1:]

def _ist_iso(v):
    t = pd.Timestamp(v)
    if pd.isna(t): return None
    t = t.tz_localize("Asia/Kolkata") if t.tzinfo is None else t.tz_convert("Asia/Kolkata")
    return t.isoformat(timespec="seconds")

def build_announcements(path: Path, out: Path, meta, years: int = 3, per_symbol: int = 1000, latest_days: int = 7):
    """NSE announcements parquet (screener agent `announcements` command) -> announcements/{SYM}.json + latest.json.
    Only links to NSE's own archive are kept; attachments are never copied."""
    df = pd.read_parquet(path)
    need = {"symbol", "broadcast_at", "category", "subject", "url", "kind"}
    if not need <= set(df.columns):
        err("announcements file is missing columns", file=str(path), missing=sorted(need - set(df.columns))); return
    REPORT["files"].append(str(path))
    df = df[df["broadcast_at"].notna()].copy()
    df["broadcast_at"] = pd.to_datetime(df["broadcast_at"])
    cutoff = pd.Timestamp(dt.date.today()) - pd.DateOffset(years=years)
    df = df[df["broadcast_at"] >= cutoff]
    df["kind"] = df["kind"].where(df["kind"].isin(ANN_KINDS), "other")
    df["url"] = df["url"].where(df["url"].fillna("").str.match(NSE_LINK.pattern, case=False), None)
    df = df.sort_values("broadcast_at", ascending=False)
    txt = lambda v: v if isinstance(v, str) else ""
    def item(r, with_sym=False):
        o = {"t": _ist_iso(r.broadcast_at), "k": str(r.kind), "cat": txt(r.category)[:160], "s": clean_subject(txt(r.subject))[:600]}
        if txt(getattr(r, "concall", None)): o["c"] = r.concall
        if txt(r.url): o["u"] = r.url
        if with_sym:
            o["sym"] = r.symbol
            if isinstance(getattr(r, "company", None), str) and r.company: o["n"] = r.company
        return o
    for sym, g in df.groupby("symbol", sort=True):
        sym = clean_symbol(sym)
        if not sym: continue
        g = g.head(per_symbol)
        items = [item(r) for r in g.itertuples(index=False)]
        company = next((c for c in g.get("company", pd.Series(dtype=str)) if isinstance(c, str) and c), None)
        doc = {"schema": "ahq.announcements.v1", "symbol": sym, "source": "NSE corporate announcements",
               "asOf": meta["asOf"], "timezone": "Asia/Kolkata", "items": items}
        if company: doc["name"] = company
        write_json(out / "announcements" / f"{sym}.json", doc)
        meta["symbols"].setdefault(sym, {})["announcements"] = {
            "count": len(items), "concalls": int(g["kind"].eq("concall").sum()), "last": items[0]["t"] if items else None}
    recent = df[(df["broadcast_at"] >= df["broadcast_at"].max() - pd.Timedelta(days=latest_days)) & (df["kind"] != "routine")].head(2000)
    write_json(out / "announcements" / "latest.json", {"schema": "ahq.announcements.latest.v1", "source": "NSE corporate announcements",
               "asOf": meta["asOf"], "timezone": "Asia/Kolkata", "items": [item(r, True) for r in recent.itertuples(index=False)]})

def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--in", dest="inp", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--source", required=True, help="where the data comes from — shown on every pane")
    ap.add_argument("--unit", default="crore", help="unit of statement values, e.g. crore, lakh, million, units")
    ap.add_argument("--currency", default="INR")
    ap.add_argument("--fy-end-month", type=int, default=3, help="financial-year end month (3 = March for India)")
    ap.add_argument("--intraday-tz", default="Asia/Kolkata", help="timezone of naive intraday timestamps")
    ap.add_argument("--price-source", help="source shown on price charts, if different from --source")
    ap.add_argument("--shares", help="parquet with symbol, period_end, shares_crore (paid-up capital / face value) for per-share ratios")
    ap.add_argument("--announcements", help="nse_announcements.parquet from the screener agent's `announcements` command")
    ap.add_argument("--intraday-dir", help="read intraday bars from this folder instead of <in>/prices/intraday (Upstox SYM/year=/month= layout supported)")
    a = ap.parse_args(argv)
    raw, out = Path(a.inp), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    meta = {"source": a.source, "price_source": a.price_source or a.source, "unit": a.unit, "currency": a.currency, "fy_end_month": a.fy_end_month, "intraday_tz": a.intraday_tz,
            "asOf": dt.date.today().isoformat(), "symbols": {}}
    if a.shares:
        sh = pd.read_parquet(a.shares)
        meta["shares"] = {s: list(zip(g["period_end"].astype(str), g["shares_crore"].astype(float))) for s, g in sh.groupby("symbol")}
    build_fundamentals(raw, out, meta)
    build_daily(raw, out, meta)
    build_intraday(raw, out, meta, Path(a.intraday_dir) if a.intraday_dir else None)
    if a.announcements: build_announcements(Path(a.announcements), out, meta)
    manifest = {"schema": "ahq.manifest.v1", "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
                "source": a.source, "priceSource": a.price_source or a.source, "currency": a.currency, "unit": a.unit, "symbols": meta["symbols"]}
    write_json(out / "manifest.json", manifest)
    REPORT["summary"] = {"symbols": len(meta["symbols"]), "files_read": len(REPORT["files"]), "warnings": len(REPORT["warnings"]), "errors": len(REPORT["errors"]),
                         "unmapped_labels": len(REPORT["unmapped_labels"])}
    with open(out / "report.json", "w") as fh: json.dump(REPORT, fh, indent=1, default=str)
    s = REPORT["summary"]
    print(f"Built {s['symbols']} symbols from {s['files_read']} files → {out}  ·  {s['warnings']} warnings, {s['errors']} errors, {s['unmapped_labels']} unmapped labels (see report.json)")
    return 1 if REPORT["errors"] else 0

if __name__ == "__main__":
    sys.exit(main())
