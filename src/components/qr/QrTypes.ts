import type { OrderType } from "@/types/dineos";

export type QrScreen =
  | "register"
  | "welcome"
  | "home"
  | "search"
  | "product"
  | "cart"
  | "checkout_type"
  | "checkout_customer"
  | "coupons"
  | "payment"
  | "confirmation"
  | "tracking"
  | "history"
  | "table_bill"
  | "profile"
  | "notifications"
  | "info"
  | "reviews"
  | "help";

export interface QrCartItem {
  key: string;
  menu_item_id: string;
  name: string;
  image_url?: string;
  veg_type: "veg" | "non_veg" | "egg";
  base_price: number;
  unit_price: number;
  quantity: number;
  variant_name?: string;
  addons: { id: string; name: string; price: number }[];
  special_instructions?: string;
}

export interface QrCustomerProfile {
  name: string;
  phone: string;
  email: string;
  address: string;
  order_notes: string;
}

export interface QrSessionState {
  orderType: OrderType;
  cart: QrCartItem[];
  favorites: string[];
  recentSearches: string[];
  appliedCoupon: string | null;
  customer: QrCustomerProfile;
}
