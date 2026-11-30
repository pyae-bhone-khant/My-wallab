// Caches the account/category lists (non-financial reference data) in
// localStorage during online use so the offline recorder can offer the same
// choices without a server round-trip.

export interface OfflineMetaAccount {
  id: string;
  name: string;
  type: string;
}

export interface OfflineMetaCategory {
  id: string;
  name: string;
  type: string;
}

export interface OfflineMeta {
  accounts: OfflineMetaAccount[];
  categories: OfflineMetaCategory[];
  savedAt: string;
}

const META_KEY = "wallet:offline-meta";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function saveOfflineMeta(
  accounts: OfflineMetaAccount[],
  categories: OfflineMetaCategory[],
): void {
  try {
    const meta: OfflineMeta = {
      accounts,
      categories,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Storage may be unavailable (private mode, quota) — offline recording
    // will simply be unavailable until next successful save.
  }
}

export function loadOfflineMeta(): OfflineMeta | null {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const meta = JSON.parse(raw) as OfflineMeta;
    if (
      !Array.isArray(meta.accounts) ||
      !Array.isArray(meta.categories) ||
      typeof meta.savedAt !== "string"
    ) {
      return null;
    }
    if (Date.now() - new Date(meta.savedAt).getTime() > MAX_AGE_MS) {
      return null;
    }
    return meta;
  } catch {
    return null;
  }
}
