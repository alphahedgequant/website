/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Ship the straddle decay profiles with the API function that reads them.
  outputFileTracingIncludes: {
    "/api/options/decay-profile/[symbol]": ["./data/straddle-decay/**"],
    // Share preview images rendered on request need the bundled fonts (static ones are built ahead).
    "/ipo/[symbol]/opengraph-image": ["./assets/og-fonts/**"],
    "/competitions/[slug]/opengraph-image": ["./assets/og-fonts/**"],
    "/markets/[country]/opengraph-image": ["./assets/og-fonts/**"],
  },
  // The Big Player tracker now lives inside the Trust Tracker.
  async redirects() {
    return [{ source: "/big-players", destination: "/tracker/big-players", permanent: true }];
  },
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "Permissions-Policy", value: "geolocation=()" },
      { key: "X-DNS-Prefetch-Control", value: "off" },
    ];
    return [
      { source: "/:path*", headers: securityHeaders },
      // Only our own website can embed the standalone tournament board.
      // The Quant Lab document is shown only inside our own /lab/app page.
      { source: "/lab/frame", headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" }
      ] },
      { source: "/tournaments.html", headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" }
      ] },
    ];
  },
};
export default nextConfig;
