import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter, Geist_Mono, DM_Sans, Manrope, Playfair_Display, Figtree, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { DineosProvider } from "@/lib/store";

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
  title: "DINEOS — Everything your restaurant needs. One intelligent system.",
  description:
    "Manage orders, POS billing, tables, QR ordering, kitchen display, inventory, and customer loyalty for ₹0/month + ₹1 per eligible completed order.",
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
      <body className="min-h-full flex flex-col">
        <DineosProvider>{children}</DineosProvider>
      </body>
    </html>
  );
}
