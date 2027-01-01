import type {
  Ingredient,
  MealBundle,
  MenuCategory,
  MenuItem,
  MenuTimeWindow,
  Order,
  QrFunnelEvent,
  QrGrowthConfig,
  RecipeItem,
  TableBill,
} from "@/types/dineos";

export const DEFAULT_QR_GROWTH_CONFIG: QrGrowthConfig = {
  theme: {
    primary_color: "#214A35",
    accent_color: "#C49A5A",
    bg_color: "#F8F6F0",
    surface_color: "#FFFFFF",
    text_color: "#27332B",
    font_family: "inter",
    hero_tagline: "Freshly crafted dishes & handcrafted beverages delivered to your table.",
    hero_image_url: null,
    card_radius: "2xl",
    enable_pay_at_counter: true,
    enable_upi_now: true,
    guest_registration_optional: true,
  },
  smart_recommendations_enabled: true,
  fbt_enabled: true,
  beverage_attach_enabled: true,
  dessert_attach_enabled: true,
  max_recommendations_per_view: 3,
  pinned_bestseller_ids: [],
  chef_recommended_ids: [],
  pairing_rules: [],
  bundles: [],
  time_windows: [],
  ab_test: {
    enabled: false,
    experiment_name: "Smart Pairings v1",
    variant_a_label: "Standard Pairings",
    variant_b_label: "High-Intent Bundles & Pairings",
    variant_b_max_recommendations: 4,
    variant_b_show_bundles_on_home: true,
  },
};

export function mergeGrowthConfig(
  partial?: Partial<QrGrowthConfig> | null
): QrGrowthConfig {
  if (!partial || typeof partial !== "object") {
    return {
      ...DEFAULT_QR_GROWTH_CONFIG,
      theme: { ...DEFAULT_QR_GROWTH_CONFIG.theme },
      ab_test: { ...DEFAULT_QR_GROWTH_CONFIG.ab_test },
    };
  }
  return {
    ...DEFAULT_QR_GROWTH_CONFIG,
    ...partial,
    theme: {
      ...DEFAULT_QR_GROWTH_CONFIG.theme,
      ...(partial.theme || {}),
    },
    ab_test: {
      ...DEFAULT_QR_GROWTH_CONFIG.ab_test,
      ...(partial.ab_test || {}),
    },
    pinned_bestseller_ids: Array.isArray(partial.pinned_bestseller_ids)
      ? partial.pinned_bestseller_ids
      : [],
    chef_recommended_ids: Array.isArray(partial.chef_recommended_ids)
      ? partial.chef_recommended_ids
      : [],
    pairing_rules: Array.isArray(partial.pairing_rules) ? partial.pairing_rules : [],
    bundles: Array.isArray(partial.bundles) ? partial.bundles : [],
    time_windows: Array.isArray(partial.time_windows) ? partial.time_windows : [],
  };
}

const BEVERAGE_RE =
  /\b(coffee|espresso|latte|cappuccino|americano|mocha|cortado|brew|tea|chai|matcha|juice|shake|smoothie|mojito|soda|cooler|lemonade|drink|beverage|water|frappe|boba)\b/i;
const DESSERT_RE =
  /\b(cake|cheesecake|brownie|cookie|tart|pastry|pie|muffin|donut|doughnut|croissant|tiramisu|ice\s*cream|sundae|pudding|dessert|sweet|gulab|halwa|waffle|pancake)\b/i;

export function isBeverageItem(
  item: MenuItem,
  categories?: MenuCategory[]
): boolean {
  if (item.is_beverage) return true;
  const catName =
    categories?.find((c) => c.id === item.category_id)?.name || "";
  return BEVERAGE_RE.test(item.name) || BEVERAGE_RE.test(catName);
}

export function isDessertItem(
  item: MenuItem,
  categories?: MenuCategory[]
): boolean {
  if (item.is_dessert) return true;
  const catName =
    categories?.find((c) => c.id === item.category_id)?.name || "";
  return DESSERT_RE.test(item.name) || DESSERT_RE.test(catName);
}

export function isItemWithinTimeWindow(
  windowIds: string[] | undefined,
  windows: MenuTimeWindow[] | undefined,
  now = new Date()
): boolean {
  if (!windowIds || windowIds.length === 0) return true;
  if (!windows || windows.length === 0) return true;

  const matchedWindows = windows.filter((w) => windowIds.includes(w.id));
  if (matchedWindows.length === 0) return true;

  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();

  return matchedWindows.some((w) => {
    if (!w.is_active) return true;
    if (Array.isArray(w.days_of_week) && w.days_of_week.length > 0) {
      if (!w.days_of_week.includes(day)) return false;
    }
    const start = w.start_hour * 60 + (w.start_minute || 0);
    const end = w.end_hour * 60 + (w.end_minute || 0);
    if (start <= end) return mins >= start && mins <= end;
    return mins >= start || mins <= end;
  });
}

