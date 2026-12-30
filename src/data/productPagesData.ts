import type { ProductPageConfig } from "@/components/marketing/ProductModulePage";

export const PRODUCT_PAGES: Record<string, ProductPageConfig> = {
  "cafe-pos": {
    slug: "/cafe-pos",
    breadcrumb: "Home / Features / Cafe POS",
    pill: "RUSH-HOUR SPEED COUNTER BILLING",
    title: "Modern Cafe POS Software &",
    highlight: "Billing System",
    subtitle:
      "Engineered specifically for coffee shops, specialty roasters, and bakeries. Ring up complex coffee modifiers in 2 taps, print instant thermal KOT receipts, and manage tables with ₹0/month subscription fees.",
    primaryCta: { label: "Start Free POS Account", href: "/signup" },
    secondaryCta: { label: "Launch Live POS Demo", href: "/dashboard/pos" },
    sectionTitle: "Built for Barista Ergonomics & 3-Second Counter Throughput",
    sectionSubtitle:
      "Generic retail POS software slows down coffee rush hours. Findine is purpose-built for fast-paced food and beverage service.",
    cards: [
      {
        title: "2-Tap Rapid Billing",
        desc: "Add milk substitutions (Oat, Soy, Almond), syrup pumps, extra shots, and ice levels with one tap; zero nested dropdown headaches during morning rush.",
      },
      {
        title: "Instant Thermal KOT Printing",
        desc: "Connect ESC/POS 58mm and 80mm thermal receipt printers via USB, LAN, or Bluetooth. Route food items to the kitchen and espresso drinks to the barista printer.",
      },
      {
        title: "Offline Cash Resiliency",
        desc: "Internet drops will never halt your cashier line. Ring up cash orders offline with automatic cloud synchronization as soon as connection is restored.",
      },
      {
        title: "Visual Table Management",
        desc: "Live color-coded floor plan showing vacant, occupied, running KOT, and billed tables. Merge tables, transfer seats, and split checks with ease.",
      },
      {
        title: "Automated Recipe Inventory",
        desc: "Every espresso shot, syrup pump, and pastry sold automatically deducts from your raw material inventory in real time with low-stock warnings.",
      },
      {
        title: "Hybrid Counter + QR Sync",
        desc: "Counter orders, waiter tablet orders, and table QR orders all flow into one centralized order stream and sync directly to your Kitchen Display System.",
      },
    ],
    comparison: {
      title: "Why Cafe Owners Choose Findine Over Legacy POS",
      headers: ["FEATURE / METRIC", "FINDINE CAFE POS", "LEGACY POS SYSTEMS"],
      rows: [
        { label: "Monthly Software Fee", findine: "₹0 / month forever", legacy: "₹1,500 – ₹3,500 / month" },
        { label: "Hardware Lock-In", findine: "Runs on ANY Laptop, iPad, Phone", legacy: "Expensive Proprietary Terminals" },
        { label: "Integrated QR Table Orders", findine: "Included Free", legacy: "Paid Add-on (₹500+/mo)" },
        { label: "Kitchen Display (KDS)", findine: "Included & Real-time", legacy: "Expensive Extra License" },
        { label: "Recipe Inventory Deductions", findine: "Automatic per drink/dish", legacy: "Enterprise Tiers Only" },
      ],
    },
    faqs: {
      title: "Frequently Asked Questions About Cafe POS",
      items: [
        {
          q: "What hardware does Findine Cafe POS require?",
          a: "Findine runs on any device with a modern browser or Android app: Windows laptops, MacBooks, iPads, Android tablets, or all-in-one touch POS terminals. It connects seamlessly to standard 58mm/80mm USB, LAN, and Bluetooth thermal printers.",
        },
        {
          q: "Does Findine POS work if the internet goes down?",
          a: "Yes. Findine includes offline cash billing resiliency. Cashiers can continue to take orders and print receipts even during temporary Wi-Fi drops, with automatic cloud sync when connectivity restores.",
        },
        {
          q: "Can I split bills or handle multiple payment modes?",
          a: "Yes. You can split bills evenly or by item across cash, UPI, credit cards, or digital customer wallet balances.",
        },
      ],
    },
    connectedTitle: "Connected Systems in the Findine Ecosystem",
    connected: [
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Paperless order routing with color-coded timers for chefs & baristas.", href: "/kitchen-display-system" },
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Allow table customers to self-order and pay via UPI instantly.", href: "/qr-ordering-system" },
      { kicker: "MOBILE WAITERS", title: "Staff Waiter Ordering", desc: "Take table orders on smartphones with instant KOT firing.", href: "/restaurant-staff-management-software" },
      { kicker: "FULL OPERATIONS", title: "Cafe Management", desc: "End-to-end recipe stock, shift reports, and multi-channel telemetry.", href: "/dashboard" },
    ],
    finalCta: {
      title: "Start Billing on Findine Today",
      subtitle: "Join independent cafes and coffee shops. Set up your menu and start printing KOT receipts in 5 minutes.",
      primary: { label: "Create Free Account", href: "/signup" },
      secondary: { label: "Explore Live POS", href: "/dashboard/pos" },
    },
  },

  "qr-ordering-system": {
    slug: "/qr-ordering-system",
    breadcrumb: "Home / Features / QR Ordering System",
    pill: "CONTACTLESS SELF-ORDERING & UPI",
    title: "Smart QR Ordering System for",
    highlight: "Cafes & Restaurants",
    subtitle:
      "Turn every dining table into an instant ordering kiosk. Seamless billing, QR table ordering, instant UPI payments, and live KDS integration with ₹0/month software fees.",
    primaryCta: { label: "Launch QR Menu Free", href: "/signup" },
    secondaryCta: { label: "Try Mobile QR Demo", href: "/qr/dn-104829-o1-t1-9f2a" },
    definition: {
      label: "WHAT IS A QR ORDERING SYSTEM FOR CAFES?",
      text: "A QR ordering system for cafes is a contactless digital ordering platform where guests scan a table QR code with their smartphone camera to browse an interactive visual menu, customize modifiers, and pay via UPI/cards or settle at the counter—dispatching tickets directly to the Kitchen Display System (KDS).",
    },
    sectionTitle: "Unified Billing, QR Table Ordering & Instant UPI Settlements",
    sectionSubtitle:
      "No disconnected tablets, zero commissions, and automatic synchronization with your counter POS and kitchen display.",
    cards: [
      {
        title: "Dynamic QR Table Codes",
        desc: "Guests scan table-specific QR codes to view their exact table menu, add customizations, and submit orders without waiting for a server.",
      },
      {
        title: "Split & Pay at Counter",
        desc: "Customers can settle immediately via instant UPI or choose Pay at Counter to combine orders seamlessly at checkout.",
      },
      {
        title: "Instant Thermal KOT Printing",
        desc: "Table QR orders fire straight to your Kitchen Display System and thermal printer with table number and modifier notes.",
      },
      {
        num: "01",
        title: "Scan Table QR",
        desc: "Guest scans the unique QR code on their table using any smartphone camera—no app download required.",
      },
      {
        num: "02",
        title: "Customize & Add",
        desc: "Browse photo cards, select variants & add-ons, and apply unlocked review or loyalty offers.",
      },
      {
        num: "03",
        title: "Instant UPI / Pay & Kitchen Dispatch",
        desc: "Order auto-confirms straight to the KDS and POS billing queue with zero manual re-entry.",
      },
    ],
    comparison: {
      title: "Traditional Menus vs. Findine QR Ordering",
      headers: ["OPERATIONAL AREA", "FINDINE QR ORDERING", "TRADITIONAL PAPER MENUS"],
      rows: [
        { label: "Table Turnaround Speed", findine: "2X Faster ordering & billing", legacy: "Waiter bottlenecks during rush" },
        { label: "Average Order Value", findine: "Higher via visual add-ons", legacy: "Static text with missed upsells" },
        { label: "Menu Updates & Stockouts", findine: "1-second live toggle", legacy: "Expensive reprinting costs" },
        { label: "Wrong-Table Orders", findine: "Zero (table-locked QR)", legacy: "Frequent manual entry errors" },
      ],
    },
    faqs: {
      title: "Frequently Asked Questions About QR Ordering Systems",
      items: [
        {
          q: "What is a QR ordering system for cafes?",
          a: "It lets guests scan a table QR code on their phone to browse your menu, customize items, and place orders that sync directly to your KDS and POS.",
        },
        {
          q: "Do customers need to download an app to place a QR order?",
          a: "No. Findine QR ordering opens instantly in any mobile web browser with zero app downloads or login friction.",
        },
        {
          q: "How does Findine prevent orders from going to the wrong table?",
          a: "Every table has its own unique QR token locked to that table and outlet, so customers cannot accidentally switch tables.",
        },
      ],
    },
    connectedTitle: "Explore Related Findine Modules & Features",
    connected: [
      { kicker: "INTERACTIVE MENU", title: "Digital Menu System", desc: "Photo-rich menus with instant out-of-stock toggles.", href: "/digital-menu" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Paperless prep timers & instant waiter SMS alerts.", href: "/kitchen-display-system" },
      { kicker: "COUNTER BILLING", title: "Cafe POS System", desc: "2-tap billing, GST invoices & thermal KOTs.", href: "/cafe-pos" },
      { kicker: "GOOGLE GROWTH", title: "AI Review Management", desc: "Turn QR diners into 5-star Google reviews.", href: "/ai-review-management-for-restaurants" },
    ],
    finalCta: {
      title: "Ready to Launch QR Table Ordering in Your Cafe?",
      subtitle: "Generate unique table QR codes in minutes. Zero monthly subscription.",
      primary: { label: "Start Free Today", href: "/signup" },
      secondary: { label: "Try Live QR Menu", href: "/qr/dn-104829-o1-t1-9f2a" },
    },
  },

  "kitchen-display-system": {
    slug: "/kitchen-display-system",
    breadcrumb: "Home / Features / Kitchen Display",
    pill: "PAPERLESS KITCHEN WORKFLOW",
    title: "Real-Time Kitchen Display System (KDS) for",
    highlight: "Chefs & Baristas",
    subtitle:
      "Replace dropped paper tickets and kitchen confusion with a synchronized digital screen. Live color-coded prep timers, audio alerts, and 1-tap ticket clearing with ₹0/month software fees.",
    primaryCta: { label: "Launch Free KDS Screen", href: "/signup" },
    secondaryCta: { label: "View Live Kitchen Demo", href: "/dashboard/kds" },
    sectionTitle: "Why Kitchen Display Systems Boost Kitchen Speed by 30%",
    sectionSubtitle:
      "Transform chaotic kitchen counters into a calm, prioritized assembly line.",
    cards: [
      {
        title: "Color-Coded Prep Timers",
        desc: "Tickets visually transition from Green (New) to Amber (Warning) and Red (Delayed) based on target prep thresholds, ensuring no table waits too long.",
      },
      {
        title: "Instant Audio Notifications",
        desc: "Audible chimes and instant Waiter SMS alerts fire the second an order is received or marked ready from the POS counter, waiter app, or table QR code.",
      },
      {
        title: "1-Tap Ticket Bump Bar",
        desc: "Chefs can mark entire orders or individual items as 'Ready for Pickup' with one touch, notifying service staff immediately.",
      },
    ],
    faqs: {
      title: "Frequently Asked Questions About Kitchen Display (KDS)",
      items: [
        {
          q: "What devices can run the Findine KDS screen?",
          a: "Any Android tablet, iPad, smart TV, or browser monitor mounted in your kitchen can open the live KDS screen with real-time updates.",
        },
        {
          q: "Do QR and POS orders appear on KDS automatically?",
          a: "Yes. Every confirmed POS and Table QR order routes directly to the KDS queue without anyone needing to re-confirm it.",
        },
        {
          q: "How are waiters notified when a dish is ready?",
          a: "Tapping Ready on KDS updates the order status immediately and triggers an automatic SMS notification to registered waiters.",
        },
      ],
    },
    connectedTitle: "Connected Findine Modules",
    connected: [
      { kicker: "COUNTER BILLING", title: "Cafe POS Software", desc: "2-tap billing and thermal KOT printing.", href: "/cafe-pos" },
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Table QR ordering with instant UPI payments.", href: "/qr-ordering-system" },
      { kicker: "MOBILE WAITERS", title: "Staff Waiter Ordering", desc: "Take table orders on handheld tablets and phones.", href: "/restaurant-staff-management-software" },
      { kicker: "ORDER ROUTING", title: "Order Management", desc: "Centralized queue across all channels.", href: "/restaurant-order-management-system" },
    ],
    finalCta: {
      title: "Mount Your Digital Kitchen Display in Minutes",
      subtitle: "Open the KDS on any tablet or browser screen. Zero subscription fees and instant cloud synchronization.",
      primary: { label: "Start Free Today", href: "/signup" },
      secondary: { label: "Open Live KDS", href: "/dashboard/kds" },
    },
  },

  "digital-menu": {
    slug: "/digital-menu",
    breadcrumb: "Home / Features / Digital Menu",
    pill: "CONTACTLESS QR MENU ENGINE",
    title: "Interactive Digital Menu for",
    highlight: "Modern Restaurants & Cafes",
    subtitle:
      "Zero-app-download QR menus, instant item out-of-stock toggling, crisp photography, customizable modifiers, and allergen tags with ₹0/month software fees.",
    primaryCta: { label: "Create Free Digital Menu", href: "/signup" },
    secondaryCta: { label: "Preview Live Menu", href: "/qr/dn-104829-o1-t1-9f2a" },
    definition: {
      label: "WHAT IS A DIGITAL MENU FOR RESTAURANTS & CAFES?",
      text: "A digital menu is an interactive, mobile-friendly menu accessible by scanning a table QR code or visiting a direct link. Unlike static PDF menus, guests can browse rich food photography, filter veg/non-veg options, select variants and add-ons, and send orders directly to the kitchen.",
    },
    sectionTitle: "Why Findine Digital Menus Outperform Static PDF Scanners",
    sectionSubtitle:
      "Convert static views into higher-margin orders with rich imagery, smart modifiers, and live inventory sync.",
    cards: [
      {
        title: "High-Res Visual Dish Displays",
        desc: "Showcase mouth-watering food photography for every menu item to boost impulse orders and average ticket size.",
      },
      {
        title: "Granular Modifier Groups",
        desc: "Configure size variants, milk options, spice levels, and paid add-ons with automatic price updates.",
      },
      {
        title: "1-Second Out-of-Stock Toggle",
        desc: "Toggle sold-out items offline from your dashboard or let recipe inventory hide unavailable items automatically.",
      },
      {
        title: "Dietary & Allergen Tags",
        desc: "Clear Veg, Non-Veg, Egg, Bestseller, and Chef's Special badges help diners choose confidently.",
      },
      {
        title: "Digital TV Menu Board Mode",
        desc: "Display your live menu categories and prices cleanly on counter screens without redesigning graphics.",
      },
      {
        title: "Free Printable QR Generator",
        desc: "Generate and download print-ready table QR standees directly from your Table QR dashboard.",
      },
    ],
    comparison: {
      title: "Digital Menu vs. Traditional Paper Menu: What Makes the Difference?",
      headers: ["KEY FACTOR", "FINDINE DIGITAL MENU", "TRADITIONAL PRINTED / PDF MENU"],
      rows: [
        { label: "Price & Item Updates", findine: "Instant & free in 1 click", legacy: "₹2,000–₹10,000 per reprint" },
        { label: "Mobile Pinch-to-Zoom", findine: "Zero pinch-to-zoom needed", legacy: "Hard-to-read static PDFs" },
        { label: "Visual Dish Photography", findine: "Included on every item card", legacy: "Text-only or limited layout" },
        { label: "Stockout Control", findine: "Live 1-second toggle", legacy: "Waiters apologize after ordering" },
        { label: "Self-Ordering Integration", findine: "Built-in QR Table Ordering", legacy: "Requires manual re-entry" },
      ],
    },
    faqs: {
      title: "Frequently Asked Questions About Digital Menus",
      items: [
        {
          q: "Can I update menu prices without reprinting QR codes?",
          a: "Yes. Your table QR codes stay the same forever while price, photo, and availability updates go live immediately.",
        },
        {
          q: "Do guests need to install an app to view the digital menu?",
          a: "No. Guests scan the table QR code with their phone camera and the menu opens directly in their browser.",
        },
        {
          q: "How do digital menus increase restaurant sales?",
          a: "High-resolution dish photos, Bestseller badges, and one-tap add-ons encourage guests to add drinks, sides, and desserts.",
        },
      ],
    },
    connectedTitle: "Connected Findine Modules & Systems",
    connected: [
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Turn menu views into instant table orders.", href: "/qr-ordering-system" },
      { kicker: "COUNTER BILLING", title: "Cafe POS System", desc: "Sync menu items, prices & modifiers.", href: "/cafe-pos" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Route digital menu orders live to kitchen.", href: "/kitchen-display-system" },
      { kicker: "STOCK SYNC", title: "Menu & Recipe Pad", desc: "Link ingredients to every menu dish.", href: "/dashboard/menu" },
    ],
    finalCta: {
      title: "Build Your Digital Menu in Under 5 Minutes",
      subtitle: "Upload dish photos, link recipes, and print your table QR codes free.",
      primary: { label: "Get Started Free", href: "/signup" },
      secondary: { label: "View Menu Builder", href: "/dashboard/menu" },
    },
  },

  "restaurant-order-management-system": {
    slug: "/restaurant-order-management-system",
    breadcrumb: "Home / Features / Order Management",
    pill: "CENTRALIZED KITCHEN & FRONT-OF-HOUSE DISPATCH",
    title: "Restaurant Order Management System for",
    highlight: "High-Velocity Kitchens",
    subtitle:
      "Aggregate orders from counter cashiers, table QR codes, and waiter tablets onto one real-time kitchen queue. Station routing, live timers, and thermal KOT prints with ₹0/month software fees.",
    primaryCta: { label: "Start Free Order System", href: "/signup" },
    secondaryCta: { label: "Explore Live Orders", href: "/dashboard/orders" },
    definition: {
      label: "WHAT IS A RESTAURANT ORDER MANAGEMENT SYSTEM?",
      text: "A restaurant order management system is a centralized operational tool that aggregates, tracks, and routes food and beverage tickets from counter billing POS registers, dine-in table QR codes, and mobile server tablets to the kitchen in real time—eliminating lost paper slips.",
    },
    sectionTitle: "Flawless Kitchen Execution from Order Punch to Table Delivery",
    sectionSubtitle:
      "Eliminate shouting across the line, lost handwritten tickets, and chaotic peak-hour confusion.",
    cards: [
      {
        num: "01",
        title: "Omnichannel Ingestion",
        desc: "Counter orders, table QR orders, and waiter handheld tickets feed into one synchronized queue with zero duplicate entry.",
      },
      {
        num: "02",
        title: "Station Auto-Routing",
        desc: "Beverages route to the barista screen, hot dishes to the kitchen line, and desserts to prep with accurate item modifier notes.",
      },
      {
        num: "03",
        title: "Color-Coded Timers",
        desc: "Tickets track preparation aging visually (Green, Amber, Red) so head chefs instantly identify bottlenecks before food gets cold.",
      },
      {
        num: "04",
        title: "Expediter Bump Screen",
        desc: "When items are marked ready, the KDS alerts servers via instant Waiter SMS for immediate table delivery.",
      },
    ],
    faqs: {
      title: "Frequently Asked Questions About Restaurant Order Management",
      items: [
        {
          q: "How does the system handle orders from multiple channels simultaneously?",
          a: "Findine unifies counter POS, table QR, and takeaway orders into a single real-time order engine and KDS queue.",
        },
        {
          q: "Are QR orders auto-confirmed into the kitchen?",
          a: "Yes. Every order placed via POS or QR is auto-confirmed directly to the Kitchen Display System and registered on the Orders page.",
        },
        {
          q: "Does Findine support thermal KOT printing alongside KDS?",
          a: "Yes. Print 58mm or 80mm thermal KOTs automatically or use paperless KDS screens—or both simultaneously.",
        },
      ],
    },
    connectedTitle: "Connected Findine Modules",
    connected: [
      { kicker: "KITCHEN DISPLAY", title: "Kitchen Display (KDS)", desc: "Live order queue with color-coded prep timers.", href: "/kitchen-display-system" },
      { kicker: "POS BILLING", title: "Restaurant POS", desc: "Floor plans, split checks, and thermal printing.", href: "/cafe-pos" },
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Enable guests to order directly to the kitchen.", href: "/qr-ordering-system" },
      { kicker: "SERVER TABLETS", title: "Staff Waiter Ordering", desc: "Handheld table-side ordering for waitstaff.", href: "/restaurant-staff-management-software" },
    ],
    finalCta: {
      title: "Streamline Your Kitchen Order Management Today",
      subtitle: "Connect your counter POS, tables, and kitchen displays in minutes. Free forever for restaurant owners.",
      primary: { label: "Start Free Today", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },

  "restaurant-staff-management-software": {
    slug: "/restaurant-staff-management-software",
    breadcrumb: "Home / Features / Staff Management",
    pill: "WAITER MOBILE TERMINAL & ROLE SECURITY",
    title: "Restaurant Staff Management Software &",
    highlight: "Waiter Ordering App",
    subtitle:
      "Empower waitstaff with lightning-fast table-side order entry. Protect revenue with role permissions, track shift performance, and send instant Order Ready SMS alerts with ₹0/month software fees.",
    primaryCta: { label: "Add Staff Free", href: "/signup" },
    secondaryCta: { label: "Explore Staff Roles", href: "/dashboard/staff" },
    definition: {
      label: "WHAT IS RESTAURANT STAFF MANAGEMENT SOFTWARE?",
      text: "Restaurant staff management software coordinates frontline waitstaff, cashiers, and kitchen teams. It equips servers with mobile ordering, enforces role-based access permissions, and routes instant SMS alerts to waiters when kitchen tickets are ready.",
    },
    sectionTitle: "Total Operational Control Across Your Front and Back of House",
    sectionSubtitle:
      "Stop revenue leakage, protect sensitive business telemetry, and speed up guest service.",
    cards: [
      {
        num: "01",
        title: "Handheld Table Punching",
        desc: "Servers take orders table-side on smartphones or mini tablets. Tickets fire instantly to the kitchen without running back to the counter.",
      },
      {
        num: "02",
        title: "Role-Based Permissions",
        desc: "Assign Owner, Manager, Cashier, Chef, and Waiter roles with tailored access to billing, discounts, and analytics.",
      },
      {
        num: "03",
        title: "Waiter Order-Ready SMS",
        desc: "Register waiter phone numbers in Notifications so servers receive an instant SMS the moment food is marked ready on KDS.",
      },
      {
        num: "04",
        title: "Shift & Staff Accountability",
        desc: "Monitor staff activity, shift collections, and order throughput without per-user subscription fees.",
      },
    ],
    faqs: {
      title: "Frequently Asked Questions About Restaurant Staff Management",
      items: [
        {
          q: "Can waitstaff punch orders on their personal smartphones or tablets?",
          a: "Yes. Findine runs in any mobile browser so waitstaff can use Android tablets, iPads, or smartphones without proprietary hardware.",
        },
        {
          q: "Does Findine charge extra per waiter or staff user account?",
          a: "No. Add unlimited staff members, cashiers, and kitchen roles with ₹0/month software fees.",
        },
        {
          q: "How do waiters know when an order is ready for pickup?",
          a: "Waiters registered under Dashboard → Notifications receive an instant SMS alert as soon as KDS marks the ticket ready.",
        },
      ],
    },
    connectedTitle: "Connected Dining Modules",
    connected: [
      { kicker: "SMS ALERTS", title: "Role Notifications", desc: "Owner stock alerts & Waiter Order Ready SMS.", href: "/dashboard/notifications" },
      { kicker: "POS BILLING", title: "Restaurant POS", desc: "Table floor plans, split checks & inventory.", href: "/cafe-pos" },
      { kicker: "KITCHEN QUEUE", title: "Kitchen Display (KDS)", desc: "Order routing with color-coded prep timers.", href: "/kitchen-display-system" },
      { kicker: "FULL SUITE", title: "Overview Dashboard", desc: "Complete staff, sales, and inventory control.", href: "/dashboard" },
    ],
    finalCta: {
      title: "Equip Your Staff with Findine Today",
      subtitle: "Create staff accounts in seconds. No per-user license fees, no monthly software retainers.",
      primary: { label: "Start Free Today", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },

  "cafe-loyalty-program-software": {
    slug: "/cafe-loyalty-program-software",
    breadcrumb: "Home / Features / Cafe Loyalty Software",
    pill: "AUTOMATED RETENTION & REWARDS ENGINE",
    title: "Cafe Loyalty Program Software for",
    highlight: "Customer Retention",
    subtitle:
      "Turn first-time coffee drinkers into lifetime regulars. Digital customer profiles, automated coupon rewards, and post-visit Review Greed offers seamlessly connected to your POS with ₹0/month software fees.",
    primaryCta: { label: "Launch Free Loyalty Program", href: "/signup" },
    secondaryCta: { label: "View Live Customers", href: "/dashboard/customers" },
    definition: {
      label: "WHAT IS CAFE LOYALTY PROGRAM SOFTWARE?",
      text: "Cafe loyalty program software tracks guest order history, awards loyalty points and digital coupon perks, and delivers automated discounts without paper punch cards—linking customer phone numbers directly to POS billing and QR table orders.",
    },
    sectionTitle: "Why Paper Punch Cards Fail (And Digital Loyalty Wins)",
    sectionSubtitle:
      "Over 70% of paper loyalty cards are lost or forgotten at home. Findine digital loyalty keeps your brand in their pocket.",
    cards: [
      {
        num: "01",
        title: "Digital Loyalty Profiles",
        desc: "Automatically capture customer name, phone, email, visit count, and points on every QR registration or POS checkout.",
      },
      {
        num: "02",
        title: "1-Tap POS & QR Lookup",
        desc: "Returning QR guests are recognized privately on their own device and immediately see unlocked discount offers.",
      },
      {
        num: "03",
        title: "Targeted Coupon Codes",
        desc: "Create percentage or flat discount coupons with minimum order rules and track redemption in real time.",
      },
      {
        num: "04",
        title: "Review Greed Booster",
        desc: "New guests receive a review offer link 15 minutes after registration, unlocking an exclusive coupon on their next order.",
      },
    ],
    comparison: {
      title: "Built Directly into Your POS: No Third-Party Subscriptions",
      subtitle: "Standalone loyalty apps charge $50–$150/month and force customers to download clunky apps. Findine makes loyalty native and free.",
      headers: ["FEATURE", "FINDINE LOYALTY", "STANDALONE LOYALTY SOFTWARE"],
      rows: [
        { label: "Software Fee", findine: "₹0 / month forever", legacy: "₹4,000 – ₹12,000 / month" },
        { label: "Customer App Required", findine: "No (Web browser only)", legacy: "Forced mobile app download" },
        { label: "POS Billing Integration", findine: "100% Native & Real-time", legacy: "Separate tablet / clunky API" },
        { label: "Review Reward Automation", findine: "Built-in Review Greed", legacy: "Paid reputation add-on" },
      ],
    },
    faqs: {
      title: "Frequently Asked Questions About Cafe Loyalty Programs",
      items: [
        {
          q: "Do customers need to download an app to earn loyalty rewards?",
          a: "No. Everything works directly inside the mobile QR browser menu and POS counter lookup using their phone number.",
        },
        {
          q: "How does Findine recognize returning QR customers?",
          a: "Returning guests are matched automatically by their IP and phone number so they skip registration and open the menu directly.",
        },
        {
          q: "How do loyalty & review offers appear at checkout?",
          a: "Unlocked offers appear right inside the mobile Offers & Coupons section and can be applied in one tap.",
        },
      ],
    },
    connectedTitle: "Connected Findine Modules",
    connected: [
      { kicker: "COUNTER BILLING", title: "Cafe POS Software", desc: "Instant customer lookup and coupon billing.", href: "/cafe-pos" },
      { kicker: "SELF ORDERING", title: "QR Ordering System", desc: "Seamless repeat ordering with saved profiles.", href: "/qr-ordering-system" },
      { kicker: "GOOGLE GROWTH", title: "AI Review Management", desc: "2-hour Review Greed links & Google sync.", href: "/ai-review-management-for-restaurants" },
      { kicker: "PROMOTIONS", title: "Coupons Dashboard", desc: "Create and track active discount campaigns.", href: "/dashboard/coupons" },
    ],
    finalCta: {
      title: "Build Long-Term Customer Loyalty Today",
      subtitle: "Set up your cafe's digital rewards and coupons in 2 minutes. Free monthly subscription for cafe owners.",
      primary: { label: "Get Started Free", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },

  "ai-review-management-for-restaurants": {
    slug: "/ai-review-management-for-restaurants",
    breadcrumb: "Home / Features / AI Review Management",
    pill: "LOCAL SEO & REPUTATION ENGINE",
    title: "AI Review Management for",
    highlight: "Restaurants & Cafes",
    subtitle:
      "Dominate local 'cafe near me' Google searches. Connect your Google Business Profile, view every Google review in one dashboard, and run automated 2-hour Review Greed rewards with ₹0/month software fees.",
    primaryCta: { label: "Start Review Booster Free", href: "/signup" },
    secondaryCta: { label: "Open Reviews Dashboard", href: "/dashboard/reviews" },
    definition: {
      label: "WHAT IS AI REVIEW MANAGEMENT FOR RESTAURANTS?",
      text: "AI review management for restaurants automates collecting, monitoring, and replying to Google Business Profile feedback. By connecting your Google Place ID and sending new customers a 2-hour post-visit Review Greed offer link, you turn happy diners into 5-star Google reviews.",
    },
    spotlight: {
      kicker: "BUILT-IN GOOGLE GROWTH ENGINE",
      title: "Connect Google Profile & Launch Review Greed in One Click",
      desc: "See every Google review directly inside your Findine Reviews dashboard, reply fast, and reward new guests who share their feedback.",
      points: [
        {
          title: "1. Connect Google Profile",
          desc: "Link your Google Place ID or Maps URL to pull your Google rating and customer reviews straight into Findine.",
        },
        {
          title: "2. 2-Hour Review Greed Link",
          desc: "New QR guests receive a link 2 hours after registration showcasing your custom discount offer.",
        },
        {
          title: "3. Next-Order Reward Unlock",
          desc: "When they tap Leave a Google Review, their reward coupon unlocks automatically in mobile ordering Offers.",
        },
      ],
    },
    sectionTitle: "The 4-Step Google Review Acceleration Engine",
    sectionSubtitle:
      "How Findine transforms everyday table orders into an effortless organic growth flywheel.",
    cards: [
      {
        num: "01",
        title: "First-Time QR Check-In",
        desc: "New guests register with name, phone, and email to unlock maximum table discounts.",
      },
      {
        num: "02",
        title: "2-Hour Post-Visit Link",
        desc: "Two hours after registration, guests receive a direct link to your custom Review Greed offer screen.",
      },
      {
        num: "03",
        title: "1-Tap Google Review",
        desc: "The bottom CTA marks their review reward unlocked and redirects straight to your Google Review page.",
      },
      {
        num: "04",
        title: "Next-Order Redemption",
        desc: "On their next QR scan, Findine logs them in by IP/phone and shows the unlocked offer in Offers & Coupons.",
      },
    ],
    faqs: {
      title: "Frequently Asked Questions About Restaurant Review Management",
      items: [
        {
          q: "Can I see all my Google reviews inside Findine?",
          a: "Yes. Connect your Google Business Profile / Place ID in Dashboard → Reviews to sync and reply to your Google reviews alongside dine-in feedback.",
        },
        {
          q: "How does Review Greed work for new customers?",
          a: "You set a discount offer (e.g. 20% OFF) in the Review Greed section. New customers get the offer link 2 hours after registration, and clicking Leave a Google Review unlocks the coupon for their next order.",
        },
        {
          q: "Do returning guests see their unlocked offer automatically?",
          a: "Yes. When they scan the table QR again, Findine logs them in automatically and displays their unlocked reward in the mobile Offers section.",
        },
      ],
    },
    connectedTitle: "Connected Growth Modules",
    connected: [
      { kicker: "CUSTOMER RETENTION", title: "Cafe Loyalty Software", desc: "Digital profiles and coupon rewards for repeat visits.", href: "/cafe-loyalty-program-software" },
      { kicker: "TABLE QR", title: "QR Table Ordering", desc: "Fast mobile ordering with automatic IP/phone login.", href: "/qr-ordering-system" },
      { kicker: "COUNTER POS", title: "Cafe POS Billing", desc: "Fast counter billing synced with customer rewards.", href: "/cafe-pos" },
      { kicker: "REVIEWS HUB", title: "Live Reviews & Greed", desc: "Manage Google reviews and 2-hour offers.", href: "/dashboard/reviews" },
    ],
    finalCta: {
      title: "Boost Your Google Reputation Today",
      subtitle: "Start collecting 5-star Google reviews from satisfied guests. Free monthly subscription for cafe owners.",
      primary: { label: "Get Started Free", href: "/signup" },
      secondary: { label: "Pricing Details", href: "/pricing" },
    },
  },
};
