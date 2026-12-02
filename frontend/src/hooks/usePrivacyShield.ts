import { useCallback, useEffect, useState } from "react";
import { SAMPLE_PROFILES } from "../data/sampleDatasets";
import { TASK_SPECIFICATIONS } from "../data/taskSpecs";
import { DEFAULT_CLASSIFICATION_RULES } from "../engines/classificationEngine";
import { apiClient } from "../services/apiClient";
import { networkMonitor } from "../services/networkMonitor";
import { flushOfflineQueue, runPrivacyPipeline } from "../services/orchestrator";
import { DEFAULT_CONSENT_POLICY, storageService } from "../services/storageService";
import {
  AuditLogEntry,
  ClassificationRule,
  NetworkEvent,
  OfflineQueuedTask,
  PipelineExecutionOutcome,
  UserConsentPolicy,
} from "../types/privacy";

export type NavPage =
  | "dashboard"
  | "playground"
  | "classification"
  | "execution"
  | "monitor"
  | "analytics"
  | "audit"
  | "settings";

export function usePrivacyShield() {
  const [activePage, setActivePage] = useState<NavPage>("playground");
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const [backendHealthy, setBackendHealthy] = useState<boolean | null>(null);
  const [networkEvents, setNetworkEvents] = useState<NetworkEvent[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedTask[]>([]);
  const [consent, setConsent] = useState<UserConsentPolicy>(DEFAULT_CONSENT_POLICY);
  const [rules, setRules] = useState<ClassificationRule[]>(DEFAULT_CLASSIFICATION_RULES);
  const [lastOutcome, setLastOutcome] = useState<PipelineExecutionOutcome | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string>(SAMPLE_PROFILES[0].id);
  const [rawJsonInput, setRawJsonInput] = useState<string>(
    JSON.stringify(SAMPLE_PROFILES[0].data, null, 2)
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string>(TASK_SPECIFICATIONS[1].id);

  const effectiveOnline = browserOnline && !simulatedOffline;

  const refreshPersisted = useCallback(async () => {
    const [logs, queue, savedConsent, savedRules] = await Promise.all([
      storageService.getAuditLogs(),
      storageService.getOfflineQueue(),
      storageService.getConsentPolicy(),
      storageService.getClassificationRules(),
    ]);
    setAuditLogs(logs);
    setOfflineQueue(queue);
    setConsent(savedConsent);
    setRules(savedRules);
  }, []);

  const checkBackend = useCallback(async () => {
    if (!effectiveOnline) {
      setBackendHealthy(false);
      return;
    }
    try {
      const res = await apiClient.checkHealth();
      setBackendHealthy(res.status === "healthy");
    } catch {
      setBackendHealthy(false);
    }
  }, [effectiveOnline]);

  useEffect(() => {
    refreshPersisted();
    const unsub = networkMonitor.subscribe(setNetworkEvents);
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      unsub();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshPersisted]);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  const updateConsent = async (next: UserConsentPolicy) => {
    setConsent(next);
    await storageService.saveConsentPolicy(next);
  };

  const updateRules = async (next: ClassificationRule[]) => {
    setRules(next);
    await storageService.saveClassificationRules(next);
  };

  const selectProfile = (profileId: string) => {
    const found = SAMPLE_PROFILES.find((p) => p.id === profileId);
    if (found) {
      setSelectedProfileId(found.id);
      setRawJsonInput(JSON.stringify(found.data, null, 2));
    }
  };

  const executePipeline = async (overrideTaskId?: string) => {
    setIsRunning(true);
    try {
      const parsed = JSON.parse(rawJsonInput) as Record<string, unknown>;
      const task =
        TASK_SPECIFICATIONS.find((t) => t.id === (overrideTaskId ?? selectedTaskId)) ??
        TASK_SPECIFICATIONS[0];
      const outcome = await runPrivacyPipeline({
        rawInput: parsed,
        task,
        networkOnline: effectiveOnline,
        consent,
        rules,
      });
      setLastOutcome(outcome);
      await refreshPersisted();
      return outcome;
    } finally {
      setIsRunning(false);
    }
  };

  const syncOfflineQueue = async () => {
    if (!effectiveOnline) return { synced: 0, failed: 0 };
    const result = await flushOfflineQueue(consent);
    await refreshPersisted();
    return result;
  };

  const clearAuditHistory = async () => {
    await storageService.clearAuditLogs();
    await refreshPersisted();
  };

  return {
    activePage,
    setActivePage,
    effectiveOnline,
    simulatedOffline,
    setSimulatedOffline,
    backendHealthy,
    checkBackend,
    networkEvents,
    auditLogs,
    offlineQueue,
    consent,
    updateConsent,
    rules,
    updateRules,
    lastOutcome,
    isRunning,
    selectedProfileId,
    selectProfile,
    rawJsonInput,
    setRawJsonInput,
    selectedTaskId,
    setSelectedTaskId,
    executePipeline,
    syncOfflineQueue,
    clearAuditHistory,
  };
}
