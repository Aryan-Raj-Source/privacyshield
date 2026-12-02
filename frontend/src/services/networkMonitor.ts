import { ExecutionMode, NetworkEvent } from "../types/privacy";

type Listener = (events: NetworkEvent[]) => void;

const SENSITIVE_PREVIEW_KEYS = [
  "name",
  "email",
  "phone",
  "phone_number",
  "address",
  "ssn",
  "national_id",
  "monthly_income",
  "monthly_expenses",
  "existing_debt",
];

export function redactForLog(payload: unknown): string {
  if (!payload) return "{}";
  try {
    const clone = JSON.parse(JSON.stringify(payload));
    const walk = (obj: unknown) => {
      if (Array.isArray(obj)) {
        obj.forEach(walk);
      } else if (obj && typeof obj === "object") {
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
          if (SENSITIVE_PREVIEW_KEYS.includes(k.toLowerCase())) {
            (obj as Record<string, unknown>)[k] = "[REDACTED]";
          } else {
            walk(v);
          }
        }
      }
    };
    walk(clone);
    return JSON.stringify(clone, null, 2);
  } catch {
    return "[Unserializable payload]";
  }
}

class NetworkMonitorService {
  private events: NetworkEvent[] = [];
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener([...this.events]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snapshot = [...this.events];
    this.listeners.forEach((l) => l(snapshot));
  }

  recordEvent(event: Omit<NetworkEvent, "id" | "timestamp">): NetworkEvent {
    const full: NetworkEvent = {
      ...event,
      id: `net_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    };
    this.events.unshift(full);
    if (this.events.length > 200) {
      this.events.pop();
    }
    this.emit();
    return full;
  }

  getEvents(): NetworkEvent[] {
    return [...this.events];
  }

  clear(): void {
    this.events = [];
    this.emit();
  }

  async instrumentedFetch<T>(params: {
    url: string;
    endpoint: string;
    method: "GET" | "POST";
    executionType: ExecutionMode;
    body?: unknown;
    categoriesTransmitted: string[];
    categoriesExcluded: string[];
  }): Promise<T> {
    const start = performance.now();
    const bodyStr = params.body ? JSON.stringify(params.body) : "";
    const payloadBytes = bodyStr ? new TextEncoder().encode(bodyStr).length : 0;

    try {
      const response = await fetch(params.url, {
        method: params.method,
        headers: params.body ? { "Content-Type": "application/json" } : undefined,
        body: bodyStr || undefined,
      });

      const latencyMs = Math.round(performance.now() - start);
      const data = await response.json();

      if (!response.ok) {
        this.recordEvent({
          destination: new URL(params.url, window.location.origin).host,
          endpoint: params.endpoint,
          method: params.method,
          executionType: params.executionType,
          status: response.status === 422 ? "BLOCKED" : "FAILED",
          httpStatus: response.status,
          payloadBytes,
          latencyMs,
          categoriesTransmitted: params.categoriesTransmitted,
          categoriesExcluded: params.categoriesExcluded,
          redactedPayloadPreview: redactForLog(params.body),
          errorMessage: data?.error || `HTTP ${response.status}`,
        });
        throw new Error(data?.error || `Request failed with status ${response.status}`);
      }

      this.recordEvent({
        destination: new URL(params.url, window.location.origin).host,
        endpoint: params.endpoint,
        method: params.method,
        executionType: params.executionType,
        status: "SUCCESS",
        httpStatus: response.status,
        payloadBytes,
        latencyMs,
        categoriesTransmitted: params.categoriesTransmitted,
        categoriesExcluded: params.categoriesExcluded,
        redactedPayloadPreview: redactForLog(params.body),
      });

      return data as T;
    } catch (err) {
      const latencyMs = Math.round(performance.now() - start);
      const message = err instanceof Error ? err.message : "Network error";
      // Avoid duplicate logging if already recorded as HTTP error
      if (!this.events[0] || this.events[0].errorMessage !== message) {
        this.recordEvent({
          destination: params.url,
          endpoint: params.endpoint,
          method: params.method,
          executionType: params.executionType,
          status: "FAILED",
          payloadBytes,
          latencyMs,
          categoriesTransmitted: params.categoriesTransmitted,
          categoriesExcluded: params.categoriesExcluded,
          redactedPayloadPreview: redactForLog(params.body),
          errorMessage: message,
        });
      }
      throw err;
    }
  }
}

export const networkMonitor = new NetworkMonitorService();
