import {
  AuditLogEntry,
  ClassificationRule,
  OfflineQueuedTask,
  UserConsentPolicy,
} from "../types/privacy";
import { DEFAULT_CLASSIFICATION_RULES } from "../engines/classificationEngine";

const DB_NAME = "privacyshield_local_db";
const DB_VERSION = 1;

export const DEFAULT_CONSENT_POLICY: UserConsentPolicy = {
  allowRemoteComputation: true,
  allowHybridComputation: true,
  allowPseudonymization: true,
  strictLocalOnlyMode: false,
  autoRetryOfflineQueue: true,
};

// In-memory fallback for environments without IndexedDB (e.g., jsdom tests)
const memoryStore = {
  auditLogs: [] as AuditLogEntry[],
  offlineQueue: [] as OfflineQueuedTask[],
  consentPolicy: { ...DEFAULT_CONSENT_POLICY },
  rules: [...DEFAULT_CLASSIFICATION_RULES],
};

function hasIndexedDB(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("auditLogs")) {
        db.createObjectStore("auditLogs", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("offlineQueue")) {
        db.createObjectStore("offlineQueue", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  if (!hasIndexedDB()) {
    if (storeName === "auditLogs") return memoryStore.auditLogs as unknown as T[];
    if (storeName === "offlineQueue") return memoryStore.offlineQueue as unknown as T[];
    return [];
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  if (!hasIndexedDB()) {
    if (storeName === "auditLogs") {
      memoryStore.auditLogs.unshift(value as unknown as AuditLogEntry);
    } else if (storeName === "offlineQueue") {
      const item = value as unknown as OfflineQueuedTask;
      const idx = memoryStore.offlineQueue.findIndex((q) => q.id === item.id);
      if (idx >= 0) memoryStore.offlineQueue[idx] = item;
      else memoryStore.offlineQueue.unshift(item);
    }
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export const storageService = {
  async getAuditLogs(): Promise<AuditLogEntry[]> {
    const items = await getAllFromStore<AuditLogEntry>("auditLogs");
    return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },

  async addAuditLog(entry: AuditLogEntry): Promise<void> {
    await putInStore("auditLogs", entry);
  },

  async clearAuditLogs(): Promise<void> {
    memoryStore.auditLogs = [];
    if (!hasIndexedDB()) return;
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("auditLogs", "readwrite");
      const req = tx.objectStore("auditLogs").clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async getOfflineQueue(): Promise<OfflineQueuedTask[]> {
    const items = await getAllFromStore<OfflineQueuedTask>("offlineQueue");
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async saveOfflineTask(task: OfflineQueuedTask): Promise<void> {
    await putInStore("offlineQueue", task);
  },

  async getConsentPolicy(): Promise<UserConsentPolicy> {
    if (!hasIndexedDB()) return { ...memoryStore.consentPolicy };
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction("settings", "readonly");
      const req = tx.objectStore("settings").get("consentPolicy");
      req.onsuccess = () => {
        resolve(req.result?.value ?? { ...DEFAULT_CONSENT_POLICY });
      };
      req.onerror = () => resolve({ ...DEFAULT_CONSENT_POLICY });
    });
  },

  async saveConsentPolicy(policy: UserConsentPolicy): Promise<void> {
    memoryStore.consentPolicy = { ...policy };
    if (!hasIndexedDB()) return;
    await putInStore("settings", { key: "consentPolicy", value: policy });
  },

  async getClassificationRules(): Promise<ClassificationRule[]> {
    return memoryStore.rules;
  },

  async saveClassificationRules(rules: ClassificationRule[]): Promise<void> {
    memoryStore.rules = rules;
  },
};
