import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], variable: "--font-atkinson" });
// No digits: Hammersmith's "1" looks like "I", so numbers fall through to Atkinson.
const hammersmith = localFont({ src: "./fonts/hammersmith-one-latin-400-normal.woff2", weight: "400 900", variable: "--font-hammersmith", adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0020-002F, U+003A-00FF, U+2018-201D" }] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3911"),
  title: { default: "Hazardclock: Awaab's Law deadlines for small landlords", template: "%s | Hazardclock" },
  description: "Log a hazard, see every Awaab's Law deadline and the rule behind it, and keep the evidence. For small social landlords in England.",
  openGraph: { type: "website", siteName: "Hazardclock", locale: "en_GB", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Hazardclock: a block of flats where coloured panels show which homes have a deadline" }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#e7ebe7", colorScheme: "light" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${atkinson.variable} ${hammersmith.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-fg focus:p-3 focus:text-white">Skip to content</a>
        {children}
        <Toaster position="bottom-center" toastOptions={{ style: { background: "#15201c", color: "#fff", border: 0, borderRadius: 4, fontFamily: "var(--font-sans)", fontSize: 16 } }} />
      </body>
    </html>
  );
}
