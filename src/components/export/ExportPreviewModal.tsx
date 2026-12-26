import { useEffect, useState } from 'react';
import type { InventoryRecord } from '../../types/inventory';
import { IconArrowLeft, IconDownload, IconShare } from '../form/Icons';
import { Spinner } from '../form/Spinner';
import {
  downloadSheetPng,
  generateInventorySheets,
  revokeGeneratedSheets,
  shareInventorySheets,
  type GeneratedInventorySheets,
} from './exportService';

interface ExportPreviewModalProps {
  record: InventoryRecord;
  onClose: () => void;
}

export function ExportPreviewModal({
  record,
  onClose,
}: ExportPreviewModalProps) {
  const [activeSheet, setActiveSheet] = useState<1 | 2>(1);
  const [sheets, setSheets] = useState<GeneratedInventorySheets | null>(null);
  const [isGenerating, setIsGenerating] = useState(true);
  const [busyAction, setBusyAction] = useState<
    'share' | 'downloadOne' | 'downloadBoth' | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let generated: GeneratedInventorySheets | null = null;

    async function build() {
      setIsGenerating(true);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        generated = await generateInventorySheets(record);
        if (cancelled) {
          revokeGeneratedSheets(generated);
          return;
        }
        setSheets(generated);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Ocurrió un error al generar las imágenes PNG.',
          );
        }
      } finally {
        if (!cancelled) {
          setIsGenerating(false);
        }
      }
    }

    void build();

    return () => {
      cancelled = true;
      revokeGeneratedSheets(generated);
    };
  }, [record]);

  const currentSheet = sheets
    ? activeSheet === 1
      ? sheets.sheet1
      : sheets.sheet2
    : null;

  const handleDownloadCurrent = async () => {
    if (!currentSheet || busyAction === 'downloadOne') return;
    setBusyAction('downloadOne');
    setErrorMessage(null);
    try {
      await downloadSheetPng(currentSheet);
      setStatusMessage(`Guardada ${currentSheet.filename}`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : `No se pudo guardar ${currentSheet.filename}.`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadBoth = async () => {
    if (!sheets || busyAction === 'downloadBoth') return;
    setBusyAction('downloadBoth');
    setErrorMessage(null);
    try {
      await downloadSheetPng(sheets.sheet1);
      await downloadSheetPng(sheets.sheet2);
      setStatusMessage('Se guardaron ambas hojas PNG.');
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'No se pudieron guardar ambas hojas PNG.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    if (!sheets || busyAction === 'share') return;
    setBusyAction('share');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const outcome = await shareInventorySheets(sheets, record);
      if (outcome.status === 'shared') {
        setStatusMessage('Menú de compartir abierto correctamente.');
      } else if (outcome.status === 'unsupported') {
        setErrorMessage(outcome.reason);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'No se pudieron compartir las imágenes.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="export-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="export-shell">
        <header className="export-header">
          <button
            type="button"
            className="btn-back"
            onClick={onClose}
            aria-label="Cerrar vista previa"
          >
            <span className="btn__content">
              <IconArrowLeft size={16} />
              <span>Cerrar</span>
            </span>
          </button>
          <h2 id="export-modal-title" className="export-header__title">
            Vista previa PNG
          </h2>
          <span className="export-header__res">1654×2339</span>
        </header>

        <div className="export-tabs" role="tablist" aria-label="Hojas PNG">
          <button
            type="button"
            role="tab"
            aria-selected={activeSheet === 1}
            className={`export-tab ${activeSheet === 1 ? 'export-tab--active' : ''}`}
            onClick={() => setActiveSheet(1)}
          >
            Hoja 1
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSheet === 2}
            className={`export-tab ${activeSheet === 2 ? 'export-tab--active' : ''}`}
            onClick={() => setActiveSheet(2)}
          >
            Hoja 2
          </button>
        </div>

        <main className="export-body">
          {isGenerating && (
            <div className="export-generating" role="status" aria-live="polite">
              <div className="card export-generating__banner">
                <Spinner size={18} />
                <span>Generando Hoja 1 y Hoja 2...</span>
              </div>
              <div
                className="export-preview-frame export-preview-frame--skeleton"
                aria-hidden="true"
              >
                <div className="export-skeleton-sheet">
                  <div className="skeleton-line skeleton-line--lg" />
                  <div className="skeleton-line skeleton-line--md" />
                  <div className="export-skeleton-grid">
                    <span className="skeleton-block" />
                    <span className="skeleton-block" />
                    <span className="skeleton-block" />
                    <span className="skeleton-block" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="feedback-banner feedback-banner--error" role="alert">
              {errorMessage}
            </div>
          )}

          {statusMessage && (
            <div className="feedback-banner feedback-banner--success">
              {statusMessage}
            </div>
          )}

          {currentSheet && (
            <div className="export-preview-frame">
              <img
                src={currentSheet.previewUrl}
                alt={`Vista previa ${currentSheet.filename}`}
                className="export-preview-img"
              />
            </div>
          )}
        </main>

        {sheets && (
          <footer className="export-footer">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={busyAction === 'share'}
              onClick={() => void handleShare()}
            >
              <span className="btn__content">
                {busyAction === 'share' ? (
                  <Spinner size={16} />
                ) : (
                  <IconShare size={18} />
                )}
                <span>
                  {busyAction === 'share'
                    ? 'Compartiendo...'
                    : 'Compartir ambas hojas (WhatsApp)'}
                </span>
              </span>
            </button>
            <div className="export-footer__downloads">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={busyAction === 'downloadOne'}
                onClick={() => void handleDownloadCurrent()}
              >
                <span className="btn__content">
                  {busyAction === 'downloadOne' ? (
                    <Spinner size={15} />
                  ) : (
                    <IconDownload size={16} />
                  )}
                  <span>
                    {busyAction === 'downloadOne'
                      ? 'Guardando...'
                      : `Descargar Hoja ${activeSheet}`}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="btn btn--outline"
                disabled={busyAction === 'downloadBoth'}
                onClick={() => void handleDownloadBoth()}
              >
                <span className="btn__content">
                  {busyAction === 'downloadBoth' ? (
                    <Spinner size={15} />
                  ) : (
                    <IconDownload size={16} />
                  )}
                  <span>
                    {busyAction === 'downloadBoth'
                      ? 'Guardando...'
                      : 'Descargar ambas'}
                  </span>
                </span>
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
