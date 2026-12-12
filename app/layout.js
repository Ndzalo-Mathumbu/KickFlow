import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import AppLayout from "./_components/AppLayout";
import ProductViewTracker from "./_components/ProductViewTracker";
import { Suspense } from "react";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});


export const metadata = {
  // Base URL for resolving relative metadata URLs
  metadataBase: new URL("https://kickflow.uk"),

  // Website title and reusable title format
  title: {
    default: "KickFlow | Discover. Buy. Sell. Sneakers.",
    template: "%s | KickFlow",
  },

  // Website description
  description:
    "Discover, buy and sell sneakers on KickFlow. Explore a marketplace connecting sneaker enthusiasts, buyers and independent sellers.",

  // Application information
  applicationName: "KickFlow",
  authors: [{ name: "KickFlow" }],
  creator: "KickFlow",
  publisher: "KickFlow",
  category: "Shopping",

  // Relevant website keywords
  keywords: [
    "KickFlow",
    "sneaker marketplace",
    "buy sneakers online",
    "sell sneakers online",
    "sneaker resellers",
    "sneakers South Africa",
    "Nike sneakers",
    "Adidas sneakers",
    "Jordan sneakers",
    'Shoes for sale',
    "Sell foot wear",
    'Buy foot wear'
  ],

  // Canonical URL
  alternates: {
    canonical: "/",
  },

  // Open Graph (WhatsApp, Facebook, LinkedIn previews)
  openGraph: {
    type: "website",
    url: "/",
    siteName: "KickFlow",
    title: "KickFlow | Discover. Buy. Sell. Sneakers.",
    description:
      "Discover, buy and sell sneakers on KickFlow. Discover your next pair from independent sneaker sellers.",
    locale: "en_ZA",
    images: [
      {
        url:"https://d1kwz9lny18c3r.cloudfront.net/images/KICKFLOW%20DARK%20MODE%20LOGO.png"
,
        width: 1200,
        height: 630,
        alt: "KickFlow - Discover, Buy and Sell Sneakers",
      },
    ],
  },

  // X (formerly Twitter) previews
  twitter: {
    card: "summary_large_image",
    title: "KickFlow | Discover. Buy. Sell. Sneakers.",
    description:
      "Discover, buy and sell sneakers on KickFlow.",
    images: ["https://d1kwz9lny18c3r.cloudfront.net/images/KICKFLOW%20DARK%20MODE%20LOGO.png","https://d1kwz9lny18c3r.cloudfront.net/images/KICKFLOW%20LIGHT%20MODE%20LOGO%20(1).png"
],
  },

  // Search engine indexing instructions
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  // Website icons
  icons: {
    icon: "https://d1kwz9lny18c3r.cloudfront.net/images/kickflowIcon_darkMode_official-removebg.png",
    shortcut: "https://d1kwz9lny18c3r.cloudfront.net/images/kickflowIcon_darkMode_official-removebg.png",
    apple: "https://d1kwz9lny18c3r.cloudfront.net/images/kickflowIcon_darkMode_official-removebg.png",
  },

  // Web app manifest
  manifest: "/manifest.json",

  // Disable automatic detection of contact information
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
};


export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark custom-scrollbar`}
    >
      <body className="min-h-full flex flex-col">
        <AppLayout>{children}</AppLayout>
        <ProductViewTracker />
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
