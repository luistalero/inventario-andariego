import { useCallback, useEffect, useRef, useState } from 'react';
import { createEmptyInventoryRecord } from '../data/inventorySchema';
import {
  analyzeBackupImport,
  createInventoryFromPrevious,
  deleteInventory,
  exportInventoriesBackup,
  getActiveInventoryId,
  getInventoryById,
  importInventoriesWithResolution,
  listInventories,
  parseBackupJson,
  saveInventory,
  setActiveInventoryId,
  type BackupImportAnalysis,
  type BackupImportResult,
  type ConflictResolutionStrategy,
} from '../db/inventoryDb';
import type {
  InventoryBackupPayload,
  InventoryHeader,
  InventoryRecord,
} from '../types/inventory';
import {
  generateInventoryId,
  getCurrentTimeHHMM,
} from '../utils/inventoryHelpers';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const AUTOSAVE_DELAY_MS = 350;

export function useInventorySession() {
  const [isLoading, setIsLoading] = useState(true);
  const [activeInventory, setActiveInventory] =
    useState<InventoryRecord | null>(null);
  const [history, setHistory] = useState<InventoryRecord[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const pendingRecordRef = useRef<InventoryRecord | null>(null);
  const activeInventoryRef = useRef<InventoryRecord | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isCompletingRef = useRef(false);

  useEffect(() => {
    activeInventoryRef.current = activeInventory;
  }, [activeInventory]);

  const refreshHistory = useCallback(async () => {
    const items = await listInventories();
    setHistory(items);
    return items;
  }, []);

  const persistImmediately = useCallback(
    async (record: InventoryRecord): Promise<InventoryRecord | null> => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      pendingRecordRef.current = null;
      setSaveStatus('saving');
      try {
        const saved = await saveInventory(record);
        setSaveStatus('saved');
        setLastSavedAt(saved.updatedAt);
        setHistory((prev) => {
          const exists = prev.some((item) => item.id === saved.id);
          const next = exists
            ? prev.map((item) => (item.id === saved.id ? saved : item))
            : [saved, ...prev];
          return [...next].sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt),
          );
        });
        return saved;
      } catch {
        setSaveStatus('error');
        return null;
      }
    },
    [],
  );

  const scheduleAutoSave = useCallback(
    (nextRecord: InventoryRecord) => {
      pendingRecordRef.current = nextRecord;
      setSaveStatus('saving');

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = setTimeout(() => {
        const toSave = pendingRecordRef.current;
        if (toSave) {
          void persistImmediately(toSave);
        }
      }, AUTOSAVE_DELAY_MS);
    },
    [persistImmediately],
  );

  const flushSave = useCallback(async () => {
    if (pendingRecordRef.current) {
      await persistImmediately(pendingRecordRef.current);
    }
  }, [persistImmediately]);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const [activeId, all] = await Promise.all([
          getActiveInventoryId(),
          listInventories(),
        ]);

        if (cancelled) return;
        setHistory(all);

        if (activeId) {
          const found =
            all.find((item) => item.id === activeId) ??
            (await getInventoryById(activeId));
          if (!cancelled && found) {
            setActiveInventory(found);
            setLastSavedAt(found.updatedAt);
            setSaveStatus('saved');
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        void flushSave();
      }
    };
    const handlePageHide = () => {
      void flushSave();
    };

    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
      window.removeEventListener('pagehide', handlePageHide);
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [flushSave]);

  const mutateActiveInventory = useCallback(
    (updater: (current: InventoryRecord) => InventoryRecord) => {
      setActiveInventory((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave],
  );

  const startNewInventory = useCallback(async (): Promise<InventoryRecord> => {
    await flushSave();
    const newRecord = createEmptyInventoryRecord(generateInventoryId());
    const saved = (await persistImmediately(newRecord)) ?? newRecord;
    await setActiveInventoryId(saved.id);
    setActiveInventory(saved);
    return saved;
  }, [flushSave, persistImmediately]);

  const openInventory = useCallback(
    async (id: string): Promise<InventoryRecord | null> => {
      await flushSave();
      const found = await getInventoryById(id);
      if (!found) return null;
      await setActiveInventoryId(found.id);
      setActiveInventory(found);
      setLastSavedAt(found.updatedAt);
      setSaveStatus('saved');
      return found;
    },
    [flushSave],
  );

  const reuseFromPrevious = useCallback(
    async (
      source: InventoryRecord,
      options: { reuseQuantities?: boolean; reusePortions?: boolean } = {
        reuseQuantities: true,
        reusePortions: false,
      },
    ): Promise<InventoryRecord> => {
      await flushSave();
      const cloned = createInventoryFromPrevious(
        source,
        generateInventoryId(),
        options,
      );
      const saved = (await persistImmediately(cloned)) ?? cloned;
      await setActiveInventoryId(saved.id);
      setActiveInventory(saved);
      return saved;
    },
    [flushSave, persistImmediately],
  );

  const updateHeader = useCallback(
    (patch: Partial<InventoryHeader>) => {
      mutateActiveInventory((curr) => ({
        ...curr,
        header: { ...curr.header, ...patch },
      }));
    },
    [mutateActiveInventory],
  );

  const updateQuantity = useCallback(
    (productId: string, value: string) => {
      mutateActiveInventory((curr) => ({
        ...curr,
        quantities: { ...curr.quantities, [productId]: value },
      }));
    },
    [mutateActiveInventory],
  );

  const updatePortion = useCallback(
    (portionId: string, field: 'gramaje' | 'porciones', value: string) => {
      mutateActiveInventory((curr) => ({
        ...curr,
        portions: {
          ...curr.portions,
          [portionId]: {
            ...(curr.portions[portionId] ?? { gramaje: '', porciones: '' }),
            [field]: value,
          },
        },
      }));
    },
    [mutateActiveInventory],
  );

  const updateObservations = useCallback(
    (observations: string) => {
      mutateActiveInventory((curr) => ({
        ...curr,
        observations,
      }));
    },
    [mutateActiveInventory],
  );

  const toggleSupplierItem = useCallback(
    (supplierItemId: string) => {
      mutateActiveInventory((curr) => ({
        ...curr,
        supplierChecks: {
          ...curr.supplierChecks,
          [supplierItemId]: !curr.supplierChecks[supplierItemId],
        },
      }));
    },
    [mutateActiveInventory],
  );

  const updateExtraSupplierRow = useCallback(
    (index: number, patch: { name?: string; checked?: boolean }) => {
      mutateActiveInventory((curr) => ({
        ...curr,
        extraSupplierRows: curr.extraSupplierRows.map((row, idx) =>
          idx === index ? { ...row, ...patch } : row,
        ),
      }));
    },
    [mutateActiveInventory],
  );

  const setStatus = useCallback(
    async (status: 'draft' | 'completed') => {
      const latest = pendingRecordRef.current ?? activeInventoryRef.current;
      if (!latest) return;
      const updated: InventoryRecord = {
        ...latest,
        status,
      };
      const saved = await persistImmediately(updated);
      if (saved) {
        activeInventoryRef.current = saved;
        setActiveInventory(saved);
      }
    },
    [persistImmediately],
  );

  const completeInventory = useCallback(async (): Promise<InventoryRecord> => {
    if (isCompletingRef.current) {
      throw new Error('La finalización ya está en curso.');
    }

    const latest = pendingRecordRef.current ?? activeInventoryRef.current;
    if (!latest) {
      throw new Error('No hay un inventario activo para finalizar.');
    }

    isCompletingRef.current = true;
    try {
      const horaCierre = getCurrentTimeHHMM();
      const completedRecord: InventoryRecord = {
        ...latest,
        status: 'completed',
        header: {
          ...latest.header,
          horaCierre,
        },
      };

      const saved = await persistImmediately(completedRecord);
      if (!saved) {
        throw new Error(
          'No se pudo guardar la finalización del inventario en el dispositivo.',
        );
      }

      activeInventoryRef.current = saved;
      setActiveInventory(saved);
      return saved;
    } finally {
      isCompletingRef.current = false;
    }
  }, [persistImmediately]);

  const removeInventory = useCallback(
    async (id: string): Promise<void> => {
      if (saveTimerRef.current && pendingRecordRef.current?.id === id) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        pendingRecordRef.current = null;
      }
      await deleteInventory(id);
      if (activeInventory?.id === id) {
        setActiveInventory(null);
        setLastSavedAt(null);
        setSaveStatus('idle');
      }
      await refreshHistory();
    },
    [activeInventory?.id, refreshHistory],
  );

  const exportBackup = useCallback(async (): Promise<InventoryBackupPayload> => {
    await flushSave();
    return exportInventoriesBackup();
  }, [flushSave]);

  const inspectBackupText = useCallback(
    async (jsonText: string): Promise<BackupImportAnalysis> => {
      const payload = parseBackupJson(jsonText);
      return analyzeBackupImport(payload);
    },
    [],
  );

  const executeBackupImport = useCallback(
    async (
      payload: InventoryBackupPayload,
      strategy: ConflictResolutionStrategy,
    ): Promise<BackupImportResult> => {
      const result = await importInventoriesWithResolution(payload, strategy);
      await refreshHistory();
      return result;
    },
    [refreshHistory],
  );

  return {
    isLoading,
    activeInventory,
    history,
    saveStatus,
    lastSavedAt,
    flushSave,
    refreshHistory,
    startNewInventory,
    openInventory,
    reuseFromPrevious,
    removeInventory,
    exportBackup,
    inspectBackupText,
    executeBackupImport,
    updateHeader,
    updateQuantity,
    updatePortion,
    updateObservations,
    toggleSupplierItem,
    updateExtraSupplierRow,
    setStatus,
    completeInventory,
  };
}