export function checkItemStockAvailability(params: {
  item: MenuItem;
  quantityRequested?: number;
  recipes?: RecipeItem[];
  ingredients?: Ingredient[];
}): { available: boolean; reason?: string } {
  if (!params.item.is_available) {
    return { available: false, reason: `${params.item.name} is currently unavailable.` };
  }
  const recipes = (params.recipes || []).filter(
    (r) => r.menu_item_id === params.item.id
  );
  if (recipes.length === 0 || !params.ingredients?.length) {
    return { available: true };
  }
  const qty = Math.max(1, params.quantityRequested || 1);
  for (const r of recipes) {
    const ing = params.ingredients.find((i) => i.id === r.ingredient_id);
    if (!ing) continue;
    const needed = r.quantity_required * qty;
    if (ing.current_stock < needed) {
      return {
        available: false,
        reason: `${params.item.name} is out of stock (${ing.name} exhausted).`,
      };
    }
  }
  return { available: true };
}

export function validateOrderInventory(params: {
  orderItems: { menu_item_id: string; name: string; quantity: number }[];
  menuItems: MenuItem[];
  recipes: RecipeItem[];
  ingredients: Ingredient[];
}): { ok: true } | { ok: false; unavailableItems: string[]; reason: string } {
  const unavailable = new Set<string>();
  const neededByIngredient = new Map<string, number>();

  for (const line of params.orderItems) {
    const menuRec = params.menuItems.find((m) => m.id === line.menu_item_id);
    if (menuRec && !menuRec.is_available) {
      unavailable.add(menuRec.name || line.name);
      continue;
    }
    const itemRecipes = params.recipes.filter(
      (r) => r.menu_item_id === line.menu_item_id
    );
    for (const r of itemRecipes) {
      const prev = neededByIngredient.get(r.ingredient_id) || 0;
      neededByIngredient.set(
        r.ingredient_id,
        prev + r.quantity_required * Math.max(1, line.quantity)
      );
    }
  }

  for (const [ingId, totalNeeded] of neededByIngredient.entries()) {
    const ing = params.ingredients.find((i) => i.id === ingId);
    if (!ing) continue;
    if (ing.current_stock < totalNeeded) {
      for (const line of params.orderItems) {
        if (
          params.recipes.some(
            (r) => r.menu_item_id === line.menu_item_id && r.ingredient_id === ingId
          )
        ) {
          unavailable.add(line.name);
        }
      }
    }
  }

  if (unavailable.size > 0) {
    const list = Array.from(unavailable);
    return {
      ok: false,
      unavailableItems: list,
      reason: `${list.join(", ")} ${list.length === 1 ? "is" : "are"} currently unavailable or out of stock.`,
    };
  }
  return { ok: true };
}

