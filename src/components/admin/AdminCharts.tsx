"use client";

import React, { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const PALETTE = ["#176B50", "#2C8A6A", "#4BA886", "#E9A23B", "#5B7C99", "#8E9C94"];

export function SimpleAreaChart({
  data,
  xKey,
  yKey,
  label,
  color = "#176B50",
  valuePrefix = "",
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  label: string;
  color?: string;
  valuePrefix?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `grad-${yKey}-${uid}`;
  if (!data || data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-[#748078]">
        No data in selected date range.
      </div>
    );
  }
  return (
    <div className="w-full h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.22} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E7ECE8" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#748078" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#748078" }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E7ECE8",
              borderRadius: 10,
              fontSize: 12,
            }}
            formatter={(val) => [`${valuePrefix}${val}`, label]}
          />
          <Area
            type="monotone"
            dataKey={yKey}
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleBarChart({
  data,
  xKey,
  yKey,
  label,
  color = "#176B50",
  valuePrefix = "",
  horizontal = false,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  label: string;
  color?: string;
  valuePrefix?: string;
  horizontal?: boolean;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-[#748078]">
        No data in selected date range.
      </div>
    );
  }
  return (
    <div className="w-full h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={horizontal ? "vertical" : "horizontal"}
          margin={{ top: 8, right: 12, left: horizontal ? 24 : -12, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E7ECE8" vertical={false} />
          {horizontal ? (
            <>
              <XAxis type="number" tick={{ fontSize: 11, fill: "#748078" }} axisLine={false} tickLine={false} />
              <YAxis dataKey={xKey} type="category" width={92} tick={{ fontSize: 10, fill: "#424E47" }} axisLine={false} tickLine={false} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#748078" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#748078" }} axisLine={false} tickLine={false} />
            </>
          )}
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E7ECE8",
              borderRadius: 10,
              fontSize: 12,
            }}
            formatter={(val) => [`${valuePrefix}${val}`, label]}
          />
          <Bar dataKey={yKey} fill={color} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleLineChart({
  data,
  xKey,
  yKey,
  label,
  color = "#124B3B",
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  label: string;
  color?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-[#748078]">
        No trend data yet.
      </div>
    );
  }
  return (
    <div className="w-full h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E7ECE8" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#748078" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#748078" }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E7ECE8",
              borderRadius: 10,
              fontSize: 12,
            }}
            formatter={(val) => [val, label]}
          />
          <Line type="monotone" dataKey={yKey} stroke={color} strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleDonutChart({
  data,
  nameKey,
  valueKey,
}: {
  data: Record<string, unknown>[];
  nameKey: string;
  valueKey: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-[#748078]">
        No channel data yet.
      </div>
    );
  }
  return (
    <div className="w-full h-[220px] flex items-center">
      <div className="flex-1 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey={valueKey}
              nameKey={nameKey}
              innerRadius={52}
              outerRadius={80}
              paddingAngle={3}
            >
              {data.map((_, idx) => (
                <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E7ECE8",
                borderRadius: 10,
                fontSize: 12,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="w-36 space-y-1.5 pr-2">
        {data.map((row, idx) => (
          <div key={idx} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 truncate text-[#424E47]">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: PALETTE[idx % PALETTE.length] }}
              />
              <span className="truncate">{String(row[nameKey] || "")}</span>
            </span>
            <span className="font-semibold tabular-nums text-[#17211D]">
              {String(row[valueKey] ?? 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
