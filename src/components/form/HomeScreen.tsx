import { useRef, useState, type ChangeEvent } from 'react';
import type {
  BackupImportAnalysis,
  BackupImportResult,
  ConflictResolutionStrategy,
} from '../../db/inventoryDb';
import type { SaveStatus } from '../../hooks/useInventorySession';
import type {
  InventoryBackupPayload,
  InventoryRecord,
  LiquidDensitiesConfig,
} from '../../types/inventory';
import {
  calculateInventoryProgress,
  formatDisplayDate,
  getBackupFilename,
} from '../../utils/inventoryHelpers';
import {
  isNativeAndroidApp,
  saveAndShareJsonBackupNative,
} from '../../utils/nativeFiles';
import {
  dismissWelcomeForSession,
  isWelcomeDismissedForSession,
} from '../seasonal/seasonalUtils';
import { SeasonalDecor } from '../seasonal/SeasonalDecor';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { ConfirmReuseDialog } from './ConfirmReuseDialog';
import { DensitySettingsModal } from './DensitySettingsModal';
import {
  IconClipboard,
  IconDownload,
  IconDroplet,
  IconPlay,
  IconPlus,
  IconUpload,
} from './Icons';
import { ImportBackupDialog } from './ImportBackupDialog';
import { SaveStatusBadge } from './SaveStatusBadge';
import { Spinner } from './Spinner';

interface HomeScreenProps {
  activeInventory: InventoryRecord | null;
  history: InventoryRecord[];
  liquidDensities: LiquidDensitiesConfig;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  seasonalEnabled?: boolean;
  onToggleSeasonal?: () => void;
  onStartNew: () => void;
  onContinueActive: () => void;
  onOpenInventory: (id: string) => void;
  onExportPng: (record: InventoryRecord) => void;
  onReuseInventory: (source: InventoryRecord) => void;
  onDeleteInventory: (id: string) => Promise<void>;
  onSaveDensity: (productId: string, density: number | null) => Promise<void>;
  onExportBackup: () => Promise<InventoryBackupPayload>;
  onInspectBackupText: (jsonText: string) => Promise<BackupImportAnalysis>;
  onExecuteBackupImport: (
    payload: InventoryBackupPayload,
    strategy: ConflictResolutionStrategy,
  ) => Promise<BackupImportResult>;
}

interface FeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

