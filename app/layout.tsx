import type React from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { AuthLoadingWrapper } from "@/components/auth-loading-wrapper";
import { RouteProgressBar } from "@/components/ui/route-progress";
import { GA4Script } from "@/components/analytics/ga4-script";
import { GA4Provider } from "@/components/analytics/ga4-provider";
import { PreferencesProvider } from "@/lib/contexts/preferences-context";
import { RazorpayProvider } from "@/components/razorpay-provider";
import { ThemeProvider } from "@/components/theme-provider";
import "ckeditor5/ckeditor5.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI-Powered HVAC Business Management Software | Duct Architect",
  description:
    "AI-powered HVAC business management software for contractors. Covers project management, duct design, CRM, inventory, & accounts in one platform.",
  keywords:
    "hvac business management software, hvac project management software, hvac operations management software, hvac duct design software, hvac heat load calculator",
  openGraph: {
    title: "AI-Powered HVAC Business Management Software | Duct Architect",
    description:
      "AI-powered HVAC business management software for contractors. Covers project management, duct design, CRM, inventory, & accounts in one platform.",
    url: "https://ductarchitect.com/",
    siteName: "Duct Architect",
    type: "website",
    images: [
      {
        url: "https://ductarchitect.com/assets/og-default.jpg",
        width: 1200,
        height: 630,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI-Powered HVAC Project Management Software | Duct Architect",
    description:
      "Duct Architect's HVAC service management software simplifies invoicing, scheduling, dispatching, and job tracking for contractors in one platform.",
    images: ["https://ductarchitect.com/assets/og-default.jpg"],
  },
  alternates: {
    canonical: "https://ductarchitect.com/",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Get the hostname from headers to determine which domain we're on
  const headersList = await headers();
  const hostname =
    headersList.get("host") || headersList.get("x-forwarded-host") || "";

  // Determine robots meta tag based on domain
  // For ductmaster.microlent.com - use noindex, nofollow
  // For ductarchitect.com - use normal indexing
  const isDuctMaster = hostname.includes("ductmaster.microlent.com");
  const robotsContent = isDuctMaster
    ? "noindex, nofollow"
    : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

  // NOTE: Cron jobs are initialized in server.js, NOT here
  // Starting crons in a React component would create multiple instances on each request

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script
          src={`https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=geometry&loading=async`}
          async
          defer
        />
        <meta
          name="google-site-verification"
          content={
            process.env.NEXT_GOOGLE_SEARCH_CONSOLE ||
            "6fGcgZR4ZEivhrtoAXZrcfTNsqBEQFrGvAvYw1nY8xQ"
          }
        />

        <meta
          name="google-site-verification"
          content={
            process.env.NEXT_GOOGLE_SEARCH_CONSOLE_OLD ||
            "Jqqmdy2BElO8gksZ2sLmLT50_xIGbpcewDU5lsW9Th4"
          }
        />

        <meta
          name="msvalidate.01"
          content={
            process.env.NEXT_BING_SITE_VERIFICATION ||
            "8E2FA7BE3F28375686A8453C61520DD4"
          }
        />
        {/* Primary favicon - ICO format for maximum compatibility */}
        <link rel="icon" href="/favicon.ico" type="image/x-icon" />
        <link rel="shortcut icon" href="/favicon.ico" type="image/x-icon" />

        {/* SVG favicon for modern browsers */}
        <link rel="icon" href="/favicon.ico" type="image/svg+xml" />

        {/* PNG favicons for better Mac support */}
        <link rel="icon" href="/favicon.ico" type="image/png" />

        {/* Apple Touch Icons - Mac Safari requires these */}
        <link rel="apple-touch-icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/favicon.ico" />

        {/* Web App Manifest for PWA support */}
        <link rel="manifest" href="/site.webmanifest" />

        {/* Meta tags for better icon support */}
        <meta name="msapplication-TileColor" content="#2563eb" />
        <meta name="theme-color" content="#2563eb" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="robots" content={robotsContent} />
        <link rel="mask-icon" href="/favicon.ico" color="#000000" />

        {/* Apollo.io website tracker */}
        <script
          dangerouslySetInnerHTML={{
            __html: `function initApollo(){var n=Math.random().toString(36).substring(7),o=document.createElement("script");o.src="https://assets.apollo.io/micro/website-tracker/tracker.iife.js?nocache="+n,o.async=!0,o.defer=!0,o.onload=function(){window.trackingFunctions.onLoad({appId:"6a02a833c6176e001d0c080f"})},document.head.appendChild(o)}initApollo();`,
          }}
        />

        {/* Microsoft Clarity */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "x8ejqz4045");`,
          }}
        />

        {/* Preload critical resources - only for home page */}
        <link
          rel="preload"
          href="/hero_image.webp"
          as="image"
          type="image/webp"
        />

        {/* DNS prefetch for external resources */}
        <link rel="dns-prefetch" href="//images.unsplash.com" />
        <link rel="dns-prefetch" href="//www.youtube.com" />
        <link rel="dns-prefetch" href="//www.youtube-nocookie.com" />

        {/* Preconnect to critical external domains */}
        <link rel="preconnect" href="https://images.unsplash.com" />
        <link rel="preconnect" href="https://www.youtube.com" />
        <link rel="preconnect" href="https://www.youtube-nocookie.com" />
      </head>
      <body className={inter.className}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          storageKey="da-theme"
          disableTransitionOnChange={false}
        >
          <GA4Script />
          <GA4Provider>
            <AuthProvider>
              <PreferencesProvider>
                <RazorpayProvider>
                  <AuthLoadingWrapper>
                    <RouteProgressBar />
                    {children}
                    <Toaster />
                  </AuthLoadingWrapper>
                </RazorpayProvider>
              </PreferencesProvider>
            </AuthProvider>
          </GA4Provider>
        </ThemeProvider>
      </body>
    </html>
  );
}
