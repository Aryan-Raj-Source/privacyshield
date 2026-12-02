import { RefreshCw, ShieldCheck, Wifi, WifiOff } from "lucide-react";

export function Header({
  effectiveOnline,
  simulatedOffline,
  onToggleSimulatedOffline,
  backendHealthy,
  pendingQueueCount,
  onSyncQueue,
  strictLocalOnly,
}: {
  effectiveOnline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  backendHealthy: boolean | null;
  pendingQueueCount: number;
  onSyncQueue: () => void;
  strictLocalOnly: boolean;
}) {
  return (
    <header className="h-14 border-b border-slate-800/80 bg-navy-900/70 backdrop-blur-md px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-medium">
          <ShieldCheck className="w-3.5 h-3.5" />
          {strictLocalOnly ? "Strict Local-Only Mode" : "Zero-Trust Minimization Active"}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono ${
            backendHealthy
              ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
              : "bg-slate-800 border-slate-700 text-slate-400"
          }`}
        >
          API: {backendHealthy === null ? "Checking..." : backendHealthy ? "Connected" : "Unreachable"}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {pendingQueueCount > 0 && (
          <button
            onClick={onSyncQueue}
            disabled={!effectiveOnline}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync {pendingQueueCount} Queued
          </button>
        )}

        <button
          onClick={onToggleSimulatedOffline}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            effectiveOnline
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20"
              : "bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
          }`}
          title="Toggle simulated offline mode to test offline fallback & safe queueing"
        >
          {effectiveOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {effectiveOnline ? "Online" : simulatedOffline ? "Offline (Simulated)" : "Offline"}
        </button>
      </div>
    </header>
  );
}
