import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Public routes — everything else requires sign-in.
// Homepage, the auth pages, legal pages, the waitlist API, and the cron endpoint stay open.
const isPublicRoute = createRouteMatcher([
  "/",
  "/about",
  "/competitions(.*)",
  "/api/competitions/live-chess",
  // Source-verified public JSON snapshot for browser fallback when feeds are unreachable.
  "/tournaments-data.json",
  "/tournaments-news.json",
  "/api/tournaments/feed",
  "/api/tournaments/round(.*)",
  "/api/tournaments/standings(.*)",
  "/api/tournaments/push",
  "/api/tournaments/cache",
  // Public, read-only IPO calendar and listing intelligence for visitors and search engines.
  "/ipo(.*)",
  // Public, source-attributed historical FINRA/SEC market-structure research product.
  "/dark-pool(.*)",
  // Public country market pages (indices, movers, largest companies). The screener itself stays signed-in.
  "/markets(.*)",
  "/api/dark-pool",
  "/api/dark-pool/europe",
  // Public, read-only big-player activity from exchange filings (deals, SAST, insider trades, investor meets).
  "/big-players(.*)",
  "/tracker/big-players(.*)",
  "/api/big-players",
  // Public, read-only US insider trades from SEC Form 4 filings (EDGAR public data).
  "/tracker/us-insiders(.*)",
  // Public, read-only quarterly holdings of well-known managers from SEC 13F filings.
  "/tracker/us-big-players(.*)",
  // Public, read-only filings from European regulators.
  "/tracker/short-sellers(.*)",
  // Public company names and tickers for the search box; company pages themselves need an account.
  "/api/company-search",
  "/tracker/sweden-insiders(.*)",
  "/api/us-insiders",
  // Open educational library only. Do not expose authenticated research tools or APIs.
  "/library(.*)",
  // All six Quant Learning modules are free; interview and mental maths routes remain protected.
  "/learn",
  "/learn/what-is-quantitative-trading",
  "/learn/reading-an-option-chain",
  "/learn/candlesticks-without-mythology",
  "/learn/position-sizing",
  "/learn/cointegration-pairs-trading",
  "/learn/options-greeks",
  // Public read-only Trust Tracker; every mutation still requires verified editor auth inside the API.
  "/tracker",
  // Public MSCI India rebalance tracker (press-reported estimates, no licensed market data).
  "/msci-rebalance",
  "/api/tracker/leaderboard",
  "/api/tracker/calls(.*)",
  "/api/tracker/editor",
  "/api/ipo(.*)",
  // Quant Lab phone alerts: the Mac posts with the Lab secret; browsers need Lab access (checked in the route).
  "/api/engine-alerts",
  // Public, read-only US IPOs from SEC EDGAR prospectuses.
  "/api/us-ipos",
  // Share preview images: fetched signed-out by WhatsApp, X, LinkedIn and Telegram. Images only.
  "/opengraph-image(.*)",
  "/(.*)/opengraph-image(.*)",
  // Public, read-only calendar feeds (IPO dates, competitions) that users subscribe to.
  "/api/calendar/(.*)",
  // AHQ Quant Lab landing is public: visitors see what's inside and an access-code box. The lab itself,
  // its API bridge and code redemption stay protected and re-check access on the server.
  "/lab",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/privacy",
  "/terms",
  "/disclaimer",
  // Search engines must access crawl directives and site map without Clerk login.
  "/robots.txt",
  "/sitemap.xml",
  // Installable app: offline fallback page.
  "/offline",
  // IndexNow ownership key (public by design).
  "/93156ab0b6ab241b18d7f3aa8d7e3456.txt",
  "/api/waitlist(.*)",
  // Only the bounded event collector is public; dashboard/admin endpoints stay private.
  "/api/insights/event",
  "/api/cron(.*)",
  // GitHub Actions uses short-lived OIDC, not Clerk sessions; endpoint validates signed identity itself.
  "/api/terminal/ingest",
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Run on everything except Next internals and static files...
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // ...and always run on API routes.
    "/(api|trpc)(.*)",
  ],
};
