import crypto from "crypto";
import { recordSystemEvent } from "@/lib/adminStore";

export type ErrorSeverity = "low" | "medium" | "high" | "critical";

const SENSITIVE_KEY_RE =
  /password|passcode|secret|token|cookie|authorization|api[-_]?key|private[-_]?key|signature|card|cvv|pin/i;

export function sanitizeMeta(
  input?: Record<string, unknown> | null
): Record<string, unknown> {
  if (!input || typeof input !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEY_RE.test(k)) {
      out[k] = "[REDACTED]";
      continue;
    }
    if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = sanitizeMeta(v as Record<string, unknown>);
    } else if (typeof v === "string") {
      out[k] = v.slice(0, 300);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export interface StructuredErrorLog {
  error_id: string;
  request_id: string;
  timestamp: string;
  environment: string;
  severity: ErrorSeverity;
  module: string;
  event_type: string;
  message: string;
  status_code?: number;
  meta: Record<string, unknown>;
}

/**
 * Centralized structured error monitor & logger.
 * Strips credentials/tokens/secrets before writing structured logs and recording to System Health.
 */
export async function logSystemError(params: {
  module: string;
  severity?: ErrorSeverity;
  eventType?: string;
  message: string;
  requestId?: string;
  statusCode?: number;
  ipAddress?: string;
  meta?: Record<string, unknown>;
}): Promise<StructuredErrorLog> {
  const errorId = `err_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const requestId = params.requestId || `req_${crypto.randomBytes(4).toString("hex")}`;
  const severity: ErrorSeverity = params.severity || "medium";
  const cleanMessage = String(params.message || "Unexpected error").slice(0, 400);
  const safeMeta = sanitizeMeta(params.meta);

  const entry: StructuredErrorLog = {
    error_id: errorId,
    request_id: requestId,
    timestamp: new Date().toISOString(),
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
    severity,
    module: String(params.module || "app").slice(0, 64),
    event_type: String(params.eventType || "runtime_error").slice(0, 64),
    message: cleanMessage,
    status_code: params.statusCode,
    meta: safeMeta,
  };

  if (severity === "critical" || severity === "high") {
    console.error("[FINDINE_MONITOR]", JSON.stringify(entry));
  } else {
    console.warn("[FINDINE_MONITOR]", JSON.stringify(entry));
  }

  await recordSystemEvent({
    service: entry.module,
    severity,
    event_type: entry.event_type,
    message: `[${entry.error_id}] ${cleanMessage}`,
    status_code: params.statusCode ?? null,
    ip_address: params.ipAddress ?? null,
    meta: {
      error_id: errorId,
      request_id: requestId,
      environment: entry.environment,
      ...safeMeta,
    },
  }).catch(() => {});

  return entry;
}
