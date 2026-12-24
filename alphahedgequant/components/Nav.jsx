"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import ThemeToggle from "./ThemeToggle";

const products = [
  { href: "/markets", label: "Global Markets", description: "24 stock markets: indices, movers, largest companies", glyph: "◍" },
  { href: "/screener", label: "Market Intelligence", description: "Screeners for India, the US and 22 more countries", glyph: "▤" },
  { href: "/models", label: "Quant Models", description: "Systematic strategies & signals", glyph: "∑" },
  { href: "/backtest", label: "AI Backtesting", description: "Test and evaluate ideas", glyph: "↗" },
  { href: "/lab", label: "Quant Lab", description: "Backtest AHQ strategies or your own Python, with PDF & Excel reports", glyph: "⌬" },
  { href: "/copilot", label: "AI Copilot", description: "Natural-language strategy research", glyph: "✦" },
  { href: "/options", label: "Options Analytics", description: "What the option chain is saying, in plain words", glyph: "◈" },
  { href: "/dark-pool", label: "Dark Pool & ECN Tracker", description: "US off-exchange volume, dark pool rankings, ECN share", glyph: "◉" },
  { href: "/tracker", label: "Trust Tracker", description: "Analyst calls, famous investors, short sellers & insider trades", glyph: "◎" },
];
const research = [
  { href: "/library", label: "Research Library" },
  { href: "/library/series/research-papers", label: "Research Papers" },
  { href: "/library/series/quant-models", label: "Quant Research" },
  { href: "/library/series/macro-outlook", label: "Macro Outlook" },
  { href: "/competitions", label: "Competitions & Championships" },
];
const isActive = (path, links) => links.some(l => path === l.href || path.startsWith(l.href + "/"));

