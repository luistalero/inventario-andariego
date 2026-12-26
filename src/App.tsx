import { useEffect, useRef, useState } from 'react';
import { ExportPreviewModal } from './components/export/ExportPreviewModal';
import { HomeScreen } from './components/form/HomeScreen';
import { InventoryEditor } from './components/form/InventoryEditor';
import { Spinner } from './components/form/Spinner';
import {
  readSeasonalPreference,
  resolveSeasonalEnabled,
  type SeasonalPreference,
  writeSeasonalPreference,
} from './components/seasonal/seasonalUtils';
import { useInventorySession } from './hooks/useInventorySession';
import type { InventoryRecord } from './types/inventory';

type ScreenView = 'home' | 'editor';

interface AppProps {
  referenceDate?: Date;
}

function App({ referenceDate }: AppProps = {}) {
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
  const [bootMinElapsed, setBootMinElapsed] = useState(false);
  const [showBootScreen, setShowBootScreen] = useState(true);
  const [exportTarget, setExportTarget] = useState<InventoryRecord | null>(
    null,
  );
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [seasonalPreference, setSeasonalPreference] =
    useState<SeasonalPreference>(() => readSeasonalPreference());
  const seasonalEnabled = resolveSeasonalEnabled(
    seasonalPreference,
    referenceDate,
  );

  const handleToggleSeasonal = () => {
    const nextPref: SeasonalPreference = seasonalEnabled ? 'off' : 'on';
    writeSeasonalPreference(nextPref);
    setSeasonalPreference(nextPref);
  };
  const viewRef = useRef<ScreenView>(view);
  const exportTargetRef = useRef<InventoryRecord | null>(exportTarget);

  useEffect(() => {
    const minTimer = window.setTimeout(() => {
      setBootMinElapsed(true);
    }, 320);
    return () => {
      window.clearTimeout(minTimer);
    };
  }, []);

  const isLeavingBoot = showBootScreen && !isLoading && bootMinElapsed;

  useEffect(() => {
    if (!isLeavingBoot) return;
    const exitTimer = window.setTimeout(() => {
      setShowBootScreen(false);
    }, 180);
    return () => {
      window.clearTimeout(exitTimer);
    };
  }, [isLeavingBoot]);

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

  if (showBootScreen) {
    return (
      <div className="app-shell">
        <main
          className={`app-main boot-screen ${isLeavingBoot ? 'boot-screen--leaving' : ''}`}
          role="status"
          aria-live="polite"
          aria-label="Iniciando Inventario Andariego"
        >
          <div className="boot-hero">
            <img
              src="/andariego-logo.png"
              alt="Logo Andariego"
              className="boot-hero__logo"
            />
            <h1 className="boot-hero__title">Inventario Andariego</h1>
            <p className="boot-hero__status">
              <Spinner size={15} />
              <span>Preparando tus inventarios...</span>
            </p>
          </div>

          <div className="boot-skeleton" aria-hidden="true">
            <div className="card boot-skeleton__card">
              <span className="skeleton-line skeleton-line--md" />
              <span className="skeleton-block boot-skeleton__btn" />
              <span className="skeleton-block boot-skeleton__btn" />
            </div>
            <div className="card boot-skeleton__card">
              <span className="skeleton-line skeleton-line--sm" />
              <span className="skeleton-line skeleton-line--lg" />
            </div>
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
          seasonalEnabled={seasonalEnabled}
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
        seasonalEnabled={seasonalEnabled}
        onToggleSeasonal={handleToggleSeasonal}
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
