"""Canonical line items for AHQ fundamentals and the labels that map onto them.

Each entry: code -> (statement, display label, [aliases]). Matching is case-insensitive and
ignores punctuation, "total", currency/unit suffixes and extra spaces (see normalise()).
Labels that match nothing are kept under "other" with their original text — never dropped.
"""
import re

ITEMS = {
    # ---------------- income statement
    "revenue":          ("income", "Revenue", ["revenue", "revenues", "revenue from operations", "sales", "net sales", "total revenue", "income from operations", "turnover", "operating revenue", "total revenue from operations"]),
    "other_income":     ("income", "Other income", ["other income", "non operating income"]),
    "total_income":     ("income", "Total income", ["total income"]),
    "cogs":             ("income", "Cost of revenue", ["cost of revenue", "cost of revenues", "cost of goods sold", "cogs", "cost of sales", "cost of materials consumed", "raw material cost", "material cost"]),
    "gross_profit":     ("income", "Gross profit", ["gross profit"]),
    "employee_cost":    ("income", "Employee cost", ["employee cost", "employee benefits expense", "employee benefit expenses", "staff cost", "salaries and wages"]),
    "rnd":              ("income", "R&D", ["research and development", "r d", "rnd", "research development"]),
    "sga":              ("income", "SG&A", ["sga", "sg a", "selling general and administrative", "selling general administrative", "selling general and administrative expenses"]),
    "other_expenses":   ("income", "Other expenses", ["other expenses", "other operating expenses"]),
    "total_expenses":   ("income", "Total expenses", ["total expenses", "expenses", "total operating expenses"]),
    "ebitda":           ("income", "EBITDA", ["ebitda", "operating profit before depreciation", "pbdit"]),
    "depreciation":     ("income", "Depreciation & amortisation", ["depreciation", "depreciation and amortisation", "depreciation and amortization", "depreciation and amortisation expense", "d a"]),
    "ebit":             ("income", "Operating income (EBIT)", ["ebit", "operating income", "operating profit", "profit from operations"]),
    "interest":         ("income", "Interest expense", ["interest", "interest expense", "finance cost", "finance costs", "interest and finance charges"]),
    "pbt":              ("income", "Profit before tax", ["profit before tax", "pbt", "pretax income", "pre tax income", "income before tax", "earnings before tax"]),
    "tax":              ("income", "Tax", ["tax", "tax expense", "income tax", "income tax expense", "provision for tax", "total tax expense"]),
    "net_income":       ("income", "Net income", ["net income", "net profit", "profit after tax", "pat", "profit for the year", "profit for the period", "net profit after tax"]),
    "eps":              ("income", "EPS (basic)", ["eps", "basic eps", "eps basic", "earnings per share", "earnings per share basic"]),
    "eps_diluted":      ("income", "EPS (diluted)", ["diluted eps", "eps diluted", "earnings per share diluted"]),
    "shares":           ("income", "Shares outstanding", ["shares outstanding", "no of shares", "number of shares", "weighted average shares", "equity shares"]),
    "dps":              ("income", "Dividend per share", ["dividend per share", "dps"]),
    # ---------------- balance sheet
    "cash":             ("balance", "Cash & equivalents", ["cash", "cash and cash equivalents", "cash equivalents", "cash and bank balances", "cash bank"]),
    "st_investments":   ("balance", "Short-term investments", ["current investments", "short term investments"]),
    "receivables":      ("balance", "Receivables", ["receivables", "trade receivables", "accounts receivable", "debtors", "sundry debtors"]),
    "inventory":        ("balance", "Inventory", ["inventory", "inventories", "stock in trade"]),
    "current_assets":   ("balance", "Current assets", ["current assets", "total current assets"]),
    "ppe":              ("balance", "Property, plant & equipment", ["ppe", "property plant and equipment", "property plant equipment", "fixed assets", "net block", "tangible assets"]),
    "cwip":             ("balance", "Capital work in progress", ["capital work in progress", "cwip"]),
    "goodwill":         ("balance", "Goodwill", ["goodwill"]),
    "intangibles":      ("balance", "Intangible assets", ["intangible assets", "intangibles", "other intangible assets"]),
    "lt_investments":   ("balance", "Long-term investments", ["investments", "non current investments", "long term investments"]),
    "total_assets":     ("balance", "Total assets", ["total assets", "assets"]),
    "payables":         ("balance", "Payables", ["payables", "trade payables", "accounts payable", "creditors", "sundry creditors"]),
    "st_debt":          ("balance", "Short-term debt", ["short term borrowings", "current borrowings", "short term debt"]),
    "current_liabilities": ("balance", "Current liabilities", ["current liabilities", "total current liabilities"]),
    "lt_debt":          ("balance", "Long-term debt", ["long term borrowings", "non current borrowings", "long term debt"]),
    "total_debt":       ("balance", "Total debt", ["borrowings", "total debt", "total borrowings", "debt"]),
    "total_liabilities": ("balance", "Total liabilities", ["total liabilities", "liabilities"]),
    "share_capital":    ("balance", "Share capital", ["share capital", "equity share capital", "equity capital"]),
    "reserves":         ("balance", "Reserves", ["reserves", "reserves and surplus", "other equity"]),
    "equity":           ("balance", "Shareholders' equity", ["equity", "total equity", "shareholders equity", "shareholders funds", "net worth", "total shareholders equity"]),
    "minority":         ("balance", "Non-controlling interest", ["minority interest", "non controlling interest", "non controlling interests"]),
    "total_liabilities_equity": ("balance", "Total liabilities & equity", ["total liabilities and equity", "total equity and liabilities", "total liabilities and shareholders equity"]),
    # ---------------- cash flow
    "cfo":              ("cashflow", "Operating cash flow", ["cfo", "cash from operating activities", "cash flow from operating activities", "net cash from operating activities", "operating cash flow", "net cash generated from operating activities"]),
    "capex":            ("cashflow", "Capital expenditure", ["capex", "capital expenditure", "purchase of fixed assets", "purchase of property plant and equipment", "purchase of ppe"]),
    "cfi":              ("cashflow", "Investing cash flow", ["cfi", "cash from investing activities", "cash flow from investing activities", "net cash used in investing activities", "investing cash flow"]),
    "cff":              ("cashflow", "Financing cash flow", ["cff", "cash from financing activities", "cash flow from financing activities", "net cash used in financing activities", "financing cash flow"]),
    "dividends_paid":   ("cashflow", "Dividends paid", ["dividends paid", "dividend paid"]),
    "buybacks":         ("cashflow", "Share buybacks", ["buyback of shares", "share buyback", "repurchase of shares"]),
    "net_change_cash":  ("cashflow", "Net change in cash", ["net change in cash", "net cash flow", "net increase in cash", "net increase decrease in cash"]),
    "fcf":              ("cashflow", "Free cash flow", ["fcf", "free cash flow"]),
}

STATEMENTS = ("income", "balance", "cashflow")

_DROP = re.compile(r"\b(rs|inr|usd|crore|crores|cr|lakh|lakhs|mn|million|bn|billion|in)\b")

def normalise(label: str) -> str:
    s = str(label).lower().replace("&", " and ")
    s = re.sub(r"\(.*?\)", " ", s)                 # drop "(₹ Cr)", "(net)" etc.
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    s = _DROP.sub(" ", s)
    return re.sub(r"\s+", " ", s).strip()

ALIASES = {}
for code, (_st, _lbl, names) in ITEMS.items():
    for n in names:
        ALIASES.setdefault(normalise(n), code)
    ALIASES.setdefault(normalise(code.replace("_", " ")), code)

def match(label: str):
    """Return the canonical code for a line-item label, or None if unknown."""
    return ALIASES.get(normalise(label))
