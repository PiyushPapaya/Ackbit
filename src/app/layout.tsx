import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const sans = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

const SITE_URL = "https://ackbit.vercel.app";
const DESCRIPTION =
  "Ackbit reads the datasheet of an I²C or SPI chip and proposes a register map with a quote behind each value. You approve it, then download the C driver.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Ackbit: see the datasheet line behind every value",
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
    title: "Ackbit: see the datasheet line behind every value",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Ackbit: see the datasheet line behind every value",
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
