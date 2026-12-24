"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Flag from "@/components/Flag";
import {WORKBOOK_TICKERS} from "@/lib/terminalWorkbookStory";
import { useRouter } from "next/navigation";
import { api } from "@/lib/config";
import { dataEnabled, getRatios } from "@/lib/ahqData.mjs";
import { RATIO_DEFS, valuation } from "@/lib/ratios.mjs";
import { SCREENER_MARKETS } from "@/lib/intlScreener.mjs";
import { MARKET_REGIONS } from "@/lib/marketSummary.mjs";
import { LatestAnnouncements } from "@/components/Announcements";

// ── markets ─────────────────────────────────────────────
const MARKETS = {
  NSE: { scr: "/api/screener", idx: "/api/indices", cur: "₹", label: "NSE · India", delay: "provider feed · quote freshness not verified" },
  US: { scr: "/api/us-screener", idx: "/api/us-indices", cur: "$", label: "US · NYSE/NASDAQ", delay: "Yahoo Finance chart · timestamped, delayed quotes" },
  // International markets (every entry in SCREENER_MARKETS): served by this site from Yahoo daily bars (technicals computed by AHQ).
  ...Object.fromEntries(Object.entries(SCREENER_MARKETS).map(([id, m]) => [id, { scr: `/api/intl-screener?market=${id}`, idx: `/api/intl-indices?market=${id}`,
    cur: id === "UK" || id === "ZA" ? "" : m.currency, label: m.label, delay: "Yahoo Finance daily bars · delayed quotes", direct: true, intl: true, country: m.country, priceBuckets: m.priceBuckets, title: m.name.toUpperCase() }])),
};
const MARKET_FLAG = { NSE: "IN", US: "US", ...Object.fromEntries(Object.keys(SCREENER_MARKETS).map((m) => [m, m])) };
const MARKET_NAME = { NSE: "Indian (NSE)", US: "United States", JP: "Japanese", HK: "Hong Kong", CN: "China A-share", UK: "UK (London)", DE: "German", FR: "French", CA: "Canadian", AU: "Australian", KR: "South Korean", TW: "Taiwanese",
  CH: "Swiss", NL: "Dutch", ES: "Spanish", IT: "Italian", SE: "Swedish", BR: "Brazilian", MX: "Mexican", SG: "Singapore", ID: "Indonesian", MY: "Malaysian", SA: "Saudi", ZA: "South African" };
// Price with the market's unit: London shares are quoted in pence (GBp), a few in pounds.
const px = (v, market, row) => {
  if (!(typeof v === "number" && v > 0)) return "—";
  if (market === "UK") return row?.currency === "GBP" ? "£" + fmt(v) : fmt(v) + "p";
  // Johannesburg quotes in cents; a few Singapore listings trade in US dollars.
  if (market === "ZA") return Math.round(v).toLocaleString("en-US") + "c";
  if (market === "SG" && row?.currency === "USD") return "US$" + fmt(v);
  // Won and rupiah trade in whole units; everything else to two decimals.
  return (MARKETS[market]?.cur || "") + (market === "KR" || market === "ID" ? Math.round(v).toLocaleString("en-US") : fmt(v));
};

// ── formatting ──────────────────────────────────────────
const fmt = (v, d = 2) => (v == null || isNaN(v) ? "-" : Number(v).toFixed(d));
const fmtCap = (v, mkt) => {
  if (v == null) return "-";
  // US and the Japan / Hong Kong / China / UK markets carry market cap in US dollars.
  if (mkt === "US" || MARKETS[mkt]?.intl) {
    if (v >= 1e12) return "$" + (v / 1e12).toFixed(2) + "T";
    if (v >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    return "$" + (v / 1e6).toFixed(0) + "M";
  }
  const cr = v / 1e7;
  if (cr >= 100000) return (cr / 100000).toFixed(2) + "L Cr";
  if (cr >= 1000) return (cr / 1000).toFixed(2) + "k Cr";
  return cr.toFixed(0) + " Cr";
};
const fmtVol = (v, mkt = "NSE") => (v ? Number(v).toLocaleString(mkt === "NSE" ? "en-IN" : "en-US") : "-");
const fmtCr = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : "₹" + Number(v).toLocaleString("en-IN",{maximumFractionDigits:0}) + " Cr");
const pctCls = (v) => ((v ?? 0) > 0 ? "tick-up" : (v ?? 0) < 0 ? "tick-down" : "text-muted");

