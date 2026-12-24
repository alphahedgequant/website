import Link from "next/link";

export default function Footer() {
  return (
    <footer className="ahq-site-footer border-t border-line mt-20">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 grid gap-10 md:grid-cols-3">
        <div>
          <Link href="/" className="ahq-logo inline-flex items-center gap-2.5 mb-5" aria-label="AlphaHedgeQuant home">
            <span className="ahq-logo-mark grid h-8 w-8 shrink-0 place-items-center rounded-lg text-amber border border-amber/60">α</span>
            <span className="font-semibold tracking-tight">alphahedgequant</span>
          </Link>
          <div className="mb-2.5 flex flex-wrap items-center gap-2.5" role="group" aria-label="Founder">
            <span className="inline-flex min-h-8 items-center rounded-full border border-amber/60 bg-amber px-3.5 text-xs font-semibold tracking-wide text-ink">
              Founder
            </span>
            <span className="inline-flex min-h-8 items-center rounded-full border border-amber/25 bg-amber/10 px-3.5 text-xs font-semibold text-body">
              Shreyash
            </span>
            <a href="https://x.com/Shreyy214" target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center rounded-full border border-amber/25 bg-amber/10 px-3.5 text-xs font-medium text-body transition-all hover:border-amber/60 hover:bg-amber/20 hover:shadow-[0_0_18px_rgb(var(--ahq-amber-rgb)/0.22)]"
              aria-label="Follow AlphaHedgeQuant founder Shreyash on X">
              𝕏 @Shreyy214
            </a>
          </div>
          <div className="mb-5 flex flex-wrap items-center gap-2.5" role="group" aria-label="Co-founder">
            <span className="inline-flex min-h-8 items-center rounded-full border border-amber/60 bg-amber px-3.5 text-xs font-semibold tracking-wide text-ink">
              Co-founder
            </span>
            <span className="inline-flex min-h-8 items-center rounded-full border border-amber/25 bg-amber/10 px-3.5 text-xs font-semibold text-body">
              Vraj
            </span>
            <a href="https://www.linkedin.com/in/vraj-gujrathi/" target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-amber/25 bg-amber/10 px-3.5 text-xs font-medium text-body transition-all hover:border-amber/60 hover:bg-amber/20 hover:shadow-[0_0_18px_rgb(var(--ahq-amber-rgb)/0.22)]"
              aria-label="AlphaHedgeQuant co-founder Vraj on LinkedIn">
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M2.500 8.500h4.200V21H2.500zM4.600 2.500a2.400 2.400 0 1 1 0 4.800 2.400 2.400 0 0 1 0-4.800zM9.300 8.500h4v1.750h.06c.56-1 1.930-2.080 3.970-2.080 4.240 0 5.020 2.640 5.020 6.070V21h-4.180v-5.990c0-1.430-.03-3.270-2.080-3.270-2.080 0-2.400 1.560-2.400 3.160V21H9.300z"/></svg>
              LinkedIn
            </a>
          </div>
          <p className="max-w-sm font-display text-xl sm:text-2xl font-semibold leading-snug tracking-tight text-body">
            Decoding market inefficiencies by quantifying{" "}
            <span className="text-amber">opportunities.</span>
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            Independent quantitative research, market intelligence and options analytics.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-8 text-sm">
          <div className="flex flex-col gap-2.5">
            <span className="eyebrow !text-muted">Platform</span>
            <Link href="/screener" className="text-muted hover:text-body">Screener</Link>
            <Link href="/models" className="text-muted hover:text-body">Quant models</Link>
            <Link href="/backtest" className="text-muted hover:text-body">AI backtest</Link>
            <Link href="/library" className="text-muted hover:text-body">Research Library</Link>
            <Link href="/library/series/research-papers" className="text-muted hover:text-body">Research Papers</Link>
            <Link href="/library/series/quant-models" className="text-muted hover:text-body">Quant Research</Link>
            <Link href="/library/series/macro-outlook" className="text-muted hover:text-body">Macro Outlook</Link>
            <Link href="/research" className="text-muted hover:text-body">Research</Link>
            <Link href="/ipo" className="text-muted hover:text-body">IPO Intelligence</Link>
            <Link href="/learn" className="text-muted hover:text-body">Learn</Link>
            <Link href="/competitions" className="text-muted hover:text-body">Competitions</Link>
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="eyebrow !text-muted">Company</span>
            <a href="mailto:hello@alphahedgequant.com" className="text-muted hover:text-body">Contact</a>
            <a href="https://github.com/ZerohedgeQuantbyShrey" target="_blank" rel="noreferrer" className="text-muted hover:text-body">GitHub</a>
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="eyebrow !text-muted">Legal</span>
            <Link href="/disclaimer" className="text-muted hover:text-body">Disclaimer</Link>
            <Link href="/privacy" className="text-muted hover:text-body">Privacy</Link>
            <Link href="/terms" className="text-muted hover:text-body">Terms</Link>
          </div>
        </div>

        <div className="text-sm text-muted md:text-right flex flex-col md:items-end justify-between gap-4">
          <p className="font-mono text-xs">NSE · NYSE · NASDAQ</p>
          <p>
            © {new Date().getFullYear()} AlphaHedgeQuant. Market data for
            research and education only — not investment advice.
          </p>
        </div>
      </div>
    </footer>
  );
}
