import type { Organization } from "@/types/dineos";

export interface ReviewGreedConfig {
  enabled: boolean;
  headline: string;
  description: string;
  discount_type: "percent" | "flat";
  discount_value: number;
  min_order_amount: number;
  coupon_code: string;
}

export const DEFAULT_REVIEW_GREED: ReviewGreedConfig = {
  enabled: true,
  headline: "Get 20% OFF on your next order!",
  description:
    "Leave us a quick Google review and unlock an exclusive discount for your next visit.",
  discount_type: "percent",
  discount_value: 20,
  min_order_amount: 199,
  coupon_code: "REVIEW20",
};

export function getReviewGreedStorageKey(orgId: string): string {
  return `dineos_review_greed_${orgId}`;
}

export function loadReviewGreedConfig(orgId: string): ReviewGreedConfig {
  if (typeof window === "undefined") return DEFAULT_REVIEW_GREED;
  try {
    const raw = localStorage.getItem(getReviewGreedStorageKey(orgId));
    if (raw) {
      return { ...DEFAULT_REVIEW_GREED, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_REVIEW_GREED;
}

export function saveReviewGreedConfig(orgId: string, config: ReviewGreedConfig) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getReviewGreedStorageKey(orgId), JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function getGoogleReviewWriteUrl(
  orgId: string,
  org?: Partial<Organization> | null
): string {
  if (org?.google_review_url?.trim()) {
    return org.google_review_url.trim();
  }
  if (
    org?.google_place_id?.trim() &&
    !org.google_place_id.startsWith("ChIJ_FINDINE")
  ) {
    return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
      org.google_place_id.trim()
    )}`;
  }
  if (org?.google_maps_url?.trim()) {
    return org.google_maps_url.trim();
  }

  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(`dineos_google_profile_${orgId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.profile?.reviewUrl) return parsed.profile.reviewUrl;
        const placeId = parsed?.profile?.placeId;
        if (placeId && !String(placeId).startsWith("ChIJ_FINDINE")) {
          return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
            placeId
          )}`;
        }
        if (parsed?.profile?.mapsUrl) {
          return parsed.profile.mapsUrl;
        }
      }
    } catch {
      // ignore
    }
  }

  if (org?.name?.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      org.name.trim()
    )}`;
  }
  return "https://www.google.com/maps";
}
