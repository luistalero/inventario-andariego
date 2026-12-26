import { useEffect, useRef, useState } from 'react';
import { ExportPreviewModal } from './components/export/ExportPreviewModal';
import { HomeScreen } from './components/form/HomeScreen';
import { InventoryEditor } from './components/form/InventoryEditor';
import { useInventorySession } from './hooks/useInventorySession';
import type { InventoryRecord } from './types/inventory';

type ScreenView = 'home' | 'editor';

function App() {
  const {
    isLoading,
    activeInventory,
    history,
    saveStatus,
    lastSavedAt,
    flushSave,
    startNewInventory,
    openInventory,
    reuseFromPrevious,
    removeInventory,
    exportBackup,
    inspectBackupText,
    executeBackupImport,
    updateHeader,
    updateQuantity,
    updateLiquidDensity,
    liquidDensities,
    updatePortion,
    updateObservations,
    toggleSupplierItem,
    updateExtraSupplierRow,
    setStatus,
    completeInventory,
  } = useInventorySession();

  const [view, setView] = useState<ScreenView>('home');
  const [exportTarget, setExportTarget] = useState<InventoryRecord | null>(
    null,
  );
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const viewRef = useRef<ScreenView>(view);
  const exportTargetRef = useRef<InventoryRecord | null>(exportTarget);

  useEffect(() => {
    viewRef.current = view;
    exportTargetRef.current = exportTarget;
  }, [view, exportTarget]);

  useEffect(() => {
    const handlePopState = () => {
      if (exportTargetRef.current) {
        setExportTarget(null);
        return;
      }
      if (viewRef.current === 'editor') {
        void flushSave();
        setView('home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [flushSave]);

  const enterEditor = () => {
    if (viewRef.current !== 'editor') {
      window.history.pushState({ screen: 'editor' }, '');
    }
    setView('editor');
  };

  if (isLoading) {
    return (
      <div className="app-shell">
        <main className="app-main loading-screen">
          <div className="card">
            <h2>Inventario Andariego</h2>
            <p className="muted-text">Cargando inventarios guardados...</p>
          </div>
        </main>
      </div>
    );
  }

  const handleStartNew = async () => {
    await startNewInventory();
    enterEditor();
  };

  const handleOpenInventory = async (id: string) => {
    const opened = await openInventory(id);
    if (opened) {
      enterEditor();
    }
  };

  const handleReuseInventory = async (source: InventoryRecord) => {
    await reuseFromPrevious(source, {
      reuseQuantities: true,
      reusePortions: false,
    });
    enterEditor();
  };

  const handleBackHome = async () => {
    await flushSave();
    setView('home');
  };

  const handleOpenExport = async (target: InventoryRecord) => {
    await flushSave();
    if (!exportTargetRef.current) {
      window.history.pushState({ screen: 'export' }, '');
    }
    setExportTarget(target);
  };

  const handleMarkCompleted = async () => {
    if (isCompleting) return;
    setIsCompleting(true);
    setCompletionError(null);
    try {
      const savedCompleted = await completeInventory();
      if (!exportTargetRef.current) {
        window.history.pushState({ screen: 'export' }, '');
      }
      setExportTarget(savedCompleted);
    } catch (error) {
      setCompletionError(
        error instanceof Error
          ? error.message
          : 'No se pudo finalizar el inventario.',
      );
    } finally {
      setIsCompleting(false);
    }
  };

  if (view === 'editor' && activeInventory) {
    return (
      <>
        <InventoryEditor
          record={activeInventory}
          liquidDensities={liquidDensities}
          saveStatus={saveStatus}
          lastSavedAt={lastSavedAt}
          isCompleting={isCompleting}
          completionError={completionError}
          onBackHome={() => void handleBackHome()}
          onUpdateHeader={updateHeader}
          onUpdateQuantity={updateQuantity}
          onUpdatePortion={updatePortion}
          onUpdateObservations={updateObservations}
          onToggleSupplierItem={toggleSupplierItem}
          onUpdateExtraSupplierRow={updateExtraSupplierRow}
          onMarkCompleted={() => void handleMarkCompleted()}
          onReopenDraft={() => {
            setCompletionError(null);
            void setStatus('draft');
          }}
          onOpenExport={() => void handleOpenExport(activeInventory)}
        />
        {exportTarget && (
          <ExportPreviewModal
            record={exportTarget}
            onClose={() => setExportTarget(null)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <HomeScreen
        activeInventory={activeInventory}
        history={history}
        liquidDensities={liquidDensities}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        onStartNew={() => void handleStartNew()}
        onContinueActive={enterEditor}
        onOpenInventory={(id) => void handleOpenInventory(id)}
        onExportPng={(record) => void handleOpenExport(record)}
        onReuseInventory={(source) => void handleReuseInventory(source)}
        onDeleteInventory={removeInventory}
        onSaveDensity={updateLiquidDensity}
        onExportBackup={exportBackup}
        onInspectBackupText={inspectBackupText}
        onExecuteBackupImport={executeBackupImport}
      />
      {exportTarget && (
        <ExportPreviewModal
          record={exportTarget}
          onClose={() => setExportTarget(null)}
        />
      )}
    </>
  );
}

export default App;
