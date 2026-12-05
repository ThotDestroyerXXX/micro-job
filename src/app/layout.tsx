import type { Metadata } from "next";
import { Geist_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

import { TRPCProvider } from "@/trpc/client";
import localFont from "next/font/local";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  siteOrigin,
} from "@/lib/site";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Rarely used, so only downloaded when a page needs it
  preload: false,
});

// The logo font, applied with the `font-baumans` class
const baumans = localFont({
  src: "./fonts/Baumans-Regular.ttf",
  variable: "--font-baumans-file",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    default: `${SITE_NAME}: ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: { siteName: SITE_NAME, type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang='en'
      className={`${plexSans.variable} ${geistMono.variable} ${baumans.variable}`}
    >
      <body className='font-sans antialiased bg-gray-50'>
        <TRPCProvider>
          {/* A page marked `data-wide` may use more of a large screen */}
          <div className='mx-auto w-full max-w-7xl has-[[data-wide]]:max-w-[100rem]'>
            {children}
          </div>
          <Toaster
            richColors
            expand={true}
            visibleToasts={6}
            // Clear of the phone's bottom navigation
            mobileOffset={{ bottom: 80 }}
          />
        </TRPCProvider>
      </body>
    </html>
  );
}
