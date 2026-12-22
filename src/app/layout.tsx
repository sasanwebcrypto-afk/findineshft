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
    default: "Findine (Findable) — #1 Free Restaurant & Cafe Management Software, Cloud POS & QR Ordering",
    template: "%s | Findine (Findable) Restaurant OS",
  },
  description:
    "Run your entire cafe or restaurant on Findine (Findable) for ₹0/month. Free Cloud POS billing, QR table ordering, Kitchen Display System (KDS), recipe inventory, multi-branch control, AI Google reviews, and 0%-fee YouPI-PG UPI payments.",
  keywords: MASTER_SEO_KEYWORDS,
  authors: [{ name: "Findine" }, { name: "Findable" }],
  creator: "Findine",
  publisher: "Findine",
  category: "Business Software",
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "Findine (Findable)",
    title: "Findine (Findable) — #1 Free Restaurant & Cafe POS, QR Ordering & KDS Software",
    description:
      "₹0/month restaurant management software in India: POS billing, contactless QR table ordering, live KDS, multi-branch management, recipe inventory, and 0%-fee YouPI-PG UPI.",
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
