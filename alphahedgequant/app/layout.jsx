import "./globals.css";
import "./motion.css";
import { ClerkProvider } from "@clerk/nextjs";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import MobileDock from "@/components/MobileDock";
import SitePageFrame from "@/components/SitePageFrame";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import Ga4Tracker from "@/components/Ga4Tracker";
import PwaRegister from "@/components/PwaRegister";

export const metadata = {
  title: "AlphaHedgeQuant — Quant research, market intelligence & AI backtesting",
  description:
    "AlphaHedgeQuant: Indian and US equity research, options analytics, IPO intelligence, quant finance education, models, research papers and backtesting.",
  metadataBase: new URL("https://www.alphahedgequant.com"),
  openGraph: {
    title: "AlphaHedgeQuant",
    description: "Quant research, market intelligence & AI backtesting.",
    url: "https://www.alphahedgequant.com",
    siteName: "AlphaHedgeQuant",
  },
  // Large preview cards on X; the images come from the opengraph-image files.
  twitter: { card: "summary_large_image" },
  // Installable app: manifest from app/manifest.js, home-screen icon and full-screen mode on iPhone.
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }] },
  appleWebApp: { capable: true, title: "AHQ", statusBarStyle: "black-translucent" },
  applicationName: "AlphaHedgeQuant",
};
export const viewport = { themeColor: "#0d1219", viewportFit: "cover" };

// Dark theming + premium gold-shimmer TEXT on the sign-in / sign-up buttons.
const clerkAppearance = {
  variables: {
    colorPrimary: "#d7b477",
    colorBackground: "#131924",
    colorText: "#f2efe9",
    colorTextSecondary: "#a5a9b4",
    colorInputBackground: "#18212e",
    colorInputText: "#f2efe9",
    colorDanger: "#F0564F",
    borderRadius: "0.6rem",
  },
  elements: {
    card: { backgroundColor: "#131924", border: "1px solid rgba(119,136,160,0.23)" },
    headerTitle: { color: "#f2efe9" },
    // Social buttons (Apple / Google): dark frame + gold border + gold shimmer text.
    socialButtonsBlockButton: "ahq-authbtn",
    socialButtonsBlockButtonText: "ahq-goldtext",
    socialButtonsProviderIcon__apple: "ahq-apple-icon",
    // Primary "Continue" button: same premium gold-shimmer text treatment.
    formButtonPrimary: "ahq-authbtn ahq-goldtext",
  },
};

export default function RootLayout({ children }) {
  return (
    <ClerkProvider appearance={clerkAppearance}>
      <html lang="en" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: `(function(){try{var theme=localStorage.getItem("ahq-theme");if(theme==="light"){document.documentElement.dataset.theme="light";document.documentElement.style.colorScheme="light";}}catch(e){}})();` }} />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link
            href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,500;1,600;1,700&family=Archivo:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
            rel="stylesheet"
          />
        </head>
        <body className="font-body min-h-screen flex flex-col">
          <div className="bg-field" aria-hidden="true">
            <span className="orb orb-a" /><span className="orb orb-b" /><span className="orb orb-c" /><span className="orb orb-d" />
          </div>
          <div className="grain" aria-hidden="true" />
          <div className="grid-field" aria-hidden="true" />
          <div className="vignette" aria-hidden="true" />
          <div className="alpha-mark" aria-hidden="true">&#945;</div>
          <AnalyticsTracker />
          <Ga4Tracker />
          <PwaRegister />
          <Nav />
          <main className="flex-1"><SitePageFrame>{children}</SitePageFrame></main>
          <Footer />
          <MobileDock />
        </body>
      </html>
    </ClerkProvider>
  );
}
