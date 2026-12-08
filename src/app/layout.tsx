import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/Header";
import { Modals } from "@/components/Modals";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Rugdle: can you spot the rug?",
  description:
    "A daily game on real Solana token history. Guess Rug, Rocket or Neither from the first 48 hours, then see what actually happened.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Providers>
          <Header />
          <Modals />
          <main className="container">{children}</main>
          <footer className="site-footer">
            <span>
              Data provided by{" "}
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
                CoinGecko
              </a>
            </span>
            <span>Not financial advice. Past outcomes don&apos;t guarantee future ones.</span>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