// ── filters (Finviz layout: label left, dropdown right) ─
const F = {
  descriptive: [
    ["sector", "Sector", ["Any"], (r, v) => r.sector === v],
    ["industry", "Industry", ["Any"], (r, v) => r.industry === v],
    ["marketCap", "Market Cap.", "__MC__", (r, v) => {
      if (v.includes("$")) {
        const b = (r.marketCap ?? 0) / 1e9;
        if (v.startsWith("Mega")) return b > 200;
        if (v.startsWith("Large")) return b >= 10 && b <= 200;
        if (v.startsWith("Mid")) return b >= 2 && b < 10;
        if (v.startsWith("Small")) return b > 0 && b < 2;
        return true;
      }
      const cr = (r.marketCap ?? 0) / 1e7;
      if (v.startsWith("Mega")) return cr > 500000;
      if (v.startsWith("Large")) return cr >= 100000 && cr <= 500000;
      if (v.startsWith("Mid")) return cr >= 20000 && cr < 100000;
      if (v.startsWith("Small")) return cr > 0 && cr < 20000;
      return true;
    }],
    ["dividend", "Dividend Yield", ["Any", "None (0%)", "Positive (>0%)", "Over 2%", "Over 4%"], (r, v) => {
      const d = r.dividend ?? 0;
      if (v.startsWith("None")) return !d;
      if (v.startsWith("Positive")) return d > 0;
      if (v === "Over 2%") return d > 2;
      if (v === "Over 4%") return d > 4;
      return true;
    }],
    ["price", "Price", "__PRICE__", (r, v) => {
      const p = r.price ?? 0;
      const n = v.replace(/,/g, "").match(/[\d.]+/g)?.map(Number) || [];
      if (v.startsWith("Under")) return p > 0 && p < n[0];
      if (v.startsWith("Over")) return p >= n[0];
      if (n.length === 2) return p >= n[0] && p < n[1];
      return true;
    }],
    ["volume", "Current Volume", ["Any", "Over 1M", "Over 5M", "Over 10M", "Over 50M"], (r, v) => {
      const m = { "Over 1M": 1e6, "Over 5M": 5e6, "Over 10M": 1e7, "Over 50M": 5e7 };
      return (r.volume ?? 0) > m[v];
    }],
    ["target", "Analyst Target", ["Any", "Above Price (upside)", "10%+ Upside", "Below Price"], (r, v) => {
      if (!r.targetPrice || !r.price) return false;
      const up = ((r.targetPrice - r.price) / r.price) * 100;
      if (v.startsWith("Above")) return up > 0;
      if (v.startsWith("10%")) return up > 10;
      if (v.startsWith("Below")) return up < 0;
      return true;
    }],
  ],
  fundamental: [
    ["pe", "P/E", ["Any", "Low (<15)", "Profitable (<25)", "High (>50)", "Negative/NA"], (r, v) => {
      if (v.startsWith("Low")) return r.pe > 0 && r.pe < 15;
      if (v.startsWith("Profitable")) return r.pe > 0 && r.pe < 25;
      if (v.startsWith("High")) return r.pe > 50;
      if (v.startsWith("Negative")) return r.pe == null || r.pe <= 0;
      return true;
    }],
    ["fwdPe", "Forward P/E", ["Any", "Low (<15)", "Under 25", "High (>40)"], (r, v) => {
      if (v.startsWith("Low")) return r.fwdPe > 0 && r.fwdPe < 15;
      if (v.startsWith("Under")) return r.fwdPe > 0 && r.fwdPe < 25;
      if (v.startsWith("High")) return r.fwdPe > 40;
      return true;
    }],
    ["peg", "PEG", ["Any", "Under 1", "Under 2", "Over 2"], (r, v) => {
      if (v === "Under 1") return r.peg > 0 && r.peg < 1;
      if (v === "Under 2") return r.peg > 0 && r.peg < 2;
      if (v === "Over 2") return r.peg > 2;
      return true;
    }],
    ["ps", "P/S", ["Any", "Under 2", "Under 5", "Over 10"], (r, v) => {
      if (v === "Under 2") return r.ps > 0 && r.ps < 2;
      if (v === "Under 5") return r.ps > 0 && r.ps < 5;
      if (v === "Over 10") return r.ps > 10;
      return true;
    }],
    ["pb", "P/B", ["Any", "Under 1", "Under 3", "Over 5"], (r, v) => {
      if (v === "Under 1") return r.pb > 0 && r.pb < 1;
      if (v === "Under 3") return r.pb > 0 && r.pb < 3;
      if (v === "Over 5") return r.pb > 5;
      return true;
    }],
    ["evEbitda", "EV/EBITDA", ["Any", "Under 10", "Under 15", "Over 20"], (r, v) => {
      if (v === "Under 10") return r.evEbitda > 0 && r.evEbitda < 10;
      if (v === "Under 15") return r.evEbitda > 0 && r.evEbitda < 15;
      if (v === "Over 20") return r.evEbitda > 20;
      return true;
    }],
    ["roe", "Return on Equity", ["Any", "Positive (>0%)", "Over 10%", "Over 20%", "Negative"], (r, v) => {
      if (v.startsWith("Positive")) return (r.roe ?? -1) > 0;
      if (v === "Over 10%") return (r.roe ?? -1) > 10;
      if (v === "Over 20%") return (r.roe ?? -1) > 20;
      if (v === "Negative") return r.roe != null && r.roe < 0;
      return true;
    }],
    ["roa", "Return on Assets", ["Any", "Positive (>0%)", "Over 5%", "Over 10%"], (r, v) => {
      if (v.startsWith("Positive")) return (r.roa ?? -1) > 0;
      if (v === "Over 5%") return (r.roa ?? -1) > 5;
      if (v === "Over 10%") return (r.roa ?? -1) > 10;
      return true;
    }],
    ["debtEquity", "Debt/Equity", ["Any", "Debt free (0)", "Under 0.5", "Under 1", "Over 2"], (r, v) => {
      if (v.startsWith("Debt free")) return r.debtEquity != null && r.debtEquity < 0.005;
      if (v === "Under 0.5") return r.debtEquity != null && r.debtEquity < 0.5;
      if (v === "Under 1") return r.debtEquity != null && r.debtEquity < 1;
      if (v === "Over 2") return (r.debtEquity ?? 0) > 2;
      return true;
    }],
    ["grossMargin", "Gross Margin", ["Any", "Positive", "Over 30%", "Over 50%"], (r, v) => {
      if (v === "Positive") return (r.grossMargin ?? -1) > 0;
      if (v === "Over 30%") return (r.grossMargin ?? -1) > 30;
      if (v === "Over 50%") return (r.grossMargin ?? -1) > 50;
      return true;
    }],
    ["operatingMargin", "Operating Margin", ["Any", "Positive", "Over 15%", "Over 25%", "Negative"], (r, v) => {
      if (v === "Positive") return (r.operatingMargin ?? -1) > 0;
      if (v === "Over 15%") return (r.operatingMargin ?? -1) > 15;
      if (v === "Over 25%") return (r.operatingMargin ?? -1) > 25;
      if (v === "Negative") return r.operatingMargin != null && r.operatingMargin < 0;
      return true;
    }],
    ["netMargin", "Net Profit Margin", ["Any", "Positive", "Over 10%", "Over 20%", "Negative"], (r, v) => {
      if (v === "Positive") return (r.netMargin ?? -1) > 0;
      if (v === "Over 10%") return (r.netMargin ?? -1) > 10;
      if (v === "Over 20%") return (r.netMargin ?? -1) > 20;
      if (v === "Negative") return r.netMargin != null && r.netMargin < 0;
      return true;
    }],
    ["revenueGrowth", "Sales Growth TTM", ["Any", "Positive", "Over 10%", "Over 25%", "Negative"], (r, v) => {
      if (v === "Positive") return (r.revenueGrowth ?? -1) > 0;
      if (v === "Over 10%") return (r.revenueGrowth ?? -1) > 10;
      if (v === "Over 25%") return (r.revenueGrowth ?? -1) > 25;
      if (v === "Negative") return r.revenueGrowth != null && r.revenueGrowth < 0;
      return true;
    }],
    ["earningsGrowth", "EPS Growth TTM", ["Any", "Positive", "Over 10%", "Over 25%", "Negative"], (r, v) => {
      if (v === "Positive") return (r.earningsGrowth ?? -1) > 0;
      if (v === "Over 10%") return (r.earningsGrowth ?? -1) > 10;
      if (v === "Over 25%") return (r.earningsGrowth ?? -1) > 25;
      if (v === "Negative") return r.earningsGrowth != null && r.earningsGrowth < 0;
      return true;
    }],
    ["netProfitGrowth", "Net Profit Growth TTM", ["Any", "Positive", "Over 10%", "Over 25%", "Negative"], (r, v) => {
      if (v === "Positive") return (r.netProfitGrowth ?? -1) > 0;
      if (v === "Over 10%") return (r.netProfitGrowth ?? -1) > 10;
      if (v === "Over 25%") return (r.netProfitGrowth ?? -1) > 25;
      if (v === "Negative") return r.netProfitGrowth != null && r.netProfitGrowth < 0;
      return true;
    }],
    ["roce", "ROCE", ["Any", "Positive (>0%)", "Over 15%", "Over 25%", "Negative"], (r, v) => {
      if (v.startsWith("Positive")) return (r.roce ?? -1) > 0;
      if (v === "Over 15%") return (r.roce ?? -1) > 15;
      if (v === "Over 25%") return (r.roce ?? -1) > 25;
      if (v === "Negative") return r.roce != null && r.roce < 0;
      return true;
    }],
    ["interestCoverage", "Interest Coverage", ["Any", "Under 1.5", "Over 3", "Over 10"], (r, v) => {
      if (v === "Under 1.5") return r.interestCoverage != null && r.interestCoverage < 1.5;
      if (v === "Over 3") return (r.interestCoverage ?? -1) > 3;
      if (v === "Over 10") return (r.interestCoverage ?? -1) > 10;
      return true;
    }],
    ["revenueQYoY", "Sales Growth (Qtr YoY)", ["Any", "Positive", "Over 15%", "Over 30%", "Negative"], (r, v) => {
      if (v === "Positive") return (r.revenueQYoY ?? -1) > 0;
      if (v === "Over 15%") return (r.revenueQYoY ?? -1) > 15;
      if (v === "Over 30%") return (r.revenueQYoY ?? -1) > 30;
      if (v === "Negative") return r.revenueQYoY != null && r.revenueQYoY < 0;
      return true;
    }],
    ["profitQYoY", "Profit Growth (Qtr YoY)", ["Any", "Positive", "Over 20%", "Over 50%", "Negative"], (r, v) => {
      if (v === "Positive") return (r.profitQYoY ?? -1) > 0;
      if (v === "Over 20%") return (r.profitQYoY ?? -1) > 20;
      if (v === "Over 50%") return (r.profitQYoY ?? -1) > 50;
      if (v === "Negative") return r.profitQYoY != null && r.profitQYoY < 0;
      return true;
    }],
    ["revenueCagr3y", "Sales CAGR (3y)", ["Any", "Positive", "Over 10%", "Over 20%"], (r, v) => {
      if (v === "Positive") return (r.revenueCagr3y ?? -1) > 0;
      if (v === "Over 10%") return (r.revenueCagr3y ?? -1) > 10;
      if (v === "Over 20%") return (r.revenueCagr3y ?? -1) > 20;
      return true;
    }],
    ["fcf", "Free Cash Flow", ["Any", "Positive", "Negative"], (r, v) => {
      if (v === "Positive") return (r.fcf ?? -1) > 0;
      if (v === "Negative") return r.fcf != null && r.fcf < 0;
      return true;
    }],
    ["currentRatio", "Current Ratio", ["Any", "Under 1", "Over 1", "Over 1.5", "Over 2"], (r, v) => {
      if (v === "Under 1") return r.currentRatio != null && r.currentRatio < 1;
      if (v === "Over 1") return r.currentRatio != null && r.currentRatio > 1;
      if (v === "Over 1.5") return r.currentRatio != null && r.currentRatio > 1.5;
      if (v === "Over 2") return r.currentRatio != null && r.currentRatio > 2;
      return true;
    }],
  ],
  technical: [
    ["change", "Change", ["Any", "Up", "Up >2%", "Up >5%", "Down", "Down >2%", "Down >5%"], (r, v) => {
      const c = r.changePct ?? 0;
      if (v === "Up") return c > 0;
      if (v === "Up >2%") return c > 2;
      if (v === "Up >5%") return c > 5;
      if (v === "Down") return c < 0;
      if (v === "Down >2%") return c < -2;
      if (v === "Down >5%") return c < -5;
      return true;
    }],
    ["sma50", "50-Day SMA", ["Any", "Price above SMA50", "Price below SMA50"], (r, v) => {
      if (!r.sma50 || !r.price) return false;
      return v.includes("above") ? r.price > r.sma50 : r.price < r.sma50;
    }],
    ["sma200", "200-Day SMA", ["Any", "Price above SMA200", "Price below SMA200"], (r, v) => {
      if (!r.sma200 || !r.price) return false;
      return v.includes("above") ? r.price > r.sma200 : r.price < r.sma200;
    }],
    ["high52", "52-Week High/Low", ["Any", "Within 5% of High", "Within 10% of High", "Within 10% of Low", "Down >30% from High"], (r, v) => {
      if (!r.high52w || !r.low52w || !r.price) return false;
      const offH = ((r.high52w - r.price) / r.high52w) * 100;
      const offL = ((r.price - r.low52w) / r.low52w) * 100;
      if (v === "Within 5% of High") return offH <= 5;
      if (v === "Within 10% of High") return offH <= 10;
      if (v === "Within 10% of Low") return offL <= 10;
      if (v === "Down >30% from High") return offH > 30;
      return true;
    }],
    ["beta", "Beta", ["Any", "Under 1", "Over 1", "Over 1.5"], (r, v) => {
      if (v === "Under 1") return r.beta != null && r.beta < 1;
      if (v === "Over 1") return (r.beta ?? 0) > 1;
      if (v === "Over 1.5") return (r.beta ?? 0) > 1.5;
      return true;
    }],
    ["rsi14", "RSI (14)", ["Any", "Oversold (<30)", "Below 50", "Above 50", "Overbought (>70)"], (r, v) => {
      if (r.rsi14 == null) return false;
      return v.startsWith("Oversold") ? r.rsi14 < 30 : v === "Below 50" ? r.rsi14 < 50 : v === "Above 50" ? r.rsi14 > 50 : r.rsi14 > 70;
    }],
    ["perfMonth", "Performance (1M)", ["Any", "Up", "Up >5%", "Up >10%", "Down", "Down >5%", "Down >10%"], (r, v) => {
      const p = r.perfMonth; if (p == null) return false;
      const n = Number((v.match(/\d+/) || [0])[0]);
      return v.startsWith("Up") ? p > n : p < -n;
    }],
    ["gapOpen", "Open vs Prev Close", ["Any", "Gapped Up", "Gapped Down"], (r, v) => {
      if (!r.open || !r.prevClose) return false;
      return v === "Gapped Up" ? r.open > r.prevClose : r.open < r.prevClose;
    }],
  ],
};

// ── signals (Finviz Signal dropdown) ────────────────────
const SIGNALS = {
  "None (all stocks)": null,
  "Top Gainers": { sort: ["changePct", -1], pred: (r) => (r.changePct ?? 0) > 0 },
  "Top Losers": { sort: ["changePct", 1], pred: (r) => (r.changePct ?? 0) < 0 },
  "Most Active": { sort: ["volume", -1], pred: (r) => (r.volume ?? 0) > 0 },
  "New 52W High (within 2%)": { sort: ["changePct", -1], pred: (r) => r.high52w && r.price && (r.high52w - r.price) / r.high52w <= 0.02 },
  "Near 52W Low (within 5%)": { sort: ["changePct", 1], pred: (r) => r.low52w && r.price && (r.price - r.low52w) / r.low52w <= 0.05 },
  "Above SMA200": { sort: ["changePct", -1], pred: (r) => r.sma200 && r.price > r.sma200 },
  "Below SMA200": { sort: ["changePct", 1], pred: (r) => r.sma200 && r.price < r.sma200 },
  "Low P/E (<15)": { sort: ["pe", 1], pred: (r) => r.pe > 0 && r.pe < 15 },
  "Quality compounders": { sort: ["roce", -1], pred: (r) => r.roe > 15 && r.roce > 15 && r.debtEquity != null && r.debtEquity < 0.5 && (r.revenueCagr3y ?? -1) > 10, desc: "ROE & ROCE > 15%, debt/equity < 0.5, 3y sales CAGR > 10%" },
  "Debt-free growers": { sort: ["revenueGrowth", -1], pred: (r) => r.debtEquity != null && r.debtEquity < 0.005 && (r.revenueGrowth ?? -1) > 10 && (r.netProfitTTM ?? -1) > 0, desc: "No borrowings, profitable, TTM sales growth > 10%" },
  "Fast growers (TTM)": { sort: ["netProfitGrowth", -1], pred: (r) => (r.revenueGrowth ?? -1) > 20 && (r.netProfitGrowth ?? -1) > 20, desc: "TTM sales and profit growth both > 20%" },
  "Strong latest quarter": { sort: ["profitQYoY", -1], pred: (r) => (r.revenueQYoY ?? -1) > 15 && (r.profitQYoY ?? -1) > 20, desc: "Latest quarter: sales +15% and profit +20% year on year" },
  "Cash machines": { sort: ["fcf", -1], pred: (r) => (r.fcf ?? -1) > 0 && (r.cashConversion ?? 0) >= 1 && (r.netMargin ?? -1) > 10, desc: "Positive free cash flow, operating cash ≥ profit, net margin > 10%" },
  "Value with quality": { sort: ["pe", 1], pred: (r) => r.pe > 0 && r.pe < 15 && (r.roe ?? -1) > 15, desc: "P/E under 15 with ROE above 15%" },
  "Stretched balance sheets": { sort: ["interestCoverage", 1], pred: (r) => r.interestCoverage != null && r.interestCoverage < 1.5, desc: "EBIT covers interest less than 1.5×" },
  "High Dividend (>2%)": { sort: ["dividend", -1], pred: (r) => (r.dividend ?? 0) > 2 },
};

