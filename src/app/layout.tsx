import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter, Geist_Mono, DM_Sans, Manrope, Playfair_Display, Figtree, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { DineosProvider } from "@/lib/store";
import { StructuredData } from "@/components/seo/StructuredData";
import { MASTER_SEO_KEYWORDS, SITE_URL } from "@/lib/seo";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Findine — #1 QR Ordering System & Free Restaurant POS Software (₹0/month)",
    template: "%s | Findine — QR Ordering & Restaurant POS",
  },
  description:
    "Findine (Findable) is India's #1 QR Ordering System and ₹0/month Restaurant & Cafe Management Software. Contactless QR table ordering, live KDS, Cloud POS, multi-branch control, and 0%-fee YouPI-PG UPI payments.",
  keywords: MASTER_SEO_KEYWORDS,
  authors: [{ name: "Findine" }, { name: "Findable" }],
  creator: "Findine",
  publisher: "Findine",
  category: "Business Software",
  verification: {
    google: "BB_5GhGz-23Rhf_g7LBrpltn9nz0Dmb5KYH6JnTmcG8",
  },
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "Findine",
    title: "Findine — #1 QR Ordering System & Free Restaurant POS Software (₹0/month)",
    description:
      "Findine delivers contactless QR table ordering, Cloud POS billing, live KDS, multi-branch management, and 0%-fee YouPI-PG UPI payments for ₹0/month.",
    images: [
      {
        url: "/findable-logo.png",
        width: 512,
        height: 512,
        alt: "Findine (Findable) Restaurant & Cafe Operating System",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Findine (Findable) — Free Restaurant & Cafe POS Software (₹0/month)",
    description:
      "Cloud POS, QR table ordering, KDS, multi-branch, recipe inventory, and 0%-fee YouPI-PG UPI payments for ₹0/month.",
    images: ["/findable-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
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
      className={`${plusJakarta.variable} ${inter.variable} ${geistMono.variable} ${dmSans.variable} ${manrope.variable} ${playfair.variable} ${figtree.variable} ${bricolage.variable} h-full antialiased`}
    >
      <head>
        <StructuredData />
      </head>
      <body className="min-h-full flex flex-col">
        <DineosProvider>{children}</DineosProvider>
      </body>
    </html>
  );
}
