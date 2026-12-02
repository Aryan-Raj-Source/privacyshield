import { ExecutionMode, MinimizationReport, RemoteComputeResponse } from "../types/privacy";
import { networkMonitor } from "./networkMonitor";

// In production (Vercel), default to same-origin relative `/api/*` requests.
// In local development, default to the local Flask server unless overridden.
const API_BASE =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:5000");

export const apiClient = {
  async checkHealth(): Promise<{ status: string; zero_raw_pii_policy: boolean }> {
    const res = await fetch(`${API_BASE}/api/health`);
    if (!res.ok) throw new Error("Backend health check failed");
    return res.json();
  },

  async fetchBackendMetrics(): Promise<Record<string, unknown>> {
    const res = await fetch(`${API_BASE}/api/metrics`);
    if (!res.ok) throw new Error("Failed to fetch backend metrics");
    return res.json();
  },

  async executeRemoteCompute(
    report: MinimizationReport,
    executionType: ExecutionMode
  ): Promise<RemoteComputeResponse> {
    return networkMonitor.instrumentedFetch<RemoteComputeResponse>({
      url: `${API_BASE}/api/compute`,
      endpoint: "/api/compute",
      method: "POST",
      executionType,
      body: report.minimizedPayload,
      categoriesTransmitted: report.selectedFields,
      categoriesExcluded: report.excludedFields,
    });
  },
};
