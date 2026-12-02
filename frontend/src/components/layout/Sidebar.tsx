import {
  Activity,
  BarChart3,
  Cpu,
  History,
  LayoutDashboard,
  PlayCircle,
  Settings,
  Shield,
  Tag,
} from "lucide-react";
import { NavPage } from "../../hooks/usePrivacyShield";

const NAV_ITEMS: { id: NavPage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "playground", label: "Privacy Playground", icon: PlayCircle },
  { id: "classification", label: "Data Classification", icon: Tag },
  { id: "execution", label: "Execution Engine", icon: Cpu },
  { id: "monitor", label: "Transmission Monitor", icon: Activity },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "audit", label: "Audit History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  activePage,
  onSelect,
}: {
  activePage: NavPage;
  onSelect: (page: NavPage) => void;
}) {
  return (
    <aside className="w-64 shrink-0 border-r border-slate-800/80 bg-navy-900/90 flex flex-col">
      <div className="p-5 border-b border-slate-800/80 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center">
          <Shield className="w-5 h-5 text-cyan-400" />
        </div>
        <div>
          <div className="font-bold text-slate-100 tracking-tight">PrivacyShield</div>
          <div className="text-[11px] text-cyan-400/90 font-mono">Zero-Trust Browser</div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-500">
        <div>SNH'26 | 03SNH-WD-03</div>
        <div className="text-slate-400 mt-0.5">Your Data. Your Browser. Your Control.</div>
      </div>
    </aside>
  );
}
