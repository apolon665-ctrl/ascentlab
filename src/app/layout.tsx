import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { Providers } from "@/components/Providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  weight: ["400", "500", "600"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
  weight: ["600", "700", "800"],
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

function resolveMetadataBase(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    try {
      return new URL(explicit);
    } catch {
      // Fallback below
    }
  }
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return new URL(`https://${vercelProd.replace(/^https?:\/\//, "")}`);
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return new URL(`https://${vercelUrl.replace(/^https?:\/\//, "")}`);
  }
  return new URL("http://localhost:3000");
}

const siteUrl = resolveMetadataBase();

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: `${STUDIO_CONFIG.appName} — ${STUDIO_CONFIG.appTagline}`,
    template: `%s | ${STUDIO_CONFIG.appName}`,
  },
  description: STUDIO_CONFIG.appDescription,
  applicationName: STUDIO_CONFIG.appName,
  manifest: "/manifest.json",
  keywords: [
    "AscentLab",
    "AscentLab Pro",
    "Feynman Method",
    "AI study app",
    "voice learning studio",
    "interactive whiteboard tutor",
    "active recall",
    "Gemini AI tutor",
  ],
  authors: [{ name: "AscentLab" }],
  creator: "AscentLab",
  publisher: "AscentLab",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: STUDIO_CONFIG.appName,
    title: `${STUDIO_CONFIG.appName} — ${STUDIO_CONFIG.appTagline}`,
    description: STUDIO_CONFIG.appDescription,
    url: "/",
    images: [
      {
        url: STUDIO_CONFIG.assets.heroBannerPath,
        width: 1200,
        height: 400,
        alt: `${STUDIO_CONFIG.appName} — ${STUDIO_CONFIG.appTagline}`,
      },
      {
        url: STUDIO_CONFIG.assets.logoPath,
        width: 1024,
        height: 1024,
        alt: `${STUDIO_CONFIG.appName} Logo`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${STUDIO_CONFIG.appName} — ${STUDIO_CONFIG.appTagline}`,
    description: STUDIO_CONFIG.appDescription,
    images: [STUDIO_CONFIG.assets.heroBannerPath],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.svg?v=3", type: "image/svg+xml" },
      { url: "/favicon.ico?v=3", sizes: "any" },
    ],
    shortcut: "/favicon.svg?v=3",
    apple: "/apple-touch-icon.png?v=3",
  },
};

export const viewport: Viewport = {
  themeColor: STUDIO_CONFIG.themeColors.background,
  colorScheme: "dark",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: STUDIO_CONFIG.appName,
  description: STUDIO_CONFIG.appDescription,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

const themeInitScript = `(function(){try{var t=localStorage.getItem("ascentlab:appearance:v1");if(t==="white"||t==="beige"){document.documentElement.dataset.theme="white";document.documentElement.classList.remove("dark");document.documentElement.style.colorScheme="light";}else{document.documentElement.dataset.theme="original";document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="original"
      suppressHydrationWarning
      className={`dark h-full antialiased ${inter.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-[#0D0916] text-[#F8FAFC] selection:bg-[#7C3AED]/35 selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