// ── view column sets ────────────────────────────────────
const VIEWS = {
  Overview: [["symbol","Ticker"],["name","Company"],["sector","Sector"],["industry","Industry"],["country","Country"],["marketCap","Market Cap"],["pe","P/E"],["price","Price"],["changePct","Change"],["volume","Volume"]],
  Snapshot: [["symbol","Ticker"],["name","Company"],["sector","Sector"],["marketCap","Market Cap"],["pe","P/E"],["pb","P/B"],["dividend","Dividend"],["roe","ROE"],["beta","Beta"],["price","Price"],["changePct","Change"]],
  Valuation: [["symbol","Ticker"],["marketCap","Market Cap"],["pe","P/E"],["fwdPe","Fwd P/E"],["peg","PEG"],["ps","P/S"],["pb","P/B"],["evEbitda","EV/EBITDA"],["price","Price"],["changePct","Change"]],
  Financial: [["symbol","Ticker"],["marketCap","Market Cap"],["roe","ROE"],["roa","ROA"],["debtEquity","Borrowings / Equity"],["netMargin","Net Profit M"],["revenueGrowth","Revenue Growth"],["earningsGrowth","EPS Growth"],["currentRatio","Current Ratio"],["dividend","Dividend"],["price","Price"],["changePct","Change"]],
  Ratios: [["symbol","Ticker"],["name","Company"],["roe","ROE"],["roce","ROCE"],["roa","ROA"],["operatingMargin","Op Margin"],["netMargin","Net Margin"],["debtEquity","Debt / Equity"],["currentRatio","Current Ratio"],["interestCoverage","Int. Cover"],["pe","P/E"],["pb","P/B"],["evEbitda","EV/EBITDA"]],
  Growth: [["symbol","Ticker"],["name","Company"],["latestQuarterPeriod","Latest Q"],["revenueQYoY","Sales Q YoY"],["profitQYoY","Profit Q YoY"],["revenueGrowth","Sales TTM"],["netProfitGrowth","Profit TTM"],["earningsGrowth","EPS TTM"],["revenueCagr3y","Sales CAGR 3y"],["profitCagr3y","Profit CAGR 3y"]],
  "Cash Flow": [["symbol","Ticker"],["name","Company"],["cashFlowFY","FY"],["cfo","Operating CF"],["fcf","Free CF"],["cashConversion","CFO / Profit"],["netDebt","Net Debt"],["cash","Cash"],["totalBorrowings","Borrowings"]],
  Financials: [["symbol","Ticker"],["name","Company"],["basis","Basis"],["latestQuarterPeriod","Latest Q"],["latestAnnualPeriod","Latest FY"],["revenueTTM","Revenue TTM"],["netProfitTTM","Net Profit TTM"],["ebitdaTTM","EBITDA TTM"],["epsTTM","EPS TTM"],["equity","Equity"],["totalBorrowings","Borrowings"],["cash","Cash"],["sharesOutstandingCrore","Shares (Cr)"],["bookValuePerShare","Book Value / Share"]],
  Filings: [["symbol","Ticker"],["name","Company"],["basis","Basis"],["sector","Provider Sector"],["industry","Provider Industry"],["classificationStatus","Classification"],["latestQuarterPeriod","Latest Quarter"],["latestAnnualPeriod","Latest FY"],["latestBalancePeriod","Latest Balance"],["latestCashFlowPeriod","Latest Cash Flow YTD"],["latestQuarterFirstPublicAt","First Public"],["latestQuarterVersions","Versions"],["filingCount","Filing Records"],["latestFilingAt","Latest Filing"],["latestFilingParsed","Parse Status"],["latestFilingUrl","NSE Source"]],
  Performance: [["symbol","Ticker"],["changePct","Change"],["volume","Volume"],["revenueGrowth","Sales TTM"],["earningsGrowth","EPS TTM"],["beta","Beta"],["targetPrice","Target"],["price","Price"]],
  Technical: [["symbol","Ticker"],["beta","Beta"],["sma50","SMA50"],["sma200","SMA200"],["high52w","52W High"],["low52w","52W Low"],["changePct","Change"],["price","Price"]],
  Returns: [["symbol","Ticker"],["name","Company"],["perfWeek","1W"],["perfMonth","1M"],["perfQuarter","3M"],["perfHalf","6M"],["perfYtd","YTD"],["perfYear","1Y"],["rsi14","RSI 14"],["volatility20","Vol 20d %"],["relVolume","Rel Vol"],["price","Price"]],
  TA: [["symbol","Ticker"],["price","Price"],["sma50","SMA50"],["sma200","SMA200"],["distSma50","vs SMA50"],["distSma200","vs SMA200"],["beta","Beta"],["changePct","Change"]],
  Basic: [["symbol","Ticker"],["name","Company"],["sector","Sector"],["marketCap","Market Cap"],["pe","P/E"],["price","Price"],["changePct","Change"],["volume","Volume"]],
  Stats: [["symbol","Ticker"],["marketCap","Market Cap"],["eps","EPS"],["roe","ROE"],["roa","ROA"],["netMargin","Profit M"],["revenueGrowth","Sales TTM"],["earningsGrowth","EPS TTM"],["beta","Beta"],["changePct","Change"]],
};
const VISUAL_VIEWS = ["Charts", "Tickers", "Maps"];
const SOON_VIEWS = ["Ownership", "ETF"];
const NEWS_VIEW = "News";
const SOON_COPY = {
  Ownership: { line: "Insider & institutional holdings, float and shareholding pattern.", note: "Connects to a holdings feed in the next data release." },
  News: { line: "Headlines, filings and corporate actions per ticker.", note: "Connects to a news feed in the next data release." },
  ETF: { line: "ETF holdings, expense ratios and exposure breakdowns.", note: "Activates once ETF instruments join the universe." },
};
const ORDER_FIELDS = [["symbol","Ticker"],["name","Company"],["sector","Sector"],["marketCap","Market Cap"],["pe","P/E"],["price","Price"],["changePct","Change"],["volume","Volume"],["revenueTTM","Revenue TTM"],["netProfitTTM","Net Profit TTM"],["epsTTM","EPS TTM"],["roe","ROE"],["currentRatio","Current Ratio"],["dividend","Dividend"]];
const PAGE_SIZE = 20;
const PCT_COLS = ["perfWeek","perfMonth","perfQuarter","perfHalf","perfYtd","perfYear","roe","roa","roce","grossMargin","operatingMargin","netMargin","ebitdaMargin","revenueGrowth","earningsGrowth","netProfitGrowth","revenueQYoY","profitQYoY","revenueCagr3y","profitCagr3y","dividend","earningsYield"];
const CR_COLS = ["revenueTTM","netProfitTTM","totalBorrowings","cash","totalAssets","cfoYtd","cfiYtd","cffYtd","capexYtd","ebitdaTTM","equity","netDebt","cfo","fcf"];
// Screener column -> method shown on hover (AHQ ratio definitions)
const COL_METHOD = { roe: "roePct", roce: "rocePct", roa: "roaPct", operatingMargin: "operatingMarginPct", netMargin: "netMarginPct", ebitdaMargin: "ebitdaMarginPct",
  debtEquity: "debtEquity", currentRatio: "currentRatio", interestCoverage: "interestCoverage", revenueGrowth: "revenueGrowthTTMPct", netProfitGrowth: "netProfitGrowthTTMPct",
  earningsGrowth: "epsGrowthTTMPct", revenueQYoY: "revenueQYoYPct", profitQYoY: "netProfitQYoYPct", revenueCagr3y: "revenueCagr3yPct", profitCagr3y: "netProfitCagr3yPct",
  revenueTTM: "revenueTTM", netProfitTTM: "netProfitTTM", ebitdaTTM: "ebitdaTTM", epsTTM: "epsTTM", cfo: "cfo", fcf: "fcf", cashConversion: "cfoToNetProfit", netDebt: "netDebt",
  equity: "equity", bookValuePerShare: "bookValuePerShare", sharesOutstandingCrore: "sharesCrore", pe: "pe", pb: "pb", ps: "ps", evEbitda: "evEbitda" };
// Japan / Hong Kong / China / UK rows: prices and technicals from daily bars, plus fundamentals AHQ computes from reported
// financials (market cap in USD). No dividends, analyst targets or beta.
const INTL_SIGNALS = ["None (all stocks)", "Top Gainers", "Top Losers", "Most Active", "New 52W High (within 2%)", "Near 52W Low (within 5%)", "Above SMA200", "Below SMA200", "Low P/E (<15)", "Value with quality"];
const INTL_ORDER_FIELDS = [["symbol","Ticker"],["name","Company"],["sector","Sector"],["marketCap","Market Cap"],["pe","P/E"],["pb","P/B"],["roe","ROE"],["price","Price"],["changePct","Change"],["volume","Volume"],["relVolume","Rel Volume"],["perfMonth","1M Return"],["perfYtd","YTD Return"],["perfYear","1Y Return"],["rsi14","RSI (14)"],["volatility20","Volatility 20d"]];
const INTL_HIDDEN_FILTERS = new Set(["dividend", "target", "beta"]);
const INTL_HIDDEN_COLS = new Set(["beta"]);
// Fundamental filters the computed fields can answer for these markets.
const INTL_FUNDAMENTAL_FILTERS = new Set(["pe", "ps", "pb", "evEbitda", "roe", "roa", "debtEquity", "grossMargin", "operatingMargin", "netMargin", "revenueGrowth", "earningsGrowth", "netProfitGrowth", "interestCoverage", "revenueCagr3y", "currentRatio"]);
const viewCols = (view, market) => {
  const cols = VIEWS[view] || VIEWS.Overview;
  return MARKETS[market]?.intl ? cols.filter(([c]) => !INTL_HIDDEN_COLS.has(c)) : cols;
};
const SCREEN_CHIPS = ["Quality compounders", "Debt-free growers", "Fast growers (TTM)", "Strong latest quarter", "Cash machines", "Value with quality", "Stretched balance sheets"];

