import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], variable: "--font-atkinson" });
// No digits: Young Serif's "1" looks like "I", so numbers fall through to Atkinson.
const young = localFont({ src: "./fonts/young-serif-latin-400-normal.woff2", weight: "400 900", variable: "--font-young", adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0020-0022, U+0024-002F, U+003A-00FF, U+2013-2014, U+2018-201D, U+2026" }] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3911"),
  title: { default: "Hazardclock: Awaab's Law deadlines for small landlords", template: "%s | Hazardclock" },
  description: "Log a hazard, see every Awaab's Law deadline and the rule behind it, and keep the evidence. For small social landlords in England.",
  openGraph: { type: "website", siteName: "Hazardclock", locale: "en_GB", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Hazardclock: a brick block of flats at night, with red, amber and green windows where a deadline is running" }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#07120f", colorScheme: "dark" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${atkinson.variable} ${young.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-panel focus:p-3 focus:text-on">Skip to content</a>
        {children}
        <Toaster position="bottom-left" toastOptions={{ style: { background: "#ffe9d6", color: "#15201c", border: 0, borderRadius: 4, fontFamily: "var(--font-sans)", fontSize: 16 } }} />
      </body>
    </html>
  );
}
