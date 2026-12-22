import type { InventoryRecord } from '../../types/inventory';
import { formatDisplayDate } from '../../utils/inventoryHelpers';

interface ConfirmDeleteDialogProps {
  target: InventoryRecord;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteDialog({
  target,
  onConfirm,
  onCancel,
}: ConfirmDeleteDialogProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
    >
      <div className="modal-card">
        <h2 id="delete-dialog-title">Eliminar inventario</h2>
        <p className="modal-text">
          ¿Seguro que deseas eliminar este inventario de forma permanente?
        </p>

        <div className="summary-meta" style={{ marginBottom: '12px' }}>
          <div>
            <span className="meta-label">Fecha</span>
            <span className="meta-value">
              {formatDisplayDate(target.header.fecha)}
            </span>
          </div>
          <div>
            <span className="meta-label">Estado</span>
            <span className="meta-value">
              {target.status === 'completed' ? 'Completado' : 'Borrador'}
            </span>
          </div>
          <div>
            <span className="meta-label">Sede</span>
            <span className="meta-value">{target.header.sede || 'Sin sede'}</span>
          </div>
          <div>
            <span className="meta-label">Responsable</span>
            <span className="meta-value">
              {target.header.responsable || 'Sin asignar'}
            </span>
          </div>
        </div>

        <p className="modal-subtext">
          Esta acción no se puede deshacer y no afectará otros inventarios.
        </p>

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
            className="btn btn--danger"
            onClick={onConfirm}
          >
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}