// AHQ ratios row (screener/ratios-latest.json) -> the summary shape this page already understands.
function fromAhqRatios(r) {
  return {
    symbol: r.symbol, name: r.name || r.symbol, basis: r.basis || null, quarterlyCount: r.latestQuarter ? 1 : 0, annualCount: r.latestAnnual ? 1 : 0,
    roeTTMPct: r.roePct ?? null, roaTTMPct: r.roaPct ?? null, debtEquity: r.debtEquity ?? null, netProfitMarginTTMPct: r.netMarginPct ?? null,
    revenueGrowthTTMPct: r.revenueGrowthTTMPct ?? null, epsGrowthTTMPct: r.epsGrowthTTMPct ?? null, netProfitGrowthTTMPct: r.netProfitGrowthTTMPct ?? null,
    revenueTTM: r.revenueTTM ?? null, netProfitTTM: r.netProfitTTM ?? null, epsBasicTTM: r.epsTTM ?? null, currentRatio: r.currentRatio ?? null,
    totalBorrowings: r.totalDebt ?? null, sharesOutstandingCrore: r.sharesCrore ?? null, bookValuePerShare: r.bookValuePerShare ?? null,
    cash: r.cash ?? null, totalAssets: r.totalAssets ?? null, latestQuarterPeriod: r.latestQuarter || null, latestAnnualPeriod: r.latestAnnual || null,
    latestBalancePeriod: r.balanceAsOf || null, latestCashFlowPeriod: r.cashFlowFY || null, source: "AHQ dataset · NSE filings",
    ahq: { roce: r.rocePct ?? null, operatingMargin: r.operatingMarginPct ?? null, ebitdaMargin: r.ebitdaMarginPct ?? null, interestCoverage: r.interestCoverage ?? null,
      revenueQYoY: r.revenueQYoYPct ?? null, profitQYoY: r.netProfitQYoYPct ?? null, revenueCagr3y: r.revenueCagr3yPct ?? null, profitCagr3y: r.netProfitCagr3yPct ?? null,
      fcf: r.fcf ?? null, cfo: r.cfo ?? null, cashConversion: r.cfoToNetProfit ?? null, netDebt: r.netDebt ?? null, ebitdaTTM: r.ebitdaTTM ?? null,
      equity: r.equity ?? null, isBank: Boolean(r.isBank), ttmLabel: r.ttmLabel || null, cashFlowFY: r.cashFlowFY || null, raw: r },
  };
}

// ── visual views (all driven by real row data) ───────────
const heatColor = (p) => {
  if (p == null) return "rgba(148,163,184,0.08)";
  const x = Math.max(-6, Math.min(6, p)) / 6; // clamp ±6%
  if (x >= 0) return `rgba(45,212,130,${0.10 + x * 0.42})`;
  return `rgba(240,86,79,${0.10 + Math.abs(x) * 0.42})`;
};

function ChartsView({ rows, market, onPick }) {
  const c = MARKETS[market].cur;
  return (
    <div className="card mt-2 p-4 grid sm:grid-cols-2 gap-x-8 gap-y-4">
      {rows.map((r) => {
        const pos = r.high52w && r.low52w && r.price && r.high52w > r.low52w
          ? Math.min(1, Math.max(0, (r.price - r.low52w) / (r.high52w - r.low52w))) : null;
        return (
          <button key={r.symbol} data-ahq-event="screener_stock_opened" onClick={() => onPick(r.symbol)} className="text-left group">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-mono text-sm text-amber group-hover:underline">{r.symbol}</span>
              <span className={`font-mono text-xs ${pctCls(r.changePct)}`}>{r.changePct == null ? "—" : (r.changePct > 0 ? "+" : "") + r.changePct.toFixed(2) + "%"}</span>
            </div>
            {pos != null ? (
              <>
                <div className="relative range-track"><div className="absolute -top-[3px] range-knob" style={{ left: `calc(${pos * 100}% - 6px)` }} /></div>
                <div className="flex justify-between font-mono text-[10px] text-muted mt-1.5">
                  <span>{px(r.low52w, market, r)}</span><span className="text-body/70">{px(r.price, market, r)}</span><span>{px(r.high52w, market, r)}</span>
                </div>
              </>
            ) : <div className="text-[11px] text-muted py-2">52-week range unavailable</div>}
          </button>
        );
      })}
    </div>
  );
}

function TickersView({ rows, onPick }) {
  return (
    <div className="card mt-2 p-3 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
      {rows.map((r) => (
        <button key={r.symbol} data-ahq-event="screener_stock_opened" onClick={() => onPick(r.symbol)}
          className="rounded-lg border border-line px-2.5 py-2 text-left hover:border-amber/40 transition-colors"
          style={{ background: heatColor(r.changePct) }}>
          <div className="font-mono text-xs text-body truncate">{r.symbol}</div>
          <div className={`font-mono text-[11px] ${pctCls(r.changePct)}`}>{r.changePct == null ? "—" : (r.changePct > 0 ? "+" : "") + r.changePct.toFixed(2) + "%"}</div>
        </button>
      ))}
    </div>
  );
}

