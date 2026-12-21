import type {
  Coupon,
  Customer,
  DiningTable,
  Ingredient,
  KotTicket,
  MenuCategory,
  MenuItem,
  Order,
  Organization,
  Outlet,
  PlatformFeeEntry,
  ProductAddon,
  PurchaseOrder,
  RecipeItem,
  Review,
  StaffMember,
  Supplier,
} from "@/types/dineos";

export const SEED_ORG: Organization = {
  id: "org-new",
  name: "My Restaurant",
  slug: "my-restaurant",
  tenant_code: "FN-000000",
  business_category: "Cafe & Restaurant",
  gstin: "",
  fssai_license: "",
  phone: "",
  email: "",
  onboarding_step: 1,
  onboarding_completed: false,
  created_at: new Date().toISOString(),
};

export const SEED_OUTLETS: Outlet[] = [
  {
    id: "outlet-main",
    organization_id: "org-new",
    name: "Main Branch",
    address: "",
    city: "",
    phone: "",
    gstin: "",
    cgst_rate: 2.5,
    sgst_rate: 2.5,
    igst_rate: 5.0,
    tax_inclusive: false,
    upi_id: "",
    printer_width: "80mm",
    is_active: true,
  },
];

export const SEED_CATEGORIES: MenuCategory[] = [];
export const SEED_ADDONS: ProductAddon[] = [];
export const SEED_MENU_ITEMS: MenuItem[] = [];
export const SEED_INGREDIENTS: Ingredient[] = [];
export const SEED_RECIPES: RecipeItem[] = [];
export const SEED_SUPPLIERS: Supplier[] = [];
export const SEED_PURCHASE_ORDERS: PurchaseOrder[] = [];
export const SEED_TABLES: DiningTable[] = [];
export const SEED_CUSTOMERS: Customer[] = [];
export const SEED_COUPONS: Coupon[] = [];
export const SEED_STAFF: StaffMember[] = [];
export const SEED_ORDERS: Order[] = [];
export const SEED_KOTS: KotTicket[] = [];
export const SEED_LEDGER: PlatformFeeEntry[] = [];
export const SEED_REVIEWS: Review[] = [];
