import type { Metadata } from "next";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://findine-two.vercel.app");

export const BRAND_NAME = "Findine";
export const BRAND_ALT = "Findable";

export function buildPageMetadata({
  path,
  title,
  description,
  keywords,
}: {
  path: string;
  title: string;
  description: string;
  keywords?: string[];
}): Metadata {
  const canonicalPath = path === "/" ? "/" : path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${SITE_URL}${canonicalPath === "/" ? "" : canonicalPath}`;
  const kws = keywords || MASTER_SEO_KEYWORDS;
  return {
    title,
    description,
    keywords: kws,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: fullUrl,
      siteName: BRAND_NAME,
      title,
      description,
      images: [
        {
          url: "/findine-logo.png",
          width: 512,
          height: 512,
          alt: `${BRAND_NAME} — ${title}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/findine-logo.png"],
    },
  };
}

export const MASTER_SEO_KEYWORDS: string[] = [
  "Findine",
  "Findable",
  "Finedine",
  "Findine POS",
  "Findable POS",
  "Findine restaurant software",
  "Findable cafe software",
  "restaurant software",
  "restaurant management software",
  "cafe management software",
  "best restaurant software India",
  "best free POS software India",
  "free restaurant POS",
  "free cafe management software",
  "free POS billing software for cafe",
  "zero monthly fee restaurant POS",
  "0 rupees per month restaurant software",
  "cloud POS for cafes and restaurants",
  "QR ordering system",
  "QR table ordering software",
  "contactless QR menu for restaurants",
  "digital QR menu India",
  "kitchen display system",
  "KDS software for restaurants",
  "paperless KOT software",
  "restaurant order management system",
  "waiter ordering app Android APK",
  "restaurant staff management software",
  "digital billing and GST receipts",
  "58mm 80mm thermal printer POS",
  "recipe and ingredient inventory management",
  "restaurant inventory auto stock deduction",
  "supplier purchase order software",
  "cafe loyalty program software",
  "restaurant CRM and coupons",
  "AI Google review management for restaurants",
  "get more 5 star Google reviews cafe",
  "YouPI-PG UPI payment integration",
  "0% fee UPI QR payments restaurant",
  "direct bank UPI restaurant checkout",
  "multi branch restaurant management software",
  "BREWIE AI restaurant analytics",
  "Petpooja alternative free",
  "GoFrugal alternative",
  "SlickPOS alternative",
  "Restroworks Posist alternative",
  "coffee shop POS software",
  "cloud kitchen POS India",
  "bakery POS software",
  "QSR billing software",
];

export const PUBLIC_ROUTES: {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly";
}[] = [
  { path: "/", priority: 1.0, changeFrequency: "daily" },
  { path: "/features", priority: 0.95, changeFrequency: "weekly" },
  { path: "/demo", priority: 0.9, changeFrequency: "weekly" },
  { path: "/product", priority: 0.95, changeFrequency: "weekly" },
  { path: "/pricing", priority: 0.95, changeFrequency: "weekly" },
  { path: "/restaurant-management-software", priority: 0.95, changeFrequency: "weekly" },
  { path: "/cafe-management-software", priority: 0.95, changeFrequency: "weekly" },
  { path: "/free-restaurant-pos", priority: 0.95, changeFrequency: "weekly" },
  { path: "/best-free-pos-software-india", priority: 0.95, changeFrequency: "weekly" },
  { path: "/free-cafe-management-software", priority: 0.9, changeFrequency: "weekly" },
  { path: "/cafe-pos", priority: 0.9, changeFrequency: "weekly" },
  { path: "/qr-ordering-system", priority: 0.9, changeFrequency: "weekly" },
  { path: "/qr-table-ordering", priority: 0.9, changeFrequency: "weekly" },
  { path: "/qr-ordering", priority: 0.9, changeFrequency: "weekly" },
  { path: "/kitchen-display-system", priority: 0.9, changeFrequency: "weekly" },
  { path: "/kds", priority: 0.85, changeFrequency: "weekly" },
  { path: "/digital-menu", priority: 0.9, changeFrequency: "weekly" },
  { path: "/restaurant-order-management-system", priority: 0.9, changeFrequency: "weekly" },
  { path: "/restaurant-staff-management-software", priority: 0.85, changeFrequency: "weekly" },
  { path: "/cafe-loyalty-program-software", priority: 0.85, changeFrequency: "weekly" },
  { path: "/ai-review-management-for-restaurants", priority: 0.85, changeFrequency: "weekly" },
  { path: "/pos", priority: 0.85, changeFrequency: "weekly" },
  { path: "/inventory", priority: 0.85, changeFrequency: "weekly" },
  { path: "/analytics", priority: 0.85, changeFrequency: "weekly" },
  { path: "/loyalty", priority: 0.85, changeFrequency: "weekly" },
  { path: "/tables", priority: 0.85, changeFrequency: "weekly" },
  { path: "/compare", priority: 0.9, changeFrequency: "weekly" },
  { path: "/blog", priority: 0.85, changeFrequency: "weekly" },
  { path: "/docs", priority: 0.8, changeFrequency: "weekly" },
  { path: "/how-to-use", priority: 0.8, changeFrequency: "weekly" },
  { path: "/discover", priority: 0.8, changeFrequency: "weekly" },
  { path: "/about", priority: 0.75, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.75, changeFrequency: "monthly" },
  { path: "/help", priority: 0.75, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.4, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.4, changeFrequency: "monthly" },
];
