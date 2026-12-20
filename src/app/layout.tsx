import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { GaNoticeBanner } from "@/components/analytics/ga-notice-banner";
import { GaScript } from "@/components/analytics/ga-script";
import { AuthProvider } from "@/components/providers/auth-provider";
import { SerwistProvider } from "@/components/serwist-provider";
import { defaultDescription, getMetadataBase, siteName } from "@/lib/metadata/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  applicationName: siteName,
  title: { default: siteName, template: `%s | ${siteName}` },
  description: defaultDescription,
  openGraph: {
    title: siteName,
    description: defaultDescription,
    siteName,
    locale: "ja_JP",
    type: "website",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: siteName,
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

const COLOR_SCHEME_INIT_SCRIPT = `try{var v=localStorage.getItem("color-scheme");if(v==="light"||v==="dark"){document.querySelector('meta[name="color-scheme"]').content=v;}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;

  return (
    <html
      lang="ja"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-zinc-50 font-sans text-zinc-900">
        <SerwistProvider swUrl="/serwist/sw.js">
          <AuthProvider>{children}</AuthProvider>
          <GaNoticeBanner enabled={Boolean(gaId)} />
          {gaId ? <GaScript gaId={gaId} /> : null}
        </SerwistProvider>
      </body>
    </html>
  );
}
