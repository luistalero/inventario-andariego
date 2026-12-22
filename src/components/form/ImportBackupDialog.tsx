import { useState } from 'react';
import type {
  BackupImportAnalysis,
  ConflictResolutionStrategy,
} from '../../db/inventoryDb';

interface ImportBackupDialogProps {
  analysis: BackupImportAnalysis;
  onConfirm: (strategy: ConflictResolutionStrategy) => void;
  onCancel: () => void;
}

export function ImportBackupDialog({
  analysis,
  onConfirm,
  onCancel,
}: ImportBackupDialogProps) {
  const [strategy, setStrategy] = useState<ConflictResolutionStrategy>('skip');
  const hasConflicts = analysis.duplicateIds.length > 0;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-dialog-title"
    >
      <div className="modal-card">
        <h2 id="import-dialog-title">Importar copia de seguridad</h2>
        <p className="modal-text">
          Resumen del archivo validado (versión {analysis.payload.schemaVersion}):
        </p>

        <div className="summary-meta" style={{ marginBottom: '12px' }}>
          <div>
            <span className="meta-label">Total en archivo</span>
            <span className="meta-value">{analysis.totalCount}</span>
          </div>
          <div>
            <span className="meta-label">Registros nuevos</span>
            <span className="meta-value">{analysis.newIds.length}</span>
          </div>
          <div>
            <span className="meta-label">Ya existentes</span>
            <span className="meta-value">{analysis.duplicateIds.length}</span>
          </div>
        </div>

        {hasConflicts && (
          <div className="conflict-box">
            <p className="conflict-box__title">
              Se detectaron {analysis.duplicateIds.length} identificadores
              repetidos.
            </p>
            <p className="conflict-box__desc">
              Los inventarios actuales nunca se sobrescriben. Elige cómo
              resolver los repetidos:
            </p>

            <div className="conflict-options">
              <label className="conflict-option">
                <input
                  type="radio"
                  name="conflict-strategy"
                  value="skip"
                  checked={strategy === 'skip'}
                  onChange={() => setStrategy('skip')}
                />
                <span>Omitir repetidos (conservar solo los actuales)</span>
              </label>

              <label className="conflict-option">
                <input
                  type="radio"
                  name="conflict-strategy"
                  value="duplicate"
                  checked={strategy === 'duplicate'}
                  onChange={() => setStrategy('duplicate')}
                />
                <span>
                  Importar repetidos como copias nuevas (conservar ambos)
                </span>
              </label>
            </div>
          </div>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onCancel}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onConfirm(strategy)}
          >
            Importar
          </button>
        </div>
      </div>
    </div>
  );
}
