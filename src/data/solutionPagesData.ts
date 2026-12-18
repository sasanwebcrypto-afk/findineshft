import type { ProductPageConfig } from "@/components/marketing/ProductModulePage";

export const SOLUTION_PAGES: Record<string, ProductPageConfig> = {
  "cafe-management-software": {
    slug: "/cafe-management-software",
    breadcrumb: "Home / Solutions / Cafe Management",
    pill: "ALL-IN-ONE CAFE OPERATIONS SUITE",
    title: "All-in-One Cafe Management Software &",
    highlight: "POS System",
    subtitle:
      "Run your entire coffee shop, bakery, or cafe from one unified platform: high-speed POS billing, contactless QR table ordering, paperless kitchen display (KDS), and automated recipe inventory with ₹0/month software fees.",
    primaryCta: { label: "Start Free Cafe Account", href: "/signup" },
    secondaryCta: { label: "Try Live Cafe Demo", href: "/dashboard" },
    definition: {
      label: "WHAT IS A CAFE MANAGEMENT SYSTEM?",
      text: "A cafe management system is an integrated software platform that unifies counter point-of-sale (POS) billing, contactless QR table ordering, a kitchen display system (KDS), and raw-ingredient recipe inventory into one cloud database. Modern cafe management replaces disconnected cash registers and paper order pads with automated operations.",
    },
    sectionTitle: "The 6 Architectural Pillars of Findine Cafe Management System",
    sectionSubtitle:
      "Designed to eliminate manual handoffs across counter cashiers, baristas, floor tables, and back-office inventory.",
    cards: [
      {
        num: "01",
        title: "1. Cloud POS Billing",
        desc: "2-tap barista ordering with milk & syrup modifiers, offline cash resiliency, split bills, and 58mm/80mm thermal KOT printing.",
      },
      {
        num: "02",
        title: "2. QR Table Ordering",
        desc: "Table-locked QR codes let guests browse visual menus, customize items, and pay via UPI without app downloads.",
      },
      {
        num: "03",
        title: "3. Kitchen Display (KDS)",
        desc: "Real-time paperless ticket queues with color-coded prep timers, audio alerts, and instant Waiter SMS on ready.",
      },
      {
        num: "04",
        title: "4. Recipe Stock Tracking",
        desc: "Every drink and dish deducts exact ingredient quantities automatically with <3 servings owner SMS alerts.",
      },
      {
        num: "05",
        title: "5. Loyalty & AI Reviews",
        desc: "Digital customer profiles, discount coupons, Google Review sync, and 2-hour Review Greed rewards.",
      },
      {
        num: "06",
        title: "6. Daily Telemetry & Exports",
        desc: "Real-time sales analytics, GST tax summaries, and transparent ₹1/order Wallet billing statements.",
      },
    ],
    comparison: {
      title: "Why Modern Cafes Switch to Findine",
      subtitle: "Compare ₹0/month Findine against legacy monthly POS retainers and manual paper systems.",
      headers: ["FEATURE / CAPABILITY", "FINDINE", "LEGACY POS SYSTEMS"],
      rows: [
        { label: "Monthly Software Fee", findine: "₹0 / month forever", legacy: "₹1,500 – ₹3,500 / month" },
        { label: "Contactless Table QR Ordering", findine: "Included (Free)", legacy: "Paid Add-on (₹500+/mo)" },
        { label: "Kitchen Display System (KDS)", findine: "Included & Real-time", legacy: "Extra License Fee" },
        { label: "Recipe Ingredient Tracking", findine: "Included (Auto-deduct)", legacy: "Enterprise Tiers Only" },
        { label: "Hardware Compatibility", findine: "Any Phone, Tablet, Laptop, PC", legacy: "Locked Proprietary Terminals" },
        { label: "Setup Time", findine: "5 Minutes (Self-serve)", legacy: "7–14 Days Onboarding" },
      ],
    },
    faqs: {
      title: "Frequently Asked Questions About Cafe Management Systems",
      items: [
        {
          q: "What is a cafe management system?",
          a: "A cafe management system combines POS billing, table QR ordering, kitchen display (KDS), recipe inventory, and customer loyalty into one platform.",
        },
        {
          q: "Is Findine really free for cafe and restaurant owners?",
          a: "Yes. Findine charges ₹0/month in fixed software subscriptions—every core module is unlocked with a transparent ₹1 per confirmed order fee.",
        },
        {
          q: "What hardware is required to run Findine cafe software?",
          a: "Findine runs on any modern browser on Windows, Mac, iPad, Android tablets, or smartphones and connects to standard 58mm/80mm thermal printers.",
        },
      ],
    },
    connectedTitle: "Explore Dedicated Findine Module Guides",
    connected: [
      { kicker: "COUNTER BILLING", title: "Cafe POS System", desc: "2-tap barista billing & thermal KOT printing.", href: "/cafe-pos" },
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Table-locked QR menus & instant UPI.", href: "/qr-ordering-system" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Color-coded timers & waiter SMS alerts.", href: "/kitchen-display-system" },
      { kicker: "VISUAL MENU", title: "Digital QR Menu", desc: "Photo-rich menus with 1-click stockout toggles.", href: "/digital-menu" },
    ],
    finalCta: {
      title: "Transform Your Cafe Operations Today",
      subtitle: "Launch your free cafe workspace in 5 minutes with ₹0 monthly software retainers.",
      primary: { label: "Get Started Free", href: "/signup" },
      secondary: { label: "View Transparent Pricing", href: "/pricing" },
    },
  },

  "restaurant-management-software": {
    slug: "/restaurant-management-software",
    breadcrumb: "Home / Solutions / Restaurant Management",
    pill: "FULL-SERVICE RESTAURANT ARCHITECTURE",
    title: "Cloud Restaurant Management Software &",
    highlight: "Operations Platform",
    subtitle:
      "Manage your dining rooms, waitstaff mobile ordering, multi-station kitchen display routing, recipe inventory, and daily sales analytics with ₹0/month software fees.",
    primaryCta: { label: "Setup Free Restaurant", href: "/signup" },
    secondaryCta: { label: "Try Live Demo", href: "/dashboard" },
    sectionTitle: "Unify Your Entire Restaurant Operation",
    sectionSubtitle:
      "Synchronize dining tables, bar orders, kitchen stations, and cashier checkouts in real time.",
    cards: [
      {
        title: "Dining Room Floor Management",
        desc: "Color-coded table states (Vacant, Occupied, Reserved), table transfers, split bills, and unique table-locked QR codes.",
      },
      {
        title: "Waiter Handheld Ordering",
        desc: "Empower servers to take orders at tables on smartphones and tablets, with instant ticket firing to kitchen lines.",
      },
      {
        title: "Multi-Station Kitchen (KDS)",
        desc: "Route tickets directly to the kitchen line with live prep timers and automatic Waiter SMS alerts on completion.",
      },
    ],
    faqs: {
      title: "Frequently Asked Questions About Restaurant Management Software",
      items: [
        {
          q: "Can Findine handle dine-in, takeaway, and QR table orders together?",
          a: "Yes. All dine-in counter orders, takeaway bills, and table QR orders sync into one central Orders & KDS queue.",
        },
        {
          q: "Does Findine support multi-outlet restaurants?",
          a: "Yes. Manage multiple outlets, switch branches from the header selector, and track per-outlet revenue and inventory.",
        },
        {
          q: "How does inventory stay accurate during busy dinner service?",
          a: "Every dish links to a mandatory recipe pad, deducting raw ingredients automatically on every confirmed order.",
        },
      ],
    },
    connectedTitle: "Connected Restaurant Modules",
    connected: [
      { kicker: "BILLING & FLOOR", title: "Restaurant POS", desc: "Floor layout, split checks, and thermal printing.", href: "/cafe-pos" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Real-time paperless kitchen & prep timers.", href: "/kitchen-display-system" },
      { kicker: "HANDHELD APP", title: "Staff Waiter Ordering", desc: "Mobile server ordering on smartphones.", href: "/restaurant-staff-management-software" },
      { kicker: "CONTACTLESS", title: "QR Ordering System", desc: "Self-ordering on dining table QR standees.", href: "/qr-ordering-system" },
    ],
    finalCta: {
      title: "Power Your Restaurant with Findine",
      subtitle: "Get started in 5 minutes with zero upfront fees and zero monthly software retainers.",
      primary: { label: "Create Free Account", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },

  "free-restaurant-pos": {
    slug: "/free-restaurant-pos",
    breadcrumb: "Home / Solutions / Free Restaurant POS",
    pill: "100% SOFTWARE SUBSCRIPTION FREE",
    title: "Free Restaurant POS Software &",
    highlight: "Billing System",
    subtitle:
      "Complete cloud restaurant POS software & billing system: visual table management, split checks, thermal KOT printing, and paperless kitchen displays with ₹0/month software fees.",
    primaryCta: { label: "Start Free Restaurant POS", href: "/signup" },
    secondaryCta: { label: "Explore Live Demo", href: "/dashboard/pos" },
    definition: {
      label: "WHAT IS A FREE RESTAURANT POS SOFTWARE & BILLING SYSTEM?",
      text: "A free restaurant POS software & billing system is an end-to-end cloud dining solution that provides table floor plan management, split billing, kitchen order tickets (KOT), and inventory management without charging fixed monthly software subscription retainers.",
    },
    sectionTitle: "Full Restaurant Capability with Zero Software Overhead",
    sectionSubtitle:
      "Everything required to manage high-volume dining rooms, bars, and fast-casual food businesses.",
    cards: [
      { title: "Table Floor Management", desc: "Live color-coded floor map showing occupied, vacant, and billed tables with instant QR tokens." },
      { title: "Thermal KOT Printing", desc: "Route appetizers and mains to kitchen printers via USB, LAN, or Bluetooth in seconds." },
      { title: "Kitchen Display (KDS)", desc: "Paperless kitchen ticket display with color-coded order timers and instant waiter SMS alerts." },
      { title: "QR Table Ordering", desc: "Contactless digital dining with instant table payments, live food photos, and zero-error table locking." },
      { title: "Recipe Stock Deductions", desc: "Automatic ingredient deduction per meal and <3 servings owner SMS alerts keep margins high." },
      { title: "Staff & Role Security", desc: "Manage role permissions for cashiers, waiters, and kitchen teams while tracking individual accountability." },
    ],
    comparison: {
      title: "Findine vs. Expensive Legacy Restaurant POS Systems",
      subtitle: "See how Findine compares to traditional paid restaurant platforms.",
      headers: ["FEATURE", "FINDINE", "LEGACY POS SYSTEMS"],
      rows: [
        { label: "Monthly Software Subscription", findine: "₹0 / month Forever", legacy: "₹2,000 – ₹5,000 / month" },
        { label: "Table Floor Plan & Billing", findine: "Included Free", legacy: "Included / Paid Tier" },
        { label: "Kitchen Display System (KDS)", findine: "Included Free", legacy: "Paid Add-on (₹1,000+/mo)" },
        { label: "Contactless QR Table Ordering", findine: "Built-in with Table Lock", legacy: "Extra Fee per order" },
        { label: "Hardware Requirement", findine: "Any Android, iPad, PC, Mac", legacy: "Proprietary Windows PC" },
      ],
    },
    faqs: {
      title: "Frequently Asked Questions About Free Restaurant POS Software",
      items: [
        {
          q: "Is Findine's restaurant POS software truly ₹0/month?",
          a: "Yes. All modules—table floor plans, multi-station KOT printing, KDS, QR ordering, and recipe inventory—are unlocked with ₹0 monthly subscription.",
        },
        {
          q: "How does the pricing model work if software subscriptions are free?",
          a: "Findine eliminates fixed monthly invoices. Instead, a transparent ₹1 per confirmed order fee is tracked in your 30-day Wallet.",
        },
        {
          q: "Can I connect thermal receipt and kitchen KOT printers?",
          a: "Yes. Connect standard 58mm and 80mm ESC/POS thermal printers via USB, Wi-Fi/LAN, or Bluetooth.",
        },
      ],
    },
    connectedTitle: "Related Findine Solutions",
    connected: [
      { kicker: "POS BILLING", title: "Restaurant POS", desc: "Floor plans, split checks, and thermal printing.", href: "/cafe-pos" },
      { kicker: "HANDHELD TABLETS", title: "Staff Waiter Ordering", desc: "Take table orders directly on smartphones.", href: "/restaurant-staff-management-software" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Paperless queue with color-coded timers.", href: "/kitchen-display-system" },
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Seat-side digital ordering with instant UPI.", href: "/qr-ordering-system" },
    ],
    finalCta: {
      title: "Start Your Restaurant Free Today",
      subtitle: "No credit card required. No upfront hardware lock-in. Setup your menu in 5 minutes.",
      primary: { label: "Start Free Account", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },

  "best-free-pos-software-india": {
    slug: "/best-free-pos-software-india",
    breadcrumb: "Home / Solutions / Free POS India",
    pill: "OPTIMIZED FOR INDIAN CAFES & RESTAURANTS",
    title: "Best Free POS Software for",
    highlight: "Small Restaurants in India",
    subtitle:
      "Ditch expensive ₹1,500–₹3,000 monthly software retainers. Findine delivers fast counter billing, dynamic UPI QR payments, GST invoices, and thermal KOT prints with ₹0/month software fees.",
    primaryCta: { label: "Start Free in India", href: "/signup" },
    secondaryCta: { label: "Try Live Demo", href: "/dashboard/pos" },
    definition: {
      label: "WHAT IS THE BEST FREE POS SOFTWARE FOR SMALL RESTAURANTS IN INDIA?",
      text: "The best free POS software for small restaurants in India is Findine. It offers a permanent ₹0/month software subscription model, native integration with Indian dynamic UPI payments (PhonePe, Google Pay, Paytm), compliant 5% GST bill formatting, and thermal KOT printing on any low-cost Android tablet or computer.",
    },
    sectionTitle: "Engineered for the Fast-Paced Indian Food Market",
    sectionSubtitle: "Designed to handle peak lunch rushes, diverse payment modes, and strict local compliance.",
    cards: [
      { num: "01", title: "Dynamic UPI QR", desc: "Pre-filled UPI amounts prevent customers transferring ₹200 for a ₹240 bill. Instant payment confirmation on screen." },
      { num: "02", title: "5% GST Compliance", desc: "Automatic 2.5% CGST and 2.5% SGST calculation on printed bills with easy tax summaries for your accountant." },
      { num: "03", title: "Thermal KOT in 1s", desc: "Connect standard Bluetooth/USB 2-inch and 3-inch printers for instant kitchen and counter receipts." },
      { num: "04", title: "Offline Cash Safety", desc: "Wi-Fi issues? No problem. Cashiers ring up counter sales and print receipts seamlessly, syncing back when online." },
    ],
    comparison: {
      title: "Findine vs. Traditional Indian Restaurant Billing Software",
      subtitle: "Why independent cafes, dhabas, tea bars, and QSRs across Mumbai, Delhi, Bengaluru, and Pune are switching to Findine.",
      headers: ["FEATURE", "FINDINE", "TRADITIONAL INDIAN BILLING SOFTWARE"],
      rows: [
        { label: "Monthly Software Subscription", findine: "₹0 / month forever", legacy: "₹1,000 – ₹3,500 / month + AMC" },
        { label: "Dynamic UPI QR Integration", findine: "Included Free", legacy: "Extra setup or manual" },
        { label: "QR Table Dine-In Ordering", findine: "Built-in with Table Lock", legacy: "Paid Add-on (₹500+/mo)" },
        { label: "Kitchen Display System (KDS)", findine: "Included Free", legacy: "Paid Add-on" },
        { label: "Hardware Freedom", findine: "Any phone, tablet, laptop, PC", legacy: "Windows PC required" },
      ],
    },
    faqs: {
      title: "Frequently Asked Questions About Free POS Software in India",
      items: [
        {
          q: "Does Findine support GST calculation on restaurant bills?",
          a: "Yes. Findine includes an automated GST tax engine supporting 5% restaurant GST (2.5% CGST + 2.5% SGST), tax-inclusive/exclusive pricing, and GST reports.",
        },
        {
          q: "Do I need to buy expensive POS machines or touch registers?",
          a: "No. Findine runs on any standard Android tablet (₹6,000–₹10,000), iPad, Windows laptop, or desktop browser.",
        },
        {
          q: "How does UPI QR billing work on customer tables and counters?",
          a: "Findine supports instant UPI QR payments so guests scan with Google Pay, PhonePe, or Paytm and settle in seconds.",
        },
      ],
    },
    connectedTitle: "Related Indian Restaurant Modules",
    connected: [
      { kicker: "BILLING SOFTWARE", title: "Restaurant Billing", desc: "Thermal printing, GST summaries & split checks.", href: "/cafe-pos" },
      { kicker: "CAFE POS", title: "Cafe POS System", desc: "Fast 2-tap billing for coffee & bakery items.", href: "/cafe-pos" },
      { kicker: "QR DINE-IN", title: "QR Table Ordering", desc: "Seat-side table ordering with instant UPI.", href: "/qr-table-ordering" },
      { kicker: "PRICING MODEL", title: "₹0/Mo Explained", desc: "Transparent ₹1 per order Wallet billing.", href: "/pricing" },
    ],
    finalCta: {
      title: "Start Your Restaurant in India with Zero Software Retainers",
      subtitle: "Set up your menu in 5 minutes. No upfront payments, no sales-rep delays.",
      primary: { label: "Launch Free Account", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },

  "qr-table-ordering": {
    slug: "/qr-table-ordering",
    breadcrumb: "Home / Solutions / QR Table Ordering",
    pill: "CONTACTLESS TABLE ORDERING & PAYMENTS",
    title: "Free QR Table Ordering Software for",
    highlight: "Restaurants & Cafes",
    subtitle:
      "Turn every dining table into an interactive ordering kiosk. Zero-app guest scan, unique table-locked QR codes, dynamic UPI checkout, and instant KDS sync with ₹0/month software fees.",
    primaryCta: { label: "Setup Free QR Tables", href: "/signup" },
    secondaryCta: { label: "Try Live Table Demo", href: "/qr/dn-104829-o1-t1-9f2a" },
    definition: {
      label: "WHAT IS QR TABLE ORDERING SOFTWARE?",
      text: "QR table ordering software lets restaurant and cafe guests scan a table QR code to open an interactive digital menu, customize food and drink options, send tickets directly to the kitchen display (KDS), and pay electronically without waiting for staff.",
    },
    sectionTitle: "Why Table QR Codes Outperform Traditional Waiter Ordering",
    sectionSubtitle: "During peak dinner and lunch hours, servers are stretched thin. Let your guests order and re-order without delays.",
    cards: [
      { num: "01", title: "Zero App Installs", desc: "Guests point their camera at the QR code and the mobile menu opens instantly in Safari or Chrome." },
      { num: "02", title: "Unique Table Locking", desc: "Each table gets its own locked QR token so orders always arrive at the exact table." },
      { num: "03", title: "Dynamic UPI Payments", desc: "Guests pay table-side via UPI, card, or Pay at Counter with instant status tracking." },
      { num: "04", title: "Instant KDS Sync", desc: "Orders auto-confirm straight to KDS and thermal KOT printers with table number and notes." },
    ],
    faqs: {
      title: "Frequently Asked Questions About QR Table Ordering",
      items: [
        {
          q: "Do diners need to install a mobile app to order from their table?",
          a: "No. Findine QR table ordering works 100% inside mobile web browsers with zero app downloads.",
        },
        {
          q: "How does Findine recognize returning QR customers?",
          a: "First-time guests register once for maximum discounts; returning guests auto-login via IP & phone directly to the menu.",
        },
        {
          q: "Can customers apply review or loyalty discounts on QR orders?",
          a: "Yes. Unlocked Review Greed offers and active coupons appear right inside the mobile Offers & Coupons tab.",
        },
      ],
    },
    connectedTitle: "Connected Dining Modules",
    connected: [
      { kicker: "CORE TECH", title: "QR Ordering System", desc: "Contactless table ordering architecture.", href: "/qr-ordering-system" },
      { kicker: "VISUAL MENU", title: "Digital QR Menu", desc: "High-res dish photos and 1-second price updates.", href: "/digital-menu" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Real-time order routing with prep timers.", href: "/kitchen-display-system" },
      { kicker: "POS BILLING", title: "Restaurant POS", desc: "Visual floor plans, split checks & inventory.", href: "/cafe-pos" },
    ],
    finalCta: {
      title: "Deploy QR Table Ordering in 5 Minutes",
      subtitle: "Download print-ready table QR codes today. No setup fees, no monthly software retainers.",
      primary: { label: "Start Free Today", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },

  "free-cafe-management-software": {
    slug: "/free-cafe-management-software",
    breadcrumb: "Home / Solutions / Free Cafe Software",
    pill: "₹0 / MONTH SOFTWARE SUBSCRIPTION FOREVER",
    title: "100% Free Cafe Management Software &",
    highlight: "Cloud POS",
    subtitle:
      "Starting or scaling a coffee shop? Stop paying ₹2,000–₹4,000 every month in software retainers. Findine gives you counter billing, table QR ordering, live kitchen displays, and recipe inventory with ₹0 monthly software fees.",
    primaryCta: { label: "Start Free Today", href: "/signup" },
    secondaryCta: { label: "Launch Live Demo", href: "/dashboard" },
    sectionTitle: "Everything Included for Free",
    sectionSubtitle: "No hidden retainers, no credit card required at sign up, and no artificial feature limits.",
    cards: [
      { title: "Cloud POS Counter Billing", desc: "2-tap order taking, milk and syrup modifier customization, offline cash resiliency, and 58mm/80mm thermal printing." },
      { title: "Contactless QR Dine-In Orders", desc: "Print unlimited unique table QR codes. Guests browse digital menus, place orders, and pay via UPI with zero app download." },
      { title: "Live Kitchen Display (KDS)", desc: "Open the kitchen view on any tablet or monitor. Real-time alerts, color-coded prep timers, and instant Waiter SMS." },
    ],
    faqs: {
      title: "Frequently Asked Questions About Free Cafe Software",
      items: [
        {
          q: "Are any essential features locked behind paid monthly tiers?",
          a: "No. POS, QR Ordering, KDS, Menu & Recipe Pad, Inventory SMS Alerts, Google Reviews, and Analytics are all included at ₹0/month.",
        },
        {
          q: "How does the 30-day Wallet work?",
          a: "Your Wallet tracks ₹1 per confirmed order transparently. Every 30 days it reminds you to settle your usage bill.",
        },
      ],
    },
    connectedTitle: "Related Findine Solutions",
    connected: [
      { kicker: "BILLING", title: "Cafe POS Software", desc: "2-tap billing and thermal KOT receipts.", href: "/cafe-pos" },
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Table QR ordering with instant UPI.", href: "/qr-ordering-system" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Paperless order routing for baristas & cooks.", href: "/kitchen-display-system" },
      { kicker: "PRICING MODEL", title: "Pricing Calculator", desc: "See how Findine eliminates monthly fees.", href: "/pricing" },
    ],
    finalCta: {
      title: "Start Your Cafe Free Forever",
      subtitle: "Create your account in 30 seconds. No credit card required.",
      primary: { label: "Start Free Account", href: "/signup" },
      secondary: { label: "Explore All Features", href: "/features" },
    },
  },
};
