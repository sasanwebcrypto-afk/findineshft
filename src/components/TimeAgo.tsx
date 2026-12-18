"use client";

import React, { useEffect, useState } from "react";
import { formatTimeAgo } from "@/lib/utils";

export function TimeAgo({ iso }: { iso: string }) {
  const [label, setLabel] = useState<string>(() => iso.slice(11, 16));

  useEffect(() => {
    setLabel(formatTimeAgo(iso));
  }, [iso]);

  return <span suppressHydrationWarning>{label}</span>;
}
