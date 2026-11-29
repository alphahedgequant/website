# AHQ data on Cloudflare R2

AHQ's own financial data lives as **static files on Cloudflare R2**. The website reads them
directly from the browser, so there is no database or server to run. Expected cost for ~100 GB:
about ₹15–160 a month (R2 storage only; downloads are free).

```
your raw files ──► ahq_build.py ──► build/ ──► rclone ──► R2 bucket ──► data.alphahedgequant.com ──► website
```

## 1. One-time Cloudflare setup (you do this — keep keys out of chat)

1. Log in to Cloudflare → **R2 Object Storage** → *Create bucket* → name it `ahq-data`
   (location: Asia-Pacific). Cloudflare may ask for a payment card even on the free tier.
2. Bucket → **Settings → Custom Domains** → *Connect domain* → `data.alphahedgequant.com`.
   (alphahedgequant.com must be a zone on the same Cloudflare account. If it isn't, use the
   bucket's *Public development URL* for now — it is rate-limited, fine for testing only.)
3. Bucket → **Settings → CORS policy** → paste:
   ```json
   [{ "AllowedOrigins": ["https://www.alphahedgequant.com", "https://alphahedgequant.com"],
      "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["range", "accept"],
      "ExposeHeaders": ["content-length", "content-range", "etag"], "MaxAgeSeconds": 86400 }]
   ```
   (`range` is needed: intraday Parquet files are read in parts.)
4. Cache: **Caching → Cache Rules** → for hostname `data.alphahedgequant.com`, *Eligible for cache*,
   Edge TTL 1 day, Browser TTL 1 hour. Repeat visits are then served from Cloudflare's edge.
5. **R2 → Manage API tokens** → *Create token* with **Object Read & Write** on `ahq-data` only.
   Keep the Access Key ID / Secret on your laptop for rclone — they never go into the website.
6. In **Vercel → Project → Settings → Environment Variables** add
   `NEXT_PUBLIC_AHQ_DATA_URL = https://data.alphahedgequant.com` (Production), then redeploy.
   This is a public URL, not a secret. Until it is set, the site behaves exactly as before.

## 2. Put your raw data in folders

```
raw/
  fundamentals/        statements — CSV, XLSX or Parquet (formats below)
  prices/daily/        one file per symbol (TCS.csv) or one file with a symbol column
  prices/intraday/     same, timestamps in IST unless they carry a timezone
```

**Fundamentals — long format (best for bulk exports)**: one row per number.

| symbol | period_end | period_type | line_item | value |
|---|---|---|---|---|
| TCS | 2026-03-31 | annual | Revenue from operations | 2,55,324 |
| TCS | 2025-12-31 | quarterly | Net profit | 12,380 |

**Fundamentals — wide format (screener-style workbooks)**: file named `SYMBOL_anything.xlsx`;
first column = line items, a header row of periods (`Mar 2026`, `FY26`, `Q2 FY26`, `2026-03-31`).
One sheet per statement; sheet names containing *quarter* are read as quarterly.

Line-item names are matched to a standard list (`line_items.py`, ~60 items with aliases such as
"Sales", "Revenue from operations", "Net profit", "PAT", "Finance costs"). Anything unrecognised is
**kept** and shown under its own label, and listed in `report.json` so you can add an alias.

**Prices**: columns `date, open, high, low, close, volume` (+ optional `adj_close`, `symbol`).
Symbols like `TCS.NS` become `TCS`.

## 3. Build, check, upload

```bash
pip install pandas pyarrow openpyxl
python3 scripts/data/ahq_build.py --in raw/ --out build/ --source "AHQ dataset (your source name)" --unit crore --currency INR
# read build/report.json — warnings for broken identities, duplicate periods, OHLC problems, unmapped labels
```

The builder never changes a number. Checks (gross profit = revenue − cost of revenue, total assets =
liabilities + equity, high ≥ open/close ≥ low, duplicate dates) only produce warnings.

Upload with [rclone](https://rclone.org/) (resumable, parallel):

```bash
rclone config        # new remote "r2": type s3, provider Cloudflare, your R2 keys, endpoint https://<ACCOUNT_ID>.r2.cloudflarestorage.com
rclone sync build/ r2:ahq-data --exclude report.json --transfers 32 --checksum --progress
rclone copy raw/ r2:ahq-data-archive --transfers 32 --progress   # optional: keep originals (separate private bucket)
```

At 50 Mbps upload, 100 GB takes roughly 4–5 hours. Re-running `sync` uploads only changed files.

## 4. What lights up on the site

| Where | With the dataset | Without it |
|---|---|---|
| Terminal → Financials (FA) | Income · Balance sheet · Cash flow · Ratios, Annual/Quarterly, YoY | Company summary feed |
| Terminal → Chart (GP) | 1Y / 5Y / Max ranges from daily history | Upstox 5-minute history |
| Stock page | "Financial statements" section | Section hidden |

Every view prints the dataset's source and build date. Values calculated from reported lines
(e.g. free cash flow = operating cash flow − capex) are underlined and the formula is shown.

## Output layout (for reference)

```
manifest.json                        coverage per symbol
fundamentals/{SYM}.json              ahq.fundamentals.v1 — periods newest first
prices/daily/{SYM}.json              ahq.daily.v1 — columnar t/o/h/l/c/v
intraday/{SYM}/index.json            months available
intraday/{SYM}/{YYYY-MM}.parquet     ts (epoch ms UTC), open, high, low, close, volume — snappy
screener/fundamentals-latest.json    latest annual period per symbol
```

Tests: `python3 -m unittest scripts/data/tests/test_ahq_build.py` and `node --test tests/ahqData.test.mjs`.

**Licensing:** only publish data you have the right to show publicly. Vendor/terminal exports
(Capitaline, Prowess, Refinitiv, Bloomberg) usually forbid redistribution.