export function computeRealBestsellers(
  menuItems: MenuItem[],
  orders: Order[],
  pinnedIds: string[] = []
): {
  bestsellerIds: Set<string>;
  countsByItemId: Record<string, number>;
} {
  const counts: Record<string, number> = {};
  for (const o of orders) {
    if (o.is_held || o.status === "cancelled" || o.status === "refunded") continue;
    for (const it of o.items || []) {
      counts[it.menu_item_id] = (counts[it.menu_item_id] || 0) + (it.quantity || 1);
    }
  }

  const bestsellerIds = new Set<string>(pinnedIds);
  for (const m of menuItems) {
    if (m.is_bestseller) bestsellerIds.add(m.id);
  }

  const topFromOrders = Object.entries(counts)
    .filter(([, cnt]) => cnt > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  for (const [itemId] of topFromOrders) {
    bestsellerIds.add(itemId);
  }

  // Fallback only if zero real sales & zero pinned
  if (bestsellerIds.size === 0) {
    for (const m of menuItems) {
      if (m.is_featured) bestsellerIds.add(m.id);
    }
  }

  return { bestsellerIds, countsByItemId: counts };
}

export function computeAbVariant(
  sessionKey: string,
  config?: QrGrowthConfig
): "A" | "B" {
  if (!config?.ab_test?.enabled) return "A";
  let hash = 0;
  for (let i = 0; i < sessionKey.length; i++) {
    hash = (hash * 31 + sessionKey.charCodeAt(i)) >>> 0;
  }
  return hash % 2 === 1 ? "B" : "A";
}

export interface SmartRecommendation {
  item: MenuItem;
  reason: string;
  tag: "pairing" | "fbt" | "beverage" | "dessert" | "bestseller" | "repeat";
  ruleId?: string;
}

export function computeSmartRecommendations(params: {
  menuItems: MenuItem[];
  categories: MenuCategory[];
  orders: Order[];
  recipes: RecipeItem[];
  ingredients: Ingredient[];
  growthConfig: QrGrowthConfig;
  cartItemIds: string[];
  sessionOrderIds?: string[];
  dismissedIds?: string[];
  abVariant?: "A" | "B";
  now?: Date;
}): SmartRecommendation[] {
  const {
    menuItems,
    categories,
    orders,
    recipes,
    ingredients,
    growthConfig,
    cartItemIds,
    sessionOrderIds = [],
    dismissedIds = [],
    abVariant = "A",
    now = new Date(),
  } = params;

  if (!growthConfig.smart_recommendations_enabled) return [];

  const cartSet = new Set(cartItemIds);
  const dismissedSet = new Set(dismissedIds);
  const limit = Math.max(
    1,
    Math.min(
      6,
      abVariant === "B" && growthConfig.ab_test.enabled
        ? growthConfig.ab_test.variant_b_max_recommendations
        : growthConfig.max_recommendations_per_view || 3
    )
  );

  const eligibleItems = menuItems.filter((item) => {
    if (cartSet.has(item.id) || dismissedSet.has(item.id)) return false;
    if (!isItemWithinTimeWindow(item.time_window_ids, growthConfig.time_windows, now)) {
      return false;
    }
    return checkItemStockAvailability({ item, recipes, ingredients }).available;
  });
  if (eligibleItems.length === 0) return [];

  const cartItems = menuItems.filter((m) => cartSet.has(m.id));
  const cartHasBeverage = cartItems.some((m) => isBeverageItem(m, categories));
  const cartHasDessert = cartItems.some((m) => isDessertItem(m, categories));
  const cartCatIds = new Set(cartItems.map((m) => m.category_id));

  // Co-occurrence map from real historical orders
  const fbtScore = new Map<string, number>();
  if (growthConfig.fbt_enabled && cartSet.size > 0) {
    for (const ord of orders) {
      if (ord.is_held || ord.status === "cancelled" || ord.status === "refunded") continue;
      const ordItemIds = new Set((ord.items || []).map((it) => it.menu_item_id));
      const overlaps = Array.from(cartSet).some((cid) => ordItemIds.has(cid));
      if (!overlaps) continue;
      for (const id of ordItemIds) {
        if (!cartSet.has(id)) {
          fbtScore.set(id, (fbtScore.get(id) || 0) + 1);
        }
      }
    }
  }

  const { bestsellerIds } = computeRealBestsellers(
    menuItems,
    orders,
    growthConfig.pinned_bestseller_ids
  );

  const scored: { rec: SmartRecommendation; score: number }[] = [];
  for (const item of eligibleItems) {
    let score = 0;
    let reason = "Recommended for your table";
    let tag: SmartRecommendation["tag"] = "bestseller";
    let ruleId: string | undefined;

    // 1. Owner Pairing Rules
    for (const rule of growthConfig.pairing_rules) {
      if (!rule.is_active) continue;
      const matchesSource =
        rule.source_type === "item"
          ? cartSet.has(rule.source_id)
          : cartCatIds.has(rule.source_id);
      if (matchesSource && rule.target_item_ids.includes(item.id)) {
        const s = 100 + (rule.priority || 1) * 10;
        if (s > score) {
          score = s;
          reason = rule.reason_label || rule.name || "Goes great together";
          tag = "pairing";
          ruleId = rule.id;
        }
      }
    }

    // 2. Real FBT from past orders
    const fbtCount = fbtScore.get(item.id) || 0;
    if (fbtCount > 0 && score < 85) {
      score = 70 + Math.min(20, fbtCount * 5);
      reason = "Frequently bought together";
      tag = "fbt";
    }

    // 3. Beverage Attachment
    if (
      growthConfig.beverage_attach_enabled &&
      !cartHasBeverage &&
      isBeverageItem(item, categories) &&
      score < 70
    ) {
      score = 65;
      reason = "Pair with a refreshing beverage";
      tag = "beverage";
    }

    // 4. Dessert Attachment
    if (
      growthConfig.dessert_attach_enabled &&
      !cartHasDessert &&
      isDessertItem(item, categories) &&
      score < 65
    ) {
      score = 55;
      reason = "Complete your meal with dessert";
      tag = "dessert";
    }

    // 5. Repeat previous session favorite
    if (sessionOrderIds.includes(item.id) && score < 50) {
      score = 45;
      reason = "Ordered earlier at this table";
      tag = "repeat";
    }

    // 6. Chef Recommended or Real Bestseller
    if (score === 0) {
      if (
        item.is_chef_recommended ||
        growthConfig.chef_recommended_ids.includes(item.id)
      ) {
        score = 35;
        reason = "Chef's recommendation";
        tag = "bestseller";
      } else if (bestsellerIds.has(item.id)) {
        score = 25;
        reason = "Popular choice";
        tag = "bestseller";
      }
    }

    if (score > 0) {
      scored.push({ rec: { item, reason, tag, ruleId }, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.rec);
}

export interface ResolvedMealBundle {
  bundle: MealBundle;
  items: MenuItem[];
  individualTotal: number;
  savings: number;
}

export function resolveEligibleBundles(params: {
  bundles: MealBundle[];
  menuItems: MenuItem[];
  recipes: RecipeItem[];
  ingredients: Ingredient[];
  timeWindows: MenuTimeWindow[];
  now?: Date;
}): ResolvedMealBundle[] {
  const out: ResolvedMealBundle[] = [];
  for (const b of params.bundles) {
    if (!b.is_active || !Array.isArray(b.item_ids) || b.item_ids.length === 0) continue;
    if (!isItemWithinTimeWindow(b.time_window_ids, params.timeWindows, params.now)) {
      continue;
    }
    const items: MenuItem[] = [];
    let valid = true;
    for (const id of b.item_ids) {
      const m = params.menuItems.find((x) => x.id === id);
      if (
        !m ||
        !checkItemStockAvailability({
          item: m,
          recipes: params.recipes,
          ingredients: params.ingredients,
        }).available
      ) {
        valid = false;
        break;
      }
      items.push(m);
    }
    if (!valid || items.length === 0) continue;
    const individualTotal = Number(
      items.reduce((s, m) => s + Number(m.price || 0), 0).toFixed(2)
    );
    const savings = Math.max(0, Number((individualTotal - b.bundle_price).toFixed(2)));
    out.push({ bundle: b, items, individualTotal, savings });
  }
  return out;
}

export interface QrFunnelReport {
  scans: number;
  uniqueSessions: number;
  menuViews: number;
  productViews: number;
  addToCartCount: number;
  checkoutStarts: number;
  paymentAttempts: number;
  paymentFailures: number;
  ordersConfirmed: number;
  menuEngagementRate: number;
  productToCartRate: number;
  cartToOrderRate: number;
  checkoutAbandonmentRate: number;
  ordersPerSession: number;
  itemsPerOrder: number;
  averageOrderValue: number;
  revenuePerSession: number;
  repeatOrderRate: number;
  recsShown: number;
  recsAccepted: number;
  recsRejected: number;
  recAcceptRate: number;
  addonAttachmentRate: number;
  bundleConversionRate: number;
  beverageAttachmentRate: number;
  dessertAttachmentRate: number;
  abVariants: {
    A: { sessions: number; orders: number; revenue: number; aov: number };
    B: { sessions: number; orders: number; revenue: number; aov: number };
  };
}

export function computeQrFunnelReport(params: {
  events: QrFunnelEvent[];
  orders: Order[];
  tableBills?: TableBill[];
  menuItems: MenuItem[];
  categories: MenuCategory[];
  outletId?: string;
}): QrFunnelReport {
  const outletFilter = params.outletId;
  const events = outletFilter
    ? params.events.filter((e) => !e.outlet_id || e.outlet_id === outletFilter)
    : params.events;

  const qrOrders = params.orders.filter(
    (o) =>
      o.source === "qr" &&
      !o.is_held &&
      o.status !== "cancelled" &&
      o.status !== "refunded" &&
      (!outletFilter || o.outlet_id === outletFilter)
  );

  const countByType = (t: QrFunnelEvent["event_type"]) =>
    events.filter((e) => e.event_type === t).length;

  const scans = countByType("qr_scan");
  const sessionSet = new Set(events.map((e) => e.session_key).filter(Boolean));
  const orderingSessionSet = new Set(
    events
      .filter((e) => e.event_type === "order_confirmed" || e.event_type === "add_to_cart")
      .map((e) => e.session_key)
      .filter(Boolean)
  );
  const uniqueSessions = Math.max(sessionSet.size, orderingSessionSet.size);
  const menuViews = countByType("menu_view");
  const productViews = countByType("product_view");
  const addToCartCount = countByType("add_to_cart");
  const checkoutStarts = countByType("checkout_start");
  const paymentAttempts = countByType("payment_attempt");
  const paymentFailures = countByType("payment_failed");
  const ordersConfirmed = Math.max(countByType("order_confirmed"), qrOrders.length);

  const recsShown = countByType("recommendation_shown");
  const recsAccepted = countByType("recommendation_accepted");
  const recsRejected = countByType("recommendation_rejected");
  const bundlesAccepted = countByType("bundle_accepted");

  const pct = (num: number, den: number) =>
    den > 0 ? Number(((num / den) * 100).toFixed(1)) : 0;

  const totalItems = qrOrders.reduce(
    (sum, o) => sum + (o.items || []).reduce((s2, it) => s2 + (it.quantity || 1), 0),
    0
  );
  const totalRevenue = Number(
    qrOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0).toFixed(2)
  );

  const ordersWithAddons = qrOrders.filter((o) =>
    (o.items || []).some((it) => Array.isArray(it.addons) && it.addons.length > 0)
  ).length;
  const ordersWithBeverage = qrOrders.filter((o) =>
    (o.items || []).some((it) => {
      const m = params.menuItems.find((mi) => mi.id === it.menu_item_id);
      return m ? isBeverageItem(m, params.categories) : BEVERAGE_RE.test(it.name);
    })
  ).length;
  const ordersWithDessert = qrOrders.filter((o) =>
    (o.items || []).some((it) => {
      const m = params.menuItems.find((mi) => mi.id === it.menu_item_id);
      return m ? isDessertItem(m, params.categories) : DESSERT_RE.test(it.name);
    })
  ).length;

  // Repeat sessions: sessions with >1 order submitted
  const ordersPerTableSes = new Map<string, number>();
  for (const o of qrOrders) {
    const key = o.table_session_id || o.bill_id || o.id;
    ordersPerTableSes.set(key, (ordersPerTableSes.get(key) || 0) + 1);
  }
  const activeTableSessionsCount = Math.max(uniqueSessions, ordersPerTableSes.size);
  const repeatSessions = Array.from(ordersPerTableSes.values()).filter((n) => n > 1).length;

  const calcAb = (v: "A" | "B") => {
    const vEvents = events.filter((e) => (e.ab_variant || "A") === v);
    const vSess = new Set(vEvents.map((e) => e.session_key)).size;
    const confEvents = vEvents.filter((e) => e.event_type === "order_confirmed");
    const vRev = Number(
      confEvents.reduce((s, e) => s + Number(e.revenue_amount || 0), 0).toFixed(2)
    );
    const vOrds = confEvents.length;
    return {
      sessions: vSess,
      orders: vOrds,
      revenue: vRev,
      aov: vOrds > 0 ? Number((vRev / vOrds).toFixed(2)) : 0,
    };
  };

  return {
    scans,
    uniqueSessions,
    menuViews,
    productViews,
    addToCartCount,
    checkoutStarts,
    paymentAttempts,
    paymentFailures,
    ordersConfirmed,
    menuEngagementRate: pct(menuViews, scans || uniqueSessions),
    productToCartRate: pct(addToCartCount, productViews || menuViews),
    cartToOrderRate: pct(ordersConfirmed, addToCartCount || checkoutStarts),
    checkoutAbandonmentRate:
      checkoutStarts > 0
        ? Math.max(0, Number((((checkoutStarts - ordersConfirmed) / checkoutStarts) * 100).toFixed(1)))
        : 0,
    ordersPerSession:
      activeTableSessionsCount > 0
        ? Number((qrOrders.length / activeTableSessionsCount).toFixed(2))
        : 0,
    itemsPerOrder:
      qrOrders.length > 0 ? Number((totalItems / qrOrders.length).toFixed(2)) : 0,
    averageOrderValue:
      qrOrders.length > 0 ? Number((totalRevenue / qrOrders.length).toFixed(2)) : 0,
    revenuePerSession:
      activeTableSessionsCount > 0
        ? Number((totalRevenue / activeTableSessionsCount).toFixed(2))
        : 0,
    repeatOrderRate: pct(repeatSessions, ordersPerTableSes.size),
    recsShown,
    recsAccepted,
    recsRejected,
    recAcceptRate: pct(recsAccepted, recsShown),
    addonAttachmentRate: pct(ordersWithAddons, qrOrders.length),
    bundleConversionRate: pct(bundlesAccepted, uniqueSessions || menuViews),
    beverageAttachmentRate: pct(ordersWithBeverage, qrOrders.length),
    dessertAttachmentRate: pct(ordersWithDessert, qrOrders.length),
    abVariants: { A: calcAb("A"), B: calcAb("B") },
  };
}
