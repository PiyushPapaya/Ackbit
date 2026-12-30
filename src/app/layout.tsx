import type { Metadata } from "next";
import { Source_Code_Pro, Source_Sans_3 } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const sans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
});

const mono = Source_Code_Pro({
  variable: "--font-source-code",
  subsets: ["latin"],
});

const SITE_URL = "https://chipr.vercel.app";
const DESCRIPTION =
  "Drop a sensor datasheet PDF. Ackbit extracts the register map with page references, you check it, and fixed templates generate a C header and driver.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Ackbit · datasheet → C driver",
    template: "%s · Ackbit",
  },
  description: DESCRIPTION,
  applicationName: "Ackbit",
  authors: [{ name: "Piyush Nagpal" }],
  keywords: ["embedded", "firmware", "C driver", "datasheet", "register map", "I2C", "SPI", "code generation"],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Ackbit",
    title: "Ackbit · datasheet → C driver",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Ackbit · datasheet → C driver",
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Runs before the first paint so a stored theme does not flash. */}
        <script dangerouslySetInnerHTML={{ __html: `try{const t=localStorage.getItem("ackbit:theme");if(t)document.documentElement.dataset.theme=t}catch{}` }} />
      </head>
      <body className="min-h-full">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
