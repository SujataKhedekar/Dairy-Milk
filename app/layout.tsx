import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const display = localFont({
  variable: "--font-fraunces",
  src: [
    { path: "./fonts/fraunces-latin-wght-normal.woff2", weight: "100 900" },
    { path: "./fonts/fraunces-latin-wght-italic.woff2", weight: "100 900", style: "italic" },
  ],
});

const dm = localFont({
  variable: "--font-dm",
  src: "./fonts/dm-sans-latin-wght-normal.woff2",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "A World of Dairy Milk — an independent Cadbury concept",
  description:
    "Scroll through a world made of milk chocolate: five Cadbury Dairy Milk bars in real 3D, unwrapped, broken and put back together. An independent design concept.",
  // A fan concept should never compete with the brand's own pages in search.
  robots: { index: false, follow: false },
  openGraph: {
    title: "A World of Dairy Milk",
    description:
      "An independent interactive concept built around Cadbury Dairy Milk. Five bars, one travelling 3D chocolate bar, and a box you can build yourself.",
    type: "website",
  },
  other: { "format-detection": "telephone=no" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#4B0983",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${display.variable} ${dm.variable}`}>
      <head>
        <link rel="preload" as="image" href="/assets/wrappers.webp" fetchPriority="high" />
      </head>
      <body>{children}</body>
    </html>
  );
}