export function HomeScreen({
  activeInventory,
  history,
  liquidDensities,
  saveStatus,
  lastSavedAt,
  seasonalEnabled = false,
  onToggleSeasonal,
  onStartNew,
  onContinueActive,
  onOpenInventory,
  onExportPng,
  onReuseInventory,
  onDeleteInventory,
  onSaveDensity,
  onExportBackup,
  onInspectBackupText,
  onExecuteBackupImport,
}: HomeScreenProps) {
  const [reuseCandidate, setReuseCandidate] = useState<InventoryRecord | null>(
    null,
  );
  const [deleteCandidate, setDeleteCandidate] =
    useState<InventoryRecord | null>(null);
  const [importAnalysis, setImportAnalysis] =
    useState<BackupImportAnalysis | null>(null);
  const [showDensities, setShowDensities] = useState(false);
  const [showHistory, setShowHistory] = useState(true);
  const [backupBusy, setBackupBusy] = useState<'export' | 'import' | null>(null);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() =>
    isWelcomeDismissedForSession(),
  );

  const handleDismissWelcome = () => {
    dismissWelcomeForSession();
    setWelcomeDismissed(true);
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const latestInventory = activeInventory ?? history[0] ?? null;
  const latestProgress = latestInventory
    ? calculateInventoryProgress(latestInventory)
    : null;

  const handleExportClick = async () => {
    if (backupBusy) return;
    setBackupBusy('export');
    setFeedback(null);
    try {
      const payload = await onExportBackup();
      const filename = getBackupFilename();
      const jsonString = JSON.stringify(payload, null, 2);

      if (isNativeAndroidApp()) {
        await saveAndShareJsonBackupNative(filename, jsonString);
        setFeedback({
          type: 'success',
          text: `Copia de seguridad guardada: ${filename} (${payload.inventories.length} inventarios).`,
        });
        return;
      }

      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setFeedback({
        type: 'success',
        text: `Copia de seguridad exportada: ${filename} (${payload.inventories.length} inventarios).`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'No se pudo exportar la copia de seguridad.',
      });
    } finally {
      setBackupBusy(null);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || backupBusy) return;

    setBackupBusy('import');
    setFeedback(null);
    try {
      const text = await file.text();
      const analysis = await onInspectBackupText(text);
      setImportAnalysis(analysis);
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'El archivo de copia de seguridad es inválido.',
      });
    } finally {
      setBackupBusy(null);
    }
  };

  const handleConfirmImport = async (strategy: ConflictResolutionStrategy) => {
    if (!importAnalysis || backupBusy) return;
    const analysis = importAnalysis;
    setImportAnalysis(null);
    setBackupBusy('import');

    try {
      const result = await onExecuteBackupImport(analysis.payload, strategy);
      const parts: string[] = [];
      if (result.importedNew > 0) {
        parts.push(`${result.importedNew} nuevos`);
      }
      if (result.importedAsCopy > 0) {
        parts.push(`${result.importedAsCopy} copias nuevas`);
      }
      if (result.skippedConflicts > 0) {
        parts.push(`${result.skippedConflicts} omitidos por conflicto`);
      }

      setFeedback({
        type: 'success',
        text: `Importación completada: ${parts.join(', ') || 'sin cambios'}.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Error al importar la copia de seguridad.',
      });
    } finally {
      setBackupBusy(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteCandidate) return;
    const target = deleteCandidate;
    setDeleteCandidate(null);
    await onDeleteInventory(target.id);
    setFeedback({
      type: 'success',
      text: `Inventario del ${formatDisplayDate(target.header.fecha)} eliminado.`,
    });
  };

  return (
    <div className="app-shell">
      <header
        className={`app-header ${seasonalEnabled ? 'seasonal-host' : ''}`}
      >
        <SeasonalDecor enabled={seasonalEnabled} />
        <div className="app-header__top">
          <div className="app-header__brand">
            <img
              src="/andariego-logo.png"
              alt="Logo Andariego"
              className="app-header__logo"
            />
            <div>
              <h1>Inventario Andariego</h1>
              <p>Registro diario móvil</p>
            </div>
          </div>
          <SaveStatusBadge status={saveStatus} lastSavedAt={lastSavedAt} />
        </div>
      </header>

      <main className="app-main">
        {seasonalEnabled && !welcomeDismissed && (
          <div className="seasonal-welcome" role="status">
            <div className="seasonal-welcome__body">
              <svg
                className="seasonal-welcome__icon"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 1l1.6 5.4L15 8l-5.4 1.6L8 15l-1.6-5.4L1 8l5.4-1.6L8 1z" />
              </svg>
              <span>Felices fiestas · Modo navideño activo</span>
            </div>
            <button
              type="button"
              className="seasonal-welcome__close"
              aria-label="Ocultar saludo navideño"
              onClick={handleDismissWelcome}
            >
              ×
            </button>
          </div>
        )}

        <section className="card hero-card">
          <h2>Acciones principales</h2>
          <div className="stack-actions">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={onStartNew}
            >
              <span className="btn__content">
                <IconPlus size={20} />
                <span>Iniciar inventario nuevo</span>
              </span>
            </button>

            {latestInventory && (
              <button
                type="button"
                className="btn btn--outline btn--lg"
                onClick={
                  activeInventory
                    ? onContinueActive
                    : () => onOpenInventory(latestInventory.id)
                }
              >
                <span className="btn__content">
                  <IconPlay size={18} />
                  <span>
                    Continuar último inventario
                    {latestProgress ? ` (${latestProgress.percentage}%)` : ''}
                  </span>
                </span>
              </button>
            )}

            <button
              type="button"
              className="btn btn--secondary btn--lg"
              onClick={() => setShowDensities(true)}
            >
              <span className="btn__content">
                <IconDroplet size={18} />
                <span>Densidades (gr → ml)</span>
              </span>
            </button>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className={`feedback-banner ${
              feedback.type === 'error'
                ? 'feedback-banner--error'
                : 'feedback-banner--success'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <section className="card">
          <div className="card-header-row">
            <h2>Copias de seguridad</h2>
          </div>
          <p className="section-subtitle">
            Exporta o importa tus inventarios completos en formato JSON.
          </p>

          <div className="card-actions-row">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={backupBusy !== null}
              onClick={() => void handleExportClick()}
            >
              <span className="btn__content">
                {backupBusy === 'export' ? (
                  <Spinner size={15} />
                ) : (
                  <IconDownload size={16} />
                )}
                <span>
                  {backupBusy === 'export'
                    ? 'Exportando...'
                    : 'Exportar respaldo'}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              disabled={backupBusy !== null}
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="btn__content">
                {backupBusy === 'import' ? (
                  <Spinner size={15} />
                ) : (
                  <IconUpload size={16} />
                )}
                <span>
                  {backupBusy === 'import'
                    ? 'Importando...'
                    : 'Importar respaldo'}
                </span>
              </span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Seleccionar archivo de copia de seguridad JSON"
            className="sr-only"
            onChange={(e) => void handleFileChange(e)}
          />
        </section>

        <section className="card">
          <div className="card-header-row">
            <h2>Historial ({history.length})</h2>
            {history.length > 0 && (
              <button
                type="button"
                className="btn btn--text"
                onClick={() => setShowHistory((prev) => !prev)}
              >
                {showHistory ? 'Ocultar' : 'Ver historial'}
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <IconClipboard size={22} />
              </span>
              <p className="empty-state__title">
                Aún no hay inventarios guardados en este dispositivo.
              </p>
              <p className="empty-state__hint">
                Inicia un inventario nuevo o importa una copia de seguridad JSON.
              </p>
            </div>
          ) : !showHistory ? (
            <p className="muted-text">
              Toca &ldquo;Ver historial&rdquo; para consultar, editar o eliminar
              inventarios guardados.
            </p>
          ) : (
            <ul className="history-list">
              {history.map((item) => {
                const prog = calculateInventoryProgress(item);
                return (
                  <li key={item.id} className="history-item">
                    <div className="history-item__top">
                      <div className="history-item__info">
                        <strong>{formatDisplayDate(item.header.fecha)}</strong>
                        <span>
                          {item.header.sede || 'Sin sede'} ·{' '}
                          {item.header.responsable || 'Sin responsable'}
                        </span>
                        <span className="history-item__sub">
                          {prog.filledProducts}/{prog.totalProducts} productos
                        </span>
                      </div>
                      <span
                        className={`status-pill ${
                          item.status === 'completed'
                            ? 'status-pill--done'
                            : 'status-pill--draft'
                        }`}
                      >
                        {item.status === 'completed'
                          ? 'Completado'
                          : 'Borrador'}
                      </span>
                    </div>

                    <div className="history-item__actions history-item__actions--four">
                      <button
                        type="button"
                        className="btn btn--sm btn--secondary"
                        onClick={() => onOpenInventory(item.id)}
                      >
                        {item.status === 'completed' ? 'Consultar' : 'Editar'}
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--primary"
                        aria-label={`Generar PNG del ${formatDisplayDate(item.header.fecha)}`}
                        onClick={() => onExportPng(item)}
                      >
                        PNG
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        onClick={() => setReuseCandidate(item)}
                      >
                        Reutilizar
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--danger-outline"
                        aria-label={`Eliminar inventario del ${formatDisplayDate(item.header.fecha)}`}
                        onClick={() => setDeleteCandidate(item)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {onToggleSeasonal && (
          <div className="seasonal-toggle-row">
            <button
              type="button"
              className={`seasonal-toggle-btn ${seasonalEnabled ? 'seasonal-toggle-btn--active' : ''}`}
              aria-pressed={seasonalEnabled}
              onClick={onToggleSeasonal}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 1l1.6 5.4L15 8l-5.4 1.6L8 15l-1.6-5.4L1 8l5.4-1.6L8 1z" />
              </svg>
              <span>
                Decoración navideña:{' '}
                {seasonalEnabled ? 'Activada' : 'Desactivada'}
              </span>
            </button>
          </div>
        )}
      </main>

      {reuseCandidate && (
        <ConfirmReuseDialog
          source={reuseCandidate}
          onCancel={() => setReuseCandidate(null)}
          onConfirm={() => {
            const target = reuseCandidate;
            setReuseCandidate(null);
            onReuseInventory(target);
          }}
        />
      )}

      {deleteCandidate && (
        <ConfirmDeleteDialog
          target={deleteCandidate}
          onCancel={() => setDeleteCandidate(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}

      {importAnalysis && (
        <ImportBackupDialog
          analysis={importAnalysis}
          onCancel={() => setImportAnalysis(null)}
          onConfirm={(strategy) => void handleConfirmImport(strategy)}
        />
      )}

      {showDensities && (
        <DensitySettingsModal
          densities={liquidDensities}
          onSaveDensity={onSaveDensity}
          onClose={() => setShowDensities(false)}
        />
      )}
    </div>
  );
}
