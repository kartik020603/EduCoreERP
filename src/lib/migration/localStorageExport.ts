// Non-destructive browser localStorage snapshot exporter for safe migration from Phase 0/prototype storage to Neon PostgreSQL.
// Never deletes or mutates existing localStorage keys.

export const EDUCORE_LOCALSTORAGE_KEYS = [
  'educore_institutions',
  'educore_users',
  'educore_saas_payments',
  'educore_demo_requests',
  'educore_classes',
  'educore_teachers',
  'educore_subjects',
  'educore_periods',
  'educore_discounts',
  'educore_fee_heads',
  'educore_students',
  'educore_transactions',
  'educore_attendance',
  'educore_exams',
  'educore_marks',
  'educore_timetable',
  'educore_notices',
  'educore_session_archives',
  'educore_current_inst_slug',
] as const;

export interface LocalStorageMigrationBundle {
  schemaVersion: 'educore_local_export_v1';
  exportedAt: string;
  keyCount: number;
  data: Record<string, unknown>;
}

export function exportLocalStorageErpBundle(): LocalStorageMigrationBundle | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return null;
  }

  const data: Record<string, unknown> = {};
  let keyCount = 0;

  for (const key of EDUCORE_LOCALSTORAGE_KEYS) {
    const raw = window.localStorage.getItem(key);
    if (raw === null) continue;
    keyCount += 1;
    try {
      data[key] = JSON.parse(raw);
    } catch {
      data[key] = raw;
    }
  }

  return {
    schemaVersion: 'educore_local_export_v1',
    exportedAt: new Date().toISOString(),
    keyCount,
    data,
  };
}

export function downloadLocalStorageBackupJson(): boolean {
  const bundle = exportLocalStorageErpBundle();
  if (!bundle) return false;

  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `educore-local-backup-${bundle.exportedAt.split('T')[0]}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return true;
}
