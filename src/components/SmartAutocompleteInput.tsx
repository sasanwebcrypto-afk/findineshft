"use client";

import React, { useEffect, useRef, useState } from "react";
import { Globe, Sparkles } from "lucide-react";

export interface AutocompleteSuggestion {
  name: string;
  description?: string;
  category?: string;
  price?: number;
  veg_type?: "veg" | "non_veg" | "egg";
  kitchen_station?: string;
  unit?: "g" | "ml" | "pcs" | "kg";
  min_stock_alert?: number;
  cost_per_unit?: number;
  ingredients?: {
    name: string;
    quantity: number;
    unit: "g" | "ml" | "pcs" | "kg";
  }[];
  source?: "internet" | "catalog";
}

export function SmartAutocompleteInput({
  value,
  onChange,
  onSelectSuggestion,
  type,
  localPool = [],
  placeholder,
  required,
  className = "",
}: {
  value: string;
  onChange: (next: string) => void;
  onSelectSuggestion?: (s: AutocompleteSuggestion) => void;
  type: "food" | "category" | "ingredient";
  localPool?: AutocompleteSuggestion[];
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [remoteItems, setRemoteItems] = useState<AutocompleteSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const q = value.trim();
    if (!q || !open) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(
        `/api/suggestions?type=${encodeURIComponent(type)}&q=${encodeURIComponent(
          q
        )}`,
        { signal: controller.signal }
      )
        .then((r) => (r.ok ? r.json().catch(() => null) : null))
        .then((d) => {
          if (Array.isArray(d?.suggestions)) {
            setRemoteItems(d.suggestions);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 110);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [value, type, open]);

  const cleanQ = value.trim().toLowerCase();
  const merged = React.useMemo(() => {
    if (!cleanQ) return [];
    const seen = new Set<string>();
    const combined: AutocompleteSuggestion[] = [];
    for (const item of [...localPool, ...remoteItems]) {
      const n = item.name.trim();
      const key = n.toLowerCase();
      if (!n || seen.has(key)) continue;
      if (key.includes(cleanQ)) {
        seen.add(key);
        combined.push(item);
      }
    }
    combined.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(cleanQ) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(cleanQ) ? 0 : 1;
      return aStarts - bStarts;
    });
    return combined.slice(0, 10);
  }, [cleanQ, localPool, remoteItems]);

  const showDropdown = open && cleanQ.length >= 1 && (merged.length > 0 || loading);

  return (
    <div ref={wrapperRef} className="relative">
      <input
        required={required}
        value={value}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        className={className}
      />

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl bg-white border border-[#dce4d9] shadow-xl max-h-60 overflow-y-auto divide-y divide-[#f1f4ef]">
          {loading && merged.length === 0 && (
            <div className="px-3 py-2 text-[11px] text-[#6f7b72] flex items-center gap-1.5">
              <Globe className="w-3 h-3 animate-pulse text-[#246c4f]" />
              Fetching live suggestions...
            </div>
          )}
          {merged.map((s) => (
            <button
              key={s.name}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(s.name);
                onSelectSuggestion?.(s);
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-[#eaf3ec] transition flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#24342a] flex items-center gap-1.5 truncate">
                  {s.source === "internet" ? (
                    <Globe className="w-3 h-3 text-[#246c4f] shrink-0" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-[#C49A5A] shrink-0" />
                  )}
                  <span className="truncate">{s.name}</span>
                </div>
                {s.description && (
                  <div className="text-[10px] text-[#6f7b72] truncate mt-0.5">
                    {s.description}
                  </div>
                )}
              </div>
              <div className="text-right shrink-0 text-[10px] font-semibold text-[#1f694c]">
                {s.price ? `₹${s.price}` : s.unit ? s.unit : s.category || ""}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
