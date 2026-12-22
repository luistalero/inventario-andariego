import type { InventoryRecord } from '../../types/inventory';
import { formatDisplayDate } from '../../utils/inventoryHelpers';

interface ConfirmReuseDialogProps {
  source: InventoryRecord;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmReuseDialog({
  source,
  onConfirm,
  onCancel,
}: ConfirmReuseDialogProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reuse-dialog-title"
    >
      <div className="modal-card">
        <h2 id="reuse-dialog-title">Reutilizar cantidades anteriores</h2>
        <p className="modal-text">
          Se creará un <strong>inventario nuevo</strong> copiando únicamente las
          cantidades de productos del registro del{' '}
          <strong>{formatDisplayDate(source.header.fecha)}</strong> (
          {source.header.sede}).
        </p>
        <p className="modal-subtext">
          La fecha, horas, observaciones y casillas de proveedores iniciarán en
          blanco.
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
            className="btn btn--primary"
            onClick={onConfirm}
          >
            Confirmar y copiar
          </button>
        </div>
      </div>
    </div>
  );
}
