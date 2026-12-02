import { Header } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { usePrivacyShield } from "./hooks/usePrivacyShield";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { AuditHistoryPage } from "./pages/AuditHistoryPage";
import { ClassificationPage } from "./pages/ClassificationPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ExecutionEnginePage } from "./pages/ExecutionEnginePage";
import { PlaygroundPage } from "./pages/PlaygroundPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TransmissionMonitorPage } from "./pages/TransmissionMonitorPage";

export default function App() {
  const ps = usePrivacyShield();
  const pendingQueueCount = ps.offlineQueue.filter((q) => q.status === "PENDING").length;

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex flex-col md:flex-row">
      <Sidebar activePage={ps.activePage} onSelect={ps.setActivePage} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          effectiveOnline={ps.effectiveOnline}
          simulatedOffline={ps.simulatedOffline}
          onToggleSimulatedOffline={() => ps.setSimulatedOffline((v) => !v)}
          backendHealthy={ps.backendHealthy}
          pendingQueueCount={pendingQueueCount}
          onSyncQueue={ps.syncOfflineQueue}
          strictLocalOnly={ps.consent.strictLocalOnlyMode}
        />
        <main className="flex-1 p-6 overflow-y-auto">
          {ps.activePage === "dashboard" && (
            <DashboardPage
              auditLogs={ps.auditLogs}
              networkEvents={ps.networkEvents}
              offlineQueue={ps.offlineQueue}
              effectiveOnline={ps.effectiveOnline}
              onNavigatePlayground={() => ps.setActivePage("playground")}
            />
          )}
          {ps.activePage === "playground" && (
            <PlaygroundPage
              selectedProfileId={ps.selectedProfileId}
              onSelectProfile={ps.selectProfile}
              rawJsonInput={ps.rawJsonInput}
              onChangeRawJson={ps.setRawJsonInput}
              selectedTaskId={ps.selectedTaskId}
              onSelectTask={ps.setSelectedTaskId}
              onRun={ps.executePipeline}
              isRunning={ps.isRunning}
              outcome={ps.lastOutcome}
            />
          )}
          {ps.activePage === "classification" && (
            <ClassificationPage
              rawJsonInput={ps.rawJsonInput}
              rules={ps.rules}
              onUpdateRules={ps.updateRules}
            />
          )}
          {ps.activePage === "execution" && (
            <ExecutionEnginePage
              outcome={ps.lastOutcome}
              selectedTaskId={ps.selectedTaskId}
            />
          )}
          {ps.activePage === "monitor" && (
            <TransmissionMonitorPage events={ps.networkEvents} />
          )}
          {ps.activePage === "analytics" && (
            <AnalyticsPage auditLogs={ps.auditLogs} networkEvents={ps.networkEvents} />
          )}
          {ps.activePage === "audit" && (
            <AuditHistoryPage
              auditLogs={ps.auditLogs}
              offlineQueue={ps.offlineQueue}
              effectiveOnline={ps.effectiveOnline}
              onSyncQueue={ps.syncOfflineQueue}
              onClearHistory={ps.clearAuditHistory}
            />
          )}
          {ps.activePage === "settings" && (
            <SettingsPage consent={ps.consent} onUpdateConsent={ps.updateConsent} />
          )}
        </main>
      </div>
    </div>
  );
}