export default function Nav() {
  const path = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menu, setMenu] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const panelRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenu(null);
    setLeaving(false);
  }, [path]);

  // The dock's Menu button opens the same menu; the page behind it stays put while it is open.
  useEffect(() => {
    const toggle = () => setMobileOpen(v => !v);
    window.addEventListener("ahq-menu-toggle", toggle);
    return () => window.removeEventListener("ahq-menu-toggle", toggle);
  }, []);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("ahq-menu-state", { detail: mobileOpen }));
    document.documentElement.classList.toggle("ahq-menu-open", mobileOpen);
    return () => document.documentElement.classList.remove("ahq-menu-open");
  }, [mobileOpen]);

  // A beam of light runs under the header from the tap until the next page is ready.
  useEffect(() => {
    let timer;
    const click = event => {
      if (event.defaultPrevented && !event.target.closest?.("a")) return;
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const a = event.target.closest?.("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== window.location.origin || a.pathname === window.location.pathname) return;
      setLeaving(true); clearTimeout(timer); timer = setTimeout(() => setLeaving(false), 9000);
    };
    document.addEventListener("click", click, true);
    return () => { clearTimeout(timer); document.removeEventListener("click", click, true); };
  }, []);

  useEffect(() => {
    function dismiss(event) {
      if (event.key === "Escape") { setMenu(null); setMobileOpen(false); }
    }
    function outside(event) {
      if (panelRef.current && !panelRef.current.contains(event.target)) setMenu(null);
    }
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);

  return (
    <header data-leaving={leaving || undefined} className="ahq-site-nav sticky top-0 z-50 border-b border-line backdrop-blur">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-[64px] lg:h-[76px] flex items-center justify-between gap-3">
        <Link href="/" className="ahq-logo flex shrink-0 items-center gap-2.5" aria-label="AlphaHedgeQuant home">
          <span className="ahq-logo-mark text-amber border border-amber/60">α</span>
          <span className="font-semibold tracking-tight">alphahedgequant</span>
        </Link>

        <div ref={panelRef} className="hidden lg:flex items-center gap-3 xl:gap-5 h-full">
          <nav aria-label="Main navigation" className="flex h-full items-center gap-3 xl:gap-5">
            {[
              { key: "products", label: "Products", links: products },
              { key: "research", label: "Research", links: research },
            ].map(group => (
              <div key={group.key} className="relative flex h-full items-center">
                <button
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={menu === group.key}
                  onClick={() => setMenu(menu === group.key ? null : group.key)}
                  className={`inline-flex items-center gap-1.5 text-sm transition-colors hover:text-body ${isActive(path, group.links) ? "text-amber" : "text-muted"}`}
                >
                  {group.label}
                  <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                {menu === group.key && (
                  <div className={`ahq-nav-panel absolute top-full left-0 mt-2 max-w-[calc(100vw-2rem)] border border-line bg-surface p-4 shadow-2xl ${group.key === "products" ? "w-[520px]" : "w-60"}`}>
                    <p className="mb-3 font-mono text-[11px] uppercase tracking-[.2em] text-amber">
                      {group.key === "products" ? "Explore our products" : "Research collections"}
                    </p>
                    <div className={group.key === "products" ? "grid grid-cols-2 gap-2" : "grid gap-1"}>
                      {group.links.map(item => (
                        <Link key={item.href} href={item.href} onClick={() => setMenu(null)}
                          className="flex items-start gap-3 rounded-lg p-3 hover:bg-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">
                          {item.glyph && <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised font-mono text-amber">{item.glyph}</span>}
                          <span className="min-w-0"><span className="block text-sm font-medium text-body">{item.label}</span>
                            {item.description && <span className="mt-1 block text-xs leading-relaxed text-muted">{item.description}</span>}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
            <Link href="/terminal" className={`whitespace-nowrap rounded-md border border-amber/40 bg-amber/10 px-3 py-2 text-[13px] font-semibold transition-colors hover:border-amber hover:bg-amber/20 ${path.startsWith("/terminal")?"text-amber":"text-body"}`}>▦ Quant Terminal</Link>
            <Link href="/options" className={`whitespace-nowrap text-[13px] xl:text-sm transition-colors hover:text-body ${path.startsWith("/options")?"text-amber":"text-muted"}`}><span className="xl:hidden">Options</span><span className="hidden xl:inline">Options Analytics</span></Link>
            {[
              {href:"/markets",label:"Markets"},
              {href:"/ipo",label:"IPO Intelligence"},
              {href:"/learn",label:<><span className="2xl:hidden">Learn</span><span className="hidden 2xl:inline">Learn, Interviews & Mental Math</span></>},
            {href:"/competitions",label:"Competitions"},
              
              {href:"/about",label:"About"}
            ].map(item=><Link key={item.href} href={item.href}
              className={`whitespace-nowrap text-[13px] xl:text-sm transition-colors hover:text-body ${item.href==="/competitions"?"hidden xl:inline":""} ${path===item.href || path.startsWith(item.href+"/") ? "text-amber" : "text-muted"}`}>
              {item.label}
            </Link>)}
          </nav>
          <ThemeToggle />
          <SignedOut>
            <Link href="/sign-in" className="text-sm text-muted hover:text-body">Sign in</Link>
            <Link href="/sign-up" className="btn-primary !py-2 !px-4">Sign up</Link>
          </SignedOut>
          <SignedIn><UserButton afterSignOutUrl="/" /></SignedIn>
        </div>

        <div className="lg:hidden flex items-center gap-2">
          <ThemeToggle />
          <button type="button" className="p-2 text-muted" onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} aria-controls="ahq-mobile-navigation">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav id="ahq-mobile-navigation" aria-label="Mobile navigation" className="ahq-sheet lg:hidden">
          <Link href="/terminal" onClick={() => setMobileOpen(false)} className="ahq-sheet-lead"><span aria-hidden="true">▦</span><span><b>Quant Terminal</b><small>Prices, options, risk and research on one screen</small></span></Link>
          <h2>Products</h2>
          <div className="ahq-sheet-tiles">
            {products.map(item => <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} aria-current={isActive(path, [item]) ? "page" : undefined}><span aria-hidden="true">{item.glyph}</span>{item.label}</Link>)}
          </div>
          <h2>Explore</h2>
          <div className="ahq-sheet-list">
            {[{href:"/ipo",label:"IPO Intelligence"},{href:"/learn",label:"Learn, Interviews & Mental Math"},...research,{href:"/about",label:"About"}]
              .map(item => <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} aria-current={path === item.href ? "page" : undefined}>{item.label}</Link>)}
          </div>
          <div className="ahq-sheet-account">
            <SignedOut>
              <Link href="/sign-in" onClick={() => setMobileOpen(false)} className="btn-ghost">Sign in</Link>
              <Link href="/sign-up" onClick={() => setMobileOpen(false)} className="btn-primary">Sign up</Link>
            </SignedOut>
            <SignedIn><UserButton afterSignOutUrl="/" /></SignedIn>
          </div>
        </nav>
      )}
    </header>
  );
}
