import { NextRequest, NextResponse } from "next/server";
import { getCached, setCached, singleFlight } from "@/lib/fastCache";

export interface SuggestionItem {
  name: string;
  description?: string;
  category?: string;
  price?: number;
  veg_type?: "veg" | "non_veg" | "egg";
  kitchen_station?: string;
  unit?: "g" | "ml" | "pcs" | "kg";
  min_stock_alert?: number;
  cost_per_unit?: number;
  ingredients?: { name: string; quantity: number; unit: "g" | "ml" | "pcs" | "kg" }[];
  source: "internet" | "catalog";
}

const FOOD_CATALOG: SuggestionItem[] = [
  { name: "Sandwich", description: "Freshly grilled cafe sandwich with seasoned veggies, cheese, and house chutney", category: "Fast Food", price: 140, veg_type: "veg", kitchen_station: "Grill Station", ingredients: [{ name: "Sandwich Bread", quantity: 2, unit: "pcs" }, { name: "Cheese Slice", quantity: 1, unit: "pcs" }, { name: "Butter", quantity: 10, unit: "g" }], source: "catalog" },
  { name: "Grilled Cheese Sandwich", description: "Golden butter-toasted sourdough loaded with melted mozzarella and cheddar", category: "Fast Food", price: 170, veg_type: "veg", kitchen_station: "Grill Station", source: "catalog" },
  { name: "Paneer Tikka Sandwich", description: "Smoky tandoori marinated paneer cubes with mint mayo and crisp onion rings", category: "Fast Food", price: 190, veg_type: "veg", kitchen_station: "Grill Station", source: "catalog" },
  { name: "Club Sandwich", description: "Triple-decker toasted sandwich stacked with veggies, cheese, and coleslaw", category: "Fast Food", price: 210, veg_type: "veg", kitchen_station: "Grill Station", source: "catalog" },
  { name: "Samosa", description: "Crispy flaky pastry stuffed with spiced potatoes and green peas", category: "Fast Food", price: 50, veg_type: "veg", kitchen_station: "Fryer Station", source: "catalog" },
  { name: "Spring Roll", description: "Crunchy golden rolls filled with wok-tossed vegetables and sweet chili dip", category: "Starters & Appetizers", price: 160, veg_type: "veg", kitchen_station: "Chinese Wok", source: "catalog" },
  { name: "Burger", description: "Crispy herb patty burger layered with lettuce, tomatoes, cheese, and chipotle sauce", category: "Fast Food", price: 150, veg_type: "veg", kitchen_station: "Grill Station", source: "catalog" },
  { name: "Veg Cheese Burger", description: "Classic toasted brioche bun with spiced vegetable patty and melted cheddar", category: "Fast Food", price: 165, veg_type: "veg", kitchen_station: "Grill Station", source: "catalog" },
  { name: "Brownie with Ice Cream", description: "Warm dark chocolate fudge brownie topped with vanilla bean ice cream", category: "Desserts & Bakery", price: 190, veg_type: "egg", kitchen_station: "Bakery", source: "catalog" },
  { name: "Butter Naan", description: "Soft leavened flatbread baked in a clay tandoor brushed with cultured butter", category: "Breads & Roti", price: 65, veg_type: "veg", kitchen_station: "Tandoor", source: "catalog" },
  { name: "Pizza Margherita", description: "Hand-stretched crust baked with San Marzano tomato sauce, fresh basil, and mozzarella", category: "Pizza & Flatbreads", price: 280, veg_type: "veg", kitchen_station: "Pizza Oven", source: "catalog" },
  { name: "Paneer Makhani Pizza", description: "Fusion flatbread topped with velvety makhani gravy, diced paneer, and peppers", category: "Pizza & Flatbreads", price: 340, veg_type: "veg", kitchen_station: "Pizza Oven", source: "catalog" },
  { name: "Pasta Alfredo", description: "Penne tossed in creamy parmesan garlic cream sauce with bell peppers and herbs", category: "Pasta & Noodles", price: 260, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Pasta Arrabiata", description: "Penne cooked in spicy roasted tomato garlic basil sauce topped with olives", category: "Pasta & Noodles", price: 240, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Pav Bhaji", description: "Spiced mashed vegetable bhaji served hot with butter-toasted pav and onions", category: "Fast Food", price: 160, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Paneer Tikka", description: "Char-grilled cottage cheese marinated in hung curd and aromatic spices", category: "Starters & Appetizers", price: 270, veg_type: "veg", kitchen_station: "Tandoor", source: "catalog" },
  { name: "French Fries", description: "Crispy golden shoestring fries dusted with classic sea salt or peri-peri spice", category: "Fast Food", price: 110, veg_type: "veg", kitchen_station: "Fryer Station", source: "catalog" },
  { name: "Cold Coffee", description: "Blended espresso frappe with chilled milk, chocolate drizzle, and crema foam", category: "Coffee & Espresso", price: 160, veg_type: "veg", kitchen_station: "Barista Bar", source: "catalog" },
  { name: "Cappuccino", description: "Double shot arabica espresso topped with velvety steamed milk microfoam", category: "Coffee & Espresso", price: 150, veg_type: "veg", kitchen_station: "Barista Bar", source: "catalog" },
  { name: "Chai (Masala)", description: "Slow-brewed Assam tea infused with crushed cardamom, ginger, and cinnamon", category: "Tea & Chai", price: 60, veg_type: "veg", kitchen_station: "Beverage Counter", source: "catalog" },
  { name: "Crispy Corn", description: "Golden fried sweet corn kernels tossed with onions, coriander, and tang", category: "Starters & Appetizers", price: 180, veg_type: "veg", kitchen_station: "Chinese Wok", source: "catalog" },
  { name: "Dal Makhani", description: "Slow-simmered black lentils finished with cream, butter, and kasuri methi", category: "Indian Main Course", price: 280, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Dosa (Masala)", description: "Crisp golden fermented crepe filled with spiced potato masala, coconut chutney, and sambar", category: "South Indian", price: 140, veg_type: "veg", kitchen_station: "South Counter", source: "catalog" },
  { name: "Espresso", description: "Rich single-origin dark roast espresso shot with thick hazelnut crema", category: "Coffee & Espresso", price: 120, veg_type: "veg", kitchen_station: "Barista Bar", source: "catalog" },
  { name: "Garlic Bread", description: "Oven-toasted baguette slices brushed with herb garlic butter and melted cheese", category: "Fast Food", price: 140, veg_type: "veg", kitchen_station: "Pizza Oven", source: "catalog" },
  { name: "Hakka Noodles", description: "Wok-tossed noodles with julienned cabbage, carrots, peppers, and soy aromatics", category: "Chinese & Asian", price: 210, veg_type: "veg", kitchen_station: "Chinese Wok", source: "catalog" },
  { name: "Ice Cream Sundae", description: "Chilled scoops layered with hot chocolate fudge, roasted nuts, and wafer", category: "Desserts & Bakery", price: 160, veg_type: "veg", kitchen_station: "Dessert Counter", source: "catalog" },
  { name: "Idli Sambar", description: "Steamed fluffy rice cakes served piping hot with lentil sambar and chutneys", category: "South Indian", price: 90, veg_type: "veg", kitchen_station: "South Counter", source: "catalog" },
  { name: "Latte", description: "Smooth single-shot espresso poured over silky steamed milk", category: "Coffee & Espresso", price: 160, veg_type: "veg", kitchen_station: "Barista Bar", source: "catalog" },
  { name: "Lemon Iced Tea", description: "Refreshing chilled black tea infused with zesty lime and mint", category: "Beverages", price: 130, veg_type: "veg", kitchen_station: "Barista Bar", source: "catalog" },
  { name: "Mango Shake", description: "Thick Alphonso mango milkshake blended creamy and chilled", category: "Shakes & Mocktails", price: 170, veg_type: "veg", kitchen_station: "Beverage Counter", source: "catalog" },
  { name: "Momo (Steamed)", description: "Delicate steamed dumplings stuffed with seasoned veggies and spicy red chutney", category: "Fast Food", price: 140, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Nachos Supreme", description: "Crisp tortilla chips loaded with warm cheese sauce, salsa, jalapenos, and sour cream", category: "Fast Food", price: 220, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Oreo Shake", description: "Creamy vanilla ice cream shake crushed with Oreo cookies and whipped cream", category: "Shakes & Mocktails", price: 180, veg_type: "veg", kitchen_station: "Barista Bar", source: "catalog" },
  { name: "Tacos", description: "Crispy or soft shells filled with spiced beans, corn, salsa, and sour cream", category: "Fast Food", price: 210, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Vada Pav", description: "Mumbai-style spiced potato fritter tucked in soft pav with dry garlic chutney", category: "Fast Food", price: 55, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Waffle (Belgian)", description: "Crisp golden Belgian waffle drizzled with melted Nutella and berries", category: "Desserts & Bakery", price: 220, veg_type: "egg", kitchen_station: "Bakery", source: "catalog" },
  { name: "Wrap (Crispy Veg)", description: "Soft tortilla wrap stuffed with crispy veggies, lettuce, and mint dressing", category: "Fast Food", price: 170, veg_type: "veg", kitchen_station: "Grill Station", source: "catalog" },
  { name: "Chicken Biryani", description: "Fragrant basmati rice slow-cooked dum style with saffron and spiced chicken", category: "Rice & Biryani", price: 320, veg_type: "non_veg", kitchen_station: "Main Kitchen", source: "catalog" },
  { name: "Veg Biryani", description: "Aromatic long-grain basmati rice layered with spiced seasonal vegetables and raita", category: "Rice & Biryani", price: 240, veg_type: "veg", kitchen_station: "Main Kitchen", source: "catalog" },
];

const CATEGORY_CATALOG: SuggestionItem[] = [
  { name: "Fast Food", description: "Quick bites, sandwiches, burgers, fries, and street-style favorites", source: "catalog" },
  { name: "Sandwiches & Wraps", description: "Grilled sandwiches, clubs, paninis, and freshly rolled wraps", source: "catalog" },
  { name: "Starters & Appetizers", description: "Crisp small plates, kebabs, and shareable table starters", source: "catalog" },
  { name: "Coffee & Espresso", description: "Hot and iced specialty arabica coffee brews", source: "catalog" },
  { name: "Tea & Chai", description: "Artisanal masala chai, green teas, and iced infusions", source: "catalog" },
  { name: "Burgers & Sliders", description: "Gourmet toasted bun burgers crafted with fresh sauces", source: "catalog" },
  { name: "Pizza & Flatbreads", description: "Stone-baked pizzas and artisan wood-fired flatbreads", source: "catalog" },
  { name: "Pasta & Noodles", description: "Italian classic pastas and wok-tossed noodle bowls", source: "catalog" },
  { name: "Chinese & Asian", description: "Wok specials, dim sum, rice bowls, and Manchurian dishes", source: "catalog" },
  { name: "Indian Main Course", description: "Signature curries, gravies, and slow-cooked classics", source: "catalog" },
  { name: "Breads & Roti", description: "Clay-oven naan, parathas, and freshly baked Indian breads", source: "catalog" },
  { name: "Rice & Biryani", description: "Dum biryanis, pulao, and fragrant rice platters", source: "catalog" },
  { name: "South Indian", description: "Crispy dosas, steamed idlis, uttapam, and filter coffee", source: "catalog" },
  { name: "Desserts & Bakery", description: "Fresh cakes, brownies, waffles, pastries, and sundaes", source: "catalog" },
  { name: "Shakes & Mocktails", description: "Thick milkshakes, smoothies, mojitos, and house coolers", source: "catalog" },
  { name: "Beverages", description: "Soft drinks, cold brews, fresh juices, and bottled water", source: "catalog" },
  { name: "Breakfast", description: "All-day morning plates, toast, eggs, and healthy bowls", source: "catalog" },
  { name: "Salads & Bowls", description: "Fresh garden salads and protein-rich Buddha bowls", source: "catalog" },
  { name: "Combos & Thalis", description: "Curated value meal combos and chef platters", source: "catalog" },
  { name: "Snacks & Sides", description: "Fries, dips, garlic bread, and quick accompaniments", source: "catalog" },
];

const INGREDIENT_CATALOG: SuggestionItem[] = [
  { name: "Sandwich Bread", unit: "pcs", min_stock_alert: 40, cost_per_unit: 4, description: "White / brown jumbo sandwich slices", source: "catalog" },
  { name: "Cheese Slice", unit: "pcs", min_stock_alert: 30, cost_per_unit: 12, description: "Processed cheddar cheese slice", source: "catalog" },
  { name: "Mozzarella Cheese", unit: "g", min_stock_alert: 500, cost_per_unit: 0.6, description: "Shredded stretchy mozzarella for pizza & grills", source: "catalog" },
  { name: "Butter", unit: "g", min_stock_alert: 250, cost_per_unit: 0.55, description: "Salted culinary table butter", source: "catalog" },
  { name: "Mayonnaise", unit: "g", min_stock_alert: 300, cost_per_unit: 0.25, description: "Creamy eggless cafe mayonnaise", source: "catalog" },
  { name: "Green Chutney", unit: "g", min_stock_alert: 200, cost_per_unit: 0.15, description: "Fresh mint-coriander sandwich spread", source: "catalog" },
  { name: "Tomato Ketchup", unit: "g", min_stock_alert: 500, cost_per_unit: 0.14, description: "Classic tomato condiment", source: "catalog" },
  { name: "Paneer", unit: "g", min_stock_alert: 500, cost_per_unit: 0.45, description: "Fresh soft cottage cheese cubes", source: "catalog" },
  { name: "Milk (Full Cream)", unit: "ml", min_stock_alert: 2000, cost_per_unit: 0.07, description: "Dairy milk for coffee, tea, and shakes", source: "catalog" },
  { name: "Espresso Coffee Beans", unit: "g", min_stock_alert: 300, cost_per_unit: 1.4, description: "Roasted 100% Arabica coffee beans", source: "catalog" },
  { name: "Sugar", unit: "g", min_stock_alert: 500, cost_per_unit: 0.05, description: "Refined white cane sugar", source: "catalog" },
  { name: "Tea Leaves (Assam)", unit: "g", min_stock_alert: 200, cost_per_unit: 0.6, description: "Strong CTC & leaf chai blend", source: "catalog" },
  { name: "Potato", unit: "kg", min_stock_alert: 5, cost_per_unit: 32, description: "Fresh cooking & frying potatoes", source: "catalog" },
  { name: "Onion", unit: "kg", min_stock_alert: 3, cost_per_unit: 40, description: "Fresh red cooking onions", source: "catalog" },
  { name: "Tomato", unit: "kg", min_stock_alert: 3, cost_per_unit: 45, description: "Ripe salad & gravy tomatoes", source: "catalog" },
  { name: "Capsicum", unit: "g", min_stock_alert: 400, cost_per_unit: 0.09, description: "Crisp green bell peppers", source: "catalog" },
  { name: "Cucumber", unit: "g", min_stock_alert: 400, cost_per_unit: 0.06, description: "Fresh salad cucumber", source: "catalog" },
  { name: "Burger Bun", unit: "pcs", min_stock_alert: 24, cost_per_unit: 9, description: "Soft sesame-seeded burger buns", source: "catalog" },
  { name: "Pizza Base", unit: "pcs", min_stock_alert: 15, cost_per_unit: 22, description: "8-inch fresh thin-crust pizza base", source: "catalog" },
  { name: "Pizza Pasta Sauce", unit: "g", min_stock_alert: 500, cost_per_unit: 0.25, description: "Seasoned Italian tomato herb sauce", source: "catalog" },
  { name: "Penne Pasta", unit: "g", min_stock_alert: 600, cost_per_unit: 0.22, description: "Durum wheat semolina pasta", source: "catalog" },
  { name: "All Purpose Flour (Maida)", unit: "kg", min_stock_alert: 2, cost_per_unit: 44, description: "Refined baking and dough flour", source: "catalog" },
  { name: "Cooking Oil", unit: "ml", min_stock_alert: 1500, cost_per_unit: 0.16, description: "Refined sunflower frying & cooking oil", source: "catalog" },
  { name: "Chocolate Syrup", unit: "ml", min_stock_alert: 400, cost_per_unit: 0.35, description: "Dark cocoa dessert & coffee drizzle", source: "catalog" },
  { name: "Vanilla Ice Cream", unit: "ml", min_stock_alert: 1000, cost_per_unit: 0.25, description: "Creamy vanilla scoop for shakes & brownies", source: "catalog" },
  { name: "Fresh Cream", unit: "ml", min_stock_alert: 400, cost_per_unit: 0.28, description: "Dairy cooking and whipping cream", source: "catalog" },
  { name: "Garlic", unit: "g", min_stock_alert: 250, cost_per_unit: 0.25, description: "Peeled fresh garlic cloves", source: "catalog" },
  { name: "Ginger", unit: "g", min_stock_alert: 200, cost_per_unit: 0.2, description: "Fresh aromatic ginger root", source: "catalog" },
  { name: "Coriander Leaves", unit: "g", min_stock_alert: 150, cost_per_unit: 0.15, description: "Fresh cilantro garnish", source: "catalog" },
  { name: "French Fries (Frozen)", unit: "g", min_stock_alert: 1000, cost_per_unit: 0.22, description: "9mm golden crisp potato fries", source: "catalog" },
  { name: "Sweet Corn", unit: "g", min_stock_alert: 500, cost_per_unit: 0.18, description: "Tender golden sweet corn kernels", source: "catalog" },
  { name: "Oregano Seasoning", unit: "g", min_stock_alert: 100, cost_per_unit: 0.8, description: "Dried Mediterranean pizza & garlic bread herbs", source: "catalog" },
  { name: "Packaging Box", unit: "pcs", min_stock_alert: 50, cost_per_unit: 6, description: "Eco kraft takeaway food container", source: "catalog" },
];

async function fetchWithTimeout(url: string, ms = 1600): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(ms),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function getMealDbCategoriesCached(): Promise<SuggestionItem[]> {
  const key = "ext:themealdb:categories";
  const cached = getCached<SuggestionItem[]>(key);
  if (cached) return cached.value;

  return singleFlight(`sf:${key}`, async () => {
    const data = (await fetchWithTimeout(
      "https://www.themealdb.com/api/json/v1/1/categories.php",
      1800
    )) as {
      categories?: { strCategory?: string; strCategoryDescription?: string }[];
    } | null;

    const list: SuggestionItem[] = Array.isArray(data?.categories)
      ? data.categories
          .filter((c) => c.strCategory)
          .map((c) => ({
            name: String(c.strCategory).trim(),
            description: c.strCategoryDescription
              ? String(c.strCategoryDescription).replace(/\r?\n/g, " ").slice(0, 140)
              : undefined,
            source: "internet" as const,
          }))
      : [];
    if (list.length > 0) setCached(key, list, 60 * 60 * 1000);
    return list;
  });
}

async function getMealDbIngredientsCached(): Promise<SuggestionItem[]> {
  const key = "ext:themealdb:ingredients";
  const cached = getCached<SuggestionItem[]>(key);
  if (cached) return cached.value;

  return singleFlight(`sf:${key}`, async () => {
    const data = (await fetchWithTimeout(
      "https://www.themealdb.com/api/json/v1/1/list.php?i=list",
      1800
    )) as {
      meals?: { strIngredient?: string; strDescription?: string | null }[];
    } | null;

    const list: SuggestionItem[] = Array.isArray(data?.meals)
      ? data.meals
          .filter((m) => m.strIngredient)
          .map((m) => ({
            name: String(m.strIngredient).trim(),
            description: m.strDescription
              ? String(m.strDescription).replace(/\r?\n/g, " ").slice(0, 120)
              : undefined,
            unit: "g" as const,
            min_stock_alert: 100,
            cost_per_unit: 1,
            source: "internet" as const,
          }))
      : [];
    if (list.length > 0) setCached(key, list, 60 * 60 * 1000);
    return list;
  });
}

async function fetchInternetFoodSuggestions(q: string): Promise<SuggestionItem[]> {
  const clean = q.trim();
  const mealUrl =
    clean.length === 1
      ? `https://www.themealdb.com/api/json/v1/1/search.php?f=${encodeURIComponent(clean)}`
      : `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(clean)}`;

  const offPromise =
    clean.length >= 2
      ? (fetchWithTimeout(
          `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
            clean
          )}&search_simple=1&action=process&json=1&page_size=6&fields=product_name,categories`,
          1500
        ) as Promise<{
          products?: { product_name?: string; categories?: string }[];
        } | null>)
      : Promise.resolve(null);

  const [mealData, offData] = await Promise.all([
    fetchWithTimeout(mealUrl, 1600) as Promise<{
      meals?: Record<string, string | null>[];
    } | null>,
    offPromise,
  ]);

  const out: SuggestionItem[] = [];
  if (Array.isArray(mealData?.meals)) {
    for (const m of mealData.meals.slice(0, 10)) {
      if (!m?.strMeal) continue;
      const ingList: { name: string; quantity: number; unit: "g" | "ml" | "pcs" | "kg" }[] = [];
      for (let i = 1; i <= 5; i++) {
        const ing = m[`strIngredient${i}`]?.trim();
        if (ing) ingList.push({ name: ing, quantity: 25, unit: "g" });
      }
      const cat = m.strCategory ? String(m.strCategory).trim() : "Main Kitchen";
      const area = m.strArea ? `${m.strArea} style ` : "";
      const rawInstr = m.strInstructions
        ? String(m.strInstructions).replace(/\r?\n/g, " ").trim()
        : "";
      out.push({
        name: String(m.strMeal).trim(),
        description: rawInstr
          ? rawInstr.slice(0, 130)
          : `${area}${cat} house specialty prepared fresh to order`,
        category: cat,
        price: 220,
        veg_type:
          cat.toLowerCase().includes("vegetarian") || cat.toLowerCase().includes("vegan")
            ? "veg"
            : cat.toLowerCase().includes("chicken") ||
              cat.toLowerCase().includes("beef") ||
              cat.toLowerCase().includes("seafood") ||
              cat.toLowerCase().includes("lamb")
            ? "non_veg"
            : "veg",
        kitchen_station: "Main Kitchen",
        ingredients: ingList,
        source: "internet",
      });
    }
  }

  if (Array.isArray(offData?.products)) {
    for (const p of offData.products) {
      const pname = p?.product_name?.trim();
      if (!pname || pname.length > 48) continue;
      out.push({
        name: pname,
        description: p.categories
          ? p.categories.split(",").slice(0, 2).join(" • ")
          : undefined,
        source: "internet",
      });
    }
  }

  return out;
}

function rankAndFilter(
  pool: SuggestionItem[],
  q: string,
  limit = 12
): SuggestionItem[] {
  const clean = q.trim().toLowerCase();
  if (!clean) return pool.slice(0, limit);

  const starts: SuggestionItem[] = [];
  const contains: SuggestionItem[] = [];
  const seen = new Set<string>();

  for (const item of pool) {
    const norm = item.name.trim().toLowerCase();
    if (!norm || seen.has(norm)) continue;
    if (norm.startsWith(clean)) {
      seen.add(norm);
      starts.push(item);
    } else if (norm.includes(clean)) {
      seen.add(norm);
      contains.push(item);
    }
  }
  return [...starts, ...contains].slice(0, limit);
}

export async function GET(req: NextRequest) {
  const type = (req.nextUrl.searchParams.get("type") || "food").toLowerCase();
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!q) {
    return NextResponse.json({ ok: true, suggestions: [] });
  }

  const cleanKey = q.toLowerCase().slice(0, 32);
  const cacheKey = `sugg:${type}:${cleanKey}`;
  const cached = getCached<SuggestionItem[]>(cacheKey);
  if (cached) {
    return NextResponse.json({ ok: true, suggestions: cached.value });
  }

  const suggestions = await singleFlight(`sf:${cacheKey}`, async () => {
    let pool: SuggestionItem[] = [];

    if (type === "category") {
      const extCats = await getMealDbCategoriesCached();
      pool = [...CATEGORY_CATALOG, ...extCats];
    } else if (type === "ingredient") {
      const [extIngs, offRes] = await Promise.all([
        getMealDbIngredientsCached(),
        q.length >= 2
          ? (fetchWithTimeout(
              `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
                q
              )}&search_simple=1&action=process&json=1&page_size=6&fields=product_name`,
              1400
            ) as Promise<{ products?: { product_name?: string }[] } | null>)
          : Promise.resolve(null),
      ]);
      const offIngs: SuggestionItem[] = Array.isArray(offRes?.products)
        ? offRes.products
            .filter((p) => p?.product_name && p.product_name.trim().length <= 42)
            .map((p) => ({
              name: String(p.product_name).trim(),
              unit: "g" as const,
              min_stock_alert: 100,
              cost_per_unit: 1,
              source: "internet" as const,
            }))
        : [];
      pool = [...INGREDIENT_CATALOG, ...extIngs, ...offIngs];
    } else {
      const extFoods = await fetchInternetFoodSuggestions(q);
      pool = [...FOOD_CATALOG, ...extFoods];
    }

    const ranked = rankAndFilter(pool, q, 12);
    setCached(cacheKey, ranked, 10 * 60 * 1000);
    return ranked;
  });

  return NextResponse.json({
    ok: true,
    suggestions,
  });
}
