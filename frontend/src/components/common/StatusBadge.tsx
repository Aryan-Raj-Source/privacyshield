import { ExecutionMode, SensitivityLevel } from "../../types/privacy";

const SENSITIVITY_STYLES: Record<SensitivityLevel, string> = {
  PUBLIC: "bg-slate-800 text-slate-300 border-slate-700",
  INTERNAL: "bg-sky-950/70 text-sky-300 border-sky-700/60",
  PERSONAL: "bg-amber-950/70 text-amber-300 border-amber-700/60",
  SENSITIVE: "bg-orange-950/70 text-orange-300 border-orange-600/60",
  HIGHLY_SENSITIVE: "bg-rose-950/80 text-rose-300 border-rose-600/70",
};

const MODE_STYLES: Record<ExecutionMode, string> = {
  LOCAL: "bg-emerald-950/70 text-emerald-300 border-emerald-700/60",
  HYBRID: "bg-cyan-950/70 text-cyan-300 border-cyan-700/60",
  REMOTE: "bg-violet-950/70 text-violet-300 border-violet-700/60",
  OFFLINE_FALLBACK: "bg-amber-950/70 text-amber-300 border-amber-700/60",
};

export function SensitivityBadge({ level }: { level: SensitivityLevel }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ${SENSITIVITY_STYLES[level]}`}
    >
      {level}
    </span>
  );
}

export function ExecutionModeBadge({ mode }: { mode: ExecutionMode }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-mono font-semibold border ${MODE_STYLES[mode]}`}
    >
      {mode}
    </span>
  );
}
