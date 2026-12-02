import { ShieldAlert } from "lucide-react";
import { UserConsentPolicy } from "../types/privacy";

export function SettingsPage({
  consent,
  onUpdateConsent,
}: {
  consent: UserConsentPolicy;
  onUpdateConsent: (next: UserConsentPolicy) => void;
}) {
  const toggle = (key: keyof UserConsentPolicy) => {
    onUpdateConsent({ ...consent, [key]: !consent[key] });
  };

  const options: { key: keyof UserConsentPolicy; label: string; desc: string }[] = [
    {
      key: "allowRemoteComputation",
      label: "Allow Minimized Remote Computation",
      desc: "Permits sending coarse categorical feature bands to /api/compute when required by a task.",
    },
    {
      key: "allowHybridComputation",
      label: "Allow Hybrid Execution",
      desc: "Combines local preprocessing, minimized remote scoring, and local result reconstruction.",
    },
    {
      key: "allowPseudonymization",
      label: "Session SHA-256 Pseudonymization",
      desc: "Replaces direct identifiers with a one-way session-scoped pseudonym via Web Crypto API.",
    },
    {
      key: "strictLocalOnlyMode",
      label: "Strict Local-Only Mode",
      desc: "Blocks all remote requests. Tasks requiring server models fall back to local/offline mode.",
    },
    {
      key: "autoRetryOfflineQueue",
      label: "Allow Syncing Minimized Offline Queue",
      desc: "Permits retrying queued minimized payloads (never raw data) after connectivity returns.",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Privacy & Consent Settings</h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure deterministic execution policy rules and review honest architectural limitations.
        </p>
      </div>

      <div className="glass-panel rounded-xl p-5 space-y-3">
        {options.map((opt) => (
          <label
            key={opt.key}
            className="p-3.5 rounded-lg bg-navy-950/70 border border-slate-800 flex items-start justify-between gap-4 cursor-pointer"
          >
            <div>
              <div className="text-sm font-medium text-slate-200">{opt.label}</div>
              <div className="text-xs text-slate-400 mt-0.5">{opt.desc}</div>
            </div>
            <input
              type="checkbox"
              checked={consent[opt.key]}
              onChange={() => toggle(opt.key)}
              className="mt-1 accent-cyan-400 w-4 h-4"
            />
          </label>
        ))}
      </div>

      <div className="glass-panel rounded-xl p-5 border-amber-700/40 bg-amber-950/15 space-y-2">
        <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
          <ShieldAlert className="w-4 h-4" />
          <span>Honest Privacy & Security Disclosures</span>
        </div>
        <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-5">
          <li>
            Data minimization reduces exposure but does not guarantee mathematical anonymity; combining
            multiple coarse brackets (e.g., income bracket + age group + region tier) carries residual
            re-identification risk.
          </li>
          <li>
            Client-side classification uses deterministic rules and statistical heuristics; novel
            unstructured text fields may require custom rules.
          </li>
          <li>
            The Flask backend enforces strict Pydantic validation and rejects raw PII keys, but
            production deployments should additionally enforce TLS, rate limiting, and authenticated
            sessions.
          </li>
        </ul>
      </div>
    </div>
  );
}
