import React from "react";
import { BRAND_ALT, BRAND_NAME, SITE_URL } from "@/lib/seo";

export function StructuredData() {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: BRAND_NAME,
    alternateName: [BRAND_ALT, "Finedine", "Findine POS", "Findable POS"],
    url: SITE_URL,
    logo: `${SITE_URL}/findable-logo.png`,
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: "+91-7359399121",
        contactType: "customer support",
        areaServed: "IN",
        availableLanguage: ["English", "Hindi"],
      },
    ],
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: `${BRAND_NAME} (${BRAND_ALT})`,
    alternateName: BRAND_ALT,
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/features?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  const softwareSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `${BRAND_NAME} — Free Restaurant & Cafe Management Software`,
    alternateName: [BRAND_ALT, "Findine POS", "Findable Restaurant OS"],
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Restaurant Point of Sale & Management Software",
    operatingSystem: "Web, Windows, macOS, Android, iOS",
    url: SITE_URL,
    image: `${SITE_URL}/findable-logo.png`,
    description:
      "All-in-one ₹0/month restaurant and cafe management software with Cloud POS billing, QR table ordering, Kitchen Display System (KDS), multi-branch management, recipe inventory, AI Google review growth, and 0%-fee YouPI-PG UPI payments.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
      description: "₹0/month software subscription for cafe and restaurant owners; ₹1 per confirmed digital order (first 50 orders free).",
    },
    featureList: [
      "Cloud POS Counter Billing & GST Thermal Receipts (58mm/80mm)",
      "Contactless QR Table Ordering & Live Digital Menu",
      "Kitchen Display System (KDS) & Paperless KOT",
      "YouPI-PG 0%-Fee Direct Bank UPI Payments",
      "Multi-Branch Restaurant Management",
      "Recipe-Linked Ingredient Inventory & Auto Stock Deduction",
      "Waiter Android Mobile App & SMS Order Ready Alerts",
      "Cafe Loyalty Program, Coupons & Customer CRM",
      "AI Google Review Growth & 5-Star Maps Ranking",
      "BREWIE AI Revenue & Menu Analytics",
    ],
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.9",
      ratingCount: "184",
      bestRating: "5",
      worstRating: "1",
    },
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What is the best free restaurant and cafe management software in India?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Findine (Findable) is a ₹0/month restaurant and cafe operating system in India that includes Cloud POS billing, contactless QR table ordering, Kitchen Display System (KDS), multi-branch control, recipe inventory, waiter mobile app, AI Google review growth, and 0%-fee YouPI-PG UPI payments.",
        },
      },
      {
        "@type": "Question",
        name: "How much does Findine (Findable) POS software cost?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Findine costs ₹0 per month in fixed software subscription fees for restaurant and cafe owners. Only ₹1 is billed per confirmed digital order, and your first 50 orders are completely free.",
        },
      },
      {
        "@type": "Question",
        name: "Does Findine support QR table ordering and direct UPI payments?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Findine generates unique locked table QR codes for dine-in ordering and integrates directly with YouPI-PG UPI so guests can pay via GPay, PhonePe, Paytm, or BHIM directly into your bank account with 0% gateway fees.",
        },
      },
      {
        "@type": "Question",
        name: "Can I manage multiple restaurant branches and staff roles in Findine?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Findine includes a dedicated Branches page to create and switch between multiple outlets with separate GSTINs and printer settings, plus strict email-authenticated role access for owners and waiters.",
        },
      },
      {
        "@type": "Question",
        name: "How does Findine compare to Petpooja, GoFrugal, SlickPOS, and Restroworks?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Unlike Petpooja, GoFrugal, SlickPOS, and Restroworks which charge ₹1,500–₹5,000/month or annual terminal licenses plus paid add-ons for QR ordering and KDS, Findine includes Cloud POS, QR ordering, KDS, recipe inventory, and loyalty at ₹0/month with zero hardware lock-in.",
        },
      },
    ],
  };

  const howToSchema = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to set up free restaurant POS & QR ordering with Findine in 5 minutes",
    totalTime: "PT5M",
    step: [
      {
        "@type": "HowToStep",
        name: "Create your verified Findine account",
        text: "Sign up with your restaurant name and email verification code to get an isolated cloud workspace.",
      },
      {
        "@type": "HowToStep",
        name: "Add your menu & branches",
        text: "Add categories, dishes, photos, recipes, and restaurant branches in the dashboard.",
      },
      {
        "@type": "HowToStep",
        name: "Connect YouPI-PG UPI in Take Payments",
        text: "Enter your Merchant UPI ID (VPA) to accept 0%-fee direct UPI payments at the counter and via QR ordering.",
      },
      {
        "@type": "HowToStep",
        name: "Print Table QR codes & start taking orders",
        text: "Download your table QR codes so guests can scan, order, and send tickets straight to your live Kitchen Display System (KDS).",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }}
      />
    </>
  );
}