function SectorMap({ rows, market }) {
  const groups = {};
  for (const r of rows) {
    const s = r.sector || "Other";
    if (!groups[s]) groups[s] = { cap: 0, wsum: 0, n: 0 };
    const cap = r.marketCap || 0;
    groups[s].cap += cap;
    groups[s].wsum += (r.changePct ?? 0) * (cap || 1);
    groups[s].n += 1;
  }
  const tiles = Object.entries(groups)
    .map(([name, g]) => ({ name, cap: g.cap, n: g.n, avg: g.cap ? g.wsum / g.cap : 0 }))
    .sort((a, b) => b.cap - a.cap);
  const maxCap = Math.max(...tiles.map((t) => t.cap), 1);
  return (
    <div className="card mt-2 p-3">
      <div className="flex flex-wrap gap-2">
        {tiles.map((t) => {
          const w = 26 + Math.sqrt(t.cap / maxCap) * 74; // % basis, sqrt for area feel
          return (
            <div key={t.name} className="rounded-lg border border-line p-3 flex flex-col justify-between min-h-[88px]"
              style={{ background: heatColor(t.avg), flex: `1 1 ${w}%`, minWidth: 150 }}>
              <div className="text-[13px] text-body font-medium leading-tight">{t.name}</div>
              <div className="flex items-end justify-between mt-2">
                <span className="font-mono text-[10px] text-muted">{t.n} stk · {fmtCap(t.cap, market)}</span>
                <span className={`font-mono text-sm ${pctCls(t.avg)}`}>{t.avg > 0 ? "+" : ""}{t.avg.toFixed(2)}%</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="font-mono text-[10px] text-muted mt-3">Tile size ∝ aggregate market cap · color ∝ cap-weighted average change · {tiles.length} sectors</p>
    </div>
  );
}

function SoonPanel({ view }) {
  const copy = SOON_COPY[view] || {};
  return (
    <div className="card mt-2 p-10 flex flex-col items-center text-center">
      <div className="w-12 h-12 rounded-xl border border-line flex items-center justify-center mb-4" style={{ background: "linear-gradient(160deg,rgba(240,169,59,0.14),rgba(124,92,250,0.12))" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-amber"><path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"/></svg>
      </div>
      <h3 className="font-display text-lg text-body">{view}</h3>
      <p className="text-sm text-muted max-w-md mt-1.5">{copy.line}</p>
      <p className="font-mono text-[11px] text-amber/80 mt-4">{copy.note}</p>
    </div>
  );
}

export default function Markets() {
  const [indices, setIndices] = useState(null);
  const [indexState, setIndexState] = useState("loading");
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("loading");
  const [marketError, setMarketError] = useState(null);
  const [financialRows, setFinancialRows] = useState([]);
  const [financialStatus, setFinancialStatus] = useState("loading");
  const [financialMeta, setFinancialMeta] = useState(null);
  const [basis, setBasis] = useState("consolidated");
  const [refreshSeq, setRefreshSeq] = useState(0);
  const [quoteCheckedAt, setQuoteCheckedAt] = useState(null);
  const [indexCheckedAt, setIndexCheckedAt] = useState(null);
  const [filterTab, setFilterTab] = useState("descriptive");
  const [showFilters, setShowFilters] = useState(true);
  const [view, setView] = useState("Overview");
  const [active, setActive] = useState({});
  const [signal, setSignal] = useState("None (all stocks)");
  const [tickerQ, setTickerQ] = useState("");
  const [sort, setSort] = useState({ col: "symbol", dir: 1 });
  const [page, setPage] = useState(0);
  const [presets, setPresets] = useState([]);
  const [market, setMarket] = useState("NSE");
  const [searchQ, setSearchQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchIdx, setSearchIdx] = useState(0);
  const searchRef = useRef(null);
  const router = useRouter();

  // close search dropdown on outside click
  useEffect(() => {
    const onClick = (e) => { if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const switchMarket = (m) => {
    if (m === market) return;
    setMarket(m); setActive({}); setSignal("None (all stocks)");
    if (MARKETS[m]?.intl) { setSort((s) => (INTL_ORDER_FIELDS.some(([c]) => c === s.col) ? s : { col: "symbol", dir: 1 }));  }
    setTickerQ(""); setPage(0); setRows([]); setIndices(null); setIndexState("loading"); setStatus("loading"); setView("Overview");
    setFinancialRows([]); setFinancialMeta(null); setFinancialStatus(m === "NSE" ? "loading" : "idle"); setBasis("consolidated");
    setMarketError(null); setQuoteCheckedAt(null); setIndexCheckedAt(null);
  };

  useEffect(() => {
    try { setPresets(JSON.parse(localStorage.getItem("ahq_presets") || "[]")); } catch {}
  }, []);

  // Filing-based financial summaries are independent of the live quote provider.
  // Reporting basis is explicit; standalone values are never silently substituted.
  useEffect(() => {
    let alive = true;
    if (market !== "NSE") {
      setFinancialRows([]); setFinancialMeta(null); setFinancialStatus("idle");
      return () => { alive = false; };
    }
    setFinancialStatus("loading");
    // 1) AHQ dataset (R2): one ratio set per company, computed from NSE filings.
    // 2) Fallback: the owner-imported filings workbook (Neon), on the selected basis.
    (dataEnabled() ? getRatios().catch(() => null) : Promise.resolve(null)).then(doc => {
      if (!alive) return null;
      if (doc && doc.rows.length) {
        setFinancialRows(doc.rows.map(fromAhqRatios));
        setFinancialMeta({ ahq: true, asOf: doc.asOf, source: doc.source, coverage_count: doc.rows.length });
        setFinancialStatus("ready");
        return "ahq";
      }
      return fetch("/api/screener/fundamentals?view=summary&basis=" + basis, { cache: "no-store" })
      .then(async response => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok || body.ok !== true) throw new Error(body.error || "Financial dataset unavailable");
        return body;
      })
      .then(body => {
        if (!alive) return;
        setFinancialRows(body.status === "ready" && Array.isArray(body.items) ? body.items : []);
        setFinancialMeta(body.meta || null);
        setFinancialStatus(body.status === "ready" ? "ready" : body.status === "not_imported" ? "not_imported" : "unavailable");
      })
      .catch(() => { if (alive) { setFinancialRows([]); setFinancialMeta(null); setFinancialStatus("unavailable"); } });
    });
    return () => { alive = false; };
  }, [market, basis]);

  useEffect(() => {
    let alive = true;
    let busy = false;
    const controller = new AbortController();
    const wake = setTimeout(() => alive && setStatus(s => s === "loading" ? "waking" : s), 4000);
    async function load() {
      // Prevent overlapping 15-second requests and distinguish failure from stale data.
      if (busy) return;
      busy = true;
      const get = (path, opts) => !MARKETS[market].direct ? api(path, opts)
        : fetch(path, { cache: "no-store", signal: opts.signal }).then(async r => { if (!r.ok) { const e = new Error("HTTP " + r.status); e.status = r.status; throw e; } return r.json(); });
      const [idxResult, stocksResult] = await Promise.allSettled([
        get(MARKETS[market].idx, {signal: controller.signal}),
        get(MARKETS[market].scr, {signal: controller.signal})
      ]);
      busy = false;
      if (!alive) return;
      if (idxResult.status === "fulfilled" && idxResult.value?.success === true &&
          idxResult.value?.data && typeof idxResult.value.data === "object" && !Array.isArray(idxResult.value.data)) {
        const valid = Object.fromEntries(Object.entries(idxResult.value.data).filter(([,v]) => typeof (v?.value ?? v?.price) === "number" && (v.value ?? v.price) > 0));
        if (Object.keys(valid).length) {
          setIndices(valid); setIndexState("ok");
          setIndexCheckedAt(idxResult.value.fetchedAt || new Date().toISOString());
        } else { setIndices(null); setIndexState("unavailable"); }
      } else if (!(idxResult.status === "rejected" && idxResult.reason?.name === "AbortError")) { setIndices(null); setIndexState("unavailable"); }
      if (stocksResult.status === "fulfilled" && stocksResult.value?.success === true &&
          Array.isArray(stocksResult.value.data) && stocksResult.value.data.length > 0) {
        const body = stocksResult.value;
        setRows(body.data);
        setQuoteCheckedAt(body.fetchedAt || null);
        const hasValidPrice = body.data.some(r => typeof r.price === "number" && r.price > 0);
        setStatus(body.stale === true ? "stale" : hasValidPrice ? "live" : "financial");
        setMarketError(null);
      } else {
        const err = stocksResult.status === "rejected" ? stocksResult.reason : null;
        setMarketError(err?.code === "UPSTREAM_TIMEOUT" || err?.status === 504 ? "The data request timed out." :
          err?.status === 429 ? "The market provider is rate-limiting requests." :
          "The live quote provider could not supply a confirmed stock list.");
        if (market === "NSE" && financialStatus === "ready" && financialRows.length > 0) setStatus("financial");
        else setStatus("error");
      }
    }
    load();
    const interval = setInterval(() => {if(!document.hidden)load();},15000);
    const onFocus = () => {if(!document.hidden)load();};
    window.addEventListener("focus",onFocus);
    return () => {alive=false;clearTimeout(wake);clearInterval(interval);window.removeEventListener("focus",onFocus);controller.abort();};
  }, [market, refreshSeq, financialStatus, financialRows.length]);

  const displayRows = useMemo(() => {
    if (market !== "NSE") return rows.map(r => ({ ...r, sector: r.sector || "Unclassified", industry: r.industry || "Unclassified" }));
    const bySymbol = new Map();
    for (const f of financialRows) {
      const financialsAvailable = (f.quarterlyCount || 0) + (f.annualCount || 0) + (f.balanceCount || 0) + (f.cashFlowCount || 0) > 0;
      bySymbol.set(f.symbol, {
        symbol: f.symbol, name: f.name || f.symbol, sector: "Unclassified", industry: "Unclassified", country: "India",
        marketCap: null, pe: null, fwdPe: null, peg: null, ps: null, pb: null, evEbitda: null,
        price: null, change: null, changePct: null, volume: null, open: null, high: null, low: null, prevClose: null,
        dividend: null, beta: null, targetPrice: null, sma50: null, sma200: null, high52w: null, low52w: null,
        roe: f.roeTTMPct, roa: f.roaTTMPct, debtEquity: f.debtEquity, grossMargin: null, operatingMargin: null,
        netMargin: f.netProfitMarginTTMPct, revenueGrowth: f.revenueGrowthTTMPct, earningsGrowth: f.epsGrowthTTMPct,
        netProfitGrowth: f.netProfitGrowthTTMPct, revenueTTM: f.revenueTTM, netProfitTTM: f.netProfitTTM,
        epsTTM: f.epsBasicTTM, currentRatio: f.currentRatio, totalBorrowings: f.totalBorrowings,
        sharesOutstandingCrore: f.sharesOutstandingCrore, bookValuePerShare: f.bookValuePerShare, debtEquityMethod: f.debtEquityMethod,
        cash: f.cash, totalAssets: f.totalAssets, cfoYtd: f.cfoYtd, cfiYtd: f.cfiYtd, cffYtd: f.cffYtd, capexYtd: f.capexYtd,
        latestQuarterPeriod: f.latestQuarterPeriod, latestAnnualPeriod: f.latestAnnualPeriod,
        latestBalancePeriod: f.latestBalancePeriod, latestCashFlowPeriod: f.latestCashFlowPeriod,
        filingCount: f.filingCount, latestFilingAt: f.latestFilingAt, latestFilingUrl: f.latestFilingUrl,
        latestFilingParsed: f.latestFilingParsed, latestQuarterFirstPublicAt: f.latestQuarterFirstPublicAt,
        latestQuarterVersions: f.latestQuarterVersions, basis: f.basis, financialsAvailable, financials: f,
        ...(f.ahq ? { roce: f.ahq.roce, operatingMargin: f.ahq.operatingMargin, ebitdaMargin: f.ahq.ebitdaMargin, interestCoverage: f.ahq.interestCoverage,
          revenueQYoY: f.ahq.revenueQYoY, profitQYoY: f.ahq.profitQYoY, revenueCagr3y: f.ahq.revenueCagr3y, profitCagr3y: f.ahq.profitCagr3y,
          fcf: f.ahq.fcf, cfo: f.ahq.cfo, cashConversion: f.ahq.cashConversion, netDebt: f.ahq.netDebt, ebitdaTTM: f.ahq.ebitdaTTM, equity: f.ahq.equity,
          isBank: f.ahq.isBank, ttmLabel: f.ahq.ttmLabel, cashFlowFY: f.ahq.cashFlowFY, ahqRatios: f.ahq.raw } : {}),
        financialSource: f.source || "NSE filings workbook", priceSrc: "Unavailable"
      });
    }
    for (const q of rows) {
      const prev = bySymbol.get(q.symbol) || { symbol: q.symbol, name: q.name || q.symbol, country: "India", financialsAvailable: false };
      const price = typeof q.price === "number" && q.price > 0 ? q.price : null;
      const eps = prev.epsTTM;
      const derivedPe = price && eps > 0 ? price / eps : null;
      const derivedMarketCap = price && prev.sharesOutstandingCrore > 0 ? price * prev.sharesOutstandingCrore * 1e7 : null;
      const derivedPb = price && prev.bookValuePerShare > 0 ? price / prev.bookValuePerShare : null;
      const finalMarketCap = q.marketCap ?? derivedMarketCap;
      const derivedPs = finalMarketCap != null && prev.revenueTTM > 0 ? (finalMarketCap / 1e7) / prev.revenueTTM : null;
      const ahqVal = prev.ahqRatios ? valuation(prev.ahqRatios, { price, marketCapCr: finalMarketCap != null ? finalMarketCap / 1e7 : null }) : {};
      bySymbol.set(q.symbol, {
        ...prev, ...q,
        sector: q.sector || "Unclassified", industry: q.industry || "Unclassified",
        classificationStatus: q.classificationStatus || "unclassified",
        classificationProvider: q.classificationProvider || null,
        // NSE financial ratios stay on the selected workbook basis; no Yahoo basis substitution.
        roe: prev.financialsAvailable ? prev.roe : null,
        roa: prev.financialsAvailable ? prev.roa : null,
        debtEquity: prev.financialsAvailable ? prev.debtEquity : null,
        netMargin: prev.financialsAvailable ? prev.netMargin : null,
        revenueGrowth: prev.financialsAvailable ? prev.revenueGrowth : null,
        earningsGrowth: prev.financialsAvailable ? prev.earningsGrowth : null,
        netProfitGrowth: prev.financialsAvailable ? prev.netProfitGrowth : null,
        currentRatio: prev.financialsAvailable ? prev.currentRatio : null,
        // AHQ-only ratios are never replaced by provider values
        operatingMargin: prev.ahqRatios ? prev.operatingMargin ?? null : q.operatingMargin ?? null,
        evEbitda: q.evEbitda ?? ahqVal.evEbitda ?? null, evEbitdaSource: q.evEbitda != null ? "Yahoo Finance" : ahqVal.evEbitda != null ? "AHQ derived · (market cap + borrowings − cash) / TTM EBITDA" : null,
        earningsYield: ahqVal.earningsYieldPct ?? null,
        revenueTTM: prev.revenueTTM ?? null, netProfitTTM: prev.netProfitTTM ?? null, epsTTM: prev.epsTTM ?? null,
        totalBorrowings: prev.totalBorrowings ?? null, cash: prev.cash ?? null, totalAssets: prev.totalAssets ?? null,
        cfoYtd: prev.cfoYtd ?? null, cfiYtd: prev.cfiYtd ?? null, cffYtd: prev.cffYtd ?? null, capexYtd: prev.capexYtd ?? null,
        sharesOutstandingCrore: prev.sharesOutstandingCrore ?? null, bookValuePerShare: prev.bookValuePerShare ?? null,
        debtEquityMethod: prev.debtEquityMethod ?? null,
        marketCap: finalMarketCap, marketCapSource: q.marketCap != null ? "Yahoo Finance" : derivedMarketCap != null ? "AHQ derived · price × latest reported shares" : null,
        pe: q.pe ?? derivedPe, peSource: q.pe != null ? "Yahoo Finance" : derivedPe != null ? "AHQ derived · price / TTM EPS" : null,
        pb: q.pb ?? derivedPb, pbSource: q.pb != null ? "Yahoo Finance" : derivedPb != null ? "AHQ derived · price / latest book value per share" : null,
        ps: q.ps ?? derivedPs, psSource: q.ps != null ? "Yahoo Finance" : derivedPs != null ? "AHQ derived · market cap / TTM revenue" : null
      });
    }
    return [...bySymbol.values()];
  }, [rows, financialRows, market]);

  const filterDefs = useMemo(() => {
    const d = { descriptive: F.descriptive.map((x) => [...x]), fundamental: F.fundamental.map((x) => [...x]), technical: F.technical.map((x) => [...x]) };
    d.descriptive[0][2] = ["Any", ...new Set(displayRows.map((r) => r.sector).filter(Boolean))].sort((a, b) => (a === "Any" ? -1 : b === "Any" ? 1 : a.localeCompare(b)));
    d.descriptive[1][2] = ["Any", ...new Set(displayRows.map((r) => r.industry).filter(Boolean))].sort((a, b) => (a === "Any" ? -1 : b === "Any" ? 1 : a.localeCompare(b)));
    const mc = d.descriptive.find((x) => x[0] === "marketCap");
    const pf = d.descriptive.find((x) => x[0] === "price");
    if (MARKETS[market].intl) {
      pf[2] = MARKETS[market].priceBuckets;
      // Fields the daily-bar source does not have are not offered as filters.
      d.descriptive = d.descriptive.filter((x) => !INTL_HIDDEN_FILTERS.has(x[0]));
      d.technical = d.technical.filter((x) => !INTL_HIDDEN_FILTERS.has(x[0]));
      d.fundamental = d.fundamental.filter((x) => INTL_FUNDAMENTAL_FILTERS.has(x[0]));
      mc[2] = ["Any", "Mega (>$200B)", "Large ($10B-$200B)", "Mid ($2B-$10B)", "Small (<$2B)"];
    } else if (market === "US") {
      mc[2] = ["Any", "Mega (>$200B)", "Large ($10B-$200B)", "Mid ($2B-$10B)", "Small (<$2B)"];
      pf[2] = ["Any", "Under $20", "$20 to $100", "$100 to $500", "Over $500"];
    } else {
      mc[2] = ["Any", "Mega (>₹5L Cr)", "Large (₹1L-5L Cr)", "Mid (₹20k-1L Cr)", "Small (<₹20k Cr)"];
      pf[2] = ["Any", "Under ₹100", "₹100 to ₹500", "₹500 to ₹1000", "Over ₹1000"];
    }
    return d;
  }, [displayRows, market]);

  const allDefs = useMemo(() => [...filterDefs.descriptive, ...filterDefs.fundamental, ...filterDefs.technical], [filterDefs]);
  const tabsToRender = filterTab === "all"
    ? allDefs
    : filterDefs[filterTab];

  const filtered = useMemo(() => {
    let out = displayRows.map((r) => ({ ...r, country: r.country || MARKETS[market].country || (market === "US" ? "USA" : "India") }));
    if (tickerQ) out = out.filter((r) => r.symbol?.toLowerCase().includes(tickerQ.toLowerCase()) || r.name?.toLowerCase().includes(tickerQ.toLowerCase()));
    for (const [id, val] of Object.entries(active)) {
      if (!val || val === "Any") continue;
      const def = allDefs.find((d) => d[0] === id);
      if (def) out = out.filter((r) => def[3](r, val));
    }
    const sig = MARKETS[market].intl && !INTL_SIGNALS.includes(signal) ? null : SIGNALS[signal];
    if (sig) out = out.filter(sig.pred);
    const col = sig ? sig.sort[0] : sort.col;
    const dir = sig ? sig.sort[1] : sort.dir;
    const textCols = ["symbol", "name", "sector", "industry", "country"];
    return [...out].sort((a, b) =>
      textCols.includes(col)
        ? dir * String(a[col] ?? "").localeCompare(String(b[col] ?? ""))
        : dir * ((a[col] ?? -Infinity) - (b[col] ?? -Infinity))
    );
  }, [displayRows, tickerQ, active, signal, sort, allDefs, market]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const activeCount = Object.values(active).filter((v) => v && v !== "Any").length;

  const savePreset = () => {
    const name = window.prompt("Preset name:");
    if (!name) return;
    const next = [...presets.filter((p) => p.name !== name), { name, active, signal }];
    setPresets(next);
    try { localStorage.setItem("ahq_presets", JSON.stringify(next)); } catch {}
  };
  const loadPreset = (name) => {
    if (name === "__save") return savePreset();
    const p = presets.find((x) => x.name === name);
    if (p) { setActive(p.active); setSignal(p.signal); setPage(0); }
  };

  const exportCSV = () => {
    const cols = viewCols(view, market);
    const head = ["No.", ...cols.map(([, l]) => l)].join(",");
    const body = filtered.map((r, i) =>
      [i + 1, ...cols.map(([c]) => {
        const v = r[c];
        return typeof v === "string" ? `"${v.replaceAll('"', '""')}"` : v ?? "";
      })].join(",")
    ).join("\n");
    const blob = new Blob([head + "\n" + body], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ahq-screener-${view.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cell = (col, r) => {
    const v = r[col];
    switch (col) {
      case "symbol": if (MARKETS[market].intl) return <Link href={"/stock/" + encodeURIComponent(v) + "?market=" + market} prefetch={false} className="font-mono text-amber hover:underline" title={r.exchange || ""}>{v}</Link>;
        return <span className="inline-flex items-center gap-2"><Link href={"/stock/"+encodeURIComponent(v)+"?market="+market+(market==="NSE"?"&basis="+basis:"")} className="font-mono text-amber hover:underline cursor-pointer">{v}</Link>{market==="NSE"&&WORKBOOK_TICKERS.includes(v)&&<Link href={"/terminal?symbol="+encodeURIComponent(v)+"&tab=COMPANY"} className="rounded border border-amber/50 px-1.5 py-0.5 text-[10px] text-amber hover:bg-amber/10" title="Open uploaded research and historical financial data">Research</Link>}</span>;
      case "name": return <span className="text-body/90">{v || "-"}</span>;
      case "sector": case "industry": case "country": return <span className="text-body/80">{v || "-"}</span>;
      case "basis": return <span className="text-xs font-mono uppercase text-muted">{v || "—"}</span>;
      case "marketCap": return <span className="font-mono" title={r.marketCapSource || "Market capitalisation unavailable"}>{fmtCap(v, market)}</span>;
      case "pe": case "pb": case "ps": return <span className="font-mono" title={r[col + "Source"] || "Provider valuation unavailable"}>{fmt(v)}</span>;
      case "revenueTTM": case "netProfitTTM": case "totalBorrowings": case "cash": case "totalAssets": case "cfoYtd": case "cfiYtd": case "cffYtd": case "capexYtd":
      case "ebitdaTTM": case "equity": case "netDebt": case "cfo": case "fcf":
        return <span className={`font-mono ${(col === "fcf" || col === "netProfitTTM") && v < 0 ? "tick-down" : ""}`} title={r.ttmLabel && /TTM/.test(col) ? r.ttmLabel : "₹ crore; reported or derived as labelled"}>{fmtCr(v)}</span>;
      case "interestCoverage": case "cashConversion": case "debtEquity": case "currentRatio":
        return <span className="font-mono">{v == null ? "—" : fmt(v, 2) + "×"}</span>;
      case "cashFlowFY": return <span className="font-mono text-xs">{v || "—"}</span>;
      case "evEbitda": return <span className="font-mono" title={r.evEbitdaSource || "Unavailable"}>{fmt(v)}</span>;
      case "epsTTM": case "bookValuePerShare": return <span className="font-mono">{v == null ? "—" : "₹" + fmt(v)}</span>;
      case "sharesOutstandingCrore": return <span className="font-mono">{v == null ? "—" : fmt(v,3)}</span>;
      case "latestQuarterPeriod": case "latestAnnualPeriod": case "latestBalancePeriod": case "latestCashFlowPeriod":
        return <span className="font-mono text-xs">{v || "—"}</span>;
      case "latestQuarterFirstPublicAt": return <span className="font-mono text-xs">{v ? String(v).replace("T"," ").slice(0,19) : "—"}</span>;
      case "latestFilingAt": return <span className="font-mono text-xs">{v ? String(v).replace("T"," ").slice(0,19) : "—"}</span>;
      case "latestFilingParsed": return <span className="text-xs">{v === true ? "Parsed" : v === false ? "Index only" : "—"}</span>;
      case "latestFilingUrl": return v && typeof v === "string" && v.startsWith("https://nsearchives.nseindia.in/") ? <a href={v} target="_blank" rel="noreferrer" className="text-amber hover:underline text-xs">Open NSE filing ↗</a> : <span className="text-muted">—</span>;
      case "classificationStatus": return <span className="text-xs">{v === "provider_verified" ? "Provider verified" : v === "partial" ? "Partial" : "Unclassified"}</span>;
      case "changePct": return <span className={`font-mono ${pctCls(v)}`}>{v == null ? "-" : fmt(v) + "%"}</span>;
      case "volume": case "avgVolume20": return <span className="font-mono">{fmtVol(v, market)}</span>;
      case "price": return <span className="font-mono text-gain" title={r.priceSrc ? "Source: "+r.priceSrc+(r.priceAsOf ? " · "+r.priceAsOf : "") : "Provider quote unavailable"}>{px(v, market, r)}</span>;
      case "distSma50": case "distSma200": {
        const sma = col === "distSma50" ? r.sma50 : r.sma200;
        if (!sma || !r.price) return <span className="font-mono text-muted">-</span>;
        const d = ((r.price - sma) / sma) * 100;
        return <span className={`font-mono ${pctCls(d)}`}>{d > 0 ? "+" : ""}{d.toFixed(2)}%</span>;
      }
      default:
        if (PCT_COLS.includes(col)) return <span className={`font-mono ${pctCls(v)}`}>{v == null ? "-" : fmt(v) + "%"}</span>;
        return <span className="font-mono">{fmt(v)}</span>;
    }
  };

  const pageNumbers = useMemo(() => {
    if (pages <= 8) return Array.from({ length: pages }, (_, i) => i);
    const set = new Set([0, 1, 2, safePage - 1, safePage, safePage + 1, pages - 2, pages - 1]);
    return [...set].filter((i) => i >= 0 && i < pages).sort((a, b) => a - b);
  }, [pages, safePage]);

  const searchResults = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return [];
    return displayRows
      .filter((r) => r.symbol?.toLowerCase().includes(q) || r.name?.toLowerCase().includes(q) || r.sector?.toLowerCase().includes(q))
      .slice(0, 8);
  }, [searchQ, displayRows]);

  const goToStock = (sym) => {
    if (!sym) return;
    setSearchOpen(false); setSearchQ("");
    router.push(`/stock/${encodeURIComponent(sym)}?market=${market}${market === "NSE" ? "&basis=" + basis : ""}`);
  };

  const onSearchKey = (e) => {
    if (!searchOpen || searchResults.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setSearchIdx((i) => Math.min(searchResults.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSearchIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); goToStock(searchResults[searchIdx]?.symbol); }
    else if (e.key === "Escape") setSearchOpen(false);
  };

  const NSE_ONLY_VIEWS = ["Financials", "Filings", "Ratios", "Growth", "Cash Flow"];
  const visibleViewTabs = MARKETS[market].intl ? ["Overview", "Returns", "Technical", "TA", "Charts", "Maps"] : market === "NSE"
    ? [...Object.keys(VIEWS).filter(vw => !(financialMeta?.ahq && vw === "Filings")), NEWS_VIEW, ...VISUAL_VIEWS, ...SOON_VIEWS]
    : [...Object.keys(VIEWS).filter(vw => !NSE_ONLY_VIEWS.includes(vw)), ...VISUAL_VIEWS, ...SOON_VIEWS];

  return (
    <div className="max-w-shell mx-auto px-5 py-10">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
        <p className="eyebrow !mb-0">[ AHQ : SCREENER — {MARKETS[market].title || (market === "US" ? "US EQUITIES" : "NSE INDIA")} ]</p>
        <div className="flex rounded-lg border border-line overflow-x-auto max-w-full">
          {["NSE", "US"].map((m) => (
            <button key={m} data-ahq-event={market===m?undefined:"screener_market_switched"} onClick={() => switchMarket(m)}
              aria-pressed={market === m} aria-label={`${MARKET_NAME[m]} stocks`}
              className={`inline-flex items-center gap-2 px-4 py-1.5 text-sm font-mono transition-colors ${market === m ? "bg-amber text-ink font-medium" : "text-muted hover:text-body"}`}>
              <Flag code={MARKET_FLAG[m]} size={20} title="" />
              {m}
            </button>
          ))}
          <label className={`inline-flex items-center gap-2 border-l border-line px-3 text-sm font-mono transition-colors ${MARKETS[market].intl ? "bg-amber/15 text-body" : "text-muted"}`}>
            {MARKETS[market].intl && <Flag code={market} size={20} title="" />}
            <span className="sr-only">Other countries</span>
            <select value={MARKETS[market].intl ? market : ""} onChange={(e) => e.target.value && switchMarket(e.target.value)} data-ahq-event="screener_market_switched"
              className="max-w-[190px] cursor-pointer bg-transparent py-1.5 text-sm outline-none">
              <option value="" disabled className="bg-surface">Other countries</option>
              {Object.entries(MARKET_REGIONS).map(([region, ids]) => (
                <optgroup key={region} label={region} className="bg-surface">
                  {ids.filter((m) => SCREENER_MARKETS[m]).map((m) => <option key={m} value={m} className="bg-surface">{SCREENER_MARKETS[m].name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* ── SEARCH ─────────────────────────────────────── */}
      <div ref={searchRef} className="relative mb-6">
        <div className="glass flex items-center gap-3 px-4 py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-muted shrink-0">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            value={searchQ}
            onChange={(e) => { setSearchQ(e.target.value); setSearchOpen(true); setSearchIdx(0); }}
            onFocus={() => searchQ && setSearchOpen(true)}
            onKeyDown={onSearchKey}
            placeholder={`Search ${MARKETS[market].intl ? MARKETS[market].country : market === "US" ? "US" : "NSE"} stocks — name, ticker or sector…`}
            className="bg-transparent outline-none w-full text-body placeholder:text-muted text-[15px] font-body"
          />
          {searchQ && <button onClick={() => { setSearchQ(""); setSearchOpen(false); }} className="text-muted hover:text-body text-sm shrink-0">clear</button>}
        </div>
        {searchOpen && searchResults.length > 0 && (
          <div className="search-pop absolute z-30 left-0 right-0 mt-2 py-1.5 overflow-hidden">
            {searchResults.map((r, i) => (
              <button key={r.symbol} data-ahq-event="screener_stock_opened" data-active={i === searchIdx}
                onMouseEnter={() => setSearchIdx(i)} onClick={() => goToStock(r.symbol)}
                className="search-row w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left">
                <span className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-amber text-sm shrink-0">{r.symbol}</span>
                  <span className="text-body/80 text-sm truncate">{r.name}</span>
                </span>
                <span className="text-muted text-xs font-mono shrink-0 hidden sm:block">{r.sector}</span>
              </button>
            ))}
          </div>
        )}
        {searchOpen && searchQ && searchResults.length === 0 && (status === "live" || status === "stale" || status === "financial") && (
          <div className="search-pop absolute z-30 left-0 right-0 mt-2 px-4 py-3 text-sm text-muted">
            No {MARKETS[market].intl ? MARKETS[market].country : market === "US" ? "US" : "NSE"} stocks match “{searchQ}”.
          </div>
        )}
      </div>

      {/* INDICES STRIP — suppress zero-valued or invalid upstream index quotes. */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {(indices ? Object.entries(indices) : []).map(([name, v]) => (
          <div key={name} className="card px-4 py-2.5 flex items-baseline justify-between gap-3">
            <span className="font-mono text-[11px] tracking-wider text-muted uppercase">{name}</span>
            <span className="font-mono text-sm">{fmt(v?.value ?? v?.price)}</span>
            <span className={`font-mono text-xs ${pctCls(v?.changePct)}`}>{v?.prevClose > 0 && Number.isFinite(v?.changePct) ? fmt(v.changePct)+"%" : "—"}</span>
          </div>
        ))}
        {!indices && indexState === "loading" && (
          <div className="card px-4 py-2.5 col-span-2 md:col-span-4 text-sm text-muted">Loading valid index snapshots…</div>
        )}
        {!indices && indexState === "unavailable" && (
          <div className="card px-4 py-2.5 col-span-2 md:col-span-4 text-sm text-muted">Live index quotes are temporarily unavailable. Company data below is unaffected.</div>
        )}
      </div>

      {status === "waking" && (
        <div className="card mb-4 p-4 text-sm text-muted border-amber/30">
          Waking the data engine — first load can take up to a minute on the free tier.
        </div>
      )}
      {status === "error" && (
        <div role="alert" className="card mb-4 p-4 text-sm border-loss/30 text-loss/90 flex items-center justify-between flex-wrap gap-3">
          <div><strong>Market-data connection problem.</strong> {marketError} {rows.length > 0 ? "Earlier rows remain visible but are not confirmed live." : "No current prices are confirmed."}</div>
          <button type="button" onClick={() => setRefreshSeq(n => n + 1)} className="rounded border border-loss/40 px-3 py-2 text-xs hover:bg-raised">Retry now</button>
        </div>
      )}
      {status === "stale" && (
        <div role="status" className="card mb-4 p-4 text-sm border-amber/40 text-amber">
          A previous market-data snapshot is displayed, not confirmed live quotes.
          {quoteCheckedAt ? " Backend snapshot received: " + new Date(quoteCheckedAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST" : ""}
        </div>
      )}
      {status === "financial" && (
        <div role="status" className="card mb-4 p-4 text-sm border-amber/40 text-amber">
          The provider has returned a company universe but no valid price snapshots. Price and volume fields remain blank; no prices are estimated.
        </div>
      )}
      {market === "NSE" && financialStatus === "ready" && financialMeta?.ahq && (
        <div className="card mb-4 px-4 py-3 text-xs leading-relaxed text-muted flex flex-wrap items-center gap-x-4 gap-y-1">
          <span><strong className="text-body">AHQ fundamentals:</strong> {Number(financialMeta.coverage_count || 0).toLocaleString("en-IN")} NSE companies · ratios computed from their exchange filings · built {financialMeta.asOf}</span>
          <span>One reporting basis per company (consolidated where filed) · banks skip leverage, ROCE and operating ratios · hover a column for its method</span>
        </div>
      )}
      {market === "NSE" && financialStatus === "ready" && financialMeta && !financialMeta.ahq && (
        <div className="card mb-4 px-4 py-3 text-xs leading-relaxed text-muted">
          <strong className="text-body">NSE filings coverage:</strong> {Number(financialMeta.coverage_count || 0).toLocaleString("en-IN")} companies · {Number(financialMeta.financial_count || 0).toLocaleString("en-IN")} financial statement records · {Number(financialMeta.filing_count || 0).toLocaleString("en-IN")} filing-index records · <span className="text-amber">{basis === "consolidated" ? "Consolidated" : "Standalone"} basis</span>.
          Sector and industry come only from provider classifications; missing mappings remain Unclassified. Cash-flow figures are YTD.
        </div>
      )}
      {market === "NSE" && financialStatus === "not_imported" && (
        <div className="card mb-4 px-4 py-3 text-xs text-muted">The full NSE filing dataset has not yet been published. The screener still shows the current provider universe; filing-based fields will appear after the owner import is completed.</div>
      )}
      {market === "US" && (status === "live" || status === "stale") && (
        <p className="text-xs leading-relaxed text-muted mb-4" role="note">
          US equity quotes are indicative and delayed, not live exchange prices. Hover over a price to see its provider timestamp (UTC). Unavailable fundamentals are shown as dashes, not estimated values.
        </p>
      )}

      {/* ── READY-MADE SCREENS ─────────────────────── */}
      {market === "NSE" && financialMeta?.ahq && (
        <div className="mb-3">
          <div className="flex items-baseline justify-between mb-2"><span className="eyebrow !mb-0">Ready-made screens</span>
            {signal !== "None (all stocks)" && <button type="button" onClick={() => { setSignal("None (all stocks)"); setPage(0); }} className="text-xs text-muted hover:text-amber">Clear screen ✕</button>}</div>
          <div className="flex flex-wrap gap-2">
            {SCREEN_CHIPS.map(name => (
              <button key={name} type="button" title={SIGNALS[name]?.desc} data-ahq-event="screener_filter_changed"
                onClick={() => { setSignal(signal === name ? "None (all stocks)" : name); setPage(0); }}
                className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${signal === name ? "border-amber bg-amber text-ink font-semibold" : "border-line text-muted hover:text-body hover:border-amber/50"}`}>
                {name}
              </button>
            ))}
          </div>
          {SIGNALS[signal]?.desc && <p className="text-xs text-muted mt-2">{signal}: {SIGNALS[signal].desc}</p>}
        </div>
      )}

      {/* ── TOP CONTROL BAR (Finviz) ─────────────────── */}
      <div className="card px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-muted">My Presets</span>
          <select onChange={(e) => loadPreset(e.target.value)} value="" className="bg-ink border border-line rounded px-2 py-1.5 outline-none focus:border-amber/60 min-w-[140px]">
            <option value="" disabled>Select…</option>
            {presets.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            <option value="__save">+ Save current…</option>
          </select>
        </label>
        {market === "NSE" && !financialMeta?.ahq && <label className="flex items-center gap-2">
          <span className="text-muted">Basis</span>
          <select value={basis} onChange={e => { setBasis(e.target.value); setPage(0); }} className="bg-ink border border-line rounded px-2 py-1.5 outline-none focus:border-amber/60">
            <option value="consolidated">Consolidated</option>
            <option value="standalone">Standalone</option>
          </select>
        </label>}
        <label className="flex items-center gap-2">
          <span className="text-muted">Order by</span>
          <select value={sort.col} onChange={(e) => setSort((s) => ({ ...s, col: e.target.value }))} className="bg-ink border border-line rounded px-2 py-1.5 outline-none focus:border-amber/60">
            {(MARKETS[market].intl ? INTL_ORDER_FIELDS : ORDER_FIELDS).map(([c, l]) => <option key={c} value={c}>{l}</option>)}
          </select>
          <select value={sort.dir} onChange={(e) => setSort((s) => ({ ...s, dir: Number(e.target.value) }))} className="bg-ink border border-line rounded px-2 py-1.5 outline-none focus:border-amber/60">
            <option value={1}>Asc</option>
            <option value={-1}>Desc</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted">Signal</span>
          <select value={signal} onChange={(e) => { setSignal(e.target.value); setPage(0); }} className={`bg-ink border rounded px-2 py-1.5 outline-none focus:border-amber/60 ${signal !== "None (all stocks)" ? "border-amber/60 text-amber" : "border-line"}`}>
            {(MARKETS[market].intl ? INTL_SIGNALS : Object.keys(SIGNALS)).map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 flex-1 min-w-[180px]">
          <span className="text-muted">Tickers</span>
          <input value={tickerQ} onChange={(e) => { setTickerQ(e.target.value); setPage(0); }} className="bg-ink border border-line rounded px-2 py-1.5 outline-none focus:border-amber/60 w-full" />
        </label>
        <button data-ahq-event={showFilters?undefined:"screener_filters_opened"} onClick={() => setShowFilters((s) => !s)} className="btn-primary !py-1.5 !px-4">
          Filters {activeCount > 0 && `(${activeCount})`} {showFilters ? "▴" : "▾"}
        </button>
      </div>

      {/* ── FILTER PANEL ─────────────────────────────── */}
      {showFilters && (
        <div className="card mt-2">
          <div className="flex justify-start sm:justify-center border-b border-line overflow-x-auto whitespace-nowrap">
            {[["descriptive", "Descriptive"], ["fundamental", "Fundamental"], ["technical", "Technical"], ["all", "All"]].map(([id, label]) => (
              <button key={id} onClick={() => setFilterTab(id)}
                className={`px-5 py-2 text-sm border-b-2 -mb-px transition-colors ${filterTab === id ? "border-amber text-amber bg-raised/60" : "border-transparent text-muted hover:text-body"}`}>
                {label}
              </button>
            ))}
            {["ETF"].map((t) => (
              <span key={t} className="px-5 py-2 text-sm text-muted/40 cursor-not-allowed" title="Coming in v2">{t}</span>
            ))}
            {activeCount > 0 && (
              <button onClick={() => { setActive({}); setPage(0); }} className="ml-auto px-4 text-xs text-muted hover:text-amber">
                Reset ({activeCount})
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-2.5 p-4">
            {tabsToRender.map(([id, label, options]) => (
              <div key={id} className="flex items-center justify-between gap-3">
                <span className="text-[13px] text-muted text-right whitespace-nowrap">{label}</span>
                <select
                  value={active[id] || "Any"}
                  data-ahq-event="screener_filter_changed" onChange={(e) => { setActive((a) => ({ ...a, [id]: e.target.value })); setPage(0); }}
                  className={`bg-ink border rounded px-2 py-1.5 text-[13px] outline-none focus:border-amber/60 w-[170px] ${active[id] && active[id] !== "Any" ? "border-amber/60 text-amber" : "border-line"}`}
                >
                  {options.map((o) => <option key={o}>{o}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ACTIVE FILTERS ─────────────────────────── */}
      {activeCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 mt-2">
          {Object.entries(active).filter(([, v]) => v && v !== "Any").map(([id, v]) => {
            const def = allDefs.find(d => d[0] === id);
            return (
              <button key={id} type="button" onClick={() => { setActive(a => ({ ...a, [id]: "Any" })); setPage(0); }}
                className="rounded-full border border-amber/50 text-amber px-3 py-1 text-xs hover:bg-raised" title="Remove filter">
                {def?.[1] || id}: {v} ✕
              </button>
            );
          })}
          <button type="button" onClick={() => { setActive({}); setPage(0); }} className="text-xs text-muted hover:text-amber">Clear all</button>
        </div>
      )}

      {/* ── VIEW TAB STRIP ───────────────────────────── */}
      <div className="card mt-2 flex overflow-x-auto">
        {visibleViewTabs.map((vw) => (
          <button key={vw} data-ahq-event={view===vw?undefined:"screener_view_selected"} onClick={() => { setView(vw); setPage(0); }}
            className={`px-4 py-2 text-sm whitespace-nowrap border-b-2 transition-colors ${view === vw ? "border-amber text-amber bg-raised/60" : "border-transparent text-muted hover:text-body"}`}>
            {vw}
          </button>
        ))}
      </div>

      {/* ── TABLE VIEWS ──────────────────────────────── */}
      {VIEWS[view] ? (
        <>
          {/* COUNT + PAGE */}
          <div className="flex items-center justify-between mt-3 text-sm flex-wrap gap-2">
            <p className="font-mono text-xs text-muted">
              #{filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1} / <span className="text-body">{filtered.length}</span> Total
            </p>
            <p className="text-xs text-muted/70">{market === "NSE" ? "Current NSE equity master + historical filings; missing prices and fields stay blank." : "Stock and filter coverage depends on the connected provider."}</p>
            <div className="flex items-center gap-3"><p className="font-mono text-xs text-muted">Refresh check: 15s | Page {safePage + 1} / {pages}</p><button type="button" onClick={() => setRefreshSeq(n => n + 1)} className="text-xs text-amber hover:underline">Check now</button></div>
          </div>

          <div className="card mt-2 overflow-auto max-h-[72vh]">
            <table className="w-full text-[13px] min-w-[860px]">
              <thead className="border-b border-line bg-surface sticky top-0 z-10 shadow-[0_1px_0_var(--ahq-line)]">
                <tr>
                  <th className="px-2.5 py-2 font-mono text-[11px] text-muted text-left">No.</th>
                  {viewCols(view, market).map(([col, label]) => (
                    <th key={col} title={RATIO_DEFS[COL_METHOD[col]]?.method || undefined}
                      onClick={() => setSort((s) => ({ col, dir: s.col === col ? -s.dir : (["symbol","name","sector","industry","country"].includes(col) ? 1 : -1) }))}
                      className="px-2.5 py-2 font-mono text-[11px] tracking-wider uppercase text-muted text-left cursor-pointer hover:text-amber select-none whitespace-nowrap">
                      {label}{sort.col === col && (sort.dir === 1 ? " ▲" : " ▼")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r, i) => (
                  <tr key={r.symbol} className={`border-b border-line hover:bg-raised/70 ${i % 2 ? "bg-raised/20" : ""}`}>
                    <td className="px-2.5 py-1.5 font-mono text-muted text-xs">{safePage * PAGE_SIZE + i + 1}</td>
                    {viewCols(view, market).map(([col]) => (
                      <td key={col} className="px-2.5 py-1.5 whitespace-nowrap">{cell(col, r)}</td>
                    ))}
                  </tr>
                ))}
                {pageRows.length === 0 && status === "error" && (
                  <tr><td colSpan={viewCols(view, market).length + 1} className="px-3 py-10 text-center text-loss/90">Screener data is unavailable. Retry now, or check the market-data provider connection.</td></tr>
                )}
                {pageRows.length === 0 && (status === "live" || status === "stale" || status === "financial") && (
                  <tr><td colSpan={viewCols(view, market).length + 1} className="px-3 py-10 text-center text-muted">No stocks match the current filters.</td></tr>
                )}
                {status !== "live" && status !== "stale" && status !== "financial" && status !== "error" && (
                  <tr><td colSpan={viewCols(view, market).length + 1} className="px-3 py-10 text-center text-muted">Loading screener…</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION + EXPORT */}
          <div className="flex items-center justify-between mt-3 flex-wrap gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {pageNumbers.map((i, idx) => (
                <span key={i} className="flex items-center gap-1.5">
                  {idx > 0 && pageNumbers[idx - 1] !== i - 1 && <span className="text-muted text-xs">···</span>}
                  <button onClick={() => setPage(i)}
                    className={`min-w-[30px] h-[30px] px-1.5 rounded text-sm font-mono border ${i === safePage ? "border-amber text-amber bg-raised/60" : "border-line text-muted hover:text-body"}`}>
                    {i + 1}
                  </button>
                </span>
              ))}
              {pages > 1 && (
                <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={safePage === pages - 1}
                  className="h-[30px] px-2.5 rounded border border-line text-muted hover:text-body disabled:opacity-30 text-sm">→</button>
              )}
            </div>
            <button data-ahq-event="screener_exported" onClick={exportCSV} className="text-sm text-amber hover:underline">Export</button>
          </div>
        </>
      ) : VISUAL_VIEWS.includes(view) ? (
        <>
          <div className="flex items-center justify-between mt-3 text-sm flex-wrap gap-2">
            <p className="font-mono text-xs text-muted"><span className="text-body">{filtered.length}</span> stocks · {view} view</p>
            {view !== "Maps" && <button data-ahq-event="screener_exported" onClick={exportCSV} className="text-sm text-amber hover:underline">Export</button>}
          </div>
          {status !== "live" && status !== "stale" && status !== "financial" ? (
            <div className="card mt-2 p-10 text-center text-muted">{status === "error" ? "Market data unavailable. Retry to restore "+view.toLowerCase()+"." : "Loading "+view.toLowerCase()+"…"}</div>
          ) : view === "Charts" ? <ChartsView rows={filtered} market={market} onPick={goToStock} />
            : view === "Tickers" ? <TickersView rows={filtered} onPick={goToStock} />
            : <SectorMap rows={filtered} market={market} />}
        </>
      ) : view === NEWS_VIEW ? (
        <div className="card mt-2 p-4">
          <p className="text-xs text-muted mb-3">Key NSE announcements from the last week across all companies — results, concalls, dividends, orders, ratings. Click a ticker to open the stock.</p>
          <LatestAnnouncements onTicker={goToStock} compact={false} />
        </div>
      ) : (
        <SoonPanel view={view} />
      )}

      <p className="font-mono text-[11px] text-muted mt-6">
        DATA: {MARKETS[market].intl ? "YAHOO FINANCE DAILY BARS · DELAYED · TECHNICALS COMPUTED BY AHQ · MARKET CAP & VALUATION NOT AVAILABLE" : market === "US" ? "YAHOO FINANCE CHART · DELAYED, NOT REAL-TIME" : "UPSTOX SNAPSHOTS + YAHOO FINANCE"} · RESEARCH &amp; EDUCATION ONLY · NOT INVESTMENT ADVICE
        {quoteCheckedAt && " · Stock feed checked "+new Date(quoteCheckedAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST"}
        {indexCheckedAt && " · Index feed checked "+new Date(indexCheckedAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST"}
      </p>
    </div>
  );
}
