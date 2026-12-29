"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { formatTimeAgo } from "@/lib/utils";

const emptySubscribe = () => () => {};

export function TimeAgo({ iso }: { iso: string }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  return <span suppressHydrationWarning>{mounted ? formatTimeAgo(iso) : iso.slice(11, 16)}</span>;
}
